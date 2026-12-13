import type Phaser from 'phaser';
import type { Team } from '../core/gameState';
import { isWalkablePoint, setBlocked } from '../core/pathfinding';
import type { AbilityHost, AbilityVisual, Side } from '../abilities/abilityHost';
import { castAbility } from '../abilities/effects';
import type { MapLayout } from '../maps/layout';
import type { GridPoint } from '../maps/types';
import { distance, type CombatRole } from '../units/battleSim';
import { makeUnit } from '../units/types';
import type { Army } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import { textureKeys } from '../world/textureFactory';
import type { WorldFx } from '../world/worldFx';
import { perTeam } from '../core/teams';

export interface AbilityRuntimeDeps {
  scene: Phaser.Scene;
  army: Army;
  fx: WorldFx;
  layout: MapLayout;
  teamColors: Record<Team, number>;
  accents: Record<Team, number>;
  /** Reloj de la partida en segundos. */
  now(): number;
  focus(team: Team): GridPoint;
  /** El rival al que apunta una habilidad de este bando (en 1 contra 1, el único). */
  foeOf(team: Team): Team;
  structures(team: Team): Array<{ id: string; isBase: boolean }>;
  grant(team: Team, amount: number): void;
  take(team: Team, amount: number): number;
  announce(text: string, tone: 'good' | 'bad'): void;
}

interface Timers {
  pausedUntil: number;
  discount: { scale: number; until: number };
  boost: { mult: number; until: number };
}

const barricadeDef = makeUnit('structure', 'barricada', 'Barricada', 'Corta el paso', { hp: 380, dmg: 0, range: 0 });

/**
 * Estado vivo de las habilidades: timers de economía (huelga, ajuste, milagro), barricadas
 * y el host que cada efecto usa para tocar la partida.
 */
export class AbilityRuntime {
  private readonly timers: Record<Team, Timers> = perTeam(() => this.freshTimers());
  /** Barricada → celda bloqueada, para liberarla al caer o vencer. */
  private readonly barricades = new Map<string, GridPoint>();

  constructor(private readonly deps: AbilityRuntimeDeps) {}

  cast(team: Team, abilityId: string): boolean {
    return castAbility(abilityId, this.host(team));
  }

  /** 0 si la producción está en huelga; 1 si no. */
  productionScale(team: Team): number {
    return this.deps.now() < this.timers[team].pausedUntil ? 0 : 1;
  }

  isPaused(team: Team): boolean {
    return this.productionScale(team) === 0;
  }

  costScale(team: Team): number {
    const { discount } = this.timers[team];
    return this.deps.now() < discount.until ? discount.scale : 1;
  }

  incomeMult(team: Team): number {
    const { boost } = this.timers[team];
    return this.deps.now() < boost.until ? boost.mult : 1;
  }

  /** La partida avisa cuando cae un edificio: si era barricada, se libera la celda. */
  onStructureGone(id: string): void {
    const cell = this.barricades.get(id);
    if (!cell) return;
    this.barricades.delete(id);
    setBlocked(this.deps.layout.nav, cell.col, cell.row, false);
  }

  private freshTimers(): Timers {
    return { pausedUntil: 0, discount: { scale: 1, until: 0 }, boost: { mult: 1, until: 0 } };
  }

  private host(team: Team): AbilityHost {
    const { deps } = this;
    const foe = deps.foeOf(team);
    const sideTeam = (side: Side): Team => (side === 'own' ? team : foe);
    return {
      team,
      focus: () => deps.focus(team),
      spawnTemporary: (role: CombatRole, count: number, seconds: number, elite = 1) => {
        const center = deps.focus(team);
        for (let i = 0; i < count; i += 1) {
          const angle = (i / Math.max(1, count)) * Math.PI * 2;
          const anchor = { col: center.col + Math.cos(angle) * 1.4, row: center.row + Math.sin(angle) * 1.4 };
          deps.scene.time.delayedCall(i * 90, () => deps.army.spawnTemporary(team, role, anchor, seconds, elite));
        }
      },
      buffTeam: (side, stat, mult, seconds, source) => deps.army.buffTeam(sideTeam(side), stat, mult, seconds, source),
      strike: (center, radius, amount, delayMs) => {
        const p = gridToWorld(center.col, center.row);
        deps.fx.artillery(p.x, p.y, delayMs, () => deps.army.damageArea(team, center, radius, amount));
      },
      densestFoes: (around, radius) => this.densest(foe, around, radius),
      nearestFoeStructure: (from, withBase) => {
        const options = deps.structures(foe).filter((s) => withBase || !s.isBase);
        let best: { id: string; isBase: boolean } | null = null;
        let bestDistance = Infinity;
        for (const option of options) {
          const unit = deps.army.simUnit(option.id);
          if (!unit || unit.hp <= 0 || unit.team !== foe) continue;
          const gap = distance(from, unit.pos);
          if (gap < bestDistance) {
            best = option;
            bestDistance = gap;
          }
        }
        return best;
      },
      disableStructure: (id, seconds) => deps.army.disableStructure(id, seconds),
      convertStructure: (id, seconds) => {
        deps.army.setStructureTeam(id, team);
        deps.scene.time.delayedCall(seconds * 1000, () => deps.army.setStructureTeam(id, foe));
      },
      barricade: (seconds) => this.raiseBarricade(team, seconds),
      pauseProduction: (side, seconds) => {
        const timers = this.timers[sideTeam(side)];
        timers.pausedUntil = Math.max(timers.pausedUntil, deps.now() + seconds);
      },
      discount: (scale, seconds) => {
        this.timers[team].discount = { scale, until: deps.now() + seconds };
      },
      boostIncome: (mult, seconds) => {
        this.timers[team].boost = { mult, until: deps.now() + seconds };
      },
      grantInfluence: (amount) => deps.grant(team, amount),
      stealInfluence: (amount) => {
        const taken = deps.take(foe, amount);
        deps.grant(team, taken);
        return taken;
      },
      visual: (kind, at) => this.visual(team, kind, at),
      announce: (text, tone) => {
        if (team === 'player') deps.announce(text, tone);
      },
    };
  }

  private densest(team: Team, around: GridPoint, radius: number): GridPoint | null {
    const units = this.deps.army.simUnits().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0 && distance(unit.pos, around) <= radius);
    let best: GridPoint | null = null;
    let bestCount = 0;
    for (const unit of units) {
      const count = units.filter((other) => distance(other.pos, unit.pos) <= 2).length;
      if (count > bestCount) {
        best = unit.pos;
        bestCount = count;
      }
    }
    return best ? { ...best } : null;
  }

  /** Tres tramos perpendiculares al camino hacia la base rival, delante del foco. */
  private raiseBarricade(team: Team, seconds: number): boolean {
    const { army, layout, scene, fx } = this.deps;
    const focus = this.deps.focus(team);
    const goal = layout.rally[this.deps.foeOf(team)];
    const length = Math.max(0.001, distance(focus, goal));
    const dir = { col: (goal.col - focus.col) / length, row: (goal.row - focus.row) / length };
    const ahead = Math.min(3, length / 2);
    const center = { col: focus.col + dir.col * ahead, row: focus.row + dir.row * ahead };
    const units = army.simUnits();
    const cells: GridPoint[] = [];
    for (const offset of [-1, 0, 1]) {
      const cell = { col: Math.floor(center.col - dir.row * offset), row: Math.floor(center.row + dir.col * offset) };
      const mid = { col: cell.col + 0.5, row: cell.row + 0.5 };
      if (!isWalkablePoint(layout.nav, mid)) continue;
      if (units.some((unit) => distance(unit.pos, mid) < 0.7 || (unit.isStatic && distance(unit.pos, mid) < unit.radius + 0.5))) continue;
      if (cells.some((other) => other.col === cell.col && other.row === cell.row)) continue;
      cells.push(cell);
    }
    if (!cells.length) return false;
    cells.forEach((cell, i) => {
      scene.time.delayedCall(i * 120, () => {
        const view = army.addStructure({ team, def: barricadeDef, footprint: { col: cell.col, row: cell.row, w: 1, d: 1 }, textureKey: textureKeys.barricade, progress: 1, tag: 'barricada' });
        view.popIn();
        this.barricades.set(view.unitId, cell);
        setBlocked(layout.nav, cell.col, cell.row, true);
        fx.burst(view.x, view.y - 10, [this.deps.teamColors[team], 0xffffff], 10, 'softDot');
        scene.time.delayedCall(seconds * 1000, () => army.removeStructure(view.unitId));
      });
    });
    return true;
  }

  private visual(team: Team, kind: AbilityVisual, at?: GridPoint): void {
    const { fx, army, teamColors, accents } = this.deps;
    const where = at ?? this.deps.focus(team);
    const p = gridToWorld(where.col, where.row);
    const color = teamColors[team];
    switch (kind) {
      case 'shield':
        fx.shockwave(p.x, p.y, 0x9fd4ff);
        army.showShields(team, 8000);
        break;
      case 'buff':
        fx.shockwave(p.x, p.y, accents[team]);
        fx.cast(p.x, p.y, color);
        fx.burst(p.x, p.y - 20, [color, 0xffffff, accents[team]], 14);
        break;
      case 'debuff': {
        const foe = this.densest(this.deps.foeOf(team), where, 99) ?? this.deps.layout.rally[this.deps.foeOf(team)];
        const q = gridToWorld(foe.col, foe.row);
        fx.shockwave(q.x, q.y, 0xc59bff);
        fx.burst(q.x, q.y - 20, [0xc59bff, 0x1b1626, 0xffffff], 20, 'softDot');
        break;
      }
      case 'economy': {
        const base = this.deps.layout.bases[team];
        const b = gridToWorld(base.col + base.w / 2, base.row + base.d / 2);
        fx.cast(b.x, b.y, 0xf6c445);
        fx.sparkle(b.x, b.y - 70, 0xffe7a3, 1.6);
        fx.burst(b.x, b.y - 60, [0xf6c445, 0xffffff, 0x9fd4ff], 16);
        fx.shockwave(b.x, b.y, 0xf6c445);
        break;
      }
      case 'sabotage':
      case 'convert':
        fx.flash(kind === 'convert' ? 0xc8ffd9 : 0xf6c445);
        break;
      case 'reinforce':
        fx.sunburst(p.x, p.y - 30);
        fx.cast(p.x, p.y, color);
        fx.shockwave(p.x, p.y, color);
        fx.shake(0.008);
        break;
      default:
        fx.shockwave(p.x, p.y, color);
        fx.cast(p.x, p.y, color);
        fx.burst(p.x, p.y - 20, [color, 0xffffff, accents[team]], 18);
        break;
    }
  }
}

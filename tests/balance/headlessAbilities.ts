import type { AbilityHost, Side } from '../../src/abilities/abilityHost';
import { castAbility } from '../../src/abilities/effects';
import type { Team } from '../../src/core/gameState';
import { isWalkablePoint, setBlocked } from '../../src/core/pathfinding';
import type { MapLayout } from '../../src/maps/layout';
import type { GridPoint } from '../../src/maps/types';
import { BattleSim, distance, type CombatRole } from '../../src/units/battleSim';
import { makeUnit, type UnitDef } from '../../src/units/types';

/**
 * Habilidades sin Phaser: el mismo `castAbility` del juego sobre un host que toca la
 * `BattleSim` directo. Copia lo que hace `AbilityRuntime` (refuerzos, artillería con retraso,
 * barricadas, huelga, ajuste, milagro, privatización) para medir el balance completo.
 */
export interface AbilityWorld {
  sim: BattleSim;
  layout: MapLayout;
  now(): number;
  /** Agenda algo para dentro de `seconds` segundos de partida. */
  later(seconds: number, run: () => void): void;
  focus(team: Team): GridPoint;
  foeOf(team: Team): Team;
  structures(team: Team): Array<{ id: string; isBase: boolean }>;
  /** Definición vigente de una tropa del bando (con nivel y líder). */
  defOf(team: Team, role: CombatRole): UnitDef;
  grant(team: Team, amount: number): void;
  take(team: Team, amount: number): number;
}

interface Timers {
  pausedUntil: number;
  discount: { scale: number; until: number };
  boost: { mult: number; until: number };
}

const barricadeDef = makeUnit('structure', 'barricada', 'Barricada', 'Corta el paso', { hp: 380, dmg: 0, range: 0 });

export class HeadlessAbilities {
  private readonly timers = new Map<Team, Timers>();
  private readonly barricades = new Map<string, GridPoint>();
  /** Refuerzos de habilidad vivos: no ocupan población ni dan recompensa al caer. */
  readonly temporary = new Set<string>();
  private counter = 0;

  constructor(private readonly world: AbilityWorld) {}

  cast(team: Team, abilityId: string): boolean {
    return castAbility(abilityId, this.host(team));
  }

  productionScale(team: Team): number {
    return this.world.now() < this.timersOf(team).pausedUntil ? 0 : 1;
  }

  costScale(team: Team): number {
    const { discount } = this.timersOf(team);
    return this.world.now() < discount.until ? discount.scale : 1;
  }

  incomeMult(team: Team): number {
    const { boost } = this.timersOf(team);
    return this.world.now() < boost.until ? boost.mult : 1;
  }

  onStructureGone(id: string): void {
    const cell = this.barricades.get(id);
    if (!cell) return;
    this.barricades.delete(id);
    setBlocked(this.world.layout.nav, cell.col, cell.row, false);
  }

  private timersOf(team: Team): Timers {
    if (!this.timers.has(team)) this.timers.set(team, { pausedUntil: 0, discount: { scale: 1, until: 0 }, boost: { mult: 1, until: 0 } });
    return this.timers.get(team)!;
  }

  private host(team: Team): AbilityHost {
    const { world } = this;
    const { sim } = world;
    const foe = world.foeOf(team);
    const sideTeam = (side: Side): Team => (side === 'own' ? team : foe);
    return {
      team,
      focus: () => world.focus(team),
      spawnTemporary: (role, count, seconds, elite = 1) => {
        const center = world.focus(team);
        for (let i = 0; i < count; i += 1) {
          const angle = (i / Math.max(1, count)) * Math.PI * 2;
          const anchor = { col: center.col + Math.cos(angle) * 1.4, row: center.row + Math.sin(angle) * 1.4 };
          world.later(i * 0.09, () => this.spawnTemporary(team, role, anchor, seconds, elite));
        }
      },
      buffTeam: (side, stat, mult, seconds, source) => sim.buff(sim.teamIds(sideTeam(side)), stat, mult, seconds, source),
      strike: (center, radius, amount, delayMs) => world.later(0.45 + delayMs / 1000, () => sim.damageArea(team, center, radius, amount)),
      densestFoes: (around, radius) => this.densest(foe, around, radius),
      nearestFoeStructure: (from, withBase) => {
        let best: { id: string; isBase: boolean } | null = null;
        let bestDistance = Infinity;
        for (const option of world.structures(foe).filter((s) => withBase || !s.isBase)) {
          const unit = sim.get(option.id);
          if (!unit || unit.hp <= 0 || unit.team !== foe) continue;
          const gap = distance(from, unit.pos);
          if (gap < bestDistance) [best, bestDistance] = [option, gap];
        }
        return best;
      },
      disableStructure: (id, seconds) => sim.disable(id, seconds),
      convertStructure: (id, seconds) => {
        sim.setTeam(id, team);
        world.later(seconds, () => sim.setTeam(id, foe));
      },
      barricade: (seconds) => this.raiseBarricade(team, seconds),
      pauseProduction: (side, seconds) => {
        const timers = this.timersOf(sideTeam(side));
        timers.pausedUntil = Math.max(timers.pausedUntil, world.now() + seconds);
      },
      discount: (scale, seconds) => {
        this.timersOf(team).discount = { scale, until: world.now() + seconds };
      },
      boostIncome: (mult, seconds) => {
        this.timersOf(team).boost = { mult, until: world.now() + seconds };
      },
      grantInfluence: (amount) => world.grant(team, amount),
      stealInfluence: (amount) => {
        const taken = world.take(foe, amount);
        world.grant(team, taken);
        return taken;
      },
      visual: () => undefined,
      announce: () => undefined,
    };
  }

  private spawnTemporary(team: Team, role: CombatRole, anchor: GridPoint, seconds: number, elite: number): void {
    const base = this.world.defOf(team, role);
    const def = elite === 1 ? base : { ...base, hp: Math.round(base.hp * elite), dmg: Math.round(base.dmg * elite) };
    this.counter += 1;
    const id = `${team}-tmp-${this.counter}`;
    this.world.sim.addUnit({ id, team, def, pos: anchor, order: { kind: 'guard', anchor } });
    this.temporary.add(id);
    this.world.later(seconds, () => {
      if (!this.world.sim.get(id)) return;
      this.world.sim.removeUnit(id);
      this.temporary.delete(id);
    });
  }

  private densest(team: Team, around: GridPoint, radius: number): GridPoint | null {
    const units = this.world.sim.all().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0 && distance(unit.pos, around) <= radius);
    let best: GridPoint | null = null;
    let bestCount = 0;
    for (const unit of units) {
      const count = units.filter((other) => distance(other.pos, unit.pos) <= 2).length;
      if (count > bestCount) [best, bestCount] = [unit.pos, count];
    }
    return best ? { ...best } : null;
  }

  /** Igual que `AbilityRuntime.raiseBarricade`: tres tramos frente al foco, hacia el rival. */
  private raiseBarricade(team: Team, seconds: number): boolean {
    const { sim, layout } = this.world;
    const focus = this.world.focus(team);
    const goal = layout.rally[this.world.foeOf(team)];
    const length = Math.max(0.001, distance(focus, goal));
    const dir = { col: (goal.col - focus.col) / length, row: (goal.row - focus.row) / length };
    const ahead = Math.min(3, length / 2);
    const center = { col: focus.col + dir.col * ahead, row: focus.row + dir.row * ahead };
    const units = sim.all();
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
    cells.forEach((cell, i) =>
      this.world.later(i * 0.12, () => {
        this.counter += 1;
        const id = `${team}-barricada-${this.counter}`;
        sim.addStructure({ id, team, def: barricadeDef, center: { col: cell.col + 0.5, row: cell.row + 0.5 }, radius: 0.525 });
        this.barricades.set(id, cell);
        setBlocked(layout.nav, cell.col, cell.row, true);
        this.world.later(seconds, () => {
          if (!sim.get(id)) return;
          sim.removeUnit(id);
          this.onStructureGone(id);
        });
      }),
    );
    return true;
  }
}

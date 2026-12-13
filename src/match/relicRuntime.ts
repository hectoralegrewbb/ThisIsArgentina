import type Phaser from 'phaser';
import type { GameActions } from '../core/actions';
import type { Team } from '../core/gameState';
import { isWalkable } from '../core/pathfinding';
import type { MapLayout } from '../maps/layout';
import type { GridPoint, MapDef } from '../maps/types';
import { distance } from '../units/battleSim';
import type { Army } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import { RelicView } from '../world/relicView';
import type { WorldFx } from '../world/worldFx';
import { canCarry, fairSpots, RelicField, relicDefs, relicRules, type Relic, type RelicEvent, type RelicKind } from './relics';
import { Alliances, perTeam } from '../core/teams';

export interface RelicRuntimeDeps {
  scene: Phaser.Scene;
  army: Army;
  layout: MapLayout;
  map: MapDef;
  fx: WorldFx;
  actions: GameActions;
  teamColors: Record<Team, number>;
  /** Da Influencia a un bando (el jugador la ve subir desde su base). */
  grant(team: Team, amount: number): void;
  /** Segundos de partida. */
  now(): number;
  /** Bandos en juego (en 1 contra 1, jugador y rival). */
  alliances: Alliances;
  /** Nombre corto de un bando para los avisos ("Los Liberales"). */
  names?(team: Team): string;
}

const carrySource = 'relic:carry';
const huntEvery = 2.5;
/** Hasta dónde sale a buscar la IA con alguien a pie. */
const huntReach = 14;

/**
 * Los recolectables vivos en la partida: los hace aparecer, los dibuja, aplica lo que dan al
 * llegar a la base y manda a la IA a buscarlos. Quien levanta uno vuelve solo a su base.
 */
export class RelicRuntime {
  private readonly field: RelicField;
  private readonly views = new Map<string, RelicView>();
  private readonly homes: Record<Team, GridPoint>;
  private readonly boosts: Record<Team, { mult: number; until: number }> = perTeam(() => ({ mult: 1, until: 0 }));
  /** Recolectable → tropa rival que va a buscarlo. */
  private readonly hunters = new Map<string, string>();
  private sinceHunt = 0;
  private delivered: Record<Team, number> = perTeam(() => 0);

  constructor(private readonly deps: RelicRuntimeDeps) {
    const center = (team: Team): GridPoint => {
      const base = deps.layout.bases[team];
      return { col: base.col + base.w / 2, row: base.row + base.d / 2 };
    };
    this.homes = perTeam(center);
    const homes = deps.alliances.seats.map((team) => this.homes[team]);
    const spots = fairSpots(deps.map.cols, deps.map.rows, (col, row) => isWalkable(deps.layout.nav, col, row), homes);
    this.field = new RelicField(spots);
  }

  /** Producción más rápida mientras dura la plata de los jubilados. */
  productionScale(team: Team): number {
    const boost = this.boosts[team];
    return this.deps.now() < boost.until ? boost.mult : 1;
  }

  stats(): { onMap: number; carried: number; delivered: Record<Team, number> } {
    const relics = this.field.relics;
    return { onMap: relics.length, carried: relics.filter((relic) => relic.carrierId).length, delivered: { ...this.delivered } };
  }

  /** Dónde están, para el minimapa. */
  marks(): Array<{ pos: GridPoint; carried: boolean }> {
    return this.field.relics.map((relic) => ({ pos: relic.pos, carried: Boolean(relic.carrierId) }));
  }

  /** Modo de prueba: pone uno justo donde está una tropa a pie del jugador. */
  spawnAtPlayer(kind: RelicKind): boolean {
    const carrier = this.deps.army.simUnits().find((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0 && canCarry(unit.role));
    if (!carrier) return false;
    this.onEvent({ type: 'spawned', relic: this.field.spawn(kind, carrier.pos) });
    return true;
  }

  update(dt: number): void {
    const units = this.deps.army
      .simUnits()
      .filter((unit) => !unit.isStatic && unit.hp > 0)
      .map((unit) => ({ id: unit.id, team: unit.team, role: unit.role, pos: unit.pos }));
    this.field.step(dt, { units: () => units, home: (team) => this.homes[team] }).forEach((event) => this.onEvent(event));
    this.sinceHunt += dt;
    if (this.sinceHunt >= huntEvery) {
      this.sinceHunt = 0;
      this.hunt();
    }
    this.draw();
  }

  /** Cada cuadro: los tirados flotan en su casilla, los cargados van sobre la cabeza de quien los lleva. */
  draw(): void {
    const time = this.deps.scene.time.now;
    for (const relic of this.field.relics) {
      const view = this.views.get(relic.id);
      if (!view) continue;
      const carrier = relic.carrierId ? this.deps.army.unit(relic.carrierId) : undefined;
      const at = carrier ? { x: carrier.x, y: carrier.y } : gridToWorld(relic.pos.col, relic.pos.row);
      view.place(at.x, at.y, time);
    }
  }

  destroy(): void {
    this.views.forEach((view) => view.destroy());
    this.views.clear();
  }

  private onEvent(event: RelicEvent): void {
    const { relic } = event;
    const def = relicDefs[relic.kind];
    const { army, fx, actions } = this.deps;
    const at = gridToWorld(relic.pos.col, relic.pos.row);
    switch (event.type) {
      case 'spawned': {
        this.views.set(relic.id, new RelicView(this.deps.scene, relic.kind, at.x, at.y));
        fx.sparkle(at.x, at.y - 24, 0xf6c445, 1.2);
        actions.relicNews(`${def.icon} Apareció ${def.name}: llevalo a tu base con una tropa a pie`, 'spawned');
        break;
      }
      case 'picked': {
        this.views.get(relic.id)?.setCarried(true);
        this.hunters.delete(relic.id);
        army.buffUnits([event.carrierId], 'speed', relicRules.carrySpeed, 600, carrySource);
        army.issue([event.carrierId], 'returnBase', null, null, event.team);
        fx.sparkle(at.x, at.y - 40, this.deps.teamColors[event.team], 0.9);
        if (event.team === 'player') actions.relicNews(`${def.icon} Tenés ${def.name}: vuelve a tu base, cuidalo en el camino`, 'mine');
        else if (this.isFoe(event.team)) actions.relicNews(`${def.icon} ${this.who(event.team)} levantó ${def.name}: cortale el paso`, 'theirs');
        else actions.relicNews(`${def.icon} Tu aliado levantó ${def.name}: cubrilo hasta su base`, 'mine');
        break;
      }
      case 'dropped': {
        this.views.get(relic.id)?.setCarried(false);
        fx.puff(at.x, at.y, 0xe8e2d4, 0.7);
        if (event.team === 'player') actions.relicNews(`${def.icon} Se cayó ${def.name}: mandá a alguien a buscarlo`, 'theirs');
        break;
      }
      case 'delivered': {
        const view = this.views.get(relic.id);
        this.views.delete(relic.id);
        view?.deliver();
        this.reward(event.team, relic);
        break;
      }
    }
  }

  private reward(team: Team, relic: Relic): void {
    const def = relicDefs[relic.kind];
    const { army, fx, actions, grant, teamColors } = this.deps;
    this.delivered[team] += 1;
    grant(team, def.influence);
    if (def.healPct) army.healTeam(team, def.healPct);
    if (def.production) this.boosts[team] = { mult: def.production.mult, until: this.deps.now() + def.production.seconds };
    if (def.dmg) army.buffTeam(team, 'dmg', def.dmg.mult, def.dmg.seconds, `relic:${relic.kind}`);
    const home = gridToWorld(this.homes[team].col, this.homes[team].row);
    fx.burst(home.x, home.y - 30, [0xf6c445, 0xffffff, teamColors[team]], 18, 'softDot');
    fx.floatingText(home.x, home.y - 110, `${def.icon} +${def.influence}`, this.isFoe(team) ? '#ff9a8a' : '#ffe7a3');
    if (team === 'player') actions.relicNews(`${def.icon} ¡${def.name} en tu base! ${def.reward}`, 'mine');
    else if (this.isFoe(team)) actions.relicNews(`${def.icon} ${this.who(team)} entregó ${def.name}`, 'theirs');
    else actions.relicNews(`${def.icon} Tu aliado entregó ${def.name}`, 'mine');
    if (relic.carrierId) army.clearBuff(relic.carrierId, carrySource);
  }

  private isFoe(team: Team): boolean {
    return this.deps.alliances.hostile('player', team);
  }

  /** "El rival" en el mano a mano; con más bandos, el nombre de la facción. */
  private who(team: Team): string {
    return this.deps.alliances.rivals.length > 1 ? (this.deps.names?.(team) ?? 'Un rival') : 'El rival';
  }

  /** La IA manda a su tropa a pie más cercana a cada recolectable tirado (una por recolectable). */
  private hunt(): void {
    const { army } = this.deps;
    const busy = new Set(this.hunters.values());
    for (const relic of this.field.relics) {
      if (relic.carrierId) continue;
      const current = this.hunters.get(relic.id);
      const alive = current ? army.simUnit(current) : undefined;
      if (alive && alive.hp > 0 && !this.field.carriedBy(alive.id)) {
        army.issue([alive.id], 'move', relic.pos, null, alive.team);
        continue;
      }
      const candidates = army
        .simUnits()
        .filter((unit) => unit.team !== 'player' && !unit.isStatic && unit.hp > 0 && canCarry(unit.role) && !busy.has(unit.id) && !this.field.carriedBy(unit.id));
      let best: (typeof candidates)[number] | null = null;
      for (const unit of candidates) {
        const d = distance(unit.pos, relic.pos);
        if (d <= huntReach && (!best || d < distance(best.pos, relic.pos))) best = unit;
      }
      if (!best) continue;
      this.hunters.set(relic.id, best.id);
      busy.add(best.id);
      army.issue([best.id], 'move', relic.pos, null, best.team);
    }
  }
}

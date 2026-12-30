import type Phaser from 'phaser';
import type { GameActions } from '../core/actions';
import type { EventBus, GameEvents } from '../core/events';
import { emptyStats, isPlaying, type GameState, type MatchStats, type Team } from '../core/gameState';
import { perTeam } from '../core/teams';
import { setBlocked } from '../core/pathfinding';
import type { Store } from '../core/store';
import { getFaction, type FactionDef } from '../factions';
import { hexToNumber } from '../factions/types';
import type { MapLayout } from '../maps/layout';
import type { GridPoint, MapDef } from '../maps/types';
import { formationSlots, resolveAnchor } from '../story/missionAnchors';
import { MissionRunner, type LossReason, type MissionOutput, type MissionWorld } from '../story/missionRunner';
import {
  defaultHoldRadius,
  defaultReachRadius,
  squadSize,
  type MissionAnchor,
  type MissionEvent,
  type MissionHazard,
  type MissionRecruit,
  type MissionScript,
  type MissionSquad,
  type MissionStructure,
  type SquadUnit,
  type StoryLine,
} from '../story/missionScript';
import { distance } from '../units/battleSim';
import { registerCustomUnit } from '../units/customUnits';
import type { Order } from '../units/orders';
import { troopDef, type TroopKind } from '../units/troops';
import { makeUnit, type UnitDef } from '../units/types';
import type { Army, ArmyDeath } from '../world/army';
import { playHelicopterFinale } from '../world/helicopterFinale';
import { playPartyFinale } from '../world/partyFinale';
import { gridToWorld } from '../world/isoMath';
import { MissionMarker } from '../world/missionMarker';
import { heroLooks } from '../world/pixel/heroLooks';
import { textureKeys } from '../world/textureFactory';
import type { WorldFx } from '../world/worldFx';
import { AbilityRuntime } from './abilityRuntime';
import type { Director } from './director';
import { MissionCures } from './missionCures';
import { MissionHazards } from './missionHazards';
import { MissionRecruits } from './missionRecruits';
import { MissionRubble } from './missionRubble';
import { MissionWatch } from './missionWatch';
import { MissionCuts } from './missionCuts';
import { MissionCrowds } from './missionCrowds';
import { MissionSideGoals } from './missionSideGoals';
import type { PlacementWorld } from './placement';

export interface MissionDirectorDeps {
  scene: Phaser.Scene;
  army: Army;
  layout: MapLayout;
  map: MapDef;
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  factions: Record<Team, FactionDef>;
  teamColors: Record<Team, number>;
  fx: WorldFx;
  script: MissionScript;
  focus(team: Team): GridPoint;
  /** Lleva la cámara a un punto del mundo (cierres y avisos). */
  panTo(x: number, y: number): void;
}

const snapshotEvery = 0.15;
/** Las tropas que entran a mitad de misión no salen todas en el mismo cuadro: llegan de a una. */
const spawnStaggerMs = 110;
const lossLines: Record<LossReason, string> = {
  wiped: 'Cayó toda tu columna',
  escort: 'Ya no llegan suficientes de los que escoltabas',
  time: 'Se acabó el tiempo',
  prices: 'Los precios se fueron a las nubes',
  alarm: 'Te descubrieron demasiadas veces',
};

/** Cada remarcada: los rivales pegan más y la tropa propia, con la panza vacía, camina más lento. */
const priceDmgPerRise = 0.07;
const priceSlowPerRise = 0.035;
const priceSlowFloor = 0.78;

/** Ids de las fichas de tropas con nombre: un personaje por facción y nombre. */
/** A story hero shows its home faction first, so the player sees where it belongs. */
const heroPassive = (unit: SquadUnit, passive: string): string =>
  unit.hero ? `${getFaction(heroLooks[unit.hero].faction).name}: ${passive}` : passive;

const customId = (factionId: string, name: string): string =>
  `mision-${factionId}-${name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')}`;

/**
 * Reglas de una misión por objetivos (GDD §7): pone en escena las tropas del guion, avanza los
 * pasos, suma reclutas, maneja gases, colectivos, hidrantes y cacerolas, marca a dónde ir y
 * cierra con victoria o derrota. No hay bases, producción ni tienda: se juega con lo que hay.
 */
export class MissionDirector implements Director {
  private readonly runner: MissionRunner;
  private readonly abilities: AbilityRuntime;
  private readonly hazards: MissionHazards;
  private readonly cures: MissionCures;
  private readonly rubble: MissionRubble;
  private readonly watch: MissionWatch;
  private readonly cuts: MissionCuts;
  private readonly crowds: MissionCrowds;
  private readonly sideGoals: MissionSideGoals;
  private spotted = 0;
  /** Tropa propia en el mapa (para que el hospital devuelva a la que cae) y las que esperan volver. */
  private readonly roster = new Map<string, Pick<MissionSquad, 'troops' | 'unit' | 'gear'>>();
  private readonly fallen: Array<Pick<MissionSquad, 'troops' | 'unit' | 'gear'>> = [];
  private readonly recruits: MissionRecruits;
  private readonly tagOf = new Map<string, string>();
  private readonly spawnedByTag = new Map<string, number>();
  /** Llegadas por etiqueta y lugar ("tractores@12.5,8.5"): cada paso de escolta cuenta las suyas. */
  private readonly arrivedByTag = new Map<string, number>();
  /** Quién ya contó como llegado a cada lugar (para no contarlo dos veces si se queda). */
  private readonly arrivedUnits = new Set<string>();
  private readonly structureCells = new Map<string, GridPoint>();
  private readonly stats: MatchStats = emptyStats();
  /** Tropas que bajaron como refuerzo propio (suman a "Se sumaron"). */
  private reinforcements = 0;
  private readonly fielded: Record<Team, number> = perTeam(() => 0);
  private markers: MissionMarker[] = [];
  private markerAt: GridPoint[] = [];
  private elapsed = 0;
  private sinceSnapshot = 0;
  private finale: (() => void) | null = null;
  private unsubs: Array<() => void> = [];

  constructor(private readonly deps: MissionDirectorDeps) {
    const { script, store, factions, army, fx, layout, teamColors, scene } = deps;
    this.runner = new MissionRunner(script);
    store.setState({ level: script.level, influence: 0 });
    this.abilities = new AbilityRuntime({
      scene,
      army,
      fx,
      layout,
      teamColors,
      accents: perTeam((team) => hexToNumber(factions[team].palette.accent)),
      foeOf: (team) => (team === 'player' ? 'enemy' : 'player'),
      now: () => this.elapsed,
      focus: (team) => deps.focus(team),
      structures: () => [],
      grant: () => undefined,
      take: () => 0,
      announce: (text, tone) => deps.actions.alert(text, tone),
    });
    const reducedMotion = (): boolean => store.getState().preferences.reducedMotion;
    this.hazards = new MissionHazards({
      scene,
      army,
      nav: layout.nav,
      fx,
      reducedMotion,
      resolve: (at) => this.anchor(at),
      feel: () => deps.actions.feel('alert'),
    });
    this.recruits = new MissionRecruits({
      scene,
      factionId: factions.player.id,
      reducedMotion,
      resolve: (at) => this.anchor(at),
      slots: (center, count) => formationSlots(layout.nav, center, count),
      mine: () => army.simUnits().filter((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0),
      join: (post, at) => this.join(post, at),
    });
    this.cures = new MissionCures({
      scene,
      army,
      nav: layout.nav,
      fx,
      reducedMotion,
      resolve: (at) => this.anchor(at),
      feel: (kind) => deps.actions.feel(kind),
      fallen: () => this.fallen.length,
      revive: (at) => this.revive(at),
      onUsed: () => (this.stats.specials += 1),
    });
    this.rubble = new MissionRubble({ scene, army, nav: layout.nav, fx, reducedMotion, resolve: (at) => this.anchor(at), feel: (kind) => deps.actions.feel(kind) });
    this.watch = new MissionWatch({
      scene,
      army,
      fx,
      reducedMotion,
      nav: layout.nav,
      resolve: (at) => this.anchor(at),
      feel: (kind) => deps.actions.feel(kind),
      onPass: (seconds) => {
        this.runner.disguise(seconds);
        this.stats.specials += 1;
        deps.actions.alert(`Credencial de amigo: ${seconds} s sin que te vean`, 'good');
      },
    });
    this.cuts = new MissionCuts({ scene, army, fx, reducedMotion, resolve: (at) => this.anchor(at), feel: (kind) => deps.actions.feel(kind), alert: (text, tone) => deps.actions.alert(text, tone) });
    this.crowds = new MissionCrowds({ scene, army, nav: layout.nav, fx, reducedMotion, resolve: (at) => this.anchor(at), feel: (kind) => deps.actions.feel(kind), alert: (text, tone) => deps.actions.alert(text, tone) });
    this.sideGoals = new MissionSideGoals(script.sideGoals ?? [], {
      scene,
      fx,
      reducedMotion,
      resolve: (at) => this.anchor(at),
      run: (event) => this.run(event),
      say: (lines) => this.say(lines),
      alert: (text, tone) => deps.actions.alert(text, tone),
      feel: (kind) => deps.actions.feel(kind),
    });
    if (script.cuts?.offices?.length) this.cuts.setOffices(script.cuts.offices, script.cuts.officeRadius ?? defaultHoldRadius);
    script.hazards?.forEach((hazard) => this.addHazard(hazard, false));
    script.structures?.forEach((structure) => this.placeStructure(structure));
    script.player.forEach((squad) => this.placeSquad('player', squad, false));
    script.enemy.forEach((squad) => this.placeSquad('enemy', squad, false));
    script.recruits?.forEach((recruit) => this.recruits.add(recruit));
    this.unsubs.push(deps.events.on('abilityCast', ({ abilityId }) => this.abilities.cast('player', abilityId)));
    this.handle(this.runner.start());
    this.pushSnapshot();
  }

  destroy(): void {
    this.unsubs.forEach((unsub) => unsub());
    this.unsubs = [];
    this.clearMarkers();
    this.hazards.destroy();
    this.cures.destroy();
    this.rubble.destroy();
    this.watch.destroy();
    this.crowds.destroy();
    this.sideGoals.destroy();
    this.recruits.destroy();
    this.finale?.();
    this.finale = null;
  }

  /** Dónde arranca la cámara: la primera escuadra propia. */
  get startFocus(): GridPoint {
    const first = this.deps.script.player[0];
    return first ? this.anchor(first.at) : this.deps.layout.rally.player;
  }

  update(deltaMs: number): void {
    if (!isPlaying(this.deps.store.getState())) return;
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.elapsed += dt;
    this.hazards.update(dt);
    this.cures.update(dt);
    this.rubble.update(dt);
    this.crowds.update(dt);
    this.spotted = this.watch.update(dt, this.runner.disguised);
    if (this.finale) return;
    this.recruits.update();
    const world = this.world();
    this.sideGoals.update(dt, this.runner.stepIndex, world, this.stats.losses);
    this.handle(this.runner.step(dt, world));
    this.sinceSnapshot += dt;
    if (this.sinceSnapshot >= snapshotEvery) {
      this.sinceSnapshot = 0;
      this.pushSnapshot();
    }
  }

  onDeath({ id, team, structure, killerTeam, temporary }: ArmyDeath): void {
    if (structure) this.abilities.onStructureGone(id);
    this.freeStructureCell(id);
    if (!isPlaying(this.deps.store.getState()) || temporary) return;
    if (structure) {
      if (team === 'enemy') this.stats.destroyed += 1;
      return;
    }
    if (team === 'player' && killerTeam) this.stats.losses += 1;
    const fell = this.roster.get(id);
    if (fell) {
      this.roster.delete(id);
      this.fallen.push(fell);
    }
    if (team === 'enemy' && killerTeam === 'player') {
      this.stats.kills += 1;
      this.runner.addKill();
    }
  }

  placementWorld(team: Team): PlacementWorld {
    return { nav: this.deps.layout.nav, team, base: this.deps.layout.rally[team], structures: [], left: 0, keepClear: [] };
  }

  /** El rombo del minimapa marca las changas abiertas. */
  relicMarks(): Array<{ pos: GridPoint; carried: boolean }> {
    return this.sideGoals.marks().map((pos) => ({ pos, carried: false }));
  }

  relicStats(): { onMap: number; carried: number; delivered: Record<Team, number> } {
    return { onMap: 0, carried: 0, delivered: perTeam(() => 0) };
  }

  debugRelic(): boolean {
    return false;
  }

  baseIdOf(): string {
    return '';
  }

  forceEnd(phase: 'won' | 'lost'): void {
    this.pushSnapshot();
    this.deps.actions.endMatch(phase, 'objective');
  }

  /** La vista giró: marcas, nubes, colectivos y reclutas vuelven a su casilla. */
  relayout(): void {
    this.markers.forEach((marker) => marker.relayout());
    this.hazards.relayout();
    this.cures.relayout();
    this.rubble.relayout();
    this.watch.relayout();
    this.cuts.relayout();
    this.crowds.relayout();
    this.sideGoals.relayout();
    this.recruits.relayout();
  }

  // ── Guion ──────────────────────────────────────────────────────────

  private handle(outputs: MissionOutput[]): void {
    const steps = this.deps.script.steps;
    for (const output of outputs) {
      if (output.type === 'stepStarted') {
        this.run(steps[output.index].onStart);
        this.placeMarkers();
      } else if (output.type === 'wave') {
        this.run(steps[output.index].waves?.[output.wave]?.event);
      } else if (output.type === 'reinforce') {
        const event = steps[output.index].reinforce?.event;
        event?.squads?.forEach((squad) => squad.team === 'player' && (this.reinforcements += squadSize(squad)));
        this.run(event);
      } else if (output.type === 'clear') {
        this.deps.actions.alert('¡Despejado! El reloj corre más rápido', 'good');
        this.deps.actions.feel('capture');
      } else if (output.type === 'collected') {
        this.collected(output.place);
      } else if (output.type === 'priceUp') {
        this.priceUp(output.level, output.value);
      } else if (output.type === 'alarm') {
        this.alarm(output.trips);
      } else if (output.type === 'cut') {
        this.cuts.cut(output.kind, this.runner.cutBonus);
      } else if (output.type === 'restore') {
        this.cuts.restore(output.kind, output.office, this.runner.cutBonus);
      } else if (output.type === 'stepDone') {
        this.celebrate();
        this.run(steps[output.index].onDone);
      } else if (output.type === 'won') {
        this.win();
      } else {
        this.deps.actions.alert(lossLines[output.reason], 'bad');
        this.forceEnd('lost');
      }
    }
  }

  private run(event: MissionEvent | undefined): void {
    if (!event) return;
    if (event.say?.length) this.say(event.say);
    if (event.alert) this.deps.actions.alert(event.alert, 'good');
    if (event.freezePrices !== undefined) this.runner.freezePrices(event.freezePrices);
    if (event.clear?.length) {
      this.hazards.clear(event.clear);
      this.cures.clear(event.clear);
      this.rubble.clear(event.clear);
      this.watch.clear(event.clear);
    }
    event.open?.forEach((tag) => this.open(tag));
    event.cut?.forEach((kind) => this.handle(this.runner.cutNow(kind)));
    event.hazards?.forEach((hazard) => this.addHazard(hazard, true));
    event.structures?.forEach((structure) => this.placeStructure(structure));
    // Si el guion ya avisa con su propio cartel, no se pisa con el aviso genérico.
    event.squads?.forEach((squad) => this.placeSquad(squad.team, squad, true, !event.alert));
    event.recruits?.forEach((recruit) => this.recruits.add(recruit));
  }

  /** Diálogo en la burbuja; lo del arranque espera a que el HUD esté montado. */
  private say(lines: StoryLine[]): void {
    if (this.elapsed >= 1) {
      this.deps.events.emit('storyLines', { lines });
      return;
    }
    this.deps.scene.time.delayedCall(1300, () => this.deps.events.emit('storyLines', { lines }));
  }

  /** Ganó: con cierre fijo se cuenta la escena; sin cierre, pantalla final directo. */
  private win(): void {
    this.sideGoals.finish(this.stats.losses);
    if (this.deps.script.finale === 'party') {
      this.party();
      return;
    }
    if (this.deps.script.finale !== 'helicopter') {
      this.forceEnd('won');
      return;
    }
    // La policía se repliega y la plaza queda para la gente.
    const { army, fx } = this.deps;
    army.simUnits()
      .filter((unit) => unit.team === 'enemy' && !unit.isStatic && unit.hp > 0)
      .forEach((unit, i) => {
        const p = gridToWorld(unit.pos.col, unit.pos.row);
        this.deps.scene.time.delayedCall(i * 60, () => {
          fx.puff(p.x, p.y, 0xc4bdae, 1);
          army.dismiss(unit.id);
        });
      });
    const casa = this.deps.layout.casaRosada;
    const roof = gridToWorld(casa.col + casa.w / 2, casa.row + casa.d / 2);
    this.finale = playHelicopterFinale({
      scene: this.deps.scene,
      fx,
      reducedMotion: this.deps.store.getState().preferences.reducedMotion,
      roof: { x: roof.x, y: roof.y - 70 },
      panTo: (x, y) => this.deps.panTo(x, y),
      beat: (moment) => {
        const lines = this.deps.script.finaleLines?.[moment];
        if (lines?.length) this.say(lines);
        this.deps.actions.feel(moment === 'gone' ? 'levelUp' : 'order');
      },
      done: () => this.forceEnd('won'),
    });
  }

  /** Vuelta olímpica: los personajes de la campaña salen a saludar donde está la tropa. */
  private party(): void {
    const { script, army } = this.deps;
    const mine = army.simUnits().filter((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0);
    const at = script.finaleAt
      ? this.anchor(script.finaleAt)
      : mine.length
        ? { col: mine.reduce((sum, unit) => sum + unit.pos.col, 0) / mine.length, row: mine.reduce((sum, unit) => sum + unit.pos.row, 0) / mine.length }
        : this.startFocus;
    const center = gridToWorld(at.col, at.row);
    this.finale = playPartyFinale({
      scene: this.deps.scene,
      fx: this.deps.fx,
      reducedMotion: this.deps.store.getState().preferences.reducedMotion,
      center: { x: center.x, y: center.y - 20 },
      heroes: script.finaleHeroes ?? [],
      panTo: (x, y) => this.deps.panTo(x, y),
      beat: (moment) => {
        const lines = script.finaleLines?.[moment];
        if (lines?.length) this.say(lines);
        this.deps.actions.feel(moment === 'cheer' ? 'levelUp' : 'order');
      },
      done: () => this.forceEnd('won'),
    });
  }

  /** Un lugar del paso "juntá": su marca se va con festejo y el cartel se congela un rato. */
  private collected(place: number): void {
    const spot = this.markerAt[place];
    this.markers[place]?.destroy();
    this.deps.actions.feel('capture');
    const freeze = this.deps.script.prices?.freezeOnCollect;
    if (freeze) this.deps.actions.alert(`¡Precios congelados ${freeze} s!`, 'good');
    if (!spot) return;
    const at = gridToWorld(spot.col, spot.row);
    this.deps.fx.shockwave(at.x, at.y, 0x9fe0ff);
    this.deps.fx.sparkle(at.x, at.y - 40, 0xbfefff, 1.2);
    this.deps.fx.floatingText(at.x, at.y - 70, '¡Listo!', '#bfefff');
  }

  /** Sonó la alarma: aviso fuerte, sacudón, los guardias salen a buscar y el guion manda gente. */
  private alarm(trips: number): void {
    const { actions, scene, store } = this.deps;
    const limit = this.deps.script.alarm?.tripsToLose;
    actions.alert(limit ? `¡Alarma! (${trips} de ${limit})` : '¡Alarma! Te vieron', 'bad');
    actions.feel('alert');
    if (!store.getState().preferences.reducedMotion) scene.cameras.main.shake(260, 0.006);
    this.watch.chase();
    this.run(this.deps.script.alarm?.onTrip);
  }

  /** La puerta se abre: la estructura se va sin pelea y libera la casilla. */
  private open(tag: string): void {
    for (const [id, owner] of this.tagOf) {
      if (owner !== tag) continue;
      this.tagOf.delete(id);
      this.freeStructureCell(id);
      this.deps.army.dismiss(id);
    }
  }

  /** El cartel remarcó: rivales más fuertes, tropa propia más lenta, y todos se enteran. */
  private priceUp(level: number, value: number): void {
    const { army, actions } = this.deps;
    army.setTeamBonus('enemy', { dmg: 1 + priceDmgPerRise * level, taken: 1, speed: 1 });
    army.setTeamBonus('player', { dmg: 1, taken: 1, speed: Math.max(priceSlowFloor, 1 - priceSlowPerRise * level) });
    actions.alert(`¡Remarcaron! A ${value.toLocaleString('es-AR')}`, 'bad');
    actions.feel('alert');
  }

  private celebrate(): void {
    const spot = this.markerAt[0];
    this.clearMarkers();
    this.deps.actions.feel('capture');
    if (!spot) return;
    const at = gridToWorld(spot.col, spot.row);
    this.deps.fx.shockwave(at.x, at.y, 0xffd23f);
    this.deps.fx.burst(at.x, at.y - 30, [0xffd23f, 0xffffff, this.deps.teamColors.player], 16);
    this.deps.fx.sparkle(at.x, at.y - 40, 0xffe7a3, 1.4);
  }

  /** Los pasos que piden ir a un lugar lo marcan en el mapa (uno o varios). */
  private placeMarkers(): void {
    const objective = this.runner.current?.objective;
    if (!objective || !('at' in objective)) return;
    const places = Array.isArray(objective.at) ? objective.at : [objective.at];
    const radius = objective.radius ?? (objective.kind === 'hold' || objective.kind === 'holdAll' ? defaultHoldRadius : defaultReachRadius);
    const reducedMotion = this.deps.store.getState().preferences.reducedMotion;
    this.markerAt = places.map((at) => this.anchor(at));
    this.markers = this.markerAt.map((at) => new MissionMarker(this.deps.scene, at, radius, reducedMotion));
  }

  private clearMarkers(): void {
    this.markers.forEach((marker) => marker.destroy());
    this.markers = [];
    this.markerAt = [];
  }

  // ── Puesta en escena ───────────────────────────────────────────────

  private anchor(at: MissionAnchor): GridPoint {
    return resolveAnchor(at, this.deps.map, this.deps.layout);
  }

  private count(tag: string | undefined, ids: string[]): void {
    if (!tag) return;
    ids.forEach((id) => this.tagOf.set(id, tag));
    this.spawnedByTag.set(tag, (this.spawnedByTag.get(tag) ?? 0) + ids.length);
  }

  private orderFor(stance: MissionSquad['stance'], at: GridPoint): Order {
    if (stance === 'hold') return { kind: 'defend', anchor: at };
    if (stance === 'guard') return { kind: 'guard', anchor: at };
    return { kind: 'idle', anchor: at };
  }

  /** Ficha de una tropa con nombre: arranca de la tropa de la facción y cambia lo que el guion pide. */
  private customDef(team: Team, kind: TroopKind, unit: SquadUnit): UnitDef {
    const faction = this.deps.factions[team];
    const base = troopDef(faction, kind);
    const def: UnitDef = {
      ...base,
      id: customId(faction.id, unit.name),
      name: unit.name,
      passive: heroPassive(unit, unit.passive ?? (unit.support === 'heal' ? 'No pelea: cura de a poco a los de al lado' : unit.support ? 'No pelea: da velocidad y ganas a los de al lado' : base.passive)),
      hp: unit.hp ?? base.hp,
      dmg: unit.support ? 0 : unit.dmg ?? base.dmg,
      speed: unit.speed ?? base.speed,
    };
    registerCustomUnit({ unit: def, factionId: faction.id, kind, art: unit.art, hero: unit.hero });
    return def;
  }

  /** Pone una escuadra; las que entran a mitad de misión aparecen de a una con su efecto. */
  private placeSquad(team: Team, squad: MissionSquad, entrance: boolean, announce = true): string[] {
    const { army, fx, teamColors, layout, scene } = this.deps;
    const center = this.anchor(squad.at);
    const kinds = squad.troops.flatMap((troop) => Array.from({ length: troop.count }, () => troop.kind));
    const slots = formationSlots(layout.nav, center, kinds.length);
    const ids: string[] = [];
    kinds.forEach((kind, i) => {
      const custom = squad.unit ? this.customDef(team, kind, squad.unit) : undefined;
      const view = army.spawn(team, kind, slots[i], this.orderFor(squad.stance, slots[i]), squad.elite ?? 1, custom);
      ids.push(view.unitId);
      if (team === 'player') this.roster.set(view.unitId, { troops: [{ kind, count: 1 }], unit: squad.unit, gear: squad.gear });
      if (squad.unit?.support) this.hazards.addSupporter(view.unitId, squad.unit.support === 'heal' ? 'heal' : 'cheer');
      if (squad.gear === 'hydrant') this.hazards.addHydrant(view.unitId);
      if (squad.gear === 'labeler' || squad.gear === 'retainer') this.hazards.addZapper(view.unitId, squad.gear);
      if (squad.gear === 'tractor') this.hazards.addTractor(view.unitId);
      if (squad.watch) this.watch.addGuard(view.unitId);
      if (squad.elite && squad.elite > 1 && !entrance) view.markElite();
      if (!entrance) return;
      view.setVisible(false);
      scene.time.delayedCall(i * spawnStaggerMs, () => {
        if (!view.active) return;
        view.setVisible(true);
        view.popIn();
        fx.puff(view.x, view.y, 0xe8e2d4, 0.7);
        if (i === 0) fx.sparkle(view.x, view.y - 24, teamColors[team], 1);
      });
    });
    this.fielded[team] += ids.length;
    this.count(squad.tag, ids);
    const to = squad.to ? this.anchor(squad.to) : null;
    if (to && squad.stance === 'advance') army.issue(ids, 'attack', to, null, team);
    else if (to && squad.stance === 'patrol') army.issue(ids, 'patrol', to, null, team);
    else if (to && team === 'player') army.issue(ids, 'move', to, null, team);
    if (announce && entrance && team === 'enemy' && squad.stance === 'advance') this.deps.actions.alert('¡Viene la policía!', 'bad');
    return ids;
  }

  /** `live`: llega durante la misión (un montón de escombro cae como pedrada en vez de estar). */
  private addHazard(hazard: MissionHazard, live: boolean): void {
    if (hazard.kind === 'cure') this.cures.add(hazard);
    else if (hazard.kind === 'rubble') this.rubble.add(hazard, live);
    else if (hazard.kind === 'pass') this.watch.addPass(hazard);
    else if (hazard.kind === 'crowd') this.crowds.add(hazard, live);
    else this.hazards.add(hazard);
  }

  /** El hospital devuelve a la primera que cayó, en la puerta y con su efecto. */
  private revive(at: GridPoint): void {
    const back = this.fallen.shift();
    if (!back) return;
    const { cols, rows } = this.deps.map;
    this.placeSquad('player', { at: { u: at.col / cols, v: at.row / rows }, ...back }, true, false);
  }

  /** Se sumó gente: entran como tropa propia donde estaban, con su saludo. */
  private join(post: MissionRecruit, at: GridPoint): void {
    const ids = this.placeSquad('player', { at: { u: at.col / this.deps.map.cols, v: at.row / this.deps.map.rows }, troops: post.troops, tag: post.tag, unit: post.unit }, true);
    if (post.say?.length) this.say(post.say);
    const p = gridToWorld(at.col, at.row);
    this.deps.fx.floatingText(p.x, p.y - 60, `+${ids.length}`, '#b6ffbf');
    this.deps.fx.shockwave(p.x, p.y, 0x7dff8a);
    this.deps.actions.feel('select');
  }

  private placeStructure(spec: MissionStructure): void {
    const { army, layout, fx, factions } = this.deps;
    const cell = this.anchor(spec.at);
    const footprint = { col: Math.floor(cell.col), row: Math.floor(cell.row), w: 1, d: 1 };
    const art = spec.art ?? 'barricade';
    const textureKey =
      art === 'barricade' ? textureKeys.barricade : typeof art === 'object' ? textureKeys.prop(art.prop) : textureKeys.building(factions[spec.team].buildings[art].id);
    const def = makeUnit('structure', `mision-${spec.tag ?? 'obra'}`, spec.name, 'Corta el paso', { hp: spec.hp, dmg: 0, range: 0 });
    registerCustomUnit({ unit: def, factionId: factions[spec.team].id, kind: 'melee' });
    const view = army.addStructure({ team: spec.team, def, footprint, textureKey, progress: 1, tag: spec.tag ?? 'mision' });
    setBlocked(layout.nav, footprint.col, footprint.row, true);
    this.structureCells.set(view.unitId, { col: footprint.col, row: footprint.row });
    fx.puff(view.x, view.y, 0xd8c8a8, 1.2);
    this.count(spec.tag, [view.unitId]);
  }

  private freeStructureCell(id: string): void {
    const cell = this.structureCells.get(id);
    if (!cell) return;
    this.structureCells.delete(id);
    setBlocked(this.deps.layout.nav, cell.col, cell.row, false);
  }

  // ── Lectura del mundo ──────────────────────────────────────────────

  private alive(team: Team): number {
    return this.deps.army.simUnits().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0 && !this.deps.army.isTemporary(unit.id)).length;
  }

  /**
   * Los de la escolta que llegan quedan contados. En la última escolta de esa etiqueta se suman
   * al festejo (salen del mapa); si la escolta sigue en un paso siguiente, se quedan para seguir.
   */
  private arrive(tag: string, at: MissionAnchor, radius: number): number {
    const center = this.anchor(at);
    const key = arrivalKey(tag, center);
    const stays = this.runner.escortContinues(tag);
    const { army, fx } = this.deps;
    for (const unit of army.simUnits()) {
      if (unit.hp <= 0 || this.tagOf.get(unit.id) !== tag || distance(unit.pos, center) > radius || this.arrivedUnits.has(`${key}#${unit.id}`)) continue;
      this.arrivedUnits.add(`${key}#${unit.id}`);
      this.arrivedByTag.set(key, (this.arrivedByTag.get(key) ?? 0) + 1);
      const p = gridToWorld(unit.pos.col, unit.pos.row);
      fx.sparkle(p.x, p.y - 30, 0xffd23f, 1);
      fx.floatingText(p.x, p.y - 50, '¡Llegó!', '#ffd23f');
      this.deps.actions.feel('confirm');
      if (stays) continue;
      this.tagOf.delete(unit.id);
      army.dismiss(unit.id);
    }
    return this.arrivedByTag.get(key) ?? 0;
  }

  private world(): MissionWorld {
    const units = this.deps.army.simUnits().filter((unit) => unit.hp > 0);
    const tagged = (tag: string): number => units.filter((unit) => this.tagOf.get(unit.id) === tag).length;
    return {
      playerAlive: this.alive('player'),
      presence: (at, radius) => {
        const center = this.anchor(at);
        const presence = perTeam(() => 0);
        for (const unit of units) if (!unit.isStatic && distance(unit.pos, center) <= radius) presence[unit.team] += 1;
        return presence;
      },
      tagAlive: tagged,
      tagSpawned: (tag) => this.spawnedByTag.get(tag) ?? 0,
      tagArrived: (tag, at, radius) => this.arrive(tag, at, radius),
      joined: (tag) => this.recruits.joined(tag),
      spotted: this.spotted,
      cheered: this.crowds.cheered,
      crowdsClosed: this.crowds.closed,
      enemyAlive: this.alive('enemy'),
      enemyIncoming: units.filter((unit) => unit.team === 'enemy' && !unit.isStatic && (unit.order.kind === 'attack' || unit.order.kind === 'move') && unit.activity !== 'idle').length,
    };
  }

  private pushSnapshot(): void {
    const { store } = this.deps;
    const state = store.getState();
    const world = this.world();
    const mission = this.runner.snapshot(world);
    const objective = this.runner.current?.objective;
    const holding = objective?.kind === 'hold' || objective?.kind === 'holdAll';
    const progress = holding ? mission?.progress ?? 0 : 0;
    const force = (team: Team): number => (this.fielded[team] ? this.alive(team) / this.fielded[team] : 0);
    this.markers.forEach((marker) => marker.setProgress(progress));
    if (mission?.cuts) this.cuts.update(mission.cuts.offices);
    store.setState({
      mission,
      sideGoals: this.sideGoals.snapshot(),
      population: world.playerAlive,
      match: {
        ...state.match,
        elapsed: this.elapsed,
        objective: { holder: progress > 0 ? 'player' : null, ratio: progress },
        bases: { player: Math.min(1, force('player')), enemy: Math.min(1, force('enemy')) },
        stats: { ...this.stats, produced: this.recruits.joined() + this.reinforcements },
      },
    });
  }
}

/** Clave de llegadas de una escolta a un lugar. */
function arrivalKey(tag: string, center: GridPoint): string {
  return `${tag}@${center.col.toFixed(2)},${center.row.toFixed(2)}`;
}

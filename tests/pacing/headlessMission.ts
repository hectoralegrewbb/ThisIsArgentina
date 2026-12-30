import type { Team } from '../../src/core/gameState';
import { setBlocked } from '../../src/core/pathfinding';
import { getFaction, type FactionDef } from '../../src/factions';
import { getMap } from '../../src/maps';
import { buildLayout, type MapLayout } from '../../src/maps/layout';
import type { GridPoint, MapDef } from '../../src/maps/types';
import type { ChapterDef } from '../../src/story/chapters';
import { formationSlots, resolveAnchor } from '../../src/story/missionAnchors';
import { MissionRunner, type LossReason, type MissionOutput, type MissionWorld } from '../../src/story/missionRunner';
import { defaultRecruitRadius, type MissionAnchor, type MissionEvent, type MissionRecruit, type MissionScript, type MissionSquad, type MissionStructure, type SquadUnit } from '../../src/story/missionScript';
import { SideGoalBook } from '../../src/story/sideGoals';
import { BattleSim, distance, type SimUnit } from '../../src/units/battleSim';
import type { Order } from '../../src/units/orders';
import { troopDef, type TroopKind } from '../../src/units/troops';
import { makeUnit, type UnitDef } from '../../src/units/types';
import { HeadlessHazards } from './headlessHazards';

/**
 * Una misión del modo historia sin Phaser: el mismo `MissionRunner` y el mismo `BattleSim` que
 * el juego, con la puesta en escena de `MissionDirector` copiada sin dibujos. Sirve para medir el
 * ritmo de cada misión con un jugador simulado (ver `missionBot.ts`).
 */
export type BeatKind = 'stepStarted' | 'stepDone' | 'wave' | 'reinforce' | 'collected' | 'priceUp' | 'alarm' | 'cut' | 'restore' | 'joined' | 'cheered' | 'clear';

export interface MissionLog {
  /** Momentos en que pasa algo nuevo (paso, oleada, refuerzo, recluta...). */
  beats: Array<{ time: number; kind: BeatKind; step: number }>;
  /** Segundos con pelea de la tropa propia (redondeados hacia abajo). */
  combat: Set<number>;
  /** Cuándo empezó cada paso. */
  stepStarts: number[];
  result: { outcome: 'won' | 'lost' | 'timeout'; reason?: LossReason; time: number } | null;
  kills: number;
  losses: number;
  /** Tropa propia que llegó a estar en el mapa. */
  fielded: number;
  /** Segundos que quedaban del límite al ganar (null sin límite). */
  timeLeft: number | null;
}

interface RecruitPost {
  spec: MissionRecruit;
  center: GridPoint;
}

type RosterEntry = Pick<MissionSquad, 'troops' | 'unit' | 'gear'>;

const priceDmgPerRise = 0.07;
const priceSlowPerRise = 0.035;
const priceSlowFloor = 0.78;

export class HeadlessMission {
  readonly sim: BattleSim;
  readonly map: MapDef;
  readonly layout: MapLayout;
  readonly runner: MissionRunner;
  readonly hazards: HeadlessHazards;
  readonly script: MissionScript;
  readonly log: MissionLog = { beats: [], combat: new Set(), stepStarts: [], result: null, kills: 0, losses: 0, fielded: 0, timeLeft: null };
  time = 0;
  private readonly factions: Record<'player' | 'enemy', FactionDef>;
  private counter = 0;
  private readonly tagOf = new Map<string, string>();
  private readonly spawnedByTag = new Map<string, number>();
  private readonly arrivedByTag = new Map<string, number>();
  private readonly arrivedUnits = new Set<string>();
  private readonly structureCells = new Map<string, GridPoint>();
  private readonly roster = new Map<string, RosterEntry>();
  private readonly fallen: RosterEntry[] = [];
  readonly posts: RecruitPost[] = [];
  private joinedTotal = 0;
  private readonly joinedByTag = new Map<string, number>();
  private lastSeen: GridPoint | null = null;
  private spotted = 0;
  private stepIndex = -1;
  /** Changas del guion armado (vacío si se juega el escrito). */
  readonly sideGoals: SideGoalBook;

  constructor(readonly chapter: ChapterDef, script?: MissionScript) {
    const mission = chapter.mission;
    if (!mission?.script) throw new Error(`${chapter.id} no tiene guion`);
    this.script = script ?? mission.script;
    this.sideGoals = new SideGoalBook(this.script.sideGoals ?? []);
    this.map = getMap(chapter.mapId);
    this.layout = buildLayout(this.map, false);
    this.factions = { player: getFaction(chapter.factionId), enemy: getFaction(mission.enemyFactionId) };
    this.sim = new BattleSim(this.layout.nav, {});
    this.runner = new MissionRunner(this.script);
    this.hazards = new HeadlessHazards(this.sim, this.layout.nav, {
      resolve: (at) => this.anchor(at),
      fallen: () => this.fallen.length,
      revive: (at) => this.revive(at),
      disguise: (seconds) => this.runner.disguise(seconds),
    });
    this.script.hazards?.forEach((hazard) => this.hazards.add(hazard, false));
    this.script.structures?.forEach((structure) => this.placeStructure(structure));
    this.script.player.forEach((squad) => this.placeSquad('player', squad));
    this.script.enemy.forEach((squad) => this.placeSquad('enemy', squad));
    this.script.recruits?.forEach((recruit) => this.addPost(recruit));
    this.handle(this.runner.start());
  }

  anchor(at: MissionAnchor): GridPoint {
    return resolveAnchor(at, this.map, this.layout);
  }

  get done(): boolean {
    return this.log.result !== null;
  }

  get step(): number {
    return this.stepIndex;
  }

  isEnemy(unit: SimUnit): boolean {
    return unit.team === 'enemy';
  }

  tagOfUnit(id: string): string | undefined {
    return this.tagOf.get(id);
  }

  /** Lugares de reclutas que todavía esperan. */
  openPosts(tag?: string): GridPoint[] {
    return this.posts.filter((post) => !tag || post.spec.tag === tag).map((post) => post.center);
  }

  fallenCount(): number {
    return this.fallen.length;
  }

  /** Avanza un cuadro (`dt` hasta 0,05 s, como el juego). */
  advance(dt: number): void {
    if (this.done) return;
    this.time += dt;
    const events = this.sim.step(dt);
    const second = Math.floor(this.time);
    for (const event of events) {
      if (event.type === 'attack') {
        const a = this.sim.get(event.attackerId);
        const b = this.sim.get(event.targetId);
        if (a?.team === 'player' || b?.team === 'player') this.log.combat.add(second);
      } else if (event.type === 'death') this.onDeath(event.unitId, event.team, event.structure, event.killer);
    }
    this.spotted = this.hazards.update(dt, this.runner.disguised);
    if (this.spotted) this.lastSeen = this.sim.all().find((unit) => unit.team === 'player' && unit.hp > 0 && !unit.isStatic)?.pos ?? this.lastSeen;
    const cheeredBefore = this.hazards.cheered;
    this.updatePosts();
    for (const { type, goal } of this.sideGoals.step(dt, this.stepIndex, this.world(), this.log.losses)) {
      if (type === 'staged') this.run(goal.stage);
      else if (type === 'done') this.run(goal.reward);
    }
    this.handle(this.runner.step(dt, this.world()));
    if (this.hazards.cheered > cheeredBefore) this.beat('cheered');
  }

  /** Corta la corrida (el bot no la pudo terminar a tiempo). */
  timeout(): void {
    if (!this.done) this.log.result = { outcome: 'timeout', time: this.time };
  }

  private beat(kind: BeatKind): void {
    this.log.beats.push({ time: this.time, kind, step: this.stepIndex });
  }

  private onDeath(id: string, team: Team, structure: boolean, killer: Team | null): void {
    this.freeStructureCell(id);
    if (structure) return;
    if (team === 'player' && killer) this.log.losses += 1;
    const fell = this.roster.get(id);
    if (fell) {
      this.roster.delete(id);
      this.fallen.push(fell);
    }
    if (team === 'enemy' && killer === 'player') {
      this.log.kills += 1;
      this.runner.addKill();
    }
  }

  private handle(outputs: MissionOutput[]): void {
    const steps = this.script.steps;
    for (const output of outputs) {
      if (output.type === 'stepStarted') {
        this.stepIndex = output.index;
        this.log.stepStarts.push(this.time);
        this.beat('stepStarted');
        this.run(steps[output.index].onStart);
      } else if (output.type === 'wave') {
        this.beat('wave');
        this.run(steps[output.index].waves?.[output.wave]?.event);
      } else if (output.type === 'reinforce') {
        this.beat('reinforce');
        this.run(steps[output.index].reinforce?.event);
      } else if (output.type === 'collected' || output.type === 'clear') this.beat(output.type);
      else if (output.type === 'priceUp') {
        this.beat('priceUp');
        this.sim.setTeamBonus('enemy', { dmg: 1 + priceDmgPerRise * output.level, taken: 1, speed: 1 });
        this.sim.setTeamBonus('player', { dmg: 1, taken: 1, speed: Math.max(priceSlowFloor, 1 - priceSlowPerRise * output.level) });
      } else if (output.type === 'alarm') {
        this.beat('alarm');
        const guards = this.hazards.guards();
        if (this.lastSeen && guards.length) this.sim.issue(guards, 'attack', this.lastSeen, null);
        this.run(this.script.alarm?.onTrip);
      } else if (output.type === 'cut' || output.type === 'restore') {
        this.beat(output.type);
        this.sim.setTeamBonus('player', this.runner.cutBonus);
      } else if (output.type === 'stepDone') {
        this.beat('stepDone');
        this.run(steps[output.index].onDone);
      } else if (output.type === 'won') {
        const limit = this.script.timeLimit;
        this.log.timeLeft = limit === undefined ? null : Math.max(0, limit - this.time);
        this.log.result = { outcome: 'won', time: this.time };
      } else this.log.result = { outcome: 'lost', reason: output.reason, time: this.time };
    }
  }

  private run(event: MissionEvent | undefined): void {
    if (!event) return;
    if (event.freezePrices !== undefined) this.runner.freezePrices(event.freezePrices);
    if (event.clear?.length) this.hazards.clear(event.clear);
    event.open?.forEach((tag) => this.open(tag));
    event.cut?.forEach((kind) => this.handle(this.runner.cutNow(kind)));
    event.hazards?.forEach((hazard) => this.hazards.add(hazard, true));
    event.structures?.forEach((structure) => this.placeStructure(structure));
    event.squads?.forEach((squad) => this.placeSquad(squad.team, squad));
    event.recruits?.forEach((recruit) => this.addPost(recruit));
  }

  private open(tag: string): void {
    for (const [id, owner] of [...this.tagOf]) {
      if (owner !== tag) continue;
      this.tagOf.delete(id);
      this.freeStructureCell(id);
      this.sim.removeUnit(id);
    }
  }

  private addPost(spec: MissionRecruit): void {
    this.posts.push({ spec, center: this.anchor(spec.at) });
  }

  private updatePosts(): void {
    if (!this.posts.length) return;
    const mine = this.mine();
    for (const post of [...this.posts]) {
      const reach = post.spec.radius ?? defaultRecruitRadius;
      if (!mine.some((unit) => distance(unit.pos, post.center) <= reach)) continue;
      this.posts.splice(this.posts.indexOf(post), 1);
      this.joinedTotal += 1;
      if (post.spec.tag) this.joinedByTag.set(post.spec.tag, (this.joinedByTag.get(post.spec.tag) ?? 0) + 1);
      this.beat('joined');
      this.placeSquad('player', { at: { u: post.center.col / this.map.cols, v: post.center.row / this.map.rows }, troops: post.spec.troops, tag: post.spec.tag, unit: post.spec.unit });
    }
  }

  private revive(at: GridPoint): void {
    const back = this.fallen.shift();
    if (back) this.placeSquad('player', { at: { u: at.col / this.map.cols, v: at.row / this.map.rows }, ...back });
  }

  mine(): SimUnit[] {
    return this.sim.all().filter((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0);
  }

  foes(): SimUnit[] {
    return this.sim.all().filter((unit) => unit.team === 'enemy' && unit.hp > 0);
  }

  private orderFor(stance: MissionSquad['stance'], at: GridPoint): Order {
    if (stance === 'hold') return { kind: 'defend', anchor: at };
    if (stance === 'guard') return { kind: 'guard', anchor: at };
    return { kind: 'idle', anchor: at };
  }

  private customDef(team: 'player' | 'enemy', kind: TroopKind, unit: SquadUnit): UnitDef {
    const base = troopDef(this.factions[team], kind);
    return { ...base, id: `mision-${this.factions[team].id}-${unit.name}`, name: unit.name, hp: unit.hp ?? base.hp, dmg: unit.support ? 0 : unit.dmg ?? base.dmg, speed: unit.speed ?? base.speed };
  }

  private placeSquad(team: Team, squad: MissionSquad): string[] {
    const side = team === 'player' ? 'player' : 'enemy';
    const center = this.anchor(squad.at);
    const kinds = squad.troops.flatMap((troop) => Array.from({ length: troop.count }, () => troop.kind));
    const slots = formationSlots(this.layout.nav, center, kinds.length);
    const elite = squad.elite ?? 1;
    const ids = kinds.map((kind, i) => {
      const base = squad.unit ? this.customDef(side, kind, squad.unit) : troopDef(this.factions[side], kind);
      const def = elite === 1 ? base : { ...base, hp: Math.round(base.hp * elite), dmg: Math.round(base.dmg * elite) };
      this.counter += 1;
      const id = `${team}-${this.counter}`;
      this.sim.addUnit({ id, team, def, pos: slots[i], order: this.orderFor(squad.stance, slots[i]) });
      if (team === 'player') {
        this.roster.set(id, { troops: [{ kind, count: 1 }], unit: squad.unit, gear: squad.gear });
        this.log.fielded += 1;
      }
      if (squad.unit?.support) this.hazards.addGear(id, squad.unit.support === 'heal' ? 'heal' : 'cheer');
      if (squad.gear) this.hazards.addGear(id, squad.gear);
      if (squad.watch) this.hazards.addGear(id, 'watch');
      return id;
    });
    if (squad.tag) {
      ids.forEach((id) => this.tagOf.set(id, squad.tag!));
      this.spawnedByTag.set(squad.tag, (this.spawnedByTag.get(squad.tag) ?? 0) + ids.length);
    }
    const to = squad.to ? this.anchor(squad.to) : null;
    if (to && squad.stance === 'advance') this.sim.issue(ids, 'attack', to, null);
    else if (to && squad.stance === 'patrol') this.sim.issue(ids, 'patrol', to, null);
    else if (to && team === 'player') this.sim.issue(ids, 'move', to, null);
    return ids;
  }

  private placeStructure(spec: MissionStructure): void {
    const cell = this.anchor(spec.at);
    const col = Math.floor(cell.col);
    const row = Math.floor(cell.row);
    const def = makeUnit('structure', `mision-${spec.tag ?? 'obra'}`, spec.name, 'Corta el paso', { hp: spec.hp, dmg: 0, range: 0 });
    this.counter += 1;
    const id = `${spec.team}-${spec.tag ?? 'mision'}-${this.counter}`;
    this.sim.addStructure({ id, team: spec.team, def, center: { col: col + 0.5, row: row + 0.5 }, radius: 0.525, hp: spec.hp });
    setBlocked(this.layout.nav, col, row, true);
    this.structureCells.set(id, { col, row });
    if (spec.tag) {
      this.tagOf.set(id, spec.tag);
      this.spawnedByTag.set(spec.tag, (this.spawnedByTag.get(spec.tag) ?? 0) + 1);
    }
  }

  private freeStructureCell(id: string): void {
    const cell = this.structureCells.get(id);
    if (!cell) return;
    this.structureCells.delete(id);
    setBlocked(this.layout.nav, cell.col, cell.row, false);
  }

  /** Igual que el director: llegadas por lugar; se quedan si la escolta sigue en otro paso. */
  private arrive(tag: string, at: MissionAnchor, radius: number): number {
    const center = this.anchor(at);
    const key = `${tag}@${center.col.toFixed(2)},${center.row.toFixed(2)}`;
    const stays = this.runner.escortContinues(tag);
    for (const unit of this.sim.all()) {
      if (unit.hp <= 0 || this.tagOf.get(unit.id) !== tag || distance(unit.pos, center) > radius || this.arrivedUnits.has(`${key}#${unit.id}`)) continue;
      this.arrivedUnits.add(`${key}#${unit.id}`);
      this.arrivedByTag.set(key, (this.arrivedByTag.get(key) ?? 0) + 1);
      if (stays) continue;
      this.tagOf.delete(unit.id);
      this.roster.delete(unit.id);
      this.sim.removeUnit(unit.id);
    }
    return this.arrivedByTag.get(key) ?? 0;
  }

  world(): MissionWorld {
    const units = this.sim.all().filter((unit) => unit.hp > 0);
    const moving = units.filter((unit) => !unit.isStatic);
    return {
      playerAlive: moving.filter((unit) => unit.team === 'player').length,
      presence: (at, radius) => {
        const center = this.anchor(at);
        const out = { player: 0, enemy: 0 };
        for (const unit of moving) if (distance(unit.pos, center) <= radius) out[unit.team === 'player' ? 'player' : 'enemy'] += 1;
        return out;
      },
      tagAlive: (tag) => units.filter((unit) => this.tagOf.get(unit.id) === tag).length,
      tagSpawned: (tag) => this.spawnedByTag.get(tag) ?? 0,
      tagArrived: (tag, at, radius) => this.arrive(tag, at, radius),
      joined: (tag) => (tag ? this.joinedByTag.get(tag) ?? 0 : this.joinedTotal),
      spotted: this.spotted,
      cheered: this.hazards.cheered,
      crowdsClosed: this.hazards.closedCrowds().length,
      enemyAlive: moving.filter((unit) => unit.team === 'enemy').length,
      enemyIncoming: moving.filter((unit) => unit.team === 'enemy' && (unit.order.kind === 'attack' || unit.order.kind === 'move') && unit.activity !== 'idle').length,
    };
  }
}

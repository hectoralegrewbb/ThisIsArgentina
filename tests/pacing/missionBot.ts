import { findPath } from '../../src/core/pathfinding';
import { createRng } from '../../src/core/rng';
import type { GridPoint } from '../../src/maps/types';
import { defaultHoldRadius, type MissionObjective } from '../../src/story/missionScript';
import { distance, type SimUnit } from '../../src/units/battleSim';
import type { HeadlessMission } from './headlessMission';

/**
 * Un jugador razonable para las misiones: mira cada 1,2–2 s, va al objetivo avanzando atacando,
 * pelea lo que tiene cerca y lleva a los escoltados. No usa habilidades ni microgestión, así que
 * si gana es que un jugador normal gana con margen.
 */
const engageRange = 6;
const thinkMin = 1.2;
const thinkMax = 2;

export class MissionBot {
  private nextThink = 0;
  private lastGoal: GridPoint | null = null;
  private readonly reach = new Map<string, { ok: boolean; until: number }>();
  private readonly rng: () => number;

  constructor(
    private readonly mission: HeadlessMission,
    seed: number,
  ) {
    this.rng = createRng(seed);
    this.nextThink = 0.8 + this.rng() * 1.2;
  }

  update(): void {
    const { mission } = this;
    if (mission.done || mission.time < this.nextThink) return;
    this.nextThink = mission.time + thinkMin + this.rng() * (thinkMax - thinkMin);
    const step = mission.runner.current;
    if (!step) return;
    const mine = mission.mine();
    if (!mine.length) return;
    this.act(step.objective, mine);
  }

  private act(objective: MissionObjective, mine: SimUnit[]): void {
    const { mission } = this;
    const escortTag = objective.kind === 'escort' ? objective.tag : null;
    const escorts = escortTag ? mine.filter((unit) => mission.tagOfUnit(unit.id) === escortTag) : [];
    const army = mine.filter((unit) => !escorts.includes(unit));
    const center = centroid(army.length ? army : mine);
    const foes = mission.foes().filter((foe) => this.reachable(army.length ? army : mine, foe));
    const near = foes.filter((foe) => !foe.isStatic && army.some((unit) => distance(unit.pos, foe.pos) <= engageRange));

    if (objective.kind === 'holdAll') {
      this.split(army, objective.at.map((at) => mission.anchor(at)), near);
      return;
    }
    const goal = this.goalOf(objective, center, foes);
    if (escorts.length && goal) this.order(escorts, 'move', goal, true);
    if (near.length && objective.kind !== 'reach') {
      // Pelear lo que viene antes de seguir (salvo en "llegá", que se va avanzando atacando).
      const target = nearest(center, near);
      this.order(army, 'attack', target.pos, false, target.id);
      return;
    }
    if (!goal) return;
    const holding = objective.kind === 'hold' || objective.kind === 'survive' || objective.kind === 'cheer';
    this.order(army, holding && distance(center, goal) < 2 ? 'move' : 'attack', goal, holding);
  }

  /** Un jugador no manda a pelear contra alguien del otro lado del río: se fija si hay camino. */
  private reachable(army: SimUnit[], foe: SimUnit): boolean {
    if (foe.isStatic || !army.length) return true;
    const known = this.reach.get(foe.id);
    if (known && known.until > this.mission.time) return known.ok;
    const from = army.reduce((best, unit) => (distance(unit.pos, foe.pos) < distance(best.pos, foe.pos) ? unit : best));
    const ok = distance(from.pos, foe.pos) <= 1.5 || findPath(this.mission.layout.nav, from.pos, foe.pos).length > 0;
    this.reach.set(foe.id, { ok, until: this.mission.time + 5 });
    return ok;
  }

  private goalOf(objective: MissionObjective, center: GridPoint, foes: SimUnit[]): GridPoint | null {
    const { mission } = this;
    switch (objective.kind) {
      case 'reach':
      case 'hold':
      case 'escort':
        return mission.anchor(objective.at);
      case 'survive':
        return this.lastGoal ?? center;
      case 'collect': {
        const done = new Set(mission.runner.snapshot(mission.world())?.collected ?? []);
        const left = objective.at.map((at, i) => ({ at: mission.anchor(at), i })).filter(({ i }) => !done.has(i));
        return left.length ? nearestPoint(center, left.map(({ at }) => at)) : null;
      }
      case 'offices': {
        const offices = mission.script.cuts?.offices ?? [];
        const progress = mission.runner.snapshot(mission.world())?.cuts?.offices ?? [];
        const left = offices.map((at) => mission.anchor(at)).filter((_, i) => (progress[i] ?? 0) < 1);
        return left.length ? nearestPoint(center, left) : null;
      }
      case 'recruit': {
        const posts = mission.openPosts(objective.tag);
        return posts.length ? nearestPoint(center, posts) : null;
      }
      case 'cheer': {
        const crowds = mission.hazards.closedCrowds();
        return crowds.length ? nearestPoint(center, crowds) : null;
      }
      case 'destroy': {
        const tagged = foes.filter((foe) => mission.tagOfUnit(foe.id) === objective.tag);
        return tagged.length ? nearest(center, tagged).pos : null;
      }
      case 'defeat': {
        const moving = foes.filter((foe) => !foe.isStatic);
        return moving.length ? nearest(center, moving).pos : null;
      }
      case 'holdAll':
        return null;
    }
  }

  /** "Tené todos a la vez": reparte la tropa en partes iguales, cada parte al lugar más cercano. */
  private split(army: SimUnit[], places: GridPoint[], near: SimUnit[]): void {
    const groups = places.map(() => [] as SimUnit[]);
    [...army]
      .sort((a, b) => a.id.localeCompare(b.id))
      .forEach((unit, i) => groups[i % places.length].push(unit));
    groups.forEach((group, i) => {
      if (!group.length) return;
      const threat = near.find((foe) => distance(foe.pos, places[i]) <= defaultHoldRadius + 3);
      if (threat) this.mission.sim.issue(group.map((unit) => unit.id), 'attack', threat.pos, threat.id);
      else this.mission.sim.issue(group.filter((unit) => distance(unit.pos, places[i]) > 1.5).map((unit) => unit.id), 'attack', places[i], null);
    });
  }

  /** Da la orden solo a los que están quietos o si cambió el destino (como un jugador). */
  private order(units: SimUnit[], kind: 'move' | 'attack', at: GridPoint, stay: boolean, targetId: string | null = null): void {
    const changed = !this.lastGoal || distance(this.lastGoal, at) > 1;
    if (!targetId) this.lastGoal = at;
    const ids = units
      .filter((unit) => changed || targetId || this.mission.sim.isIdle(unit.id))
      .filter((unit) => !(stay && distance(unit.pos, at) <= 1.5 && this.mission.sim.isIdle(unit.id)))
      .map((unit) => unit.id);
    if (ids.length) this.mission.sim.issue(ids, kind, at, targetId);
  }
}

export const centroid = (units: SimUnit[]): GridPoint => ({
  col: units.reduce((sum, unit) => sum + unit.pos.col, 0) / Math.max(1, units.length),
  row: units.reduce((sum, unit) => sum + unit.pos.row, 0) / Math.max(1, units.length),
});

const nearest = (from: GridPoint, units: SimUnit[]): SimUnit => units.reduce((best, unit) => (distance(unit.pos, from) < distance(best.pos, from) ? unit : best));
const nearestPoint = (from: GridPoint, points: GridPoint[]): GridPoint => points.reduce((best, p) => (distance(p, from) < distance(best, from) ? p : best));

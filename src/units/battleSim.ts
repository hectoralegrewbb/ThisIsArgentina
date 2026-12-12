import type { Team } from '../core/gameState';
import { findPath, isWalkablePoint, nearestWalkable, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import { assignSlots, formationSlots } from './formation';
import type { Order, OrderKind } from './orders';
import type { UnitDef, UnitRole } from './types';

export type CombatRole = Exclude<UnitRole, 'structure'>;
export type Activity = 'idle' | 'moving' | 'attacking';

export interface SimUnit {
  readonly id: string;
  readonly team: Team;
  readonly defId: string;
  readonly role: UnitRole;
  /** Edificio: no se mueve ni recibe órdenes; se lo ataca desde su borde. */
  readonly isStatic: boolean;
  /** Radio del cuerpo en casillas (0 para personas y vehículos). */
  readonly radius: number;
  /** Aura de curación de algunos edificios. */
  readonly heal: { perSecond: number; radius: number } | null;
  healTick: number;
  pos: GridPoint;
  hp: number;
  readonly maxHp: number;
  readonly dmg: number;
  readonly range: number;
  /** Casillas por segundo. */
  readonly speed: number;
  readonly attackEvery: number;
  cooldown: number;
  order: Order;
  path: GridPoint[];
  targetId: string | null;
  activity: Activity;
  /** 1 mira a la derecha de la pantalla, -1 a la izquierda. */
  facing: 1 | -1;
  repathIn: number;
  /** Segundos de escudo restantes (habilidad Lealtad): recibe la mitad de daño. */
  shield: number;
}

export type SimEvent =
  | { type: 'attack'; attackerId: string; targetId: string; ranged: boolean }
  | { type: 'damage'; unitId: string; amount: number; hpRatio: number }
  | { type: 'death'; unitId: string; team: Team; structure: boolean }
  | { type: 'heal'; sourceId: string; unitIds: string[] }
  | { type: 'arrived'; unitId: string };

export interface StructureSpec {
  id: string;
  team: Team;
  def: UnitDef;
  /** Centro de la huella (puede caer sobre celdas bloqueadas). */
  center: GridPoint;
  radius: number;
  hp?: number;
  heal?: { perSecond: number; radius: number } | null;
}

interface Profile {
  /** Radio para detectar rivales sin que nadie le diga nada. */
  aggro: number;
  /** ¿Persigue o solo pega a lo que tiene en rango? */
  chase: boolean;
  /** Distancia máxima a su ancla mientras persigue (Infinity = sin correa). */
  leash: number;
  anchor: GridPoint | null;
}

const attackEveryByRole: Record<UnitRole, number> = { melee: 0.9, ranged: 1.3, tank: 1.8, structure: 1.2 };
const speedScale = 1.6;
const defendDamageTaken = 0.7;
const shieldDamageTaken = 0.5;
const separationRadius = 0.55;
const repathEvery = 0.45;

export const distance = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/** Distancia hasta el borde de algo (los edificios se atacan desde afuera). */
export const edgeDistance = (from: GridPoint, to: { pos: GridPoint; radius: number }): number => Math.max(0, distance(from, to.pos) - to.radius);

/**
 * Simulación de combate sin Phaser: órdenes, persecución, ataques y muertes.
 * La escena solo la avanza y dibuja; así se puede testear entera con Vitest.
 */
export class BattleSim {
  private readonly units = new Map<string, SimUnit>();

  constructor(
    private readonly nav: NavGrid,
    private readonly bases: Record<Team, GridPoint>,
  ) {}

  addUnit(spec: { id: string; team: Team; def: UnitDef; pos: GridPoint; order?: Order }): SimUnit {
    const role = spec.def.role === 'structure' ? 'melee' : spec.def.role;
    const pos = nearestWalkable(this.nav, spec.pos);
    const unit: SimUnit = {
      id: spec.id,
      team: spec.team,
      defId: spec.def.id,
      role,
      isStatic: false,
      radius: 0,
      heal: null,
      healTick: 0,
      pos: { ...pos },
      hp: spec.def.hp,
      maxHp: spec.def.hp,
      dmg: spec.def.dmg,
      range: Math.max(1, spec.def.range),
      speed: spec.def.speed * speedScale,
      attackEvery: attackEveryByRole[role],
      cooldown: 0,
      order: spec.order ?? { kind: 'idle', anchor: { ...pos } },
      path: [],
      targetId: null,
      activity: 'idle',
      facing: spec.team === 'player' ? 1 : -1,
      repathIn: 0,
      shield: 0,
    };
    this.units.set(unit.id, unit);
    return unit;
  }

  /** Edificio: fijo, con torreta si su definición tiene daño, y aura opcional. */
  addStructure(spec: StructureSpec): SimUnit {
    const unit: SimUnit = {
      id: spec.id,
      team: spec.team,
      defId: spec.def.id,
      role: 'structure',
      isStatic: true,
      radius: spec.radius,
      heal: spec.heal ?? null,
      healTick: 0,
      pos: { ...spec.center },
      hp: Math.min(spec.def.hp, spec.hp ?? spec.def.hp),
      maxHp: spec.def.hp,
      dmg: spec.def.dmg,
      range: spec.def.range,
      speed: 0,
      attackEvery: attackEveryByRole.structure,
      cooldown: 0,
      order: { kind: 'idle', anchor: { ...spec.center } },
      path: [],
      targetId: null,
      activity: 'idle',
      facing: 1,
      repathIn: 0,
      shield: 0,
    };
    this.units.set(unit.id, unit);
    return unit;
  }

  /** Repara o termina de construir (sin pasarse del máximo). */
  restore(id: string, amount: number): void {
    const unit = this.units.get(id);
    if (unit && unit.hp > 0) unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  }

  /** ¿Está quieto y sin pelea? Lo usa la IA para elegir a quién mandar. */
  isIdle(id: string): boolean {
    const unit = this.units.get(id);
    return Boolean(unit && !unit.isStatic && unit.activity === 'idle' && !unit.targetId && (unit.order.kind === 'idle' || unit.order.kind === 'guard'));
  }

  removeUnit(id: string): void {
    this.units.delete(id);
  }

  get(id: string): SimUnit | undefined {
    return this.units.get(id);
  }

  all(): SimUnit[] {
    return [...this.units.values()];
  }

  /** Escudo temporal para varias unidades. */
  shieldUnits(ids: string[], seconds: number): void {
    ids.forEach((id) => {
      const unit = this.units.get(id);
      if (unit) unit.shield = Math.max(unit.shield, seconds);
    });
  }

  /** Da una orden a un grupo. Devuelve cuántas unidades la recibieron. */
  issue(ids: string[], kind: OrderKind, point: GridPoint | null = null, targetId: string | null = null): number {
    const group = ids.map((id) => this.units.get(id)).filter((unit): unit is SimUnit => Boolean(unit && !unit.isStatic));
    if (!group.length) return 0;
    const target = targetId ? this.units.get(targetId) : undefined;

    if (kind === 'attack' && target) {
      group.forEach((unit) => this.setOrder(unit, { kind: 'attack', targetId: target.id, target: { ...target.pos } }, []));
      return group.length;
    }
    if (kind === 'defend' || kind === 'stop' || (kind === 'guard' && !point)) {
      group.forEach((unit) => {
        const anchor = { ...unit.pos };
        const order: Order = kind === 'defend' ? { kind: 'defend', anchor } : kind === 'guard' ? { kind: 'guard', anchor } : { kind: 'idle', anchor };
        this.setOrder(unit, order, []);
      });
      return group.length;
    }

    const center = kind === 'returnBase' ? this.bases[group[0].team] : point;
    if (!center) return 0;
    const slots = formationSlots(group.length, nearestWalkable(this.nav, center)).map((slot) => nearestWalkable(this.nav, slot));
    for (const { unit, slot } of assignSlots(group, slots)) {
      const path = findPath(this.nav, unit.pos, slot);
      switch (kind) {
        case 'move':
          this.setOrder(unit, { kind: 'move', target: slot }, path);
          break;
        case 'attack':
          this.setOrder(unit, { kind: 'attack', targetId: null, target: slot }, path);
          break;
        case 'patrol':
          this.setOrder(unit, { kind: 'patrol', a: { ...unit.pos }, b: slot, towardsB: true }, path);
          break;
        case 'guard':
          this.setOrder(unit, { kind: 'guard', anchor: slot }, path);
          break;
        case 'returnBase':
          this.setOrder(unit, { kind: 'returnBase', target: slot }, path);
          break;
        default:
          break;
      }
    }
    return group.length;
  }

  /** Avanza la simulación dt segundos y devuelve lo que pasó (para FX y HUD). */
  step(dt: number): SimEvent[] {
    const events: SimEvent[] = [];
    const delta = Math.min(dt, 0.05);
    for (const unit of this.units.values()) {
      if (unit.hp > 0) this.stepUnit(unit, delta, events);
    }
    this.separate();
    for (const unit of [...this.units.values()]) {
      if (unit.hp <= 0) {
        this.units.delete(unit.id);
        events.push({ type: 'death', unitId: unit.id, team: unit.team, structure: unit.isStatic });
      }
    }
    return events;
  }

  private setOrder(unit: SimUnit, order: Order, path: GridPoint[]): void {
    unit.order = order;
    unit.path = path;
    unit.targetId = null;
    unit.repathIn = 0;
  }

  private profile(unit: SimUnit): Profile {
    const order = unit.order;
    switch (order.kind) {
      case 'idle':
        return { aggro: 3.5, chase: true, leash: 5, anchor: order.anchor };
      case 'guard':
        return { aggro: 5.5, chase: true, leash: 7, anchor: order.anchor };
      case 'defend':
        return { aggro: unit.range + 0.5, chase: false, leash: 0, anchor: order.anchor };
      case 'attack':
      case 'patrol':
        return { aggro: 4.5, chase: true, leash: Infinity, anchor: null };
      default:
        return { aggro: 0, chase: false, leash: 0, anchor: null };
    }
  }

  private stepUnit(unit: SimUnit, dt: number, events: SimEvent[]): void {
    unit.cooldown = Math.max(0, unit.cooldown - dt);
    unit.shield = Math.max(0, unit.shield - dt);
    unit.repathIn -= dt;
    let target = this.validTarget(unit.targetId);

    if (unit.order.kind === 'attack' && unit.order.targetId) {
      target = this.validTarget(unit.order.targetId);
      if (!target) this.setOrder(unit, { kind: 'idle', anchor: { ...unit.pos } }, []);
    }

    if (unit.isStatic) {
      this.stepStructure(unit, target, dt, events);
      return;
    }

    const profile = this.profile(unit);
    if (!target && profile.aggro > 0) target = this.nearestEnemy(unit, profile.aggro);
    if (target && profile.anchor && edgeDistance(profile.anchor, target) > profile.leash + unit.range) target = undefined;
    unit.targetId = target?.id ?? null;

    if (target) {
      this.engage(unit, target, profile, dt, events);
      return;
    }
    this.followOrder(unit, dt, events);
  }

  /** Torreta: tira a lo que entre en rango. Aura: cura de a pulsos de 1 s. */
  private stepStructure(unit: SimUnit, current: SimUnit | undefined, dt: number, events: SimEvent[]): void {
    if (unit.dmg > 0) {
      const reach = unit.range + unit.radius;
      const target = current && edgeDistance(unit.pos, current) <= reach ? current : this.nearestEnemy(unit, reach);
      unit.targetId = target?.id ?? null;
      unit.activity = target ? 'attacking' : 'idle';
      if (target && unit.cooldown <= 0) this.attack(unit, target, events);
    }
    if (!unit.heal) return;
    unit.healTick += dt;
    if (unit.healTick < 1) return;
    unit.healTick -= 1;
    const healed: string[] = [];
    for (const other of this.units.values()) {
      if (other.team !== unit.team || other.isStatic || other.hp <= 0 || other.hp >= other.maxHp) continue;
      if (distance(other.pos, unit.pos) > unit.heal.radius + unit.radius) continue;
      other.hp = Math.min(other.maxHp, other.hp + unit.heal.perSecond);
      healed.push(other.id);
    }
    if (healed.length) events.push({ type: 'heal', sourceId: unit.id, unitIds: healed });
  }

  private engage(unit: SimUnit, target: SimUnit, profile: Profile, dt: number, events: SimEvent[]): void {
    const reach = unit.range + 0.2;
    const gap = edgeDistance(unit.pos, target);
    this.face(unit, target.pos.col - unit.pos.col, target.pos.row - unit.pos.row);
    if (gap <= reach) {
      unit.activity = 'attacking';
      unit.path = [];
      if (unit.cooldown <= 0) this.attack(unit, target, events);
      return;
    }
    if (!profile.chase) {
      unit.targetId = null;
      unit.activity = 'idle';
      return;
    }
    if (unit.repathIn <= 0 || !unit.path.length) {
      unit.path = findPath(this.nav, unit.pos, target.pos);
      unit.repathIn = repathEvery;
    }
    this.advance(unit, dt);
  }

  private attack(unit: SimUnit, target: SimUnit, events: SimEvent[]): void {
    unit.cooldown = unit.attackEvery;
    const taken = (target.order.kind === 'defend' ? defendDamageTaken : 1) * (target.shield > 0 ? shieldDamageTaken : 1);
    const amount = Math.round(unit.dmg * taken);
    target.hp = Math.max(0, target.hp - amount);
    events.push({ type: 'attack', attackerId: unit.id, targetId: target.id, ranged: unit.range > 1.5 });
    events.push({ type: 'damage', unitId: target.id, amount, hpRatio: target.hp / target.maxHp });
  }

  private followOrder(unit: SimUnit, dt: number, events: SimEvent[]): void {
    const order = unit.order;
    const destination = this.destination(order);
    if (!destination) {
      unit.activity = 'idle';
      return;
    }
    const away = distance(unit.pos, destination);
    const tolerance = order.kind === 'defend' ? 1.5 : order.kind === 'idle' || order.kind === 'guard' ? 0.4 : 0.15;
    if (away <= tolerance) {
      unit.path = [];
      unit.activity = 'idle';
      this.arrive(unit, events);
      return;
    }
    if (!unit.path.length) unit.path = findPath(this.nav, unit.pos, destination);
    if (!unit.path.length) {
      unit.activity = 'idle';
      return;
    }
    this.advance(unit, dt);
  }

  private destination(order: Order): GridPoint | null {
    switch (order.kind) {
      case 'idle':
      case 'guard':
      case 'defend':
        return order.anchor;
      case 'patrol':
        return order.towardsB ? order.b : order.a;
      default:
        return order.target;
    }
  }

  private arrive(unit: SimUnit, events: SimEvent[]): void {
    const order = unit.order;
    if (order.kind === 'patrol') {
      unit.order = { ...order, towardsB: !order.towardsB };
      unit.path = [];
      return;
    }
    if (order.kind === 'move' || order.kind === 'returnBase' || (order.kind === 'attack' && !order.targetId)) {
      unit.order = { kind: 'idle', anchor: { ...unit.pos } };
      events.push({ type: 'arrived', unitId: unit.id });
    }
  }

  private advance(unit: SimUnit, dt: number): void {
    let budget = unit.speed * dt;
    unit.activity = 'moving';
    while (budget > 0 && unit.path.length) {
      const waypoint = unit.path[0];
      const dc = waypoint.col - unit.pos.col;
      const dr = waypoint.row - unit.pos.row;
      const length = Math.hypot(dc, dr);
      this.face(unit, dc, dr);
      if (length <= budget) {
        unit.pos = { ...waypoint };
        unit.path.shift();
        budget -= length;
      } else {
        unit.pos = { col: unit.pos.col + (dc / length) * budget, row: unit.pos.row + (dr / length) * budget };
        budget = 0;
      }
    }
  }

  private face(unit: SimUnit, dc: number, dr: number): void {
    const screenX = dc - dr;
    if (Math.abs(screenX) > 0.01) unit.facing = screenX > 0 ? 1 : -1;
  }

  private validTarget(id: string | null): SimUnit | undefined {
    if (!id) return undefined;
    const target = this.units.get(id);
    return target && target.hp > 0 ? target : undefined;
  }

  private nearestEnemy(unit: SimUnit, radius: number): SimUnit | undefined {
    let best: SimUnit | undefined;
    let bestDistance = radius;
    for (const other of this.units.values()) {
      if (other.team === unit.team || other.hp <= 0) continue;
      const gap = edgeDistance(unit.pos, other);
      if (gap <= bestDistance) {
        best = other;
        bestDistance = gap;
      }
    }
    return best;
  }

  /** Empuje suave entre unidades para que el grupo no se funda en un solo sprite. */
  private separate(): void {
    const list = [...this.units.values()];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        if (a.isStatic || b.isStatic) continue;
        const dc = b.pos.col - a.pos.col;
        const dr = b.pos.row - a.pos.row;
        const gap = Math.hypot(dc, dr);
        if (gap >= separationRadius || gap === 0) continue;
        const push = (separationRadius - gap) / 2;
        const nc = dc / gap;
        const nr = dr / gap;
        this.nudge(a, -nc * push, -nr * push);
        this.nudge(b, nc * push, nr * push);
      }
    }
  }

  private nudge(unit: SimUnit, dc: number, dr: number): void {
    if (unit.activity === 'attacking' && unit.role === 'tank') return;
    const next = { col: unit.pos.col + dc, row: unit.pos.row + dr };
    if (isWalkablePoint(this.nav, next)) unit.pos = next;
  }
}

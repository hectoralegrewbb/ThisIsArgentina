import type { Team } from '../core/gameState';
import { Alliances, perTeam } from '../core/teams';
import { findPath, hasLineOfSight, isWalkablePoint, nearestWalkable, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import { counterMult } from './counters';
import { canRetaliate, helpRadius, isFresh, retaliateReach } from './retaliation';
import { assignSlots, formationSlots } from './formation';
import type { Order, OrderKind } from './orders';
import { modProduct, passiveMult, pushMod, traitsOf, type BuffStat, type TimedMod, type TraitUnit } from './traits';
import type { UnitDef, UnitRole } from './types';

export type CombatRole = Exclude<UnitRole, 'structure'>;
export type Activity = 'idle' | 'moving' | 'attacking';

export interface SimUnit {
  readonly id: string;
  /** Mutable solo por Privatización (un edificio cambia de dueño un rato). */
  team: Team;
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
  /** Suben con las mejoras de nivel (N2 unidad básica, N3 tanque). */
  maxHp: number;
  dmg: number;
  readonly range: number;
  /** Casillas por segundo. */
  readonly speed: number;
  readonly attackEvery: number;
  cooldown: number;
  order: Order;
  path: GridPoint[];
  targetId: string | null;
  activity: Activity;
  /** 1 mira a la derecha de la pantalla (sin girar la vista), -1 a la izquierda. */
  facing: 1 | -1;
  /** Última dirección en la grilla hacia la que se movió o atacó: con la vista girada decide la mirada. */
  heading: GridPoint;
  repathIn: number;
  /** Buffs y debuffs con vencimiento (habilidades y pasivas). */
  mods: TimedMod[];
  /** Edificio en obra o saboteado: no dispara, no cura ni irradia auras. */
  dormant: boolean;
  /** Segundos de sabotaje restantes. */
  disabled: number;
  /** Vida por segundo que repara a un edificio propio (0 = no repara). */
  readonly repairRate: number;
  /** Último momento (reloj de la sim) en que recibió daño. */
  lastHurt: number;
  /** Quién le pegó (o a quién le pegó a un compañero cerca) y cuándo: para devolver el golpe. */
  provokedBy: string | null;
  provokedAt: number;
  /** Bando del último golpe: quién se lleva la baja. */
  lastHitBy?: Team | null;
}

export type SimEvent =
  | { type: 'attack'; attackerId: string; targetId: string; ranged: boolean }
  | { type: 'damage'; unitId: string; amount: number; hpRatio: number; effective?: boolean }
  | { type: 'death'; unitId: string; team: Team; structure: boolean; killer: Team | null }
  | { type: 'heal'; sourceId: string; unitIds: string[] }
  | { type: 'splash'; at: GridPoint; radius: number; team: Team }
  | { type: 'debuff'; unitIds: string[]; stat: BuffStat }
  | { type: 'arrived'; unitId: string }
  | { type: 'repair'; unitId: string; structureId: string; done: boolean };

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

/**
 * Segundos entre golpes por rol. Los vehículos pegan fuerte pero lento (3 s): da tiempo a reaccionar
 * y su daño por segundo queda 13% abajo del de antes (GDD §6.6).
 */
export const attackEveryByRole: Record<UnitRole, number> = { melee: 0.9, ranged: 1.3, tank: 3, structure: 1.2 };
/** Vida por segundo que repara cada rol (los vehículos no bajan a martillar). */
export const repairPerSecondByRole: Record<UnitRole, number> = { melee: 12, ranged: 8, tank: 0, structure: 0 };
/** Un edificio que pasa este tiempo sin recibir daño empieza a repararse solo. */
export const selfRepairDelay = 8;
/** Fracción de la vida máxima que recupera por segundo cuando se repara solo. */
export const selfRepairRate = 0.004;
const repairReach = 0.9;
const speedScale = 1.6;
const defendDamageTaken = 0.7;
const separationRadius = 0.55;
/** Distancia a la que una esquina intermedia del camino ya cuenta como pasada. */
const cornerSlack = 0.6;
/** Segundos que una unidad ignora a un rival al que no encontró camino. */
const unreachableFor = 4;
const repathEvery = 0.45;
/**
 * Al terminar un ataque (el blanco cayó o llegó al punto) la tropa busca otro rival hasta esta
 * distancia en vez de quedarse mirando la pelea.
 */
export const followUpReach = 8;

export const distance = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/** Distancia hasta el borde de algo (los edificios se atacan desde afuera). */
export const edgeDistance = (from: GridPoint, to: { pos: GridPoint; radius: number }): number => Math.max(0, distance(from, to.pos) - to.radius);

/**
 * Simulación de combate sin Phaser: órdenes, persecución, ataques y muertes.
 * La escena solo la avanza y dibuja; así se puede testear entera con Vitest.
 */
export class BattleSim {
  private readonly units = new Map<string, SimUnit>();
  /** Rival al que cada unidad no encontró camino, y hasta cuándo lo ignora. */
  private readonly unreachable = new Map<string, { targetId: string; until: number }>();
  private time = 0;
  /** Foto liviana de todos para las pasivas, se arma una vez por step. */
  private traitFrame: TraitUnit[] = [];
  /** Mejoras de la tienda: multiplicadores permanentes por bando. */
  private readonly teamBonus: Record<Team, Record<BuffStat, number>> = perTeam(() => ({ dmg: 1, taken: 1, speed: 1 }));

  constructor(
    private readonly nav: NavGrid,
    private readonly bases: Partial<Record<Team, GridPoint>>,
    /** Quién es amigo de quién (en el 1 contra 1, cada uno por su lado). */
    private readonly alliances: Alliances = new Alliances(),
  ) {}

  /** ¿Se pelean? En 2 vs 2 los aliados no se tocan. */
  hostile(a: Team, b: Team): boolean {
    return this.alliances.hostile(a, b);
  }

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
      heading: { col: spec.team === 'player' ? 1 : -1, row: 0 },
      repathIn: 0,
      mods: [],
      dormant: false,
      disabled: 0,
      repairRate: repairPerSecondByRole[role],
      lastHurt: -Infinity,
      provokedBy: null,
      provokedAt: -Infinity,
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
      heading: { col: 1, row: 0 },
      repathIn: 0,
      mods: [],
      dormant: false,
      disabled: 0,
      repairRate: 0,
      lastHurt: this.time,
      provokedBy: null,
      provokedAt: -Infinity,
    };
    this.units.set(unit.id, unit);
    return unit;
  }

  /** ¿Se puede mandar a reparar este edificio? (propio, terminado y con daño). */
  canRepair(structureId: string, team: Team): boolean {
    const target = this.units.get(structureId);
    return Boolean(target && target.isStatic && target.team === team && target.hp > 0 && !target.dormant && target.hp < target.maxHp);
  }

  /** ¿Se está reparando solo ahora mismo? */
  isSelfRepairing(id: string): boolean {
    const unit = this.units.get(id);
    return Boolean(unit?.isStatic && !unit.dormant && unit.disabled <= 0 && unit.hp < unit.maxHp && this.time - unit.lastHurt >= selfRepairDelay);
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

  /** Segundos de simulación (los modificadores vencen contra este reloj). */
  get now(): number {
    return this.time;
  }

  /** Escudo temporal para varias unidades: reciben la mitad de daño. */
  shieldUnits(ids: string[], seconds: number): void {
    this.buff(ids, 'taken', 0.5, seconds, 'shield');
  }

  /** Buff o debuff temporal a unas unidades (misma fuente: se renueva, no se apila). */
  buff(ids: string[], stat: BuffStat, mult: number, seconds: number, source: string): void {
    ids.forEach((id) => {
      const unit = this.units.get(id);
      if (unit && unit.hp > 0) unit.mods = pushMod(unit.mods, { stat, mult, until: this.time + seconds, source }, this.time);
    });
  }

  /** Quita antes de tiempo un modificador de una fuente (por ejemplo, soltar un recolectable). */
  clearMod(id: string, source: string): void {
    const unit = this.units.get(id);
    if (unit) unit.mods = unit.mods.filter((mod) => mod.source !== source);
  }

  /** Ids vivos de un bando (con o sin edificios). */
  teamIds(team: Team, withStructures = false): string[] {
    return this.all()
      .filter((unit) => unit.team === team && unit.hp > 0 && (withStructures || !unit.isStatic))
      .map((unit) => unit.id);
  }

  /** Daño en área de un bando sobre el otro; las bajas salen en el próximo step. */
  damageArea(byTeam: Team, center: GridPoint, radius: number, amount: number): SimEvent[] {
    const events: SimEvent[] = [{ type: 'splash', at: { ...center }, radius, team: byTeam }];
    for (const unit of this.units.values()) {
      if (!this.hostile(unit.team, byTeam) || unit.hp <= 0 || edgeDistance(center, unit) > radius) continue;
      this.hurt(unit, amount * this.takenMult(unit), events, false, byTeam);
    }
    return events;
  }

  /** Sabotaje: el edificio queda dormido unos segundos. */
  disable(id: string, seconds: number): void {
    const unit = this.units.get(id);
    if (unit?.isStatic) unit.disabled = Math.max(unit.disabled, seconds);
  }

  /** Obra en curso (true) o terminada (false). */
  setDormant(id: string, dormant: boolean): void {
    const unit = this.units.get(id);
    if (unit) unit.dormant = dormant;
  }

  /** Privatización: el edificio pelea para otro bando. */
  setTeam(id: string, team: Team): void {
    const unit = this.units.get(id);
    if (!unit) return;
    unit.team = team;
    unit.targetId = null;
  }

  /** Tienda: fija los multiplicadores permanentes de un bando. */
  setTeamBonus(team: Team, bonus: Record<BuffStat, number>): void {
    this.teamBonus[team] = { ...bonus };
  }

  /** Mejora de nivel: sube vida y daño de un tipo de unidad (las vivas también). */
  upgrade(team: Team, defId: string, hpMult: number, dmgMult: number): void {
    for (const unit of this.units.values()) {
      if (unit.team !== team || unit.defId !== defId || unit.hp <= 0) continue;
      const ratio = unit.hp / unit.maxHp;
      unit.maxHp = Math.round(unit.maxHp * hpMult);
      unit.hp = Math.round(unit.maxHp * ratio);
      unit.dmg = Math.round(unit.dmg * dmgMult);
    }
  }

  /** Da una orden a un grupo. Devuelve cuántas unidades la recibieron. */
  issue(ids: string[], kind: OrderKind, point: GridPoint | null = null, targetId: string | null = null): number {
    const group = ids.map((id) => this.units.get(id)).filter((unit): unit is SimUnit => Boolean(unit && !unit.isStatic));
    if (!group.length) return 0;
    const target = targetId ? this.units.get(targetId) : undefined;

    if (kind === 'repair') {
      if (!target || !this.canRepair(target.id, group[0].team)) return 0;
      const crew = group.filter((unit) => unit.repairRate > 0);
      crew.forEach((unit) => this.setOrder(unit, { kind: 'repair', targetId: target.id, target: { ...target.pos } }, findPath(this.nav, unit.pos, target.pos)));
      return crew.length;
    }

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

    const center = kind === 'returnBase' ? (this.bases[group[0].team] ?? point) : point;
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
    this.time += delta;
    this.traitFrame = [...this.units.values()].map((unit) => this.traitView(unit));
    for (const unit of this.units.values()) {
      if (unit.hp > 0) this.stepUnit(unit, delta, events);
    }
    this.separate();
    for (const unit of [...this.units.values()]) {
      if (unit.hp <= 0) {
        this.units.delete(unit.id);
        events.push({ type: 'death', unitId: unit.id, team: unit.team, structure: unit.isStatic, killer: unit.lastHitBy ?? null });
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
    unit.disabled = Math.max(0, unit.disabled - dt);
    if (unit.mods.length && unit.mods.some((mod) => mod.until <= this.time)) unit.mods = unit.mods.filter((mod) => mod.until > this.time);
    unit.repathIn -= dt;
    let target = this.validTarget(unit.targetId);

    if (unit.order.kind === 'attack' && unit.order.targetId) {
      target = this.validTarget(unit.order.targetId);
      if (!target) this.carryOn(unit);
    }

    if (unit.isStatic) {
      this.stepStructure(unit, target, dt, events);
      return;
    }
    if (unit.order.kind === 'repair') {
      unit.targetId = null;
      this.stepRepair(unit, unit.order.targetId, dt, events);
      return;
    }

    // Quien no pega (caceroleros, vecinos) no busca pelea: solo sigue su orden.
    if (unit.dmg <= 0) {
      unit.targetId = null;
      this.followOrder(unit, dt, events);
      return;
    }
    const profile = this.profile(unit);
    const provoker = this.provoker(unit);
    if (!target) target = provoker;
    if (!target && profile.aggro > 0) target = this.nearestEnemy(unit, profile.aggro);
    if (target && this.isUnreachable(unit, target)) target = undefined;
    const retaliating = Boolean(target && target === provoker);
    if (target && !retaliating && profile.anchor && edgeDistance(profile.anchor, target) > profile.leash + unit.range) target = undefined;
    unit.targetId = target?.id ?? null;

    if (target) {
      this.engage(unit, target, retaliating ? { ...profile, chase: true } : profile, dt, events);
      return;
    }
    this.followOrder(unit, dt, events);
  }

  /** Torreta: tira a lo que entre en rango. Aura: cura de a pulsos de 1 s. */
  private stepStructure(unit: SimUnit, current: SimUnit | undefined, dt: number, events: SimEvent[]): void {
    if (unit.dormant || unit.disabled > 0) {
      unit.targetId = null;
      unit.activity = 'idle';
      return;
    }
    if (unit.hp < unit.maxHp && this.time - unit.lastHurt >= selfRepairDelay) unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * selfRepairRate * dt);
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
      if (this.hostile(other.team, unit.team) || other.isStatic || other.hp <= 0 || other.hp >= other.maxHp) continue;
      if (distance(other.pos, unit.pos) > unit.heal.radius + unit.radius) continue;
      other.hp = Math.min(other.maxHp, other.hp + unit.heal.perSecond);
      healed.push(other.id);
    }
    if (healed.length) events.push({ type: 'heal', sourceId: unit.id, unitIds: healed });
  }

  /** Camina hasta el borde del edificio y lo repara de a poco; al llenarlo queda esperando ahí. */
  private stepRepair(unit: SimUnit, structureId: string, dt: number, events: SimEvent[]): void {
    const structure = this.units.get(structureId);
    if (!structure || !this.canRepair(structureId, unit.team)) {
      if (structure && structure.hp >= structure.maxHp) events.push({ type: 'repair', unitId: unit.id, structureId, done: true });
      this.setOrder(unit, { kind: 'idle', anchor: { ...unit.pos } }, []);
      unit.activity = 'idle';
      return;
    }
    if (edgeDistance(unit.pos, structure) > repairReach) {
      if (unit.repathIn <= 0 || !unit.path.length) {
        unit.path = findPath(this.nav, unit.pos, structure.pos);
        unit.repathIn = repathEvery;
      }
      this.advance(unit, dt);
      return;
    }
    this.face(unit, structure.pos.col - unit.pos.col, structure.pos.row - unit.pos.row);
    unit.path = [];
    unit.activity = 'attacking';
    structure.hp = Math.min(structure.maxHp, structure.hp + unit.repairRate * dt);
    if (unit.cooldown > 0) return;
    unit.cooldown = 1;
    events.push({ type: 'repair', unitId: unit.id, structureId, done: false });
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
    if (!unit.path.length) {
      // No hay camino (del otro lado del río, en un hueco cerrado): lo deja y sigue su orden
      // en vez de quedarse "caminando" en el lugar y recalcular el camino a cada cuadro.
      this.unreachable.set(unit.id, { targetId: target.id, until: this.time + unreachableFor });
      unit.targetId = null;
      if (unit.order.kind === 'attack' && unit.order.targetId === target.id) this.carryOn(unit);
      else unit.activity = 'idle';
      return;
    }
    this.advance(unit, dt);
  }

  /** Rival al que esta unidad no puede llegar caminando y todavía no puede pegarle desde donde está. */
  private isUnreachable(unit: SimUnit, target: SimUnit): boolean {
    const mark = this.unreachable.get(unit.id);
    if (!mark || mark.targetId !== target.id) return false;
    if (mark.until <= this.time) {
      this.unreachable.delete(unit.id);
      return false;
    }
    return edgeDistance(unit.pos, target) > unit.range + 0.2;
  }

  /** Agresor reciente al que todavía puede alcanzar (si su orden lo deja salir a responder). */
  private provoker(unit: SimUnit): SimUnit | undefined {
    if (!unit.provokedBy) return undefined;
    const attacker = this.validTarget(unit.provokedBy);
    if (!attacker || !this.hostile(attacker.team, unit.team) || !canRetaliate(unit.order) || !isFresh(unit.provokedAt, this.time) || edgeDistance(unit.pos, attacker) > retaliateReach) {
      unit.provokedBy = null;
      return undefined;
    }
    return attacker;
  }

  /** La víctima se entera de quién le pega y los compañeros cercanos sin pelea vienen a ayudar. */
  private provoke(victim: SimUnit, attacker: SimUnit): void {
    if (!this.hostile(victim.team, attacker.team)) return;
    const mark = (unit: SimUnit) => {
      unit.provokedBy = attacker.id;
      unit.provokedAt = this.time;
    };
    if (!victim.isStatic) mark(victim);
    for (const ally of this.units.values()) {
      if (ally === victim || this.hostile(ally.team, victim.team) || ally.isStatic || ally.hp <= 0 || ally.targetId) continue;
      if (!canRetaliate(ally.order) || distance(ally.pos, victim.pos) > helpRadius + victim.radius) continue;
      mark(ally);
    }
  }

  private traitView(unit: SimUnit): TraitUnit {
    return { id: unit.id, team: unit.team, defId: unit.defId, pos: unit.pos, hp: unit.hp, isStatic: unit.isStatic, dormant: unit.dormant || unit.disabled > 0 };
  }

  private statMult(unit: SimUnit, stat: BuffStat): number {
    return this.teamBonus[unit.team][stat] * modProduct(unit.mods, stat, this.time) * passiveMult(this.traitView(unit), stat, this.traitFrame);
  }

  private takenMult(unit: SimUnit): number {
    return (unit.order.kind === 'defend' ? defendDamageTaken : 1) * this.statMult(unit, 'taken');
  }

  private hurt(target: SimUnit, raw: number, events: SimEvent[], effective = false, by: Team | null = null): void {
    const amount = Math.max(1, Math.round(raw));
    target.hp = Math.max(0, target.hp - amount);
    target.lastHurt = this.time;
    if (by) target.lastHitBy = by;
    events.push({ type: 'damage', unitId: target.id, amount, hpRatio: target.hp / target.maxHp, ...(effective ? { effective } : {}) });
  }

  private attack(unit: SimUnit, target: SimUnit, events: SimEvent[]): void {
    unit.cooldown = unit.attackEvery;
    const dealt = unit.dmg * this.statMult(unit, 'dmg');
    events.push({ type: 'attack', attackerId: unit.id, targetId: target.id, ranged: unit.range > 1.5 });
    const counter = counterMult(unit.role, target.role);
    this.hurt(target, dealt * counter * this.takenMult(target), events, counter > 1, unit.team);
    this.provoke(target, unit);
    this.applyHitTraits(unit, target, dealt, events);
  }

  /** Pasivas que se disparan al pegar: salpicadura, debuffs y curación. */
  private applyHitTraits(unit: SimUnit, target: SimUnit, dealt: number, events: SimEvent[]): void {
    const traits = traitsOf(unit.defId);
    if (traits.splash) {
      events.push({ type: 'splash', at: { ...target.pos }, radius: traits.splash.radius, team: unit.team });
      for (const other of this.units.values()) {
        if (other === target || !this.hostile(other.team, unit.team) || other.hp <= 0 || edgeDistance(target.pos, other) > traits.splash.radius) continue;
        this.hurt(other, dealt * traits.splash.ratio * this.takenMult(other), events, false, unit.team);
        this.provoke(other, unit);
      }
    }
    if (traits.onHit) {
      const { stat, mult, seconds, radius } = traits.onHit;
      const hit = radius > 0 ? [...this.units.values()].filter((other) => this.hostile(other.team, unit.team) && other.hp > 0 && !other.isStatic && distance(other.pos, target.pos) <= radius) : [target];
      const ids = hit.map((other) => other.id);
      this.buff(ids, stat, mult, seconds, `onHit:${unit.defId}`);
      if (ids.length) events.push({ type: 'debuff', unitIds: ids, stat });
    }
    if (traits.healOnAttack) {
      const { amount, radius } = traits.healOnAttack;
      const hurt = [...this.units.values()]
        .filter((other) => !this.hostile(other.team, unit.team) && !other.isStatic && other.hp > 0 && other.hp < other.maxHp && distance(other.pos, unit.pos) <= radius)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) {
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + amount);
        events.push({ type: 'heal', sourceId: unit.id, unitIds: [hurt.id] });
      }
    }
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
    if (order.kind === 'attack' && !order.targetId && this.carryOn(unit)) return;
    if (order.kind === 'move' || order.kind === 'returnBase' || (order.kind === 'attack' && !order.targetId)) {
      unit.order = { kind: 'idle', anchor: { ...unit.pos } };
      events.push({ type: 'arrived', unitId: unit.id });
    }
  }

  /**
   * Terminó un ataque: si queda pelea cerca sigue con ataque-movimiento hacia el rival más
   * cercano al que puede llegar; si no, se queda donde está. Devuelve si siguió peleando.
   */
  private carryOn(unit: SimUnit): boolean {
    const next = this.nearestEnemy(unit, followUpReach);
    const path = next ? findPath(this.nav, unit.pos, next.pos) : [];
    if (next && path.length) {
      this.setOrder(unit, { kind: 'attack', targetId: null, target: { ...next.pos } }, path);
      return true;
    }
    if (next) this.unreachable.set(unit.id, { targetId: next.id, until: this.time + unreachableFor });
    if (unit.order.kind === 'attack' && unit.order.targetId) this.setOrder(unit, { kind: 'idle', anchor: { ...unit.pos } }, []);
    return false;
  }

  private advance(unit: SimUnit, dt: number): void {
    let budget = unit.speed * this.statMult(unit, 'speed') * dt;
    unit.activity = 'moving';
    while (budget > 0 && unit.path.length) {
      const waypoint = unit.path[0];
      const dc = waypoint.col - unit.pos.col;
      const dr = waypoint.row - unit.pos.row;
      const length = Math.hypot(dc, dr);
      this.face(unit, dc, dr);
      if (length <= budget || this.cornerDone(unit, length)) {
        unit.pos = length <= budget ? { ...waypoint } : unit.pos;
        unit.path.shift();
        budget -= Math.min(length, budget);
      } else {
        unit.pos = { col: unit.pos.col + (dc / length) * budget, row: unit.pos.row + (dr / length) * budget };
        budget = 0;
      }
    }
  }

  /**
   * Una esquina del camino (no el destino) cuenta como pasada si la unidad ya está cerca y ve
   * la siguiente: así un grupo que se empuja en una esquina contra el borde no queda trabado
   * peleando por el mismo punto.
   */
  private cornerDone(unit: SimUnit, gap: number): boolean {
    // Un camino que termina donde estaba un rival y no en el destino de la orden también se da por
    // hecho al llegar cerca: tres que lo perseguían se empujaban por ese punto para siempre.
    const goal = unit.targetId ? null : this.destination(unit.order);
    if (goal && unit.path.length === 1) return gap <= cornerSlack && distance(unit.path[0], goal) > 1.5;
    return unit.path.length > 1 && gap <= cornerSlack && hasLineOfSight(this.nav, unit.pos, unit.path[1]);
  }

  private face(unit: SimUnit, dc: number, dr: number): void {
    if (Math.abs(dc) + Math.abs(dr) > 0.01) unit.heading = { col: dc, row: dr };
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
      if (!this.hostile(other.team, unit.team) || other.hp <= 0 || this.isUnreachable(unit, other)) continue;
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

  /**
   * Empujón de afuera (un hidrante): la unidad se corre de a poco y frena donde hay pared o agua.
   * Pierde el camino que tenía para volver a calcularlo desde donde quedó.
   */
  shove(id: string, dc: number, dr: number): void {
    const unit = this.units.get(id);
    if (!unit || unit.isStatic || unit.hp <= 0) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(dc, dr) / 0.25));
    for (let i = 0; i < steps; i += 1) {
      const next = { col: unit.pos.col + dc / steps, row: unit.pos.row + dr / steps };
      if (!isWalkablePoint(this.nav, next)) break;
      unit.pos = next;
    }
    unit.path = [];
    unit.repathIn = 0;
  }

  private nudge(unit: SimUnit, dc: number, dr: number): void {
    if (unit.activity === 'attacking' && unit.role === 'tank') return;
    const next = { col: unit.pos.col + dc, row: unit.pos.row + dr };
    if (isWalkablePoint(this.nav, next)) unit.pos = next;
  }
}

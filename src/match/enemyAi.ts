import type { UpgradeId } from './shop';
import type { GridPoint } from '../maps/types';
import { distance, type CombatRole } from '../units/battleSim';
import type { DifficultyProfile } from './rules';
import { isUnlocked } from '../units/troops';

export interface AiUnit {
  id: string;
  role: CombatRole;
  pos: GridPoint;
  /** Sin orden en curso ni pelea. */
  idle: boolean;
}

/** De quién es algo, mirado desde esta IA (así la misma IA sirve en 1 contra 1, 2 vs 2 y todos contra todos). */
export type AiRelation = 'self' | 'ally' | 'foe';

/** Lo que la IA "ve" en cada pensada. Todo en coordenadas de grilla. */
export interface AiWorld {
  /** Segundos desde que arrancó la partida. */
  time: number;
  influence: number;
  population: number;
  populationCap: number;
  queueLength: number;
  costs: Record<CombatRole, number>;
  /** Precio de las tropas nuevas de M3 (si faltan, la IA no las produce). */
  altCosts?: Record<CombatRole, number>;
  /** Nivel de la facción: abre las tropas nuevas. */
  level?: number;
  structureCost: number;
  canBuild: boolean;
  structures: number;
  units: AiUnit[];
  foes: GridPoint[];
  points: Array<{ pos: GridPoint; owner: AiRelation | null }>;
  home: GridPoint;
  /** Base del rival al que hoy apunta (en todos contra todos va cambiando). */
  foeHome: GridPoint;
  /** Bases de los aliados: si las atacan, manda ayuda. */
  allyHomes?: GridPoint[];
  objective: GridPoint;
  objectiveHolder: AiRelation | null;
  /** Una entrada por habilidad de la facción (N1, N2, N3). */
  abilities: Array<{ ready: boolean; use: 'combat' | 'anytime' }>;
  /** Niveles de mejora ya comprados en la tienda. */
  upgradesOwned: number;
  /** Mejoras que hoy puede comprar (por nivel), con su precio. */
  upgrades: Array<{ id: UpgradeId; cost: number }>;
  /** Unidades propias peleando contra unidades (no edificios). */
  engaged: number;
}

export type AiCommand =
  | { type: 'produce'; role: CombatRole; alt?: true }
  | { type: 'build' }
  | { type: 'cast'; slot: number }
  | { type: 'upgrade'; id: UpgradeId }
  | { type: 'order'; ids: string[]; point: GridPoint; reason: 'defend' | 'capture' | 'wave' | 'objective' };

const defaultMix: Record<CombatRole, number> = { melee: 0.5, ranged: 0.3, tank: 0.2 };
/** Con cuántos peleando vale gastar una habilidad de combate. */
const castWhenEngaged = 3;
/** Lo que guarda para tropas antes de gastar en la tienda. */
const upgradeReserve = 100;
const upgradePriority: UpgradeId[] = ['ataque', 'recaudacion', 'blindaje', 'reclutamiento', 'marcha', 'convocatoria'];
const threatRadius = 7;
const objectiveCooldown = 4;
const defendCooldown = 3;
/** Cuántos manda como máximo a defender la base de un aliado (el resto sigue con lo suyo). */
const allyHelpShare = 0.6;

/**
 * IA rival básica y pura (sin Phaser): junta Influencia, produce con la mezcla de su facción,
 * usa habilidades cuando pelea,
 * manda escuadras a tomar puntos, defiende la base y ataca por oleadas que crecen.
 */
export class EnemyAi {
  private sinceThink = Infinity;
  private nextWaveAt: number;
  private waveSize: number;
  private waveNumber = 0;
  private delays = 0;
  private lastObjectiveRush = -Infinity;
  private lastDefense = -Infinity;
  /** Índice de punto → ids de la escuadra que va a tomarlo. */
  private squads = new Map<number, string[]>();
  /** Los que fueron a la Casa Rosada: no se los distrae mientras sigan vivos. */
  private holders: string[] = [];
  /** Cuántas veces eligió cada rol: alterna entre la tropa de siempre y la nueva. */
  private madeOf: Record<CombatRole, number> = { melee: 0, ranged: 0, tank: 0 };

  constructor(
    private readonly profile: DifficultyProfile,
    private readonly mix: Record<CombatRole, number> = defaultMix,
  ) {
    this.nextWaveAt = profile.firstWaveAt;
    this.waveSize = profile.waveSize;
  }

  get wavesSent(): number {
    return this.waveNumber;
  }

  /** Llamar cada frame: sólo piensa cada `thinkEvery` segundos. */
  update(dt: number, world: () => AiWorld): AiCommand[] {
    this.sinceThink += dt;
    if (this.sinceThink < this.profile.thinkEvery) return [];
    this.sinceThink = 0;
    return this.think(world());
  }

  think(world: AiWorld): AiCommand[] {
    const commands: AiCommand[] = [];
    const alive = new Set(world.units.map((unit) => unit.id));
    this.squads.forEach((ids, index) => {
      const left = ids.filter((id) => alive.has(id));
      if (left.length && world.points[index]?.owner !== 'self') this.squads.set(index, left);
      else this.squads.delete(index);
    });
    this.holders = world.objectiveHolder === 'foe' ? [] : this.holders.filter((id) => alive.has(id));

    const budget = { influence: world.influence };
    const produce = this.pickProduction(world, budget.influence);
    if (produce) {
      commands.push(produce.alt ? { type: 'produce', role: produce.role, alt: true } : { type: 'produce', role: produce.role });
      budget.influence -= produce.cost;
    }
    if (world.canBuild && world.structures < this.profile.maxStructures && world.time >= this.profile.buildAfter && budget.influence >= world.structureCost) {
      commands.push({ type: 'build' });
    }

    const upgrade = this.pickUpgrade(world, budget.influence);
    if (upgrade) {
      commands.push({ type: 'upgrade', id: upgrade.id });
      budget.influence -= upgrade.cost;
    }

    const cast = world.abilities.findIndex((ability) => ability.ready && (ability.use === 'anytime' || world.engaged >= castWhenEngaged));
    if (cast >= 0) commands.push({ type: 'cast', slot: cast });

    const defense = this.defend(world);
    if (defense) return [...commands, defense];
    const rush = this.rushObjective(world);
    if (rush) return [...commands, rush];
    return [...commands, ...this.capture(world), ...this.wave(world)];
  }

  /**
   * Qué producir: el rol más lejos de su mezcla y, si la tropa nueva de ese rol ya está abierta,
   * una de cada dos sale de las nuevas (así la IA también juega con ellas).
   */
  private pickProduction(world: AiWorld, influence: number): { role: CombatRole; alt: boolean; cost: number } | null {
    const role = this.pickRole(world, influence);
    if (!role) return null;
    const altKind = `${role}Alt` as const;
    const altCost = world.altCosts?.[role];
    const wantsAlt = altCost !== undefined && isUnlocked(altKind, world.level ?? 0) && this.madeOf[role] % 2 === 1;
    this.madeOf[role] += 1;
    if (wantsAlt && influence >= altCost) return { role, alt: true, cost: altCost };
    return { role, alt: false, cost: world.costs[role] };
  }

  private pickRole(world: AiWorld, influence: number): CombatRole | null {
    if (world.queueLength >= 2 || world.population + world.queueLength >= world.populationCap) return null;
    const counts: Record<CombatRole, number> = { melee: 0, ranged: 0, tank: 0 };
    world.units.forEach((unit) => (counts[unit.role] += 1));
    const total = Math.max(1, world.units.length);
    const roles = (Object.keys(this.mix) as CombatRole[]).sort((a, b) => counts[a] / total - this.mix[a] - (counts[b] / total - this.mix[b]));
    const wanted = roles[0];
    // Si no alcanza, ahorra para esa (así el tanque llega en algún momento).
    return influence >= world.costs[wanted] ? wanted : null;
  }

  /** Compra en la tienda solo con plata de sobra y hasta el tope de su dificultad. */
  private pickUpgrade(world: AiWorld, influence: number): { id: UpgradeId; cost: number } | null {
    if (world.upgradesOwned >= this.profile.maxUpgrades) return null;
    const offers = [...world.upgrades].sort((a, b) => upgradePriority.indexOf(a.id) - upgradePriority.indexOf(b.id));
    return offers.find((offer) => influence >= offer.cost + upgradeReserve) ?? null;
  }

  /** Primero la casa propia; si está tranquila, la del aliado que esté en problemas. */
  private defend(world: AiWorld): AiCommand | null {
    if (world.time - this.lastDefense < defendCooldown) return null;
    const threats = world.foes.filter((foe) => distance(foe, world.home) <= threatRadius);
    if (threats.length) {
      const near = world.units.filter((unit) => distance(unit.pos, world.home) <= threatRadius * 2.2).map((unit) => unit.id);
      if (!near.length) return null;
      this.lastDefense = world.time;
      return { type: 'order', ids: near, point: centroid(threats), reason: 'defend' };
    }
    for (const allyHome of world.allyHomes ?? []) {
      const pressing = world.foes.filter((foe) => distance(foe, allyHome) <= threatRadius);
      if (pressing.length < 2) continue;
      const busy = new Set(this.holders);
      const helpers = world.units
        .filter((unit) => !busy.has(unit.id))
        .sort((a, b) => distance(a.pos, allyHome) - distance(b.pos, allyHome))
        .slice(0, Math.max(2, Math.ceil(world.units.length * allyHelpShare)));
      if (!helpers.length) return null;
      this.lastDefense = world.time;
      return { type: 'order', ids: helpers.map((unit) => unit.id), point: centroid(pressing), reason: 'defend' };
    }
    return null;
  }

  private rushObjective(world: AiWorld): AiCommand | null {
    const ours = world.objectiveHolder === 'self' || world.objectiveHolder === 'ally';
    const wantsIt = world.objectiveHolder === 'foe' || (world.time >= this.profile.objectiveAfter && !ours);
    if (!wantsIt || world.time - this.lastObjectiveRush < objectiveCooldown) return null;
    const idle = world.units.filter((unit) => unit.idle || world.objectiveHolder === 'foe');
    if (world.objectiveHolder !== 'foe' && idle.length < this.waveSize) return null;
    this.lastObjectiveRush = world.time;
    this.holders = [...new Set([...this.holders, ...idle.map((unit) => unit.id)])];
    return idle.length ? { type: 'order', ids: idle.map((unit) => unit.id), point: world.objective, reason: 'objective' } : null;
  }

  private busy(): Set<string> {
    return new Set([...[...this.squads.values()].flat(), ...this.holders]);
  }

  private capture(world: AiWorld): AiCommand[] {
    const busy = this.busy();
    const free = world.units.filter((unit) => unit.idle && !busy.has(unit.id));
    const targets = world.points
      .map((point, index) => ({ ...point, index }))
      .filter((point) => point.owner !== 'self' && point.owner !== 'ally' && !this.squads.has(point.index))
      .sort((a, b) => distance(a.pos, world.home) - distance(b.pos, world.home));
    const commands: AiCommand[] = [];
    for (const target of targets) {
      if (this.squads.size >= this.profile.captureSquads || free.length < 2) break;
      free.sort((a, b) => distance(a.pos, target.pos) - distance(b.pos, target.pos));
      const ids = free.splice(0, 2).map((unit) => unit.id);
      this.squads.set(target.index, ids);
      commands.push({ type: 'order', ids, point: target.pos, reason: 'capture' });
    }
    return commands;
  }

  private wave(world: AiWorld): AiCommand[] {
    if (world.time < this.nextWaveAt) return [];
    const busy = this.busy();
    const ready = world.units.filter((unit) => unit.idle && !busy.has(unit.id));
    const enough = ready.length >= this.waveSize || (this.delays >= 2 && ready.length >= 3);
    if (!enough) {
      this.delays += 1;
      this.nextWaveAt = world.time + 10;
      return [];
    }
    this.delays = 0;
    this.waveNumber += 1;
    this.nextWaveAt = world.time + this.profile.waveEvery;
    this.waveSize += this.profile.waveGrowth;
    return [{ type: 'order', ids: ready.map((unit) => unit.id), point: this.waveTarget(world), reason: 'wave' }];
  }

  /** Primero los puntos rivales más cercanos; si no tienen, la base del rival que apunta. */
  private waveTarget(world: AiWorld): GridPoint {
    const owned = world.points.filter((point) => point.owner === 'foe').sort((a, b) => distance(a.pos, world.home) - distance(b.pos, world.home));
    if (owned.length && this.waveNumber % 3 !== 0) return owned[0].pos;
    return world.foeHome;
  }
}

export function centroid(points: GridPoint[]): GridPoint {
  const sum = points.reduce((acc, p) => ({ col: acc.col + p.col, row: acc.row + p.row }), { col: 0, row: 0 });
  return { col: sum.col / points.length, row: sum.row / points.length };
}

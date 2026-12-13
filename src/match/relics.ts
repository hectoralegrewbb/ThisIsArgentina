import type { Team } from '../core/gameState';
import type { GridPoint } from '../maps/types';
import type { UnitRole } from '../units/types';

/**
 * Recolectables al estilo de las reliquias: aparecen en el medio del mapa, una tropa a pie los
 * levanta y los tiene que llevar hasta su base. Si la voltean en el camino, queda tirado y lo puede
 * levantar cualquiera. Lógica pura: no sabe de Phaser.
 */
export type RelicKind = 'choripan' | 'maletin' | 'jubilados' | 'ensobrados';

export interface RelicDef {
  name: string;
  icon: string;
  /** Qué da al llegar a la base, en pocas palabras para el aviso. */
  reward: string;
  influence: number;
  /** Fracción de vida que recuperan todas las tropas del bando. */
  healPct?: number;
  /** Producción más rápida por un rato. */
  production?: { mult: number; seconds: number };
  /** Más daño para todo el bando por un rato. */
  dmg?: { mult: number; seconds: number };
}

export const relicDefs: Record<RelicKind, RelicDef> = {
  choripan: { name: 'Puesto de choripanes', icon: '🌭', reward: '+100 de Influencia y tus tropas recuperan 40% de vida', influence: 100, healPct: 0.4 },
  maletin: { name: 'Maletín con sobornos', icon: '💼', reward: '+300 de Influencia en el acto', influence: 300 },
  jubilados: {
    name: 'Plata de los jubilados',
    icon: '👴',
    reward: '+150 de Influencia y producís 30% más rápido por 60 s',
    influence: 150,
    production: { mult: 1.3, seconds: 60 },
  },
  ensobrados: {
    name: 'Periodistas ensobrados',
    icon: '📰',
    reward: '+100 de Influencia y tus tropas pegan 15% más por 45 s',
    influence: 100,
    dmg: { mult: 1.15, seconds: 45 },
  },
};

export const relicKinds = Object.keys(relicDefs) as RelicKind[];

export const relicRules = {
  /** Segundos hasta el primero y entre uno y otro. */
  firstAt: 40,
  every: 45,
  /** Cuántos puede haber a la vez en el mapa (tirados o en viaje). */
  maxOnMap: 2,
  /** A qué distancia una tropa lo levanta. */
  pickupRadius: 0.9,
  /** Llega cuando el que lo lleva está así de cerca del centro de su base. */
  deliverRadius: 4.2,
  /** Quien lo lleva camina más lento. */
  carrySpeed: 0.8,
  /** Lugares justos: casi a la misma distancia de las dos bases y lejos de ambas. */
  fairSlack: 1.5,
  minFromBase: 7,
  /** Separación mínima entre dos recolectables. */
  apart: 4,
};

/** Solo la gente a pie carga: los vehículos no. */
export const canCarry = (role: UnitRole): boolean => role === 'melee' || role === 'ranged';

export interface Relic {
  id: string;
  kind: RelicKind;
  pos: GridPoint;
  carrierId: string | null;
  carrierTeam: Team | null;
}

export interface RelicUnit {
  id: string;
  team: Team;
  role: UnitRole;
  pos: GridPoint;
}

export interface RelicWorld {
  /** Tropas vivas (sin edificios). */
  units(): RelicUnit[];
  /** Centro de la base de cada bando. */
  home(team: Team): GridPoint;
}

export type RelicEvent =
  | { type: 'spawned'; relic: Relic }
  | { type: 'picked'; relic: Relic; team: Team; carrierId: string }
  | { type: 'dropped'; relic: Relic; team: Team }
  | { type: 'delivered'; relic: Relic; team: Team };

const dist = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/**
 * Casillas donde puede aparecer uno: libres, en el medio y a la misma distancia de todas las bases.
 * Con cuatro bases el centro parejo es chico: si casi no hay lugar, se afloja la tolerancia.
 */
export function fairSpots(cols: number, rows: number, walkable: (col: number, row: number) => boolean, homes: GridPoint[]): GridPoint[] {
  const pick = (slack: number): GridPoint[] => {
    const spots: GridPoint[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (!walkable(col, row)) continue;
        const cell = { col: col + 0.5, row: row + 0.5 };
        const gaps = homes.map((home) => dist(cell, home));
        if (Math.max(...gaps) - Math.min(...gaps) <= slack && Math.min(...gaps) >= relicRules.minFromBase) spots.push(cell);
      }
    }
    return spots;
  };
  const strict = pick(relicRules.fairSlack);
  return strict.length >= 12 || homes.length <= 2 ? strict : pick(relicRules.fairSlack * 2.5);
}

export class RelicField {
  private items: Relic[] = [];
  private elapsed = 0;
  private nextAt = relicRules.firstAt;
  private made = 0;
  private lastKind: RelicKind | null = null;

  constructor(
    private readonly spots: GridPoint[],
    private readonly random: () => number = Math.random,
  ) {}

  get relics(): readonly Relic[] {
    return this.items;
  }

  carriedBy(unitId: string): Relic | undefined {
    return this.items.find((relic) => relic.carrierId === unitId);
  }

  /** Pone uno en un lugar (también lo usa el modo de prueba). */
  spawn(kind: RelicKind, pos: GridPoint): Relic {
    this.made += 1;
    const relic: Relic = { id: `relic${this.made}`, kind, pos: { ...pos }, carrierId: null, carrierTeam: null };
    this.items.push(relic);
    this.lastKind = kind;
    return relic;
  }

  step(dt: number, world: RelicWorld): RelicEvent[] {
    this.elapsed += dt;
    const events: RelicEvent[] = [];
    const units = world.units();
    const byId = new Map(units.map((unit) => [unit.id, unit]));
    const spawned = this.trySpawn();
    if (spawned) events.push({ type: 'spawned', relic: spawned });

    for (const relic of [...this.items]) {
      if (relic.carrierId) {
        const carrier = byId.get(relic.carrierId);
        if (!carrier) {
          const team = relic.carrierTeam!;
          relic.carrierId = null;
          relic.carrierTeam = null;
          events.push({ type: 'dropped', relic, team });
          continue;
        }
        relic.pos = { ...carrier.pos };
        if (dist(carrier.pos, world.home(carrier.team)) <= relicRules.deliverRadius) {
          this.items = this.items.filter((item) => item !== relic);
          events.push({ type: 'delivered', relic, team: carrier.team });
        }
        continue;
      }
      const taker = this.closestTaker(relic, units);
      if (!taker) continue;
      relic.carrierId = taker.id;
      relic.carrierTeam = taker.team;
      relic.pos = { ...taker.pos };
      events.push({ type: 'picked', relic, team: taker.team, carrierId: taker.id });
    }
    return events;
  }

  private closestTaker(relic: Relic, units: RelicUnit[]): RelicUnit | null {
    let best: RelicUnit | null = null;
    let bestDist = relicRules.pickupRadius;
    for (const unit of units) {
      if (!canCarry(unit.role) || this.carriedBy(unit.id)) continue;
      const d = dist(unit.pos, relic.pos);
      if (d <= bestDist) {
        best = unit;
        bestDist = d;
      }
    }
    return best;
  }

  private trySpawn(): Relic | null {
    if (this.elapsed < this.nextAt) return null;
    this.nextAt = this.elapsed + relicRules.every;
    if (this.items.length >= relicRules.maxOnMap) return null;
    const free = this.spots.filter((spot) => this.items.every((relic) => dist(relic.pos, spot) >= relicRules.apart));
    if (!free.length) return null;
    const spot = free[Math.floor(this.random() * free.length)];
    const kinds = relicKinds.filter((kind) => kind !== this.lastKind);
    return this.spawn(kinds[Math.floor(this.random() * kinds.length)], spot);
  }
}

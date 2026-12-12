import type { GridPoint } from '../maps/types';

/**
 * Curas con cosas nuestras (GDD §7.2.1, regla 2). Lógica pura: no conoce Phaser.
 * - hospital: el hospital público cura fuerte a los de alrededor y, mientras lo tengas ocupado,
 *   devuelve de a una las tropas que cayeron.
 * - kiosk: el kiosco de la esquina; el primero que llega se lleva un alfajor y una gaseosa que curan
 *   a los de cerca, y al rato hay de nuevo.
 * - milanesa / choripan: se agarran una sola vez y curan a todos los de alrededor.
 */
export type CureKind = 'hospital' | 'kiosk' | 'milanesa' | 'choripan';

export interface CureUnit {
  id: string;
  pos: GridPoint;
  hp: number;
  maxHp: number;
}

export type CureEvent =
  | { type: 'heal'; spotId: string; unitId: string; amount: number; burst: boolean }
  | { type: 'eaten'; spotId: string; by: string; healed: number }
  | { type: 'restock'; spotId: string }
  | { type: 'revive'; spotId: string }
  | { type: 'reviveProgress'; spotId: string; share: number };

export const cureRules = {
  /** Fracción de la vida por segundo a los que están en el hospital. */
  hospitalHeal: 0.07,
  hospitalRadius: 2.6,
  /** Segundos con el hospital ocupado para que vuelva una tropa caída. */
  reviveEvery: 9,
  /** Si lo dejás vacío, lo avanzado se enfría de a poco. */
  reviveCool: 0.5,
  /** Distancia para agarrar algo de comer. */
  grabReach: 1.3,
  kioskRestock: 40,
  burst: { kiosk: { share: 0.35, radius: 3 }, milanesa: { share: 0.6, radius: 3.6 }, choripan: { share: 0.45, radius: 3.2 } },
} as const;

export interface CureSpot {
  id: string;
  kind: CureKind;
  center: GridPoint;
  tag?: string;
  /** Kiosco: segundos que faltan para que haya de nuevo (0 = hay). */
  restockIn: number;
  /** Hospital: segundos acumulados con gente adentro. */
  reviveClock: number;
  gone: boolean;
}

const near = (a: GridPoint, b: GridPoint, radius: number): boolean => Math.hypot(a.col - b.col, a.row - b.row) <= radius;

export class CureField {
  private readonly spots: CureSpot[] = [];
  private nextId = 0;

  add(kind: CureKind, center: GridPoint, tag?: string): CureSpot {
    const spot: CureSpot = { id: `cure${this.nextId++}`, kind, center, tag, restockIn: 0, reviveClock: 0, gone: false };
    this.spots.push(spot);
    return spot;
  }

  /** Saca los de esas etiquetas (eventos del guion); devuelve los que se fueron. */
  clear(tags: string[]): CureSpot[] {
    const out = this.spots.filter((spot) => !spot.gone && spot.tag && tags.includes(spot.tag));
    out.forEach((spot) => (spot.gone = true));
    return out;
  }

  list(): readonly CureSpot[] {
    return this.spots.filter((spot) => !spot.gone);
  }

  /**
   * Avanza `dt` segundos con la tropa propia viva y cuántas caídas esperan volver.
   * Devuelve lo que pasó, para que la escena lo muestre.
   */
  step(dt: number, mine: CureUnit[], fallen: number): CureEvent[] {
    const events: CureEvent[] = [];
    let waiting = fallen;
    for (const spot of this.spots) {
      if (spot.gone) continue;
      if (spot.kind === 'hospital') waiting -= this.stepHospital(spot, dt, mine, waiting, events);
      else this.stepSnack(spot, dt, mine, events);
    }
    return events;
  }

  private stepHospital(spot: CureSpot, dt: number, mine: CureUnit[], waiting: number, events: CureEvent[]): number {
    const inside = mine.filter((unit) => near(unit.pos, spot.center, cureRules.hospitalRadius));
    inside.filter((unit) => unit.hp < unit.maxHp).forEach((unit) => {
      events.push({ type: 'heal', spotId: spot.id, unitId: unit.id, amount: unit.maxHp * cureRules.hospitalHeal * dt, burst: false });
    });
    if (waiting <= 0) {
      spot.reviveClock = 0;
      return 0;
    }
    spot.reviveClock = inside.length ? spot.reviveClock + dt : Math.max(0, spot.reviveClock - dt * cureRules.reviveCool);
    if (spot.reviveClock >= cureRules.reviveEvery) {
      spot.reviveClock = 0;
      events.push({ type: 'revive', spotId: spot.id });
      return 1;
    }
    if (inside.length) events.push({ type: 'reviveProgress', spotId: spot.id, share: spot.reviveClock / cureRules.reviveEvery });
    return 0;
  }

  private stepSnack(spot: CureSpot, dt: number, mine: CureUnit[], events: CureEvent[]): void {
    if (spot.restockIn > 0) {
      spot.restockIn = Math.max(0, spot.restockIn - dt);
      if (spot.restockIn === 0) events.push({ type: 'restock', spotId: spot.id });
      return;
    }
    const taker = mine.find((unit) => near(unit.pos, spot.center, cureRules.grabReach));
    if (!taker) return;
    const burst = cureRules.burst[spot.kind as Exclude<CureKind, 'hospital'>];
    const healed = mine.filter((unit) => unit.hp < unit.maxHp && near(unit.pos, spot.center, burst.radius));
    healed.forEach((unit) => events.push({ type: 'heal', spotId: spot.id, unitId: unit.id, amount: unit.maxHp * burst.share, burst: true }));
    events.push({ type: 'eaten', spotId: spot.id, by: taker.id, healed: healed.length });
    if (spot.kind === 'kiosk') spot.restockIn = cureRules.kioskRestock;
    else spot.gone = true;
  }
}

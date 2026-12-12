import type { GridPoint } from '../maps/types';

/** Órdenes que el jugador puede dar desde el HUD, el teclado o el clic derecho. */
export type OrderKind = 'move' | 'attack' | 'defend' | 'guard' | 'patrol' | 'returnBase' | 'repair' | 'stop';

/** Las que necesitan un destino en el mapa antes de ejecutarse. */
export const targetedOrderKinds = ['move', 'attack', 'patrol', 'repair'] as const;
export type TargetedOrderKind = (typeof targetedOrderKinds)[number];

export const needsTarget = (kind: OrderKind): kind is TargetedOrderKind => (targetedOrderKinds as readonly string[]).includes(kind);

/** Estado interno de cada unidad: qué está haciendo y respecto de qué punto. */
export type Order =
  | { kind: 'idle'; anchor: GridPoint }
  | { kind: 'move'; target: GridPoint }
  | { kind: 'attack'; targetId: string | null; target: GridPoint }
  | { kind: 'defend'; anchor: GridPoint }
  | { kind: 'guard'; anchor: GridPoint }
  | { kind: 'patrol'; a: GridPoint; b: GridPoint; towardsB: boolean }
  | { kind: 'returnBase'; target: GridPoint }
  | { kind: 'repair'; targetId: string; target: GridPoint };

export interface OrderInfo {
  label: string;
  key: string;
  hint: string;
}

/** Textos para el HUD y atajos de PC (sin chocar con las flechas de cámara). */
export const orderInfo: Record<OrderKind, OrderInfo> = {
  move: { label: 'Mover', key: 'M', hint: 'Elegí a dónde moverse' },
  attack: { label: 'Atacar', key: 'A', hint: 'Elegí un rival o un punto para avanzar atacando' },
  defend: { label: 'Defender', key: 'D', hint: 'Se plantan: no persiguen y reciben menos daño' },
  guard: { label: 'Guardia', key: 'G', hint: 'Cuidan la zona y vuelven a su lugar' },
  patrol: { label: 'Patrullar', key: 'P', hint: 'Elegí hasta dónde patrullar' },
  returnBase: { label: 'A la base', key: 'B', hint: 'Vuelven a la Unidad Básica' },
  repair: { label: 'Reparar', key: 'R', hint: 'Tocá un edificio tuyo dañado (los vehículos no reparan)' },
  stop: { label: 'Detener', key: 'S', hint: 'Frenan y esperan' },
};

export const orderKinds = Object.keys(orderInfo) as OrderKind[];

/** Cómo se ve la orden actual en el panel de unidad. */
export function describeOrder(order: Order, activity: 'idle' | 'moving' | 'attacking'): string {
  if (order.kind === 'repair') return activity === 'attacking' ? 'Reparando' : 'Yendo a reparar';
  if (activity === 'attacking') return 'Combatiendo';
  switch (order.kind) {
    case 'move':
      return 'Moviéndose';
    case 'attack':
      return order.targetId ? 'Yendo al ataque' : 'Avanzando al ataque';
    case 'defend':
      return 'Defendiendo';
    case 'guard':
      return 'En guardia';
    case 'patrol':
      return 'Patrullando';
    case 'returnBase':
      return 'Volviendo a la base';
    default:
      return 'Esperando órdenes';
  }
}

import type { Order } from './orders';

/**
 * Auto-respuesta: una tropa a la que le pegan devuelve el golpe aunque el agresor esté fuera de
 * su radio de alerta, y avisa a los compañeros cercanos. No aplica a quien tiene una orden que
 * manda más que defenderse: mantener posición, reparar, replegarse a la base o atacar a alguien puntual.
 */

/** Segundos que una tropa recuerda quién le pegó. */
export const retaliateMemory = 4;
/** Casillas máximas que persigue al agresor antes de soltarlo. */
export const retaliateReach = 9;
/** Radio en el que los compañeros se enteran del ataque y vienen a ayudar. */
export const helpRadius = 4.5;

/** ¿Esta orden deja que la tropa salga a responder? */
export function canRetaliate(order: Order): boolean {
  switch (order.kind) {
    case 'defend':
    case 'repair':
    case 'returnBase':
      return false;
    case 'attack':
      return !order.targetId;
    default:
      return true;
  }
}

/** ¿El recuerdo del agresor sigue fresco? */
export const isFresh = (provokedAt: number, now: number): boolean => now - provokedAt <= retaliateMemory;

import { counterOf } from '../../units/counters';
import type { UnitRole } from '../../units/types';

/** Nombres cortos de rol para que las ventajas entren en una línea en el celular. */
const shortRole: Record<Exclude<UnitRole, 'structure'>, string> = { melee: 'Cuerpo a cuerpo', ranged: 'Distancia', tank: 'Tanques' };

/** Texto para el tooltip de producir: "Fuerte contra Distancia. Débil contra Tanques." */
export function counterText(role: UnitRole): string {
  const counter = counterOf(role);
  return counter ? `Fuerte contra ${shortRole[counter.strong]}. Débil contra ${shortRole[counter.weak]}.` : '';
}

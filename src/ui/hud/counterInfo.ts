import { counterOf } from '../../units/counters';
import type { UnitRole } from '../../units/types';
import { h } from '../dom';

/** Nombres cortos de rol para que las ventajas entren en una línea en el celular. */
const shortRole: Record<Exclude<UnitRole, 'structure'>, string> = { melee: 'Cuerpo a cuerpo', ranged: 'Distancia', tank: 'Tanques' };

/** Texto para el tooltip de producir: "Fuerte contra Distancia. Débil contra Tanques." */
export function counterText(role: UnitRole): string {
  const counter = counterOf(role);
  return counter ? `Fuerte contra ${shortRole[counter.strong]}. Débil contra ${shortRole[counter.weak]}.` : '';
}

/** Dos chips de la ficha de unidad: a quién le gana (verde) y de quién cuidarse (rojo). */
export function counterChips(role: UnitRole): HTMLElement[] {
  const counter = counterOf(role);
  if (!counter) return [];
  const chip = (kind: 'strong' | 'weak', target: keyof typeof shortRole): HTMLElement =>
    h('span', { class: `stat counterChip counterChip--${kind}`, title: kind === 'strong' ? `Pega 30% más fuerte a ${shortRole[target]}` : `${shortRole[target]} le pega 30% más fuerte` }, [
      h('span', { class: 'counterChip__mark', 'aria-hidden': 'true', text: kind === 'strong' ? '▲' : '▼' }),
      h('span', { class: 'stat__label', text: kind === 'strong' ? 'Fuerte vs' : 'Débil vs' }),
      h('span', { class: 'stat__value', text: shortRole[target] }),
    ]);
  return [chip('strong', counter.strong), chip('weak', counter.weak)];
}

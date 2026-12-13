import { counterOf } from '../../units/counters';
import { roleLabels, type UnitDef } from '../../units/types';
import { h } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { counterText } from './counterInfo';

/** Roles en una palabra, para que las ventajas entren siempre en la fila corta. */
const tinyRole = { melee: 'Cuerpo', ranged: 'Distancia', tank: 'Tanques' } as const;

const chip = (icon: PixelIcon, value: string, label: string, extra = ''): HTMLElement =>
  h('span', { class: `quickStat ${extra}`.trim(), title: label, 'aria-label': `${label}: ${value}` }, [
    pixelIcon(icon),
    h('span', { class: 'quickStat__value', text: value }),
  ]);

/**
 * Fila corta que se ve siempre en la ficha: vida, daño, rango, velocidad y ventajas.
 * Devuelve también el nodo de vida para refrescarlo sin redibujar.
 */
export function quickStats(def: UnitDef): { el: HTMLElement; hp: HTMLElement } {
  const hp = chip('heart', `${def.hp}/${def.hp}`, 'Vida', 'quickStat--hp');
  const row = h('div', { class: 'quickStats' }, [hp]);
  if (def.dmg > 0) row.append(chip('attack', String(def.dmg), 'Daño'), chip('center', String(def.range), 'Rango'));
  if (def.speed > 0) row.append(chip('speed', String(def.speed), 'Velocidad'));
  const counter = counterOf(def.role);
  if (counter) {
    row.append(
      h('span', { class: 'quickStat quickStat--strong', title: `Pega 30% más fuerte a ${tinyRole[counter.strong]}` }, [h('span', { class: 'quickStat__arrow', 'aria-hidden': 'true' }, [pixelIcon('arrowUp')]), h('span', { class: 'quickStat__value', text: tinyRole[counter.strong] })]),
      h('span', { class: 'quickStat quickStat--weak', title: `${tinyRole[counter.weak]} le pega 30% más fuerte` }, [h('span', { class: 'quickStat__arrow', 'aria-hidden': 'true' }, [pixelIcon('arrowDown')]), h('span', { class: 'quickStat__value', text: tinyRole[counter.weak] })]),
    );
  }
  return { el: row, hp: hp.querySelector<HTMLElement>('.quickStat__value') ?? hp };
}

/** Lo que se abre con "Ficha": la explicación completa, con espacio para leer. */
export function sheetDetails(def: UnitDef): HTMLElement {
  const line = (label: string, text: string): HTMLElement =>
    h('p', { class: 'unitSheet__line' }, [h('strong', { text: `${label} ` }), h('span', { text })]);
  const counter = counterText(def.role);
  return h('div', { class: 'unitSheet', id: `unitSheet-${def.id}` }, [
    line('Rol:', roleLabels[def.role]),
    line('Especial:', def.passive),
    ...(counter ? [line('Ventajas:', `${counter} La ventaja suma 30% de daño.`)] : []),
    line('Costo:', `${def.cost} de Influencia`),
  ]);
}

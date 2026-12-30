import type { FactionDef } from '../../factions/types';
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
 * Los números de una tropa en una fila: vida, daño, rango y velocidad. Devuelve también el nodo
 * de vida para refrescarlo sin redibujar.
 */
export function quickStats(def: UnitDef): { el: HTMLElement; hp: HTMLElement } {
  const hp = chip('heart', `${def.hp}/${def.hp}`, 'Vida', 'quickStat--hp');
  const row = h('div', { class: 'quickStats' }, [hp]);
  if (def.dmg > 0) row.append(chip('attack', String(def.dmg), 'Daño'), chip('center', String(def.range), 'Rango'));
  if (def.speed > 0) row.append(chip('speed', String(def.speed), 'Velocidad'));
  return { el: row, hp: hp.querySelector<HTMLElement>('.quickStat__value') ?? hp };
}

/** A quién le gana y quién le gana, con flecha verde o roja. */
function counterChips(def: UnitDef): HTMLElement | null {
  const counter = counterOf(def.role);
  if (!counter) return null;
  const mark = (side: 'strong' | 'weak', icon: PixelIcon, title: string): HTMLElement =>
    h('span', { class: `quickStat quickStat--${side}`, title }, [h('span', { class: 'quickStat__arrow', 'aria-hidden': 'true' }, [pixelIcon(icon)]), h('span', { class: 'quickStat__value', text: tinyRole[counter[side]] })]);
  return h('div', { class: 'quickStats quickStats--counters' }, [
    mark('strong', 'arrowUp', `Pega 30% más fuerte a ${tinyRole[counter.strong]}`),
    mark('weak', 'arrowDown', `${tinyRole[counter.weak]} le pega 30% más fuerte`),
  ]);
}

/**
 * "Ficha de afiliación": la foto, los datos a máquina y el sello de la facción. Es papel, no un
 * cuadro: se lee, se cierra y se sigue.
 */
export function unitFicha(def: UnitDef, faction: FactionDef, photo: Element): HTMLElement {
  const line = (label: string, text: string): HTMLElement => h('p', { class: 'unitSheet__line' }, [h('strong', { text: `${label} ` }), h('span', { text })]);
  const counter = counterText(def.role);
  const counters = counterChips(def);
  return h('article', { class: 'ficha unitSheet', id: `unitSheet-${def.id}`, 'aria-label': `Ficha de ${def.name}` }, [
    h('header', { class: 'ficha__head' }, [h('span', { class: 'ficha__form', text: 'Ficha de afiliación' }), h('span', { class: 'ficha__stamp', 'aria-hidden': 'true', text: faction.name })]),
    h('div', { class: 'ficha__photo', 'aria-hidden': 'true' }, [photo]),
    h('div', { class: 'ficha__lines' }, [
      h('h3', { class: 'ficha__name', text: def.name }),
      line('Rol:', roleLabels[def.role]),
      line('Especial:', def.passive),
      ...(counter ? [line('Ventajas:', `${counter} La ventaja suma 30% de daño.`)] : []),
      ...(counters ? [counters] : []),
      line('Costo:', `${def.cost} de Influencia`),
    ]),
  ]);
}

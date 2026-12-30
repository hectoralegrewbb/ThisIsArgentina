import { h } from '../dom';

const segments = 10;

/** Barra de vida por bloques, igual a la de las tropas en el mapa: verde, naranja y rojo. */
export function createHpBar(ratio: number): { el: HTMLElement; set(ratio: number): void } {
  const blocks = Array.from({ length: segments }, () => h('span', { class: 'hpBar__segment' }));
  const el = h('div', { class: 'hpBar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, blocks);
  const set = (value: number): void => {
    const filled = Math.max(value > 0 ? 1 : 0, Math.round(value * segments));
    el.dataset.level = value > 0.5 ? 'high' : value > 0.25 ? 'mid' : 'low';
    el.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    blocks.forEach((block, i) => block.classList.toggle('is-on', i < filled));
  };
  set(ratio);
  return { el, set };
}

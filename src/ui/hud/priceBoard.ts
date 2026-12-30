import type { PriceSnapshot } from '../../story/priceMeter';
import { h, replayClass, setHidden, setText } from '../dom';

/** Cuánto del camino al límite ya recorrió el precio (en escala de subas, no de pesos). */
export const priceRatio = (price: Pick<PriceSnapshot, 'start' | 'value' | 'limit'>): number =>
  Math.max(0, Math.min(1, Math.log(price.value / price.start) / Math.log(price.limit / price.start)));

/** Australes con "A" (como en los carteles de la época): la letra pixel no trae el signo ₳. */
const money = (value: number): string => `A ${value.toLocaleString('es-AR')}`;

/**
 * Cartel de precios en vivo (capítulo de la hiperinflación): el precio grande, la raya del
 * límite y una mecha que se consume hasta la próxima remarcada. Se sacude en rojo al subir y
 * se pone celeste cuando está congelado, así se entiende de un vistazo cómo viene la cosa.
 */
export function createPriceBoard(): { el: HTMLElement; render(price: PriceSnapshot | null): void } {
  const item = h('span', { class: 'price__item', text: '' });
  const value = h('span', { class: 'price__value', text: '' });
  const status = h('span', { class: 'price__status', text: '' });
  const meter = h('span', { class: 'price__meter', 'aria-hidden': 'true' }, [h('span', { class: 'price__fill' }), h('span', { class: 'price__fuse' })]);
  const el = h('span', { class: 'goal__price price', hidden: true }, [h('span', { class: 'price__row' }, [item, value, status]), meter]);
  let last = 0;

  const render = (price: PriceSnapshot | null): void => {
    setHidden(el, !price);
    if (!price) {
      last = 0;
      return;
    }
    setText(item, price.item);
    setText(value, money(price.value));
    if (last && price.value > last) replayClass(el, 'is-up');
    last = price.value;
    const frozen = price.stopped || price.frozen > 0;
    el.dataset.state = frozen ? 'frozen' : price.pace < 1 ? 'slow' : 'running';
    setText(status, price.stopped ? 'Parado' : price.frozen > 0 ? `Congelado ${price.frozen} s` : price.pace < 1 ? 'Más lento' : '');
    meter.style.setProperty('--ratio', priceRatio(price).toFixed(3));
    meter.style.setProperty('--next', (1 - price.next).toFixed(3));
    el.setAttribute('aria-label', `${price.item}: ${money(price.value)}, se pierde a ${money(price.limit)}`);
  };
  return { el, render };
}

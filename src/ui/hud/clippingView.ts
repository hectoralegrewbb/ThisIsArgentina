import type { Clipping } from '../../story/clippings';
import { h } from '../dom';
import { drawClippingArt } from './clippingArt';

export interface ClippingPlay {
  still: boolean;
  /** Cae el diario sobre la mesa. */
  onLand(): void;
  onClose(): void;
}

const landMs = 900;
const hintMs = 1400;

/**
 * Cinemática de fin de misión: la tapa de un diario entra girando, como en las películas
 * viejas, y cuenta lo que pasó. Un toque (o Enter) la cierra y sigue el resumen.
 * Devuelve una función que la cierra desde afuera.
 */
export function showClipping(host: HTMLElement, clipping: Clipping, play: ClippingPlay): () => void {
  const art = drawClippingArt(clipping.art);
  art.className = 'clipping__art';
  art.setAttribute('aria-hidden', 'true');
  const hint = h('p', { class: 'clipping__hint', text: 'Tocá para seguir ▸' });
  const sheet = h('article', { class: 'clipping__paper' }, [
    h('header', { class: 'clipping__mast' }, [h('span', { class: 'clipping__name', text: clipping.paper }), h('span', { class: 'clipping__date', text: clipping.date })]),
    h('h3', { class: 'clipping__headline', text: clipping.headline }),
    h('figure', { class: 'clipping__figure' }, [art, h('figcaption', { class: 'clipping__caption', text: clipping.caption })]),
    h('p', { class: 'clipping__deck', text: clipping.deck }),
  ]);
  const el = h('div', { class: 'clipping', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${clipping.paper}: ${clipping.headline}`, tabindex: '-1' }, [sheet, hint]);
  if (play.still) el.classList.add('is-still');
  host.append(el);

  let closed = false;
  let ready = play.still;
  const timers = [
    window.setTimeout(
      () => {
        ready = true;
        play.onLand();
      },
      play.still ? 0 : landMs,
    ),
    window.setTimeout(() => hint.classList.add('is-on'), play.still ? 0 : hintMs),
  ];

  const close = (): void => {
    if (closed) return;
    closed = true;
    timers.forEach((id) => window.clearTimeout(id));
    window.removeEventListener('keydown', onKey, true);
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), play.still ? 0 : 260);
    play.onClose();
  };
  const tryClose = (): void => {
    if (ready) close();
  };
  function onKey(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    tryClose();
  }
  el.addEventListener('click', tryClose);
  window.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => {
    el.classList.add('is-open');
    el.focus({ preventScroll: true });
  });
  return close;
}

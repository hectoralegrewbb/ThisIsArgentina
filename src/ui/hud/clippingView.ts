import type { Clipping } from '../../story/clippings';
import { h } from '../dom';
import { integerFit, rotateNearest } from '../pixel/pixelTransform';
import { paperWidth, renderClippingPaper, renderPixelLine, spinRoom } from './clippingPaper';

export interface ClippingPlay {
  still: boolean;
  /** Cae el diario sobre la mesa. */
  onLand(): void;
  onClose(): void;
}

const landMs = 900;
const hintMs = 1400;
/** Cuadros por segundo del giro: pocos y marcados, como una animación de pixel art. */
const spinFps = 12;
const turns = 2;

/** Escala entera del diario: entra a lo ancho; si a lo alto no entra, se lee bajando. */
function pickScale(paper: HTMLCanvasElement): number {
  const roomW = window.innerWidth - 16;
  const roomH = window.innerHeight - 64;
  const byWidth = Math.min(4, integerFit(paperWidth, 1, roomW, Infinity));
  const byBoth = Math.min(byWidth, integerFit(paperWidth, paper.height - spinRoom * 2, roomW, roomH));
  return Math.max(byBoth, Math.min(byWidth, 2));
}

/**
 * Cinemática de fin de misión: la tapa de un diario entra girando, como en las películas
 * viejas, y cuenta lo que pasó. Todo es pixel art: la letra es bitmap, el giro va por cuadros
 * con vecino más cercano y el diario se agranda solo en escalas enteras.
 * Un toque (o Enter) la cierra y sigue el resumen. Devuelve una función que la cierra.
 */
export function showClipping(host: HTMLElement, clipping: Clipping, play: ClippingPlay): () => void {
  const paper = renderClippingPaper(clipping);
  const view = h('canvas', { class: 'clipping__paper', 'aria-hidden': 'true' });
  view.width = paper.width;
  view.height = paper.height;
  const hintArt = renderPixelLine('Tocá para seguir ▸', '#f6b40e');
  hintArt.setAttribute('aria-hidden', 'true');
  const hint = h('p', { class: 'clipping__hint' }, [hintArt, h('span', { class: 'srOnly', text: 'Tocá para seguir' })]);
  const text = h('article', { class: 'clipping__text srOnly' }, [
    h('span', { class: 'clipping__name', text: clipping.paper }),
    h('span', { class: 'clipping__date', text: clipping.date }),
    h('h3', { class: 'clipping__headline', text: clipping.headline }),
    h('p', { class: 'clipping__caption', text: clipping.caption }),
    h('p', { class: 'clipping__deck', text: clipping.deck }),
  ]);
  const el = h('div', { class: 'clipping', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${clipping.paper}: ${clipping.headline}`, tabindex: '-1' }, [view, hint, text]);
  const still = play.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) el.classList.add('is-still');
  host.append(el);

  const g = view.getContext('2d');
  const source = paper.getContext('2d')?.getImageData(0, 0, paper.width, paper.height);
  const frame = g?.createImageData(view.width, view.height);
  const showFinal = (): void => {
    if (!g) return;
    g.clearRect(0, 0, view.width, view.height);
    g.drawImage(paper, 0, 0);
  };
  const showSpin = (t: number): void => {
    if (!g || !source || !frame) return;
    const eased = 1 - (1 - t) ** 3;
    rotateNearest(source, frame, -Math.PI * 2 * turns * (1 - eased), 0.06 + 0.94 * eased);
    g.putImageData(frame, 0, 0);
  };

  const fit = (): void => {
    const scale = pickScale(paper);
    el.style.setProperty('--pix', `${scale}px`);
    view.style.width = `${view.width * scale}px`;
    view.style.height = `${view.height * scale}px`;
    hintArt.style.width = `${hintArt.width * scale}px`;
    hintArt.style.height = `${hintArt.height * scale}px`;
    el.classList.toggle('is-tall', (view.height - spinRoom * 2) * scale > window.innerHeight - 64);
  };
  fit();
  window.addEventListener('resize', fit);

  let closed = false;
  let ready = still;
  let raf = 0;
  const land = (): void => {
    ready = true;
    showFinal();
    el.classList.add('is-landed');
    play.onLand();
  };
  if (still) {
    showFinal();
    window.setTimeout(land, 0);
  } else {
    const start = performance.now();
    let shown = -1;
    const tick = (now: number): void => {
      const step = Math.floor(((now - start) / 1000) * spinFps);
      const last = Math.ceil((landMs / 1000) * spinFps);
      if (step >= last) {
        land();
        return;
      }
      if (step !== shown) {
        shown = step;
        showSpin(step / last);
      }
      raf = requestAnimationFrame(tick);
    };
    showSpin(0);
    raf = requestAnimationFrame(tick);
  }
  const hintTimer = window.setTimeout(() => hint.classList.add('is-on'), still ? 0 : hintMs);

  const close = (): void => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(hintTimer);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', fit);
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), still ? 0 : 260);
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
  requestAnimationFrame(() => el.focus({ preventScroll: true }));
  return close;
}

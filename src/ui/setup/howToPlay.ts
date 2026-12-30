import type { GameActions } from '../../core/actions';
import type { EventBus, GameEvents } from '../../core/events';
import type { GameState } from '../../core/gameState';
import type { Store } from '../../core/store';
import { matchRules } from '../../match/rules';
import { counterBonus } from '../../units/counters';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { troopSprite } from '../sprites';

interface HelpPage {
  title: string;
  /** Texto según cómo se juega: táctil o mouse (si es igual, uno solo). */
  text: { touch: string; pointer: string };
  art: (state: GameState) => Element;
}

const same = (text: string): HelpPage['text'] => ({ touch: text, pointer: text });
const iconArt = (...icons: PixelIcon[]) => (): Element =>
  h('span', { class: 'howTo__icons' }, icons.map((icon) => h('span', { class: 'howTo__icon' }, [pixelIcon(icon)])));

/** Ciclo de ventajas con los retratos de tu facción: cuerpo a cuerpo ▶ distancia ▶ tanque ▶ cuerpo a cuerpo. */
const counterArt = (state: GameState): Element => {
  const portrait = (role: 'melee' | 'ranged' | 'tank'): Element => h('span', { class: 'howTo__portrait' }, [troopSprite(state.factionId, role)]);
  const arrow = (): Element => h('span', { class: 'howTo__arrow' }, [pixelIcon('play')]);
  return h('span', { class: 'howTo__cycle' }, [portrait('melee'), arrow(), portrait('ranged'), arrow(), portrait('tank'), arrow(), portrait('melee')]);
};

export const helpPages: HelpPage[] = [
  {
    title: 'Tomá la Casa Rosada',
    text: same(`Ganás si tirás abajo el Centro de Mando rival o si te quedás ${matchRules.objectiveSeconds} segundos con la Casa Rosada del medio del mapa.`),
    art: iconArt('flag', 'star'),
  },
  {
    title: 'Juntá Influencia',
    text: same('Llega sola cada segundo y sube con cada bandera que controlás y con algunos edificios. Con ella sumás tropas, levantás edificios y comprás mejoras. Al subir de nivel se abren tropas nuevas. Si brilla algo dorado en el mapa, levantalo con alguien a pie y llevalo a tu base.'),
    art: iconArt('influence', 'produce', 'build'),
  },
  {
    title: 'Mové a tu gente',
    text: {
      touch: 'Tocá una tropa para elegirla, o mantené y arrastrá para elegir varias. Después tocá el piso para moverlas o a un rival para atacarlo.',
      pointer: 'Arrastrá para elegir tropas y hacé clic derecho en el piso para moverlas o en un rival para atacarlo. Las órdenes también están abajo.',
    },
    art: iconArt('move', 'attack', 'defend'),
  },
  {
    title: 'Quién le gana a quién',
    text: same(`Cuerpo a cuerpo le gana a los de distancia, los de distancia al tanque y el tanque a cuerpo a cuerpo. Con ventaja pegás ${Math.round(counterBonus * 100)}% más y saltan chispas doradas.`),
    art: counterArt,
  },
  {
    title: 'Subí de nivel',
    text: {
      touch: 'Con Influencia juntada y banderas tuyas (una para el Nivel 1, dos para los siguientes), tu facción sube de nivel y destraba habilidades. Están abajo, al lado de las órdenes.',
      pointer: 'Con Influencia juntada y banderas tuyas (una para el Nivel 1, dos para los siguientes), tu facción sube de nivel y destraba habilidades: Q, W y E.',
    },
    art: iconArt('check', 'star'),
  },
  {
    title: 'Mirá el minimapa',
    text: {
      touch: 'Un anillo rojo marca dónde te atacan. El botón Zz junta a las tropas que se quedaron sin órdenes.',
      pointer: 'Un anillo rojo marca dónde te atacan. El botón Zz, o la tecla punto, junta a las tropas que se quedaron sin órdenes.',
    },
    art: iconArt('center', 'pause'),
  },
];

const swipeMin = 48;

export interface HowToPlay {
  el: HTMLElement;
  destroy(): void;
}

/**
 * Guía "Cómo jugar": seis tarjetas cortas con dibujo, se pasan con botones, flechas o deslizando.
 * Se abre desde la elección de facción y desde la pausa; Esc o la última tarjeta la cierran.
 */
export function createHowToPlay(store: Store<GameState>, actions: GameActions, events: EventBus<GameEvents>): HowToPlay {
  let page = 0;
  const art = h('div', { class: 'howTo__art', 'aria-hidden': 'true' });
  const title = h('h2', { class: 'howTo__title', id: 'howToTitle' });
  const text = h('p', { class: 'howTo__text', 'aria-live': 'polite' });
  const step = h('p', { class: 'howTo__step' });
  const dots = h('div', { class: 'howTo__dots', 'aria-hidden': 'true' }, helpPages.map(() => h('span', { class: 'howTo__dot' })));
  const prev = h('button', { class: 'howTo__nav howTo__nav--prev plate', type: 'button', 'aria-label': 'Anterior' }, [h('span', { 'aria-hidden': 'true', text: '‹' })]);
  const next = h('button', { class: 'howTo__next plate', type: 'button' }, [h('span', { text: 'Siguiente' })]);
  const close = h('button', { class: 'howTo__close plate', type: 'button', 'aria-label': 'Cerrar guía' }, [pixelIcon('close')]);
  [prev, next, close].forEach(attachRipple);
  const page$ = h('div', { class: 'howTo__page' }, [art, step, title, text]);
  const card = h('div', { class: 'howTo__card' }, [close, page$, dots, h('div', { class: 'howTo__footer' }, [prev, next])]);
  const backdrop = h('div', { class: 'howTo__backdrop' });
  const el = h('div', { class: 'howTo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'howToTitle', hidden: true }, [backdrop, card]);

  const render = (direction: number): void => {
    const current = helpPages[page];
    const touch = document.body.dataset.input === 'touch';
    art.replaceChildren(current.art(store.getState()));
    title.textContent = current.title;
    text.textContent = touch ? current.text.touch : current.text.pointer;
    step.textContent = `${page + 1} de ${helpPages.length}`;
    [...dots.children].forEach((dot, i) => dot.classList.toggle('is-on', i === page));
    prev.disabled = page === 0;
    const last = page === helpPages.length - 1;
    next.firstElementChild!.textContent = last ? '¡A la plaza!' : 'Siguiente';
    next.classList.toggle('is-last', last);
    if (direction) {
      page$.dataset.direction = direction > 0 ? 'next' : 'prev';
      replayClass(page$, 'is-turning');
    }
  };

  const go = (delta: number): void => {
    const target = page + delta;
    if (target < 0) return;
    if (target >= helpPages.length) return hide();
    page = target;
    actions.tapFeedback();
    render(delta);
  };

  const show = (): void => {
    page = 0;
    render(0);
    el.hidden = false;
    el.classList.remove('is-open');
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      next.focus({ preventScroll: true });
    });
  };

  function hide(): void {
    if (el.hidden) return;
    el.hidden = true;
    el.classList.remove('is-open');
    actions.tapFeedback();
  }

  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  close.addEventListener('click', hide);
  backdrop.addEventListener('click', hide);

  let swipeFrom: number | null = null;
  card.addEventListener('pointerdown', (event) => (swipeFrom = event.clientX));
  card.addEventListener('pointerup', (event) => {
    if (swipeFrom === null) return;
    const dx = event.clientX - swipeFrom;
    swipeFrom = null;
    if (Math.abs(dx) >= swipeMin) go(dx < 0 ? 1 : -1);
  });

  // En captura: mientras la guía está abierta, sus teclas no llegan al juego (Esc no despausa, flechas no mueven la cámara).
  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden) return;
    const handled: Record<string, () => void> = { Escape: hide, ArrowRight: () => go(1), ArrowLeft: () => go(-1) };
    const action = handled[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
    if (event.key !== 'Tab') event.stopImmediatePropagation();
  };
  window.addEventListener('keydown', onKey, true);
  const unsub = events.on('helpRequested', show);
  return {
    el,
    destroy: () => {
      unsub();
      window.removeEventListener('keydown', onKey, true);
    },
  };
}

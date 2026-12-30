import { commandable } from '../../core/gameState';
import { orderInfo, orderKinds, type OrderKind } from '../../units/orders';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

const iconByOrder: Record<OrderKind, PixelIcon> = {
  move: 'move',
  attack: 'attack',
  defend: 'defend',
  guard: 'guard',
  patrol: 'patrol',
  returnBase: 'returnBase',
  repair: 'repair',
  stop: 'stop',
};

/** En celular parado van detrás de "Más": mover y reparar ya salen tocando el mapa. */
const extraOnTouch: readonly OrderKind[] = ['move', 'patrol', 'guard', 'repair'];

/**
 * Botonera de órdenes (aparece con tropas propias elegidas). Mover, atacar y patrullar
 * quedan "armadas" hasta tocar el mapa; el resto se ejecuta al instante. Mientras hay una armada,
 * en el celular la fila se vuelve la consigna y el botón para cancelar.
 */
export function createCommandCard(ctx: HudContext): HudComponent {
  const hintText = h('span', { class: 'commandCard__hintText', text: '' });
  const cancel = h('button', { class: 'commandCard__cancel plate', type: 'button', 'aria-label': 'Cancelar orden (Esc)' }, [h('span', { text: 'Cancelar' })]);
  attachRipple(cancel);
  cancel.addEventListener('click', () => ctx.actions.cancelOrder());
  const hint = h('div', { class: 'commandCard__hint', role: 'status', hidden: true }, [hintText, cancel]);

  const buttons = new Map<OrderKind, HTMLButtonElement>();
  const grid = h('div', { class: 'commandCard__grid', role: 'toolbar', 'aria-label': 'Órdenes' });
  for (const kind of orderKinds) {
    const info = orderInfo[kind];
    const extra = extraOnTouch.includes(kind) ? ' order--extra' : '';
    const button = h('button', { class: `order order--${kind}${extra} plate`, type: 'button', 'data-order': kind, 'data-key': info.key, 'aria-label': `${info.label}. ${info.hint}`, 'data-tip-title': `${info.label} (${info.key})`, 'data-tip': info.hint }, [
      h('span', { class: 'order__icon', 'aria-hidden': 'true' }, [pixelIcon(iconByOrder[kind])]),
      h('span', { class: 'order__label', text: info.label }),
      h('kbd', { class: 'order__key', 'aria-hidden': 'true', text: info.key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => replayClass(button, ctx.actions.requestOrder(kind) ? 'is-pressed' : 'is-denied'));
    buttons.set(kind, button);
    grid.append(button);
  }

  const more = h('button', { class: 'order order--more plate', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Más órdenes' }, [
    h('span', { class: 'order__icon order__icon--more', 'aria-hidden': 'true', text: '•••' }),
    h('span', { class: 'order__label', text: 'Más' }),
  ]);
  attachRipple(more);
  grid.append(more);

  const el = h('section', { class: 'hud__orders commandCard', 'aria-label': 'Órdenes para tus tropas', hidden: true, 'data-more': 'closed' }, [hint, grid]);
  const setMore = (open: boolean): void => {
    el.dataset.more = open ? 'open' : 'closed';
    more.setAttribute('aria-expanded', String(open));
    more.querySelector('.order__label')!.textContent = open ? 'Menos' : 'Más';
  };
  // Las órdenes de más y la ficha de papel se disputan el mismo lugar: abrir una cierra la otra.
  more.addEventListener('click', () => {
    const open = el.dataset.more !== 'open';
    if (open && ctx.store.getState().sheetOpen) ctx.actions.toggleSheet(false);
    else ctx.actions.tapFeedback();
    setMore(open);
    replayClass(more, 'is-pressed');
  });

  const renderPending = (): void => {
    const pending = ctx.store.getState().pendingOrder;
    buttons.forEach((button, kind) => button.setAttribute('aria-pressed', String(kind === pending)));
    hint.hidden = !pending;
    el.dataset.pending = pending ?? '';
    if (!pending) return;
    const touch = document.body.dataset.input === 'touch';
    hintText.textContent = touch ? `${orderInfo[pending].hint}.` : `${orderInfo[pending].hint}. Clic en el mapa · Esc cancela.`;
  };

  const unsubs = [
    ctx.store.select(
      (s) => commandable(s).length > 0,
      (visible) => {
        el.hidden = !visible;
        if (!visible) setMore(false);
        document.body.dataset.commanding = String(visible);
        if (visible) replayClass(el, 'is-entering');
      },
    ),
    ctx.store.select((s) => s.sheetOpen, (open) => open && setMore(false)),
    ctx.store.select((s) => s.pendingOrder, renderPending),
    ctx.events.on('orderIssued', ({ kind }) => {
      const button = buttons.get(kind);
      if (button) replayClass(button, 'is-confirmed');
    }),
  ];
  el.hidden = commandable(ctx.store.getState()).length === 0;
  document.body.dataset.commanding = String(!el.hidden);
  renderPending();

  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      delete document.body.dataset.commanding;
    },
  };
}

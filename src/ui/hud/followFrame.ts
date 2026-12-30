import type { FollowView } from '../../core/gameState';
import { attachRipple, h, replayClass, setHidden } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Marco del recuadro de seguimiento. El contenido lo dibuja una segunda cámara de Phaser
 * en el canvas, justo debajo de este marco (la escena lee su posición con `.pip__view`).
 * Tocar el recuadro intercambia las vistas; 📌 lo fija; ✕ lo cierra.
 */
export function createFollowFrame(ctx: HudContext): HudComponent {
  const label = h('span', { class: 'pip__label' });
  const live = h('span', { class: 'pip__live', 'aria-hidden': 'true' });
  const view = h('button', { class: 'pip__view', type: 'button', 'aria-label': 'Intercambiar con la vista grande' });
  const pin = h('button', { class: 'pip__btn pip__btn--pin', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Fijar el recuadro' }, [pixelIcon('pin')]);
  const close = h('button', { class: 'pip__btn pip__btn--close', type: 'button', 'aria-label': 'Cerrar el recuadro (F)' }, [pixelIcon('close')]);
  [pin, close].forEach(attachRipple);
  const el = h('section', { class: 'hud__pip pip', hidden: true, 'aria-label': 'Recuadro de seguimiento' }, [
    view,
    h('div', { class: 'pip__bar' }, [live, label, pin, close]),
  ]);

  view.addEventListener('click', () => {
    replayClass(el, 'is-swapping');
    ctx.actions.swapFollow();
  });
  pin.addEventListener('click', () => ctx.actions.toggleFollowPin());
  close.addEventListener('click', () => ctx.actions.closeFollow());

  const render = (follow: FollowView | null): void => {
    const wasHidden = el.hidden;
    setHidden(el, !follow);
    document.body.dataset.follow = String(Boolean(follow));
    if (!follow) return;
    if (wasHidden) replayClass(el, 'is-opening');
    const count = follow.ids.length;
    label.textContent = follow.showing === 'spot' ? 'Donde estabas' : count === 1 ? 'Tu tropa' : `Tus ${count} tropas`;
    el.dataset.pinned = String(follow.pinned);
    pin.setAttribute('aria-pressed', String(follow.pinned));
    pin.setAttribute('aria-label', follow.pinned ? 'Soltar el recuadro' : 'Fijar el recuadro');
  };

  const unsub = ctx.store.select((state) => (state.match.phase === 'playing' ? state.follow : null), render);
  render(ctx.store.getState().follow);
  return {
    el,
    destroy: () => {
      unsub();
      delete document.body.dataset.follow;
    },
  };
}

import type { GameState } from '../../core/gameState';
import { offerFor, upgrades } from '../../match/shop';
import { attachRipple, h, replayClass, setHidden, setText } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Los botones de siempre, bajo el pulgar: Producir (con lo que hay en la cola y su avance),
 * Mejoras (con cuántas podés pagar), Todos y Centrar.
 */
export function createActionPad(ctx: HudContext): HudComponent {
  const queueCount = h('span', { class: 'action__badge action__badge--queue', 'aria-hidden': 'true', hidden: true });
  const produce = h('button', { class: 'action action--primary plate', type: 'button', 'data-key': 'U', 'aria-label': 'Producir', 'aria-expanded': 'false', 'aria-controls': 'productionTray', 'data-tip-title': 'Producir (U I O · J K L · C V N)', 'data-tip': 'Tropas y edificios de tu facción. Se pagan con Influencia.' }, [
    h('span', { class: 'action__icon', 'aria-hidden': 'true' }, [pixelIcon('produce')]),
    h('span', { class: 'action__label', text: 'Producir' }),
    queueCount,
    h('span', { class: 'action__progress', 'aria-hidden': 'true' }),
  ]);
  attachRipple(produce);
  produce.addEventListener('click', () => {
    ctx.actions.toggleTray();
    replayClass(produce, 'is-pressed');
  });

  const plain = (icon: PixelIcon, label: string, key: string, tip: string, onPress: () => void, modifier: string): HTMLButtonElement => {
    const button = h('button', { class: `action action--${modifier} plate`, type: 'button', 'data-key': key, 'aria-label': label, 'data-tip-title': `${label} (${key})`, 'data-tip': tip }, [
      h('span', { class: 'action__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { class: 'action__label', text: label }),
      h('kbd', { class: 'action__key', 'aria-hidden': 'true', text: key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => {
      onPress();
      replayClass(button, 'is-pressed');
    });
    return button;
  };
  const shop = plain('star', 'Mejoras', 'T', 'Mejoras que duran toda la partida. El número dice cuántas podés pagar ya.', () => ctx.actions.toggleShop(), 'shop');
  const shopBadge = h('span', { class: 'action__badge action__badge--shop', 'aria-hidden': 'true', hidden: true });
  shop.append(shopBadge);
  const all = plain('all', 'Todos', 'Ctrl+A', 'Elige a todas tus tropas, estén donde estén.', () => ctx.actions.selectAllArmy(), 'all');
  const center = plain('center', 'Centrar', 'Espacio', 'Lleva la cámara a lo que elegiste, o a tu base.', () => ctx.actions.centerCamera(), 'center');
  const el = h('section', { class: 'hud__actions actionPad', 'aria-label': 'Acciones' }, [produce, shop, all, center]);

  const render = (state: GameState): void => {
    produce.setAttribute('aria-expanded', String(state.trayOpen));
    produce.classList.toggle('is-paused', state.production.paused);
    const affordable = upgrades.filter((upgrade) => offerFor(upgrade, state.upgrades, state.level, state.influence).status === 'available').length;
    if (affordable > Number(shopBadge.dataset.count ?? 0)) replayClass(shopBadge, 'is-bumped');
    shopBadge.dataset.count = String(affordable);
    setHidden(shopBadge, affordable === 0);
    setText(shopBadge, String(affordable));
    shop.setAttribute('aria-label', affordable ? `Mejoras. ${affordable} para comprar` : 'Mejoras');
    shop.setAttribute('aria-expanded', String(state.shopOpen));
    const queued = state.production.queue.length;
    setHidden(queueCount, queued === 0);
    setText(queueCount, String(queued));
    produce.style.setProperty('--progress', queued ? state.production.progress.toFixed(3) : '0');
    produce.setAttribute('aria-label', `${queued ? `Producir. ${queued} en cola` : 'Producir'}${state.production.paused ? '. Producción frenada' : ''}`);
  };
  const unsubs = [ctx.store.subscribe(render), ctx.events.on('productionQueued', () => replayClass(queueCount, 'is-bumped'))];
  render(ctx.store.getState());

  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}

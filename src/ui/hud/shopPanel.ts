import type { GameState } from '../../core/gameState';
import { offerFor, roman, upgrades, type Offer, type UpgradeDef } from '../../match/shop';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

const sparkCount = 8;

interface ShopItem {
  upgrade: UpgradeDef;
  button: HTMLButtonElement;
  pips: HTMLElement[];
  tier: HTMLElement;
  price: HTMLElement;
}

/** Chispas que salen del botón al comprar (se borran solas). */
function burst(target: HTMLElement): void {
  for (let i = 0; i < sparkCount; i += 1) {
    const angle = (i / sparkCount) * Math.PI * 2;
    const spark = h('span', { class: 'shopSpark', 'aria-hidden': 'true' });
    spark.style.setProperty('--dx', `${Math.round(Math.cos(angle) * 46)}px`);
    spark.style.setProperty('--dy', `${Math.round(Math.sin(angle) * 30)}px`);
    spark.addEventListener('animationend', () => spark.remove());
    target.append(spark);
  }
}

const priceText = (offer: Offer): string => {
  if (offer.status === 'maxed') return 'Al máximo';
  if (offer.status === 'locked') return `Pide N${offer.needsLevel}`;
  return String(offer.cost);
};

/**
 * Tienda de mejoras: hoja abajo en móvil y tarjeta en PC. Cada mejora es un botón grande
 * con su nivel, lo que da y el precio; comprar estalla en chispas y vibra.
 * La partida sigue corriendo: es una compra rápida, no una pausa.
 */
export function createShopPanel(ctx: HudContext): HudComponent {
  const wallet = h('span', { class: 'shop__walletValue', text: '0' });
  const close = h('button', { class: 'shop__close', type: 'button', 'aria-label': 'Cerrar mejoras (Esc)' }, [pixelIcon('close')]);
  attachRipple(close);
  close.addEventListener('click', () => ctx.actions.toggleShop(false));

  const items: ShopItem[] = upgrades.map((upgrade) => {
    const pips = upgrade.costs.map(() => h('span', { class: 'shopItem__pip', 'aria-hidden': 'true' }));
    const tier = h('span', { class: 'shopItem__tier' });
    const price = h('span', { class: 'shopItem__price' });
    const button = h('button', { class: 'shopItem', type: 'button', 'data-upgrade': upgrade.id }, [
      h('span', { class: 'shopItem__icon', 'aria-hidden': 'true' }, [pixelIcon(upgrade.icon)]),
      h('span', { class: 'shopItem__body' }, [
        h('span', { class: 'shopItem__name' }, [h('span', { text: upgrade.name }), tier]),
        h('span', { class: 'shopItem__desc', text: upgrade.perTier }),
        h('span', { class: 'shopItem__pips' }, pips),
      ]),
      h('span', { class: 'shopItem__cost' }, [h('span', { class: 'shopItem__coin', 'aria-hidden': 'true' }, [pixelIcon('influence')]), price]),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => {
      if (ctx.actions.buyUpgrade(upgrade.id)) {
        replayClass(button, 'is-bought');
        if (!ctx.store.getState().preferences.reducedMotion) burst(button);
      } else replayClass(button, 'is-denied');
    });
    return { upgrade, button, pips, tier, price };
  });

  const card = h('section', { class: 'shop__card', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'shopTitle' }, [
    h('header', { class: 'shop__head' }, [
      h('span', { class: 'shop__badge', 'aria-hidden': 'true' }, [pixelIcon('star')]),
      h('h2', { class: 'shop__title', id: 'shopTitle', text: 'Mejoras' }),
      h('span', { class: 'shop__wallet', 'aria-label': 'Influencia' }, [pixelIcon('influence'), wallet]),
      close,
    ]),
    h('p', { class: 'shop__hint', text: 'Duran toda la partida. Los niveles altos piden N1 o N2.' }),
    h('div', { class: 'shop__list' }, items.map((item) => item.button)),
  ]);
  const backdrop = h('div', { class: 'shop__backdrop', 'aria-hidden': 'true' });
  backdrop.addEventListener('pointerdown', () => ctx.actions.toggleShop(false));
  const el = h('div', { class: 'shop', id: 'shop', hidden: true }, [backdrop, card]);

  const render = (state: GameState): void => {
    wallet.textContent = Math.floor(state.influence).toLocaleString('es-AR');
    items.forEach(({ upgrade, button, pips, tier, price }) => {
      const owned = state.upgrades[upgrade.id];
      const offer = offerFor(upgrade, state.upgrades, state.level, state.influence);
      button.dataset.status = offer.status;
      tier.textContent = owned ? ` ${roman(owned)}` : '';
      pips.forEach((pip, index) => pip.classList.toggle('is-owned', index < owned));
      price.textContent = priceText(offer);
      const next = offer.status === 'maxed' ? 'al máximo' : offer.status === 'locked' ? `nivel ${roman(offer.tier)} pide N${offer.needsLevel}` : `nivel ${roman(offer.tier)} por ${offer.cost} de Influencia`;
      button.setAttribute('aria-label', `${upgrade.name}: ${upgrade.perTier}. ${next}`);
      button.setAttribute('aria-disabled', String(offer.status !== 'available'));
    });
  };

  const setOpen = (open: boolean): void => {
    el.hidden = !open;
    if (!open) return;
    render(ctx.store.getState());
    replayClass(card, 'is-entering');
    (items.find((item) => item.button.dataset.status === 'available')?.button ?? close).focus({ preventScroll: true });
  };

  const unsubs = [
    ctx.store.select((s) => s.shopOpen, setOpen),
    ctx.store.select((s) => s.match.phase, (phase) => phase !== 'playing' && ctx.actions.toggleShop(false)),
    ctx.store.subscribe((state) => state.shopOpen && render(state)),
  ];

  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}

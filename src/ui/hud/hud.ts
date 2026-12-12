import { attachRipple, h } from '../dom';
import { getBreakpoint, getInputMode } from '../layout';
import { createAbilityBar } from './abilityBar';
import { createActionPad } from './actionPad';
import { createCommandCard } from './commandCard';
import { createEndScreen } from './endScreen';
import { createMatchBar } from './matchBar';
import type { HudComponent, HudContext } from './context';
import { createJoystick } from './joystick';
import { createMinimap } from './minimap';
import { createResourceBar } from './resourceBar';
import { createToasts } from './toasts';
import { createSelectionPanel } from './selectionPanel';
import { createShopPanel } from './shopPanel';

/**
 * Monta el HUD en DOM sobre el canvas. El layout lo decide CSS con data-bp (ancho) y
 * data-input (touch/puntero); este módulo solo compone, sincroniza y corre un loop liviano.
 */
export function mountHud(root: HTMLElement, ctx: HudContext): () => void {
  const syncEnvironment = (): void => {
    document.body.dataset.bp = getBreakpoint(window.innerWidth);
    document.body.dataset.input = getInputMode((query) => window.matchMedia(query).matches);
  };
  syncEnvironment();
  document.body.style.setProperty('--faction', ctx.faction.palette.primary);
  document.body.style.setProperty('--factionAccent', ctx.faction.palette.accent);

  const components: HudComponent[] = [
    createResourceBar(ctx),
    createMatchBar(ctx),
    createMinimap(ctx),
    createSelectionPanel(ctx),
    createCommandCard(ctx),
    createActionPad(ctx),
    createAbilityBar(ctx),
    createJoystick(ctx),
    createToasts(ctx),
  ];

  const collapse = h('button', { class: 'hud__collapse collapseToggle', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Ocultar panel (H)' }, [
    h('span', { class: 'collapseToggle__chevron', 'aria-hidden': 'true' }),
  ]);
  attachRipple(collapse);
  collapse.addEventListener('click', () => ctx.actions.toggleHud());

  const dock = h('div', { class: 'hud__dock', 'aria-hidden': 'true' });
  const hud = h('div', { class: 'hud', id: 'hud' }, [dock, ...components.map((c) => c.el), collapse]);
  // La pantalla final va fuera de la grilla del HUD: tapa todo y no empuja nada.
  const endScreen = createEndScreen(ctx);
  const shop = createShopPanel(ctx);
  root.append(hud, shop.el, endScreen.el);

  const unsubCollapse = ctx.store.select(
    (s) => s.hudCollapsed,
    (collapsed) => {
      hud.dataset.collapsed = String(collapsed);
      collapse.setAttribute('aria-expanded', String(!collapsed));
      collapse.setAttribute('aria-label', collapsed ? 'Mostrar panel (H)' : 'Ocultar panel (H)');
    },
  );
  hud.dataset.collapsed = 'false';

  let frame = 0;
  const loop = (now: number): void => {
    components.forEach((component) => component.update?.(now));
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  window.addEventListener('resize', syncEnvironment);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', syncEnvironment);
    unsubCollapse();
    components.forEach((component) => component.destroy());
    endScreen.destroy();
    shop.destroy();
    hud.remove();
    shop.el.remove();
    endScreen.el.remove();
  };
}

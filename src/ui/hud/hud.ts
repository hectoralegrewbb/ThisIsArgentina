import { touchSwitch } from '../../core/preferences';
import { attachRipple, h } from '../dom';
import { getBreakpoint, getHudLayout, getInputMode } from '../layout';
import { createAbilityBar } from './abilityBar';
import { createActionPad } from './actionPad';
import { createAreaToggle } from './areaToggle';
import { createCommandCard } from './commandCard';
import type { HudComponent, HudContext } from './context';
import { createEndScreen } from './endScreen';
import { createFollowFrame } from './followFrame';
import { createGoalTracker } from './goalTracker';
import { createJoystick } from './joystick';
import { createMatchBar } from './matchBar';
import { createMinimap } from './minimap';
import { createPauseMenu } from './pauseMenu';
import { createPlacementBar } from './placementBar';
import { createProductionTray } from './productionTray';
import { createResourceBar } from './resourceBar';
import { createSelectionPanel } from './selectionPanel';
import { createShopPanel } from './shopPanel';
import { createStoryBubble } from './storyBubble';
import { createToasts } from './toasts';
import { createTooltip } from './tooltip';
import { bindTouchCoach } from './touchCoach';
import { createTurnEdges } from './turnEdges';

/** Pestaña que baja la vereda y las órdenes para ver más plaza (o las vuelve a subir). */
function createCollapseToggle(ctx: HudContext): HTMLButtonElement {
  const button = h('button', { class: 'hud__collapse collapseToggle', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Ocultar panel (H)' }, [
    h('span', { class: 'collapseToggle__tab', 'aria-hidden': 'true' }, [h('span', { class: 'collapseToggle__chevron' })]),
  ]);
  attachRipple(button);
  button.addEventListener('click', () => ctx.actions.toggleHud());
  return button;
}

/**
 * Monta el HUD en DOM sobre el canvas. El lugar de cada cosa lo decide el CSS con lo que hay en
 * <body>: data-layout (parado, acostado o PC), data-input (dedo o mouse), data-hand y data-joystick
 * (ajustes del celular), data-phase (menú, partida o final) y data-selected (qué hay elegido).
 * Este módulo solo compone, sincroniza y corre un loop liviano.
 */
export function mountHud(root: HTMLElement, ctx: HudContext): () => void {
  const { body } = document;
  const syncEnvironment = (): void => {
    const input = getInputMode((query) => window.matchMedia(query).matches);
    body.dataset.bp = getBreakpoint(window.innerWidth);
    body.dataset.input = input;
    body.dataset.layout = getHudLayout(window.innerWidth, window.innerHeight, input);
  };
  const syncTouch = (): void => {
    const { preferences } = ctx.store.getState();
    body.dataset.hand = touchSwitch(preferences, 'leftHanded') ? 'left' : 'right';
    body.dataset.joystick = touchSwitch(preferences, 'joystick') ? 'on' : 'off';
  };
  const syncPhase = (): void => {
    body.dataset.phase = ctx.store.getState().match.phase;
  };
  syncEnvironment();
  syncTouch();
  syncPhase();
  body.style.setProperty('--faction', ctx.faction.palette.primary);
  body.style.setProperty('--factionAccent', ctx.faction.palette.accent);

  // La botonera del pulgar: en el celular, habilidades y acciones comparten una sola grilla.
  const area = createAreaToggle(ctx);
  const abilities = createAbilityBar(ctx);
  const actions = createActionPad(ctx);
  const pad = h('div', { class: 'hud__pad' }, [abilities.el, area.el, actions.el]);
  const placed: HudComponent[] = [
    createResourceBar(ctx),
    createMatchBar(ctx),
    createGoalTracker(ctx),
    createMinimap(ctx),
    createFollowFrame(ctx),
    createTurnEdges(ctx),
    createSelectionPanel(ctx),
    createCommandCard(ctx),
    createJoystick(ctx),
    createToasts(ctx),
    createPlacementBar(ctx),
    createProductionTray(ctx),
  ];

  const collapse = createCollapseToggle(ctx);
  const dock = h('div', { class: 'hud__dock', 'aria-hidden': 'true' });
  const hud = h('div', { class: 'hud', id: 'hud' }, [h('div', { class: 'hud__shade', 'aria-hidden': 'true' }), dock, ...placed.map((c) => c.el), pad, collapse]);
  // Lo que tapa todo va fuera de la grilla del HUD: no empuja nada.
  const endScreen = createEndScreen(ctx);
  const shop = createShopPanel(ctx);
  const pause = createPauseMenu(ctx);
  const story = createStoryBubble(ctx);
  const tooltip = createTooltip(root, () => ctx.actions.feel('select'));
  const floating: HudComponent[] = [story, shop, pause, endScreen, tooltip];
  root.append(hud, ...floating.map((c) => c.el));

  const unsubs = [
    ctx.store.select(
      (s) => s.hudCollapsed,
      (collapsed) => {
        hud.dataset.collapsed = String(collapsed);
        collapse.setAttribute('aria-expanded', String(!collapsed));
        collapse.setAttribute('aria-label', collapsed ? 'Mostrar panel (H)' : 'Ocultar panel (H)');
      },
    ),
    // Misión del modo historia: sin producción, tienda ni Influencia (lo oculta el CSS).
    ctx.store.select(
      (s) => s.mission !== null,
      (mission) => {
        hud.dataset.mode = mission ? 'mission' : 'match';
      },
    ),
    ctx.store.select((s) => s.preferences, syncTouch),
    ctx.store.select((s) => s.match.phase, syncPhase),
    bindTouchCoach(ctx),
  ];
  hud.dataset.collapsed = 'false';
  hud.dataset.mode = ctx.store.getState().mission ? 'mission' : 'match';

  const components = [area, abilities, actions, ...placed, ...floating];
  let frame = 0;
  const loop = (): void => {
    // Las recargas corren con el reloj de partida (se frena en pausa), no con el del navegador.
    const gameNow = ctx.actions.now();
    components.forEach((component) => component.update?.(gameNow));
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  window.addEventListener('resize', syncEnvironment);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', syncEnvironment);
    unsubs.forEach((unsub) => unsub());
    components.forEach((component) => component.destroy());
    floating.forEach((component) => component.el.remove());
    hud.remove();
  };
}

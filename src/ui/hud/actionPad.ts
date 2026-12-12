import { priceOf, type GameState } from '../../core/gameState';
import { offerFor, upgrades } from '../../match/shop';
import { isUnlocked, troopDef, troopKinds, unlockLevel, type TroopKind } from '../../units/troops';
import type { UnitDef } from '../../units/types';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { unitPortrait } from '../portraits';
import type { HudComponent, HudContext } from './context';
import { counterText } from './counterInfo';

/** Teclas de los tres edificios. */
export const buildKeys = ['C', 'V', 'N'] as const;

/** Teclas de las seis tropas: las de siempre en U I O, las nuevas en J K L. */
export const troopKeys: Record<TroopKind, string> = { melee: 'U', ranged: 'I', tank: 'O', meleeAlt: 'J', rangedAlt: 'K', tankAlt: 'L' };

interface TrayOption {
  def: UnitDef;
  art: Element;
  key: string;
  run: () => boolean;
  /** ¿Se puede pagar y hay lugar? */
  available: (state: GameState) => boolean;
  /** Nivel que la abre (0 = desde el arranque). */
  unlockAt: number;
}

/**
 * Acciones: Producir (abre la bandeja con las 6 tropas y los 3 edificios), Todos y Centrar.
 * Fila 1: tropas de siempre. Fila 2: las nuevas (con candado hasta su nivel). Fila 3: edificios.
 * El botón de producir muestra la cola: cuántas faltan y el avance de la actual.
 */
export function createActionPad(ctx: HudContext): HudComponent {
  const troopOption = (kind: TroopKind): TrayOption => {
    const def = troopDef(ctx.faction, kind);
    return {
      def,
      art: unitPortrait(ctx.faction.id, kind),
      key: troopKeys[kind],
      run: () => ctx.actions.produce(kind),
      available: (state) => isUnlocked(kind, state.level) && state.influence >= priceOf(state, def.cost) && state.population < state.populationCap,
      unlockAt: unlockLevel[kind],
    };
  };
  const options: TrayOption[] = [
    ...troopKinds.map(troopOption),
    ...ctx.faction.buildings.map((building, slot) => ({
      def: building,
      art: pixelIcon('build'),
      key: buildKeys[slot],
      run: () => ctx.actions.buildStructure(slot),
      available: (state: GameState) => state.influence >= priceOf(state, building.cost) && state.production.buildSlotsFree > 0,
      unlockAt: 0,
    })),
  ];

  const tipOf = (def: UnitDef): string =>
    def.role === 'structure' ? `${def.passive} Elegís dónde levantarlo, cerca de tu base.` : `Vida ${def.hp} · Daño ${def.dmg}. ${def.passive} ${counterText(def.role)}`;
  const trayButtons = options.map((option) => {
    const costText = h('span', { text: String(option.def.cost) });
    const lockText = h('span', { class: 'trayOption__lockText', text: `Nivel ${option.unlockAt}` });
    const isBuilding = option.def.role === 'structure';
    const button = h('button', { class: isBuilding ? 'trayOption trayOption--building' : 'trayOption', type: 'button', 'data-key': option.key, 'aria-label': `${option.def.name}, ${option.def.cost} de Influencia`, 'data-tip-title': `${option.def.name} (${option.key})`, 'data-tip': tipOf(option.def) }, [
      h('span', { class: isBuilding ? 'trayOption__icon' : 'trayOption__icon trayOption__icon--portrait', 'aria-hidden': 'true' }, [option.art]),
      h('span', { class: 'trayOption__name', text: option.def.name }),
      h('span', { class: 'trayOption__cost', 'aria-hidden': 'true' }, [pixelIcon('influence'), costText]),
      h('span', { class: 'trayOption__lock', 'aria-hidden': 'true' }, [pixelIcon('lock'), lockText]),
      h('kbd', { class: 'trayOption__key', 'aria-hidden': 'true', text: option.key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => replayClass(button, option.run() ? 'is-pressed' : 'is-denied'));
    return { button, option, costText };
  });
  let shownLevel = -1;
  const tray = h('div', { class: 'productionTray', id: 'productionTray', role: 'menu', 'aria-label': 'Producir', hidden: true }, trayButtons.map(({ button }) => button));

  const queueCount = h('span', { class: 'action__badge action__badge--queue', 'aria-hidden': 'true', hidden: true });
  const produce = h('button', { class: 'action action--primary', type: 'button', 'data-key': 'U', 'aria-label': 'Producir', 'aria-expanded': 'false', 'aria-controls': 'productionTray', 'data-tip-title': 'Producir (U I O · J K L · C V N)', 'data-tip': 'Tropas y edificios de tu facción. Se pagan con Influencia.' }, [
    h('span', { class: 'action__icon', 'aria-hidden': 'true' }, [pixelIcon('produce')]),
    h('span', { class: 'action__label', text: 'Producir' }),
    queueCount,
    h('span', { class: 'action__progress', 'aria-hidden': 'true' }),
  ]);
  attachRipple(produce);

  const plain = (icon: PixelIcon, label: string, key: string, onPress: () => void, modifier = ''): HTMLButtonElement => {
    const button = h('button', { class: `action ${modifier}`, type: 'button', 'data-key': key, 'aria-label': label, 'data-tip': `${label} (${key})` }, [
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
  const shop = plain('star', 'Mejoras', 'T', () => ctx.actions.toggleShop(), 'action--shop');
  const shopBadge = h('span', { class: 'action__badge action__badge--shop', 'aria-hidden': 'true', hidden: true });
  shop.append(shopBadge);
  const all = plain('all', 'Todos', 'Ctrl+A', () => ctx.actions.selectAllArmy(), 'action--all');
  const center = plain('center', 'Centrar', 'Espacio', () => ctx.actions.centerCamera());
  const el = h('section', { class: 'hud__actions actionPad', 'aria-label': 'Acciones' }, [produce, tray, shop, all, center]);

  const setOpen = (open: boolean): void => {
    tray.hidden = !open;
    produce.setAttribute('aria-expanded', String(open));
    if (open) replayClass(tray, 'is-entering');
  };
  produce.addEventListener('click', () => {
    ctx.actions.tapFeedback();
    setOpen(tray.hidden);
    replayClass(produce, 'is-pressed');
  });
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !tray.hidden) setOpen(false);
  };
  const onOutside = (event: PointerEvent): void => {
    if (!tray.hidden && !el.contains(event.target as Node)) setOpen(false);
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onOutside);

  const render = (state: GameState): void => {
    const discounted = state.costScale < 1;
    trayButtons.forEach(({ button, option, costText }) => {
      button.classList.toggle('is-unaffordable', !option.available(state));
      button.classList.toggle('is-discounted', discounted);
      costText.textContent = String(priceOf(state, option.def.cost));
      const locked = state.level < option.unlockAt;
      const wasLocked = button.classList.contains('is-locked');
      button.classList.toggle('is-locked', locked);
      button.setAttribute('aria-label', locked ? `${option.def.name}, se abre en el nivel ${option.unlockAt}` : `${option.def.name}, ${priceOf(state, option.def.cost)} de Influencia`);
      // Recién abierta: un destello para que se note la tropa nueva.
      if (wasLocked && !locked && shownLevel >= 0) replayClass(button, 'is-unlocked');
    });
    shownLevel = state.level;
    produce.classList.toggle('is-paused', state.production.paused);
    const affordable = upgrades.filter((upgrade) => offerFor(upgrade, state.upgrades, state.level, state.influence).status === 'available').length;
    if (affordable > Number(shopBadge.dataset.count ?? 0)) replayClass(shopBadge, 'is-bumped');
    shopBadge.dataset.count = String(affordable);
    shopBadge.hidden = affordable === 0;
    shopBadge.textContent = String(affordable);
    shop.setAttribute('aria-label', affordable ? `Mejoras. ${affordable} para comprar` : 'Mejoras');
    shop.setAttribute('aria-expanded', String(state.shopOpen));
    const queued = state.production.queue.length;
    queueCount.hidden = queued === 0;
    queueCount.textContent = String(queued);
    produce.style.setProperty('--progress', queued ? state.production.progress.toFixed(3) : '0');
    produce.setAttribute('aria-label', `${queued ? `Producir. ${queued} en cola` : 'Producir'}${state.production.paused ? '. Producción frenada' : ''}`);
  };
  const unsubs = [
    ctx.store.subscribe(render),
    ctx.events.on('productionQueued', () => replayClass(queueCount, 'is-bumped')),
    ctx.events.on('productionMenuRequested', () => setOpen(true)),
    ctx.store.select((s) => s.match.phase, (phase) => phase !== 'playing' && setOpen(false)),
    ctx.store.select((s) => s.placing !== null || s.paused, (busy) => busy && setOpen(false)),
  ];
  render(ctx.store.getState());

  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onOutside);
    },
  };
}

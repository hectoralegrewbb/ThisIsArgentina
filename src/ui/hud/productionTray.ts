import { priceOf, type GameState } from '../../core/gameState';
import { isUnlocked, troopDef, troopKinds, unlockLevel, type TroopKind } from '../../units/troops';
import type { UnitDef } from '../../units/types';
import { attachRipple, h, replayClass, setHidden, setText } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { softBreaks } from '../softBreaks';
import { buildingSprite, troopSprite } from '../sprites';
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
  building: boolean;
  run: () => boolean;
  /** ¿Se puede pagar y hay lugar? */
  available: (state: GameState) => boolean;
  /** Nivel que la abre (0 = desde el arranque). */
  unlockAt: number;
}

/**
 * La bandeja de producción es la vereda de la base: las seis tropas esperando con su cartel de
 * precio y, atrás, los tres edificios con el mismo dibujo que después se levanta. Arriba, la cola
 * en orden, con el avance de la que sale. Queda abierta para encargar varias seguidas.
 */
export function createProductionTray(ctx: HudContext): HudComponent {
  const { faction, actions } = ctx;
  const options: TrayOption[] = [
    ...troopKinds.map((kind): TrayOption => {
      const def = troopDef(faction, kind);
      return {
        def,
        art: troopSprite(faction.id, kind),
        key: troopKeys[kind],
        building: false,
        run: () => actions.produce(kind),
        available: (state) => isUnlocked(kind, state.level) && state.influence >= priceOf(state, def.cost) && state.population < state.populationCap,
        unlockAt: unlockLevel[kind],
      };
    }),
    ...faction.buildings.map((building, slot): TrayOption => ({
      def: building,
      art: buildingSprite(faction.id, building.id) ?? pixelIcon('build'),
      key: buildKeys[slot],
      building: true,
      run: () => actions.buildStructure(slot),
      available: (state) => state.influence >= priceOf(state, building.cost) && state.production.buildSlotsFree > 0,
      unlockAt: 0,
    })),
  ];

  const tipOf = (def: UnitDef): string =>
    def.role === 'structure' ? `${def.passive} Elegís dónde levantarlo, cerca de tu base.` : `Vida ${def.hp} · Daño ${def.dmg}. ${def.passive} ${counterText(def.role)}`;

  const entries = options.map((option) => {
    const costText = h('span', { text: String(option.def.cost) });
    const button = h('button', { class: `trayOption trayOption--${option.building ? 'building' : 'troop'}`, type: 'button', 'data-key': option.key, 'aria-label': `${option.def.name}, ${option.def.cost} de Influencia`, 'data-tip-title': option.def.name, 'data-tip': tipOf(option.def) }, [
      h('span', { class: 'trayOption__stage', 'aria-hidden': 'true' }, [option.art]),
      h('span', { class: 'trayOption__name', text: softBreaks(option.def.name) }),
      h('span', { class: 'trayOption__cost', 'aria-hidden': 'true' }, [pixelIcon('influence'), costText]),
      h('span', { class: 'trayOption__lock', 'aria-hidden': 'true' }, [pixelIcon('lock'), h('span', { class: 'trayOption__lockText', text: `Nivel ${option.unlockAt}` })]),
      h('kbd', { class: 'trayOption__key', 'aria-hidden': 'true', text: option.key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => replayClass(button, option.run() ? 'is-pressed' : 'is-denied'));
    return { button, option, costText };
  });

  const queueList = h('span', { class: 'tray__queue', 'aria-hidden': 'true' });
  const queueText = h('span', { class: 'tray__title', text: 'Producir' });
  const close = h('button', { class: 'tray__close plate', type: 'button', 'aria-label': 'Cerrar producción (Esc)' }, [pixelIcon('close')]);
  attachRipple(close);
  close.addEventListener('click', () => actions.toggleTray(false));

  const row = (label: string, building: boolean): HTMLElement =>
    h('div', { class: `tray__row tray__row--${building ? 'buildings' : 'troops'}`, role: 'group', 'aria-label': label }, entries.filter(({ option }) => option.building === building).map(({ button }) => button));
  const el = h('section', { class: 'productionTray', id: 'productionTray', role: 'dialog', 'aria-label': 'Producir', hidden: true }, [
    h('header', { class: 'tray__head' }, [queueText, queueList, close]),
    row('Tropas', false),
    row('Edificios', true),
  ]);

  let shownQueue = '';
  /** La fila de encargos: se redibuja solo si cambió; el avance va por variable. */
  const renderQueue = ({ production }: GameState): void => {
    const key = production.queue.join(',');
    if (key !== shownQueue) {
      shownQueue = key;
      queueList.replaceChildren(...production.queue.map((kind) => h('span', { class: 'tray__queued' }, [troopSprite(faction.id, kind)])));
      queueText.textContent = production.queue.length ? 'En la fila' : 'Producir';
      el.classList.toggle('has-queue', production.queue.length > 0);
    }
    queueList.style.setProperty('--progress', production.progress.toFixed(3));
    queueList.classList.toggle('is-paused', production.paused);
  };

  let shownLevel = -1;
  const renderOptions = (state: GameState): void => {
    renderQueue(state);
    const discounted = state.costScale < 1;
    entries.forEach(({ button, option, costText }) => {
      const price = priceOf(state, option.def.cost);
      button.classList.toggle('is-unaffordable', !option.available(state));
      button.classList.toggle('is-discounted', discounted);
      setText(costText, String(price));
      const locked = state.level < option.unlockAt;
      const wasLocked = button.classList.contains('is-locked');
      button.classList.toggle('is-locked', locked);
      button.setAttribute('aria-label', locked ? `${option.def.name}, se abre en el nivel ${option.unlockAt}` : `${option.def.name}, ${price} de Influencia`);
      // Recién desbloqueada: un destello la primera vez que se abre la bandeja, para que se note.
      if (wasLocked && !locked && shownLevel >= 0) replayClass(button, 'is-unlocked');
    });
    shownLevel = state.level;
  };

  // El toque de afuera cierra en el cuadro siguiente: así la escena todavía la ve abierta y no
  // toma ese toque como una orden para la tropa.
  const onOutside = (event: PointerEvent): void => {
    if (el.hidden || (event.target instanceof Element && event.target.closest('.productionTray, .action--primary, .buildingSheet__action'))) return;
    requestAnimationFrame(() => actions.toggleTray(false));
  };
  window.addEventListener('pointerdown', onOutside);

  const show = (open: boolean): void => {
    setHidden(el, !open);
    document.body.dataset.tray = String(open);
    if (open) replayClass(el, 'is-entering');
  };
  // Cerrada no trabaja: se pone al día al abrirse.
  const unsubs = [ctx.store.select((s) => s.trayOpen, show), ctx.store.subscribe((state) => state.trayOpen && renderOptions(state))];
  renderOptions(ctx.store.getState());
  show(ctx.store.getState().trayOpen);
  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      window.removeEventListener('pointerdown', onOutside);
      delete document.body.dataset.tray;
    },
  };
}

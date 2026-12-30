// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { createGameEvents } from '../src/core/events';
import { createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { createStore } from '../src/core/store';
import { getFaction } from '../src/factions';
import { mountHud } from '../src/ui/hud/hud';
import { bindKeyboard } from '../src/ui/keyboard';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)', media: query })) as typeof window.matchMedia;
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
  Element.prototype.scrollIntoView = () => undefined;
});

const mount = (haptics = createHaptics({ vibrate: vi.fn(() => true) })) => {
  const store = createStore(createInitialState('peronismo', { haptics: true, reducedMotion: true, sfxVolume: 0.8, musicVolume: 0.5 }));
  const events = createGameEvents();
  const actions = new GameActions(store, events, haptics);
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = mountHud(root, { store, actions, events, faction: getFaction('peronismo') });
  return { root, store, actions, events, unmount };
};

describe('HUD', () => {
  it('monta todas las piezas y marca breakpoint e input', () => {
    const { root, unmount } = mount();
    for (const selector of ['.resourceBar', '.minimap', '.unitPanel', '.actionPad', '.abilityBar', '.joystick', '.collapseToggle']) {
      expect(root.querySelector(selector), selector).not.toBeNull();
    }
    expect(root.querySelectorAll('.ability')).toHaveLength(3);
    expect(document.body.dataset.input).toBe('touch');
    expect(document.body.dataset.bp).toBeDefined();
    unmount();
  });

  it('colapsa y expande con el botón', () => {
    const { root, unmount } = mount();
    const hud = root.querySelector<HTMLElement>('.hud')!;
    root.querySelector<HTMLButtonElement>('.collapseToggle')!.click();
    expect(hud.dataset.collapsed).toBe('true');
    root.querySelector<HTMLButtonElement>('.collapseToggle')!.click();
    expect(hud.dataset.collapsed).toBe('false');
    unmount();
  });

  it('el panel muestra la unidad seleccionada', () => {
    const { root, actions, unmount } = mount();
    actions.setSelection([{ id: 'x', defId: 'tanqueDeAsalto', team: 'enemy', role: 'tank', hpRatio: 0.5, status: 'En guardia' }]);
    expect(root.querySelector('.unitPanel__title')?.textContent).toBe('Tanque de Asalto');
    expect(root.querySelector<HTMLElement>('.commandCard')?.hidden).toBe(true);
    actions.deselect();
    expect(root.querySelector('.unitPanel__title')?.textContent).toBe('Peronismo');
    unmount();
  });

  it('con tropas propias muestra el grupo y la botonera de órdenes', () => {
    const { root, actions, events, unmount } = mount();
    const issued = vi.fn();
    events.on('orderRequested', issued);
    actions.setSelection(
      ['a', 'b', 'c'].map((id) => ({ id, defId: 'militanteDeBase', team: 'player' as const, role: 'melee' as const, hpRatio: 1, status: 'Quietos' })),
      'box',
    );
    expect(root.querySelector('.unitPanel__title')?.textContent).toBe('3 unidades');
    // Las del mismo tipo ocupan un solo lugar, con su cantidad.
    expect(root.querySelectorAll('.squad__tile')).toHaveLength(1);
    expect(root.querySelector('.squad__count')?.textContent).toBe('×3');
    const card = root.querySelector<HTMLElement>('.commandCard')!;
    expect(card.hidden).toBe(false);
    expect(card.querySelectorAll('.order[data-order]')).toHaveLength(8);

    card.querySelector<HTMLButtonElement>('[data-order="attack"]')!.click();
    expect(actions['store'].getState().pendingOrder).toBe('attack');
    expect(card.querySelector('[data-order="attack"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(card.querySelector<HTMLElement>('.commandCard__hint')?.hidden).toBe(false);
    actions.cancelOrder();
    expect(card.querySelector<HTMLElement>('.commandCard__hint')?.hidden).toBe(true);

    card.querySelector<HTMLButtonElement>('[data-order="defend"]')!.click();
    expect(issued).toHaveBeenCalledWith({ kind: 'defend' });
    unmount();
  });

  it('tocar un tipo deja solo a esos; tocarlo de nuevo elige a uno', () => {
    const { root, actions, events, unmount } = mount();
    const picked = vi.fn();
    events.on('selectIdsRequested', picked);
    const troop = (id: string, defId: string, role: 'melee' | 'ranged') => ({ id, defId, team: 'player' as const, role, hpRatio: 1, status: 'Quietos' });
    const squad = [troop('a', 'militanteDeBase', 'melee'), troop('b', 'agitadorDeTribuna', 'ranged'), troop('c', 'militanteDeBase', 'melee')];
    actions.setSelection(squad, 'box');
    root.querySelector<HTMLButtonElement>('.squad__tile')!.click();
    expect(picked).toHaveBeenLastCalledWith({ ids: ['a', 'c'] });
    actions.setSelection([squad[0], squad[2]], 'box');
    root.querySelector<HTMLButtonElement>('.squad__tile')!.click();
    expect(picked).toHaveBeenLastCalledWith({ ids: ['a'] });
    unmount();
  });

  it('la ficha de papel y las órdenes de más se turnan; Escape cierra la ficha sin soltar la tropa', () => {
    const { root, actions, unmount } = mount();
    const troop = { id: 'a', defId: 'militanteDeBase', team: 'player' as const, role: 'melee' as const, hpRatio: 1, status: 'Quietos' };
    actions.setSelection([troop]);
    const sheet = root.querySelector<HTMLElement>('.unitSheet')!;
    const card = root.querySelector<HTMLElement>('.commandCard')!;
    const more = card.querySelector<HTMLButtonElement>('.order--more')!;
    expect(sheet.hidden).toBe(true);
    more.click();
    expect(card.dataset.more).toBe('open');
    root.querySelector<HTMLButtonElement>('.unitPanel__more')!.click();
    expect(sheet.hidden).toBe(false);
    expect(card.dataset.more).toBe('closed');
    more.click();
    expect(sheet.hidden).toBe(true);
    // Con la vida que baja la ficha sigue abierta; al cambiar de tropa se cierra.
    actions.toggleSheet(true);
    actions.setSelection([{ ...troop, hpRatio: 0.5 }], 'silent');
    expect(sheet.hidden).toBe(false);
    const unbind = bindKeyboard(actions, actions['store']);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    expect(sheet.hidden).toBe(true);
    expect(actions['store'].getState().selection).toHaveLength(1);
    actions.toggleSheet(true);
    actions.setSelection([{ ...troop, id: 'b' }]);
    expect(actions['store'].getState().sheetOpen).toBe(false);
    unbind();
    unmount();
  });

  it('donde el navegador no deja vibrar, la pausa lo dice y no ofrece el botón', () => {
    const buttonOf = ({ root }: ReturnType<typeof mount>) => root.querySelector<HTMLButtonElement>('.pauseOption--vibration')!;
    const android = mount();
    expect(buttonOf(android).disabled).toBe(false);
    android.unmount();
    const iphone = mount(createHaptics(undefined));
    expect(buttonOf(iphone).disabled).toBe(true);
    expect(buttonOf(iphone).textContent).toBe('Sin vibración');
    iphone.unmount();
  });

  it('la bandeja de producir se abre con su botón y la cierra Escape antes que la pausa', () => {
    const { root, actions, unmount } = mount();
    const tray = root.querySelector<HTMLElement>('.productionTray')!;
    expect(tray.hidden).toBe(true);
    root.querySelector<HTMLButtonElement>('.action--primary')!.click();
    expect(tray.hidden).toBe(false);
    expect(tray.querySelectorAll('.trayOption')).toHaveLength(9);
    const unbind = bindKeyboard(actions, actions['store']);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    expect(tray.hidden).toBe(true);
    expect(actions['store'].getState().paused).toBe(false);
    unbind();
    unmount();
  });

  it('los avisos salen de a uno: nunca se apilan sobre el mapa', () => {
    const { root, events, unmount } = mount();
    events.emit('notice', { text: 'Uno' });
    events.emit('denied', { reason: 'Dos' });
    events.emit('alert', { text: 'Tres', tone: 'bad' });
    const toasts = [...root.querySelectorAll('.toast')];
    expect(toasts).toHaveLength(1);
    expect(toasts[0].textContent).toBe('Tres');
    unmount();
  });

  it('muestra el aviso de subida de nivel', () => {
    const { root, actions, unmount } = mount();
    actions.setControlledPoints(2);
    actions.gainResources(500);
    expect(root.querySelector('.toast--level')?.textContent).toContain('Movilización');
    unmount();
  });
});

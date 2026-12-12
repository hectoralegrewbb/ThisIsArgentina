// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { createGameEvents } from '../src/core/events';
import { createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { createStore } from '../src/core/store';
import { getFaction } from '../src/factions';
import { mountHud } from '../src/ui/hud/hud';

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

const mount = () => {
  const store = createStore(createInitialState('peronismo', { haptics: true, reducedMotion: true, sfxVolume: 0.8, musicVolume: 0.5 }));
  const events = createGameEvents();
  const actions = new GameActions(store, events, createHaptics({ vibrate: vi.fn(() => true) }));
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
    expect(root.querySelectorAll('.squad__tile')).toHaveLength(3);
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

  it('muestra el aviso de subida de nivel', () => {
    const { root, actions, unmount } = mount();
    actions.setControlledPoints(2);
    actions.gainResources(500);
    expect(root.querySelector('.toast--level')?.textContent).toContain('Movilización');
    unmount();
  });
});

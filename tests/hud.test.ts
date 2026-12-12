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
  const store = createStore(createInitialState('peronismo', { haptics: true, reducedMotion: true }));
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
    actions.select({ unitId: 'x', defId: 'tanqueDeAsalto', team: 'enemy', hpRatio: 0.5 });
    expect(root.querySelector('.unitPanel__title')?.textContent).toBe('Tanque de Asalto');
    actions.select(null);
    expect(root.querySelector('.unitPanel__title')?.textContent).toBe('Peronismo');
    unmount();
  });

  it('muestra el aviso de subida de nivel', () => {
    const { root, actions, unmount } = mount();
    actions.gainResources(0, 500);
    expect(root.querySelector('.toast--level')?.textContent).toContain('Movilización');
    unmount();
  });
});

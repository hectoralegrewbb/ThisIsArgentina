import { describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { createGameEvents } from '../src/core/events';
import { abilityStatus, applyResourceGain, applySpend, cooldownRatio, createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { createStore } from '../src/core/store';
import { getFaction } from '../src/factions';

const prefs = { haptics: true, reducedMotion: false };
const ability = getFaction('peronismo').abilities[0];

describe('estado de juego', () => {
  it('gastar no baja la influencia acumulada ni el nivel', () => {
    let state = createInitialState('peronismo', prefs);
    state = { ...state, ...applyResourceGain(state, 0, 600) };
    expect(state.level).toBe(1);
    state = { ...state, influence: 0 };
    expect(state.influenceTotal).toBe(600);
    expect(state.level).toBe(1);
  });

  it('no deja gastar más oro del que hay', () => {
    const state = createInitialState('peronismo', prefs);
    expect(applySpend(state, 9999)).toBeNull();
    expect(applySpend(state, 50)).toEqual({ gold: state.gold - 50 });
  });

  it('habilidades: bloqueada, lista y en recarga', () => {
    let state = createInitialState('peronismo', prefs);
    expect(abilityStatus(state, ability, 0, 0)).toBe('locked');
    state = { ...state, level: 1 };
    expect(abilityStatus(state, ability, 0, 0)).toBe('ready');
    state = { ...state, abilityReadyAt: [ability.cooldownMs, 0, 0] };
    expect(abilityStatus(state, ability, 0, 0)).toBe('cooldown');
    expect(cooldownRatio(state, ability, 0, ability.cooldownMs / 2)).toBeCloseTo(0.5);
  });
});

describe('acciones', () => {
  const setup = (now = 0) => {
    const store = createStore(createInitialState('peronismo', prefs));
    const events = createGameEvents();
    const vibrate = vi.fn(() => true);
    const actions = new GameActions(store, events, createHaptics({ vibrate }), () => now);
    return { store, events, vibrate, actions };
  };

  it('emite levelUp con vibración al cruzar el umbral', () => {
    const { actions, events, vibrate } = setup();
    const onLevel = vi.fn();
    events.on('levelUp', onLevel);
    actions.gainResources(0, 500);
    expect(onLevel).toHaveBeenCalledWith({ level: 1, abilityName: 'Movilización' });
    expect(vibrate).toHaveBeenCalled();
  });

  it('niega una habilidad bloqueada y avisa por qué', () => {
    const { actions, events } = setup();
    const onDenied = vi.fn();
    events.on('denied', onDenied);
    expect(actions.castAbility(0)).toBe(false);
    expect(onDenied).toHaveBeenCalledWith({ reason: 'Se desbloquea en nivel 1' });
  });

  it('producir descuenta oro y suma población', () => {
    const { actions, store } = setup();
    const before = store.getState();
    expect(actions.produceBasicUnit()).toBe(true);
    expect(store.getState().gold).toBe(before.gold - getFaction('peronismo').units.melee.cost);
    expect(store.getState().population).toBe(before.population + 1);
  });
});

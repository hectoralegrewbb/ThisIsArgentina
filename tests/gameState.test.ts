import { describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { GameClock } from '../src/core/gameClock';
import { createGameEvents } from '../src/core/events';
import { abilityStatus, applyAbilityCast, applyControlledPoints, applyResourceGain, applySpend, cooldownRatio, createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { createStore } from '../src/core/store';
import { getFaction } from '../src/factions';

const prefs = { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 };
const ability = getFaction('peronismo').abilities[0];

describe('estado de juego', () => {
  it('gastar no baja la influencia acumulada ni el nivel', () => {
    let state = { ...createInitialState('peronismo', prefs), controlledPoints: 2 };
    state = { ...state, ...applyResourceGain(state, 600) };
    expect(state.level).toBe(1);
    state = { ...state, influence: 0 };
    expect(state.influenceTotal).toBe(600);
    expect(state.level).toBe(1);
  });

  it('no deja gastar más Influencia de la que hay', () => {
    const state = createInitialState('peronismo', prefs);
    expect(applySpend(state, 9999)).toBeNull();
    expect(applySpend(state, 50)).toEqual({ influence: state.influence - 50 });
  });

  it('el nivel alcanzado no se pierde al perder puntos', () => {
    let state = { ...createInitialState('peronismo', prefs), controlledPoints: 2 };
    state = { ...state, ...applyResourceGain(state, 600) };
    state = { ...state, ...applyControlledPoints(state, 0) };
    expect(state.level).toBe(1);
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
    const actions = new GameActions(store, events, createHaptics({ vibrate }), new GameClock(() => now));
    return { store, events, vibrate, actions };
  };

  it('emite levelUp con vibración al cruzar el umbral', () => {
    const { actions, events, vibrate } = setup();
    const onLevel = vi.fn();
    events.on('levelUp', onLevel);
    actions.setControlledPoints(2);
    actions.gainResources(500);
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

  it('producir descuenta Influencia, reserva población y encola', () => {
    const { actions, store, events } = setup();
    const queued = vi.fn();
    events.on('productionQueued', queued);
    const before = store.getState();
    expect(actions.produce('ranged')).toBe(true);
    const after = store.getState();
    expect(after.influence).toBe(before.influence - getFaction('peronismo').units.ranged.cost);
    expect(after.population).toBe(before.population + 1);
    expect(after.production.queue).toEqual(['ranged']);
    expect(queued).toHaveBeenCalledWith({ kind: 'ranged' });
  });

  it('las tropas nuevas se abren con el nivel', () => {
    const { actions, store, events } = setup();
    const onDenied = vi.fn();
    events.on('denied', onDenied);
    expect(actions.produce('meleeAlt')).toBe(false);
    expect(onDenied).toHaveBeenCalledWith({ reason: 'Camionero del Gremio: se abre en el nivel 1' });
    store.setState({ level: 1 });
    expect(actions.produce('meleeAlt')).toBe(true);
    expect(actions.produce('tankAlt')).toBe(false);
    expect(store.getState().production.queue).toEqual(['meleeAlt']);
  });

  it('no produce sin Influencia ni con la cola llena', () => {
    const { actions, store } = setup();
    store.setState({ influence: 10 });
    expect(actions.produce('tank')).toBe(false);
    store.setState({ influence: 9999, production: { queue: ['melee', 'melee', 'melee', 'melee', 'melee'], progress: 0, buildSlotsFree: 1, paused: false } });
    expect(actions.produce('melee')).toBe(false);
  });

  it('construir entra en modo colocación y paga al confirmar el lugar', () => {
    const { actions, store, events } = setup();
    const requested = vi.fn();
    events.on('buildRequested', requested);
    store.setState({ influence: 500, production: { queue: [], progress: 0, buildSlotsFree: 1, paused: false } });
    expect(actions.buildStructure()).toBe(true);
    expect(store.getState().placing).not.toBeNull();
    expect(store.getState().influence).toBe(500);
    expect(actions.confirmPlacement(3, 4)).toBe(true);
    expect(store.getState().placing).toBeNull();
    expect(store.getState().production.buildSlotsFree).toBe(0);
    expect(store.getState().influence).toBeLessThan(500);
    expect(requested).toHaveBeenCalledWith({ buildingId: 'unidadBasica', col: 3, row: 4 });
    expect(actions.buildStructure()).toBe(false);
  });

  it('cancelar la colocación no gasta nada', () => {
    const { actions, store } = setup();
    store.setState({ influence: 500 });
    actions.buildStructure();
    actions.cancelPlacement();
    expect(store.getState().placing).toBeNull();
    expect(store.getState().influence).toBe(500);
  });

  it('la pausa congela el reloj de partida y bloquea las órdenes', () => {
    let raw = 1000;
    const store = createStore(createInitialState('peronismo', prefs));
    const actions = new GameActions(store, createGameEvents(), createHaptics({ vibrate: () => true }), new GameClock(() => raw));
    store.setState((state) => ({ match: { ...state.match, phase: 'playing' } }));
    actions.togglePause();
    expect(store.getState().paused).toBe(true);
    const frozen = actions.now();
    raw += 5000;
    expect(actions.now()).toBe(frozen);
    expect(actions.produce('melee')).toBe(false);
    actions.togglePause();
    expect(store.getState().paused).toBe(false);
    raw += 100;
    expect(actions.now()).toBe(frozen + 100);
  });

  it('la partida termina una sola vez y la revancha la reinicia', () => {
    const { actions, store, events } = setup();
    const ended = vi.fn();
    const rematch = vi.fn();
    events.on('matchEnded', ended);
    events.on('rematch', rematch);
    actions.endMatch('won', 'base');
    actions.endMatch('lost', 'objective');
    expect(ended).toHaveBeenCalledTimes(1);
    expect(store.getState().match.phase).toBe('won');
    expect(actions.produce('melee')).toBe(false);
    actions.rematch('hard');
    expect(store.getState().match).toMatchObject({ phase: 'playing', difficulty: 'hard', reason: null });
    expect(rematch).toHaveBeenCalledWith({ difficulty: 'hard' });
  });

  it('el Ajuste abarata producir mientras dura', () => {
    const { actions, store } = setup();
    store.setState({ influence: 30, costScale: 0.6 });
    expect(actions.produce('melee')).toBe(true);
    expect(store.getState().influence).toBe(0);
  });

  it('elegir facción arranca la partida con ese rival, o uno al azar distinto', () => {
    const { actions, store } = setup();
    actions.openSetup();
    expect(store.getState().match.phase).toBe('setup');
    actions.startMatch({ factionId: 'zurdos', rival: 'k', difficulty: 'easy', mapId: 'cordoba', leaderId: 'laDelegada' });
    expect(store.getState()).toMatchObject({ factionId: 'zurdos', enemyFactionId: 'k', mapId: 'cordoba', leaderId: 'laDelegada', match: { phase: 'playing', difficulty: 'easy' } });
    expect(['laPresidenta', 'elPinguino', 'elDePatillas']).toContain(store.getState().enemyLeaderId);
    actions.startMatch({ factionId: 'liberales', rival: null, difficulty: 'normal', mapId: 'nueveDeJulio', leaderId: 'noExiste' }, () => 0);
    expect(store.getState().enemyFactionId).not.toBe('liberales');
    expect(store.getState().leaderId).toBe('elEconomista');
    const enemyLeaderId = store.getState().enemyLeaderId;
    actions.endMatch('won', 'base');
    actions.rematch('hard');
    expect(store.getState()).toMatchObject({ factionId: 'liberales', mapId: 'nueveDeJulio', leaderId: 'elEconomista', enemyLeaderId, match: { phase: 'playing', difficulty: 'hard' } });
  });

  it('elegir edificio entra a ubicarlo; otro lo cambia y el mismo lo cancela', () => {
    const { actions, store } = setup();
    store.setState({ influence: 500, production: { ...store.getState().production, buildSlotsFree: 3 } });
    expect(actions.buildStructure(1)).toBe(true);
    const [, second, third] = getFaction(store.getState().factionId).buildings;
    expect(store.getState().placing?.buildingId).toBe(second.id);
    actions.buildStructure(2);
    expect(store.getState().placing?.buildingId).toBe(third.id);
    actions.buildStructure(2);
    expect(store.getState().placing).toBeNull();
  });

  it('la recarga de habilidades se acorta con cooldownScale', () => {
    const { store } = setup();
    const ability = getFaction('peronismo').abilities[0];
    const state = { ...store.getState(), level: 3, cooldownScale: 0.5 };
    const patch = applyAbilityCast(state, ability, 0, 1000);
    expect(patch?.abilityReadyAt?.[0]).toBe(1000 + ability.cooldownMs / 2);
  });
});

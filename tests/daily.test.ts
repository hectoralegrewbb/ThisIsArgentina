import { describe, expect, it } from 'vitest';
import { GameActions } from '../src/core/actions';
import { EventBus, type GameEvents } from '../src/core/events';
import { GameClock } from '../src/core/gameClock';
import { createInitialState, type GameState } from '../src/core/gameState';
import { emptyDaily, loadProgress } from '../src/core/preferences';
import { createStore } from '../src/core/store';
import { createHaptics } from '../src/core/haptics';
import { getMap } from '../src/maps';
import { dailyChallenge, dailyGoals, dailyMet, dayKey, liveStreak, previousDayKey, recordDaily } from '../src/match/dailyChallenge';

const prefs = { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 };
const quietHaptics = createHaptics({ vibrate: () => true });

describe('desafío del día', () => {
  it('la misma fecha da el mismo desafío, con rival distinto y sin el mapa bonus', () => {
    for (let day = 1; day <= 60; day += 1) {
      const key = dayKey(new Date(2026, 11, day));
      const a = dailyChallenge(key);
      expect(dailyChallenge(key)).toEqual(a);
      expect(a.enemyFactionId).not.toBe(a.factionId);
      expect(getMap(a.mapId).bonus).not.toBe(true);
    }
    const week = Array.from({ length: 14 }, (_, i) => dailyChallenge(dayKey(new Date(2026, 11, i + 1))));
    expect(new Set(week.map((c) => `${c.factionId}-${c.goal.id}`)).size).toBeGreaterThan(4);
  });

  it('la dificultad sigue la semana: lunes fácil, finde difícil', () => {
    expect(dailyChallenge('2026-12-14').difficulty).toBe('easy'); // lunes
    expect(dailyChallenge('2026-12-16').difficulty).toBe('normal');
    expect(dailyChallenge('2026-12-12').difficulty).toBe('hard'); // sábado
  });

  it('la racha suma días seguidos, no cuenta dos veces y se corta si pasa un día', () => {
    expect(previousDayKey('2027-01-01')).toBe('2026-12-31');
    let record = recordDaily(emptyDaily(), '2026-12-10');
    record = recordDaily(record, '2026-12-11');
    record = recordDaily(record, '2026-12-11');
    expect(record).toEqual({ last: '2026-12-11', streak: 2, best: 2 });
    expect(liveStreak(record, '2026-12-12')).toBe(2);
    expect(liveStreak(record, '2026-12-13')).toBe(0);
    expect(recordDaily(record, '2026-12-14')).toEqual({ last: '2026-12-14', streak: 1, best: 2 });
  });

  it('hay que ganar y cumplir la condición', () => {
    const challenge = { ...dailyChallenge('2026-12-12'), goal: dailyGoals.fast };
    const base = createInitialState('peronismo', prefs);
    const at = (phase: 'won' | 'lost', elapsed: number): GameState => ({ ...base, match: { ...base.match, phase, elapsed } });
    expect(dailyMet(challenge, at('won', 400))).toBe(true);
    expect(dailyMet(challenge, at('won', 700))).toBe(false);
    expect(dailyMet(challenge, at('lost', 100))).toBe(false);
  });

  it('jugar el desafío arma la partida del día y la revancha lo conserva', () => {
    const store = createStore(createInitialState('derecha', prefs, { phase: 'setup' }));
    const events = new EventBus<GameEvents>();
    const alerts: string[] = [];
    events.on('alert', ({ text }) => alerts.push(text));
    const actions = new GameActions(store, events, quietHaptics, new GameClock(() => 0));
    const today = new Date(2026, 11, 12);
    const challenge = dailyChallenge(dayKey(today));
    actions.startDaily(today);
    const state = store.getState();
    expect(state).toMatchObject({ dailyKey: '2026-12-12', factionId: challenge.factionId, enemyFactionId: challenge.enemyFactionId, mapId: challenge.mapId });
    expect(state.match.difficulty).toBe(challenge.difficulty);
    expect(alerts[0]).toContain('Desafío del día');
    actions.rematch('easy');
    expect(store.getState().dailyKey).toBe('2026-12-12');
  });

  it('ganar cumpliendo la condición guarda la racha', () => {
    const storage = new Map<string, string>();
    const fake = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k), clear: () => storage.clear(), key: () => null, length: 0 };
    Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true });
    const store = createStore(createInitialState('derecha', prefs, { phase: 'setup' }));
    const actions = new GameActions(store, new EventBus<GameEvents>(), quietHaptics, new GameClock(() => 0));
    const today = new Date(2026, 11, 12);
    actions.startDaily(today);
    const challenge = dailyChallenge('2026-12-12');
    // Partida "perfecta" para cualquier condición: rápida, sin bajas, con banderas y edificios.
    store.setState((s) => ({ match: { ...s.match, elapsed: 300, stats: { kills: 10, losses: 0, produced: 10, captured: 5, built: 3, destroyed: 2, specials: 0 } } }));
    expect(challenge.goal.met({ ...store.getState() })).toBe(true);
    actions.endMatch('won', 'base');
    expect(loadProgress(fake as unknown as Storage).daily).toEqual({ last: '2026-12-12', streak: 1, best: 1 });
  });
});

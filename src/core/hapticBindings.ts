import type { GameActions } from './actions';
import { inMatch, type GameState } from './gameState';
import type { Store } from './store';

/**
 * Lo que se siente en la mano sin haber tocado nada: el latido cuando le pegan a tu base y el
 * golpecito de cada tropa que sale. Sale solo del estado; lo que depende de lo que se ve en
 * pantalla (explosiones, caídas) lo dispara la escena.
 */
export function bindHaptics(store: Store<GameState>, actions: Pick<GameActions, 'feel'>): () => void {
  /** En las misiones no hay base: esa barra es la columna y ya vibra cada caída. */
  const skirmish = (): boolean => inMatch(store.getState()) && !store.getState().mission;
  const unsubs = [
    store.select((s) => s.match.bases.player ?? 0, (value, previous) => value < previous && skirmish() && actions.feel('heartbeat')),
    store.select((s) => s.match.stats.produced, (value, previous) => value > previous && skirmish() && actions.feel('recruit')),
  ];
  return () => unsubs.forEach((unsub) => unsub());
}

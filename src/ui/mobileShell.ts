import type { GameState } from '../core/gameState';
import { touchSwitch } from '../core/preferences';
import type { Store } from '../core/store';

interface WakeLockHandle {
  release(): Promise<void>;
}
interface WakeLockCapable {
  wakeLock?: { request(type: 'screen'): Promise<WakeLockHandle> };
}

/**
 * Lo que hace falta para que en el celular se sienta como una app: pantalla completa al empezar
 * (si está prendida en Ajustes) y la pantalla que no se apaga mientras se mira la pelea. Donde el
 * navegador no lo permite (Safari en iPhone no da pantalla completa) no pasa nada.
 */
export function bindMobileShell(store: Store<GameState>, nav: WakeLockCapable = navigator as unknown as WakeLockCapable, doc: Document = document): () => void {
  let wake: WakeLockHandle | null = null;
  const isTouch = (): boolean => doc.body.dataset.input === 'touch';

  const syncWake = async (): Promise<void> => {
    const { match, paused } = store.getState();
    const wanted = match.phase === 'playing' && !paused && !doc.hidden;
    try {
      if (wanted && !wake) wake = (await nav.wakeLock?.request('screen')) ?? null;
      else if (!wanted && wake) {
        const held = wake;
        wake = null;
        await held.release();
      }
    } catch {
      wake = null; // batería baja o sin permiso: la partida sigue igual
    }
  };

  /** Tiene que salir del mismo toque que empieza la partida: por eso no espera nada. */
  const enterFullscreen = (): void => {
    if (!isTouch() || doc.fullscreenElement || !touchSwitch(store.getState().preferences, 'fullscreen')) return;
    void doc.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
  };

  const onVisibility = (): void => {
    // El navegador suelta la pantalla al ocultar la pestaña; al volver hay que pedirla de nuevo.
    if (doc.hidden) wake = null;
    void syncWake();
  };
  doc.addEventListener('visibilitychange', onVisibility);
  const unsubs = [
    store.select(
      (s) => s.match.phase,
      (phase) => {
        if (phase === 'playing') enterFullscreen();
        void syncWake();
      },
    ),
    store.select((s) => s.paused, () => void syncWake()),
    store.select(
      (s) => touchSwitch(s.preferences, 'fullscreen'),
      (on) => {
        if (!on && doc.fullscreenElement) void doc.exitFullscreen().catch(() => undefined);
      },
    ),
  ];
  return () => {
    unsubs.forEach((unsub) => unsub());
    doc.removeEventListener('visibilitychange', onVisibility);
  };
}

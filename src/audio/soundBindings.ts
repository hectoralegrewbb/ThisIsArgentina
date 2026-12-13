import type { EventBus, GameEvents } from '../core/events';
import type { GameState } from '../core/gameState';
import type { Store } from '../core/store';
import type { SoundEngine } from './soundEngine';

/**
 * Conecta el estado del juego con el audio: música según la fase, volumen según preferencias
 * y los sonidos que no pasan por las haptics (monedas, obras, avisos buenos).
 */
export function bindSound(sound: SoundEngine, store: Store<GameState>, events: EventBus<GameEvents>): () => void {
  const syncMusic = (state: GameState): void => {
    const { phase } = state.match;
    if (phase === 'won' || phase === 'lost') {
      sound.stopMusic();
      return;
    }
    // En el menú de inicio suena "Boleta de Pixel"; al entrar a la partida, el tema de la facción.
    if (phase === 'setup') sound.playMenuMusic();
    else sound.playMusic(state.factionId, phase === 'playing' ? 'full' : 'calm');
  };
  syncMusic(store.getState());
  const { sfxVolume, musicVolume } = store.getState().preferences;
  sound.setVolumes(sfxVolume, musicVolume);

  const playing = (): boolean => store.getState().match.phase === 'playing';
  const unsubs = [
    store.select((s) => `${s.match.phase}:${s.factionId}`, () => syncMusic(store.getState())),
    store.select((s) => s.paused, (paused) => sound.duck(paused)),
    store.select(
      (s) => `${s.preferences.sfxVolume}:${s.preferences.musicVolume}`,
      () => sound.setVolumes(store.getState().preferences.sfxVolume, store.getState().preferences.musicVolume),
    ),
    events.on('alert', ({ tone }) => {
      if (tone === 'good' && playing()) sound.play('chime');
    }),
    events.on('resourceGain', () => {
      if (playing()) sound.play('coin', { gain: 0.7 });
    }),
    events.on('buildRequested', () => sound.play('build')),
    events.on('voiceBlip', ({ pitch }) => sound.play(pitch === 'low' ? 'voiceLow' : pitch === 'high' ? 'voiceHigh' : 'voiceMid')),
    events.on('uiSound', ({ id }) => sound.play(id)),
  ];
  return () => unsubs.forEach((unsub) => unsub());
}

import type { HapticKind, Haptics } from '../core/haptics';
import { hapticSfx } from './sfxRecipes';
import type { SoundEngine } from './soundEngine';

/**
 * Cada respuesta del juego (tocar, elegir, ordenar, subir de nivel) vibra y suena a la vez.
 * Cumple la interfaz Haptics, así GameActions no sabe que también hay sonido.
 * El interruptor de vibración solo apaga la vibración; el sonido tiene su propio volumen.
 */
export function createFeedback(haptics: Haptics, sound: Pick<SoundEngine, 'play'>): Haptics {
  return {
    play(kind: HapticKind) {
      sound.play(hapticSfx[kind]);
      return haptics.play(kind);
    },
    isSupported: () => haptics.isSupported(),
    isEnabled: () => haptics.isEnabled(),
    setEnabled: (enabled) => haptics.setEnabled(enabled),
  };
}

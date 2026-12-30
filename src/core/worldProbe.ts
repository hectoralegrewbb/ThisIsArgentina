import type { SpeakerIcon } from '../story/missionScript';

/** Lo que el HUD le pregunta al mapa. La escena lo contesta mientras está en marcha. */
export interface WorldProbe {
  /** Dónde tiene la cabeza quien habla, en px de pantalla; null si no está en el mapa o no se ve. */
  speakerAt(icon: SpeakerIcon): { x: number; y: number } | null;
}

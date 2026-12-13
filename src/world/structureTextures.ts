import type Phaser from 'phaser';
import type { IsoArt } from './pixel/mapArt';
import { PixelCanvas } from './pixel/pixelCanvas';
import type { DamageLevel } from './pixel/structures';
import { registerCanvas, registerStrip } from './textureFactory';

/** Cuadros del edificio en calma (bandera, humo, luces): dos, a ritmo tranquilo. */
const idleFrames = ['f0', 'f1'] as const;
const idleFrameRate = 2.5;

/** Textura de un estado de daño ('ok' es la clave de siempre, estática). */
export const structureDamageKey = (key: string, level: DamageLevel): string => (level === 'ok' ? key : `${key}:${level}`);

/** Animación en calma del edificio (si tiene). */
export const structureIdleKey = (key: string): string => `${key}:idle`;

/** Semilla estable por textura para que las grietas no cambien entre partidas. */
function seedOf(key: string): number {
  let hash = 7;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) % 100003;
  return hash;
}

/**
 * Sube un edificio con diseño propio: la clave base queda estática (tamaño y ancla para todos),
 * más la tira animada en calma y las variantes golpeado y por caerse, todas del mismo tamaño.
 */
export function registerStructureTextures(scene: Phaser.Scene, key: string, draw: (frame: number, damage: DamageLevel, seed: number) => IsoArt): void {
  const seed = seedOf(key);
  const calm = idleFrames.map((_name, frame) => draw(frame, 'ok', seed));
  registerCanvas(scene, key, calm[0].canvas).customData = { anchor: calm[0].anchor };
  (['hurt', 'critical'] as const).forEach((level) => {
    const art = draw(0, level, seed);
    registerCanvas(scene, structureDamageKey(key, level), art.canvas).customData = { anchor: art.anchor };
  });

  const { width, height } = calm[0].canvas;
  const strip = new PixelCanvas(width * calm.length, height);
  calm.forEach((art, i) => strip.stamp(art.canvas, i * width, 0));
  const idle = structureIdleKey(key);
  registerStrip(scene, idle, strip, width, idleFrames);
  scene.textures.get(idle).customData = { anchor: calm[0].anchor };
  if (!scene.anims.exists(idle)) {
    scene.anims.create({ key: idle, frames: idleFrames.map((frame) => ({ key: idle, frame })), frameRate: idleFrameRate, repeat: -1 });
  }
}

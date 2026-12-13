import type Phaser from 'phaser';
import { unitFrameNames } from './pixel/unitArt';
import type { PixelCanvas } from './pixel/pixelCanvas';

/** Cada píxel del arte ocupa 3×3 unidades de mundo (la baldosa de 32 px nativos mide 96). */
export const pixelScale = 3;

/** Sube un PixelCanvas a Phaser como textura (filtro nearest por pixelArt: true). */
export function registerCanvas(scene: Phaser.Scene, key: string, pc: PixelCanvas): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const texture = scene.textures.createCanvas(key, pc.width, pc.height);
  if (!texture) throw new Error(`No se pudo crear la textura ${key}`);
  texture.getContext().putImageData(new ImageData(new Uint8ClampedArray(pc.data), pc.width, pc.height), 0, 0);
  texture.refresh();
  return texture;
}

/** Tira horizontal de frames con nombre (idle0, walk1...). */
export function registerStrip(scene: Phaser.Scene, key: string, pc: PixelCanvas, frameWidth: number, names: readonly string[]): void {
  const texture = registerCanvas(scene, key, pc);
  names.forEach((name, i) => texture.add(name, 0, i * frameWidth, 0, frameWidth, pc.height));
}

export const unitAnimKey = (textureKey: string, anim: 'idle' | 'walk' | 'attack'): string => `${textureKey}:${anim}`;

/** Animaciones de una unidad: respiración, caminata y golpe. */
export function registerUnitAnims(scene: Phaser.Scene, textureKey: string): void {
  const frames = (prefix: string): Phaser.Types.Animations.AnimationFrame[] =>
    unitFrameNames.filter((name) => name.startsWith(prefix)).map((frame) => ({ key: textureKey, frame }));
  const add = (anim: 'idle' | 'walk' | 'attack', frameRate: number, repeat: number): void => {
    const key = unitAnimKey(textureKey, anim);
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames: frames(anim), frameRate, repeat });
  };
  add('idle', 2.5, -1);
  add('walk', 9, -1);
  add('attack', 9, 0);
}

export const textureKeys = {
  unit: (factionId: string, role: string, variant = 0): string => `unit:${factionId}:${role}:${variant}`,
  hero: (heroId: string): string => `hero:${heroId}`,
  base: (factionId: string): string => `base:${factionId}`,
  building: (buildingId: string): string => `building:${buildingId}`,
  barricade: 'barricade',
  flag: (owner: string): string => `flag:${owner}`,
  prop: (kind: string): string => `prop:${kind}`,
  shadowSmall: 'shadowSmall',
  shadowLarge: 'shadowLarge',
  ringSmall: 'ringSmall',
  ringLarge: 'ringLarge',
  relic: (kind: string): string => `relic:${kind}`,
  snack: (kind: string): string => `snack:${kind}`,
  rubble: (kind: string): string => `rubble:${kind}`,
  pass: 'mission:pass',
} as const;

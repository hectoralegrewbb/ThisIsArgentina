import Phaser from 'phaser';

import { fxSprites, type FxSpriteKey } from './fxSpriteDefs';
import { halveByMode } from './pixel/fxKitArt';
import { pixelScale } from './textureFactory';

export type { FxSpriteKey } from './fxSpriteDefs';

const fxKeys = Object.keys(fxSprites) as FxSpriteKey[];

/** Phaser suma frame.duration al tiempo base: con base de 1 ms cada frame dura lo indicado. */
const baseFrameRate = 1000;

export function preloadFxSprites(scene: Phaser.Scene): void {
  fxKeys.forEach((key) => {
    const def = fxSprites[key];
    scene.load.spritesheet(key, `fx/${key}.png`, { frameWidth: def.width, frameHeight: def.height });
  });
}

/** Variante a medio tamaño: los efectos chicos usan este dibujo en vez de achicar el grande. */
export const halfKey = (key: FxSpriteKey): string => `${key}Half`;

/** Arma la tira a la mitad (moda de cada 2×2) y le pone los mismos cuadros. */
function registerHalf(scene: Phaser.Scene, key: FxSpriteKey): void {
  const def = fxSprites[key];
  const image = scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
  const read = document.createElement('canvas');
  read.width = image.width;
  read.height = image.height;
  const ctx = read.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const half = halveByMode(ctx.getImageData(0, 0, image.width, image.height));
  const texture = scene.textures.createCanvas(halfKey(key), half.width, half.height);
  if (!texture) return;
  texture.getContext().putImageData(new ImageData(new Uint8ClampedArray(half.data), half.width, half.height), 0, 0);
  texture.refresh();
  const fw = def.width / 2;
  def.durations.forEach((_ms, i) => texture.add(i, 0, i * fw, 0, fw, def.height / 2));
}

function createAnim(scene: Phaser.Scene, animKey: string, durations: number[]): void {
  scene.anims.create({
    key: animKey,
    frameRate: baseFrameRate,
    frames: durations.map((ms, frame) => ({ key: animKey, frame, duration: Math.max(0, ms - 1) })),
  });
}

export function registerFxAnims(scene: Phaser.Scene): void {
  fxKeys.forEach((key) => {
    if (scene.anims.exists(key) || !scene.textures.exists(key)) return;
    const def = fxSprites[key];
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    createAnim(scene, key, def.durations);
    registerHalf(scene, key);
    if (scene.textures.exists(halfKey(key))) createAnim(scene, halfKey(key), def.durations);
  });
}

/**
 * Cada efecto se ve en tamaños enteros: a la mitad (dibujo propio), normal o al doble.
 * Devuelve qué tira usar y con qué escala de pantalla.
 */
export function fxTier(key: FxSpriteKey, scale: number): { anim: string; scale: number } {
  const size = scale / pixelScale;
  if (size < 0.6) return { anim: halfKey(key), scale: pixelScale };
  return { anim: key, scale: size >= 1.5 ? pixelScale * 2 : pixelScale };
}

export interface FxSpriteOptions {
  scale: number;
  tint?: number;
  depth?: number;
  alpha?: number;
  flipX?: boolean;
}

/** Reproduce un efecto una sola vez y lo destruye al terminar. Sin textura cargada no hace nada. */
export function playFxSprite(scene: Phaser.Scene, key: FxSpriteKey, x: number, y: number, options: FxSpriteOptions): Phaser.GameObjects.Sprite | null {
  const tier = fxTier(key, options.scale);
  const anim = scene.anims.exists(tier.anim) ? tier.anim : key;
  if (!scene.anims.exists(anim)) return null;
  const sprite = scene.add
    .sprite(x, y, anim, 0)
    .setOrigin(0.5, fxSprites[key].originY)
    .setScale(anim === key && tier.anim !== key ? pixelScale : tier.scale)
    .setDepth(options.depth ?? 99999)
    .setAlpha(options.alpha ?? 1)
    .setFlipX(options.flipX ?? false);
  if (options.tint !== undefined) sprite.setTint(options.tint);
  sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.destroy());
  sprite.play(anim);
  return sprite;
}

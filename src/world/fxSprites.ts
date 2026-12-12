import Phaser from 'phaser';

import { fxSprites, type FxSpriteKey } from './fxSpriteDefs';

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

export function registerFxAnims(scene: Phaser.Scene): void {
  fxKeys.forEach((key) => {
    if (scene.anims.exists(key) || !scene.textures.exists(key)) return;
    const def = fxSprites[key];
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.anims.create({
      key,
      frameRate: baseFrameRate,
      frames: def.durations.map((ms, frame) => ({ key, frame, duration: Math.max(0, ms - 1) })),
    });
  });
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
  if (!scene.anims.exists(key)) return null;
  const sprite = scene.add
    .sprite(x, y, key, 0)
    .setOrigin(0.5, fxSprites[key].originY)
    .setScale(options.scale)
    .setDepth(options.depth ?? 99999)
    .setAlpha(options.alpha ?? 1)
    .setFlipX(options.flipX ?? false);
  if (options.tint !== undefined) sprite.setTint(options.tint);
  sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.destroy());
  sprite.play(key);
  return sprite;
}

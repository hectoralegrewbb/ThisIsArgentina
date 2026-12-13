import Phaser from 'phaser';
import { pixelScale } from './textureFactory';

export interface ArtPixelTween {
  targets: Phaser.GameObjects.Components.Transform;
  prop: 'x' | 'y';
  /** Desde/hasta en píxeles de arte. */
  from: number;
  to: number;
  duration: number;
  ease?: string;
  easeParams?: number[];
  yoyo?: boolean;
  delay?: number;
  onComplete?: () => void;
}

/** Redondea a píxel de arte entero y lo pasa a píxeles de pantalla. */
export function snapArtPixels(artPixels: number): number {
  return Math.round(artPixels) * pixelScale;
}

/**
 * Mueve x o y de a píxel de arte entero: el valor intermedio de la curva se redondea,
 * así el dibujo nunca queda entre dos píxeles.
 */
export function tweenArtPixels(scene: Phaser.Scene, config: ArtPixelTween): Phaser.Tweens.Tween {
  const { targets, prop, from, to } = config;
  targets[prop] = snapArtPixels(from);
  return scene.tweens.addCounter({
    from,
    to,
    duration: config.duration,
    ease: config.ease ?? 'Quad.easeOut',
    easeParams: config.easeParams,
    yoyo: config.yoyo ?? false,
    delay: config.delay ?? 0,
    onUpdate: (tween) => {
      targets[prop] = snapArtPixels(tween.getValue() ?? to);
    },
    onComplete: () => {
      targets[prop] = snapArtPixels(config.yoyo ? from : to);
      config.onComplete?.();
    },
  });
}

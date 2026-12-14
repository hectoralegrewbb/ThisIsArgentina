import type Phaser from 'phaser';

export interface BobOptions {
  /** Cuánto sube, en píxeles de pantalla. */
  lift: number;
  duration: number;
  delay?: number;
  repeatDelay?: number;
  /** Escalones del rebote (pixel art: de a píxel de arte). Sin escalones usa Sine. */
  steps?: number;
}

type Movable = { x: number; y: number; setPosition(x: number, y: number): unknown };

/**
 * Rebote vertical que no pisa la posición: anima solo el desvío y lo suma a una base.
 * Un tween de `y` guarda dónde arrancó y, al girar la vista, devolvía el objeto a su lugar viejo.
 */
export class Bob {
  private baseY: number;
  private offset = 0;
  private readonly tween: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, private readonly target: Movable, options: BobOptions) {
    this.baseY = target.y;
    this.tween = scene.tweens.addCounter({
      from: 0,
      to: options.lift,
      duration: options.duration,
      delay: options.delay ?? 0,
      repeatDelay: options.repeatDelay ?? 0,
      yoyo: true,
      repeat: -1,
      ease: options.steps ? 'Stepped' : 'Sine.easeInOut',
      easeParams: options.steps ? [options.steps] : undefined,
      onUpdate: (tween) => {
        this.offset = tween.getValue() ?? 0;
        this.target.y = this.baseY - this.offset;
      },
    });
  }

  /** Lleva el objeto a su nuevo lugar sin cortar el rebote. */
  moveTo(x: number, y: number): void {
    this.baseY = y;
    this.target.setPosition(x, y - this.offset);
  }

  stop(): void {
    this.tween.remove();
    this.target.y = this.baseY;
  }
}

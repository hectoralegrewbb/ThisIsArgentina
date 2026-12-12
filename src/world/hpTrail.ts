import type Phaser from 'phaser';

/**
 * Rastro de la barra de vida: al recibir daño, un tramo claro queda donde estaba la vida
 * y se vacía después de un instante. Mientras sigan pegando, el rastro espera.
 */
export class HpTrail {
  private readonly holder = { value: 1 };
  private tween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly redraw: () => void,
  ) {}

  get value(): number {
    return this.holder.value;
  }

  /** Avisar cada cambio de vida (0..1). */
  follow(ratio: number): void {
    this.tween?.stop();
    this.tween = null;
    if (ratio >= this.holder.value) {
      this.holder.value = ratio;
      return;
    }
    this.tween = this.scene.tweens.add({
      targets: this.holder,
      value: ratio,
      delay: 320,
      duration: 420,
      ease: 'Quad.easeIn',
      onUpdate: this.redraw,
    });
  }

  destroy(): void {
    this.tween?.stop();
    this.tween = null;
  }
}

/** Color del rastro: crema cálido, se lee sobre el fondo oscuro y no se confunde con la vida. */
export const hpTrailColor = 0xffe3a3;

import type Phaser from 'phaser';
import { dotLayout, dotsLeft, isLeavingSoon } from '../units/temporaryClock';
import { pixelScale } from './textureFactory';

/**
 * Reloj a la vista para las tropas de refuerzo: puntitos del color del bando alrededor de los pies
 * que se van apagando. Así se entiende que vinieron por un rato y que no se murieron cuando se van.
 */
export class TemporaryTimer {
  readonly graphics: Phaser.GameObjects.Graphics;
  private readonly startedAt: number;
  private readonly layout: Array<{ x: number; y: number }>;
  private shown = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly seconds: number,
    private readonly color: number,
    radiusArt: number,
  ) {
    this.graphics = scene.add.graphics();
    this.startedAt = scene.time.now;
    this.layout = dotLayout(radiusArt);
    this.draw();
  }

  remaining(): number {
    return Math.max(0, this.seconds - (this.scene.time.now - this.startedAt) / 1000);
  }

  leavingSoon(): boolean {
    return isLeavingSoon(this.remaining());
  }

  /** Redibuja solo cuando se apaga un puntito. */
  draw(): void {
    const left = dotsLeft(this.remaining(), this.seconds);
    if (left === this.shown) return;
    this.shown = left;
    const g = this.graphics.clear();
    this.layout.forEach((dot, i) => {
      const on = i < left;
      // Cuadradito de 3×3 píxeles de arte: borde oscuro y centro del color del bando; los apagados quedan como hueco.
      g.fillStyle(0x1b1d26, on ? 0.9 : 0.3).fillRect((dot.x - 1) * pixelScale, (dot.y - 1) * pixelScale, pixelScale * 3, pixelScale * 3);
      if (on) g.fillStyle(this.color, 1).fillRect(dot.x * pixelScale, dot.y * pixelScale, pixelScale, pixelScale);
    });
  }
}

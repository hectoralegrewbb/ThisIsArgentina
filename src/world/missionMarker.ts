import type Phaser from 'phaser';
import type { GridPoint } from '../maps/types';
import { gridToWorld } from './isoMath';
import { pixelScale } from './textureFactory';

const markerColor = 0xffd23f;

/**
 * Marca del paso actual de una misión: anillo dorado que late, una flecha que rebota
 * encima y, en los pasos de sostener, una barra de avance. Se va con un destello.
 */
export class MissionMarker {
  private readonly ring: Phaser.GameObjects.Image;
  private readonly pulse: Phaser.GameObjects.Image;
  private readonly arrow: Phaser.GameObjects.Graphics;
  private readonly meter: Phaser.GameObjects.Graphics;
  private readonly tweens: Phaser.Tweens.Tween[] = [];
  private shown = Number.NaN;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly at: GridPoint,
    radius: number,
    reducedMotion: boolean,
    private readonly color = markerColor,
  ) {
    const size = pixelScale * Math.max(1.2, radius * 0.9);
    this.ring = scene.add.image(0, 0, 'markerRing').setTint(color).setScale(size).setAlpha(0.55);
    this.pulse = scene.add.image(0, 0, 'markerRing').setTint(color).setScale(size).setAlpha(0);
    this.arrow = scene.add.graphics();
    const px = pixelScale;
    this.arrow.fillStyle(0x1a1c2c, 1).fillRect(-4 * px, -px, 8 * px, 3 * px).fillRect(-3 * px, 2 * px, 6 * px, px).fillRect(-2 * px, 3 * px, 4 * px, px).fillRect(-px, 4 * px, 2 * px, px);
    this.arrow.fillStyle(color, 1).fillRect(-3 * px, 0, 6 * px, px).fillRect(-2 * px, px, 4 * px, px).fillRect(-px, 2 * px, 2 * px, px);
    this.meter = scene.add.graphics();
    this.relayout();
    if (!reducedMotion) {
      this.tweens.push(
        scene.tweens.add({ targets: this.pulse, scale: { from: size, to: size * 1.8 }, alpha: { from: 0.8, to: 0 }, duration: 1500, repeat: -1, ease: 'Sine.easeOut' }),
        scene.tweens.add({ targets: this.arrow, y: `-=${6 * px}`, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      );
    }
    this.ring.setScale(0);
    scene.tweens.add({ targets: this.ring, scale: size, duration: 380, ease: 'Back.easeOut' });
  }

  /** La vista giró: todo vuelve a su casilla. */
  relayout(): void {
    if (this.gone) return;
    const p = gridToWorld(this.at.col, this.at.row);
    this.ring.setPosition(p.x, p.y).setDepth(p.y - 2);
    this.pulse.setPosition(p.x, p.y).setDepth(p.y - 2);
    this.arrow.setPosition(p.x, p.y - pixelScale * 34).setDepth(99990);
    this.meter.setPosition(p.x, p.y + pixelScale * 6).setDepth(p.y + 2);
  }

  /** Barra de avance de un paso de sostener (0..1); oculta en 0 y 1. */
  setProgress(ratio: number): void {
    if (this.gone) return;
    const rounded = Math.round(ratio * 40) / 40;
    if (rounded === this.shown) return;
    this.shown = rounded;
    this.meter.clear();
    if (rounded <= 0 || rounded >= 1) return;
    const width = 22 * pixelScale;
    const half = width / 2;
    this.meter.fillStyle(0x1a1c2c, 1).fillRect(-half - pixelScale, -pixelScale, width + pixelScale * 2, pixelScale * 4);
    this.meter.fillStyle(0x3a4155, 1).fillRect(-half, 0, width, pixelScale * 2);
    this.meter.fillStyle(this.color, 1).fillRect(-half, 0, Math.round((width * rounded) / pixelScale) * pixelScale, pixelScale * 2);
  }

  private gone = false;

  destroy(): void {
    if (this.gone) return;
    this.gone = true;
    this.tweens.forEach((tween) => tween.remove());
    this.meter.destroy();
    this.arrow.destroy();
    this.pulse.destroy();
    this.scene.tweens.add({ targets: this.ring, scale: this.ring.scale * 1.6, alpha: 0, duration: 320, ease: 'Sine.easeOut', onComplete: () => this.ring.destroy() });
  }
}

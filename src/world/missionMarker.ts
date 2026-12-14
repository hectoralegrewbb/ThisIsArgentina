import type Phaser from 'phaser';
import type { GridPoint } from '../maps/types';
import { Bob } from './bob';
import { gridToWorld } from './isoMath';
import { pixelRing, ringKey } from './pixelFx';
import { pixelScale } from './textureFactory';

const markerColor = 0xffd23f;

/**
 * Marca del paso actual de una misión: anillo dorado que late, una flecha que rebota
 * encima y, en los pasos de sostener, una barra de avance. Se va con un destello.
 */
export class MissionMarker {
  private readonly ring: Phaser.GameObjects.Image;
  private pulse: Phaser.GameObjects.Image | null = null;
  /** Radio del anillo en px de arte (dibujado a ese tamaño, nunca estirado). */
  private readonly radiusArt: number;
  private readonly arrow: Phaser.GameObjects.Graphics;
  private readonly meter: Phaser.GameObjects.Graphics;
  private readonly tweens: Phaser.Tweens.Tween[] = [];
  private bob: Bob | null = null;
  private shown = Number.NaN;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly at: GridPoint,
    radius: number,
    reducedMotion: boolean,
    private readonly color = markerColor,
  ) {
    this.radiusArt = Math.round(8 * Math.max(1.2, radius * 0.9));
    this.ring = scene.add.image(0, 0, ringKey(scene, 2)).setTint(color).setScale(pixelScale).setAlpha(0.55);
    this.arrow = scene.add.graphics();
    const px = pixelScale;
    this.arrow.fillStyle(0x1a1c2c, 1).fillRect(-4 * px, -px, 8 * px, 3 * px).fillRect(-3 * px, 2 * px, 6 * px, px).fillRect(-2 * px, 3 * px, 4 * px, px).fillRect(-px, 4 * px, 2 * px, px);
    this.arrow.fillStyle(color, 1).fillRect(-3 * px, 0, 6 * px, px).fillRect(-2 * px, px, 4 * px, px).fillRect(-px, 2 * px, 2 * px, px);
    this.meter = scene.add.graphics();
    if (!reducedMotion) {
      const p = gridToWorld(at.col, at.row);
      this.pulse = pixelRing(scene, p.x, p.y, { from: this.radiusArt, to: Math.round(this.radiusArt * 1.8), duration: 1500, color, depth: p.y - 2, alpha: 0.8, ease: 'Sine.easeOut', repeat: -1 });
    }
    this.relayout();
    // La flecha rebota de a píxel de arte (6 escalones), aparte de su lugar: al girar sigue arriba de la marca.
    if (!reducedMotion) this.bob = new Bob(scene, this.arrow, { lift: 6 * px, duration: 520, steps: 6 });
    // Aparece abriéndose por radios dibujados.
    this.tweens.push(
      scene.tweens.addCounter({
        from: 2,
        to: this.radiusArt,
        duration: reducedMotion ? 0 : 380,
        ease: 'Back.easeOut',
        onUpdate: (tween) => {
          if (this.ring.active) this.ring.setTexture(ringKey(scene, tween.getValue() ?? this.radiusArt));
        },
      }),
    );
  }

  /** La vista giró: todo vuelve a su casilla. */
  relayout(): void {
    if (this.gone) return;
    const p = gridToWorld(this.at.col, this.at.row);
    this.ring.setPosition(p.x, p.y).setDepth(p.y - 2);
    this.pulse?.setPosition(p.x, p.y).setDepth(p.y - 2);
    if (this.bob) this.bob.moveTo(p.x, p.y - pixelScale * 34);
    else this.arrow.setPosition(p.x, p.y - pixelScale * 34);
    this.arrow.setDepth(99990);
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
    this.bob?.stop();
    this.meter.destroy();
    this.arrow.destroy();
    this.pulse?.destroy();
    pixelRing(this.scene, this.ring.x, this.ring.y, { from: this.radiusArt, to: Math.round(this.radiusArt * 1.6), duration: 320, color: this.color, depth: this.ring.depth, alpha: this.ring.alpha, ease: 'Sine.easeOut' });
    this.ring.destroy();
  }
}

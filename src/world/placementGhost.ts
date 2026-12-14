import type Phaser from 'phaser';
import type { Footprint } from '../maps/layout';
import type { GridPoint } from '../maps/types';
import { isoRaw, tileHeight, tileWidth } from './isoMath';
import { rectToView } from './viewRotation';
import { PixelPen } from './pixelFx';
import { pixelScale } from './textureFactory';
import { anchoredSize, footprintDepth, layoutIsoArt, type ArtSize } from './worldBuilder';

const okColor = 0x7dff8a;
const badColor = 0xff5a5a;

/**
 * Fantasma del edificio mientras se elige dónde levantarlo: la zona construible
 * tenue y, encima, el edificio translúcido sobre un rombo verde (se puede) o rojo (no).
 */
export class PlacementGhost {
  private readonly zone: Phaser.GameObjects.Graphics;
  private readonly tile: Phaser.GameObjects.Graphics;
  private readonly image: Phaser.GameObjects.Image;
  private readonly art: ArtSize;
  private pulse?: Phaser.Tweens.Tween;

  constructor(
    private readonly scene: Phaser.Scene,
    textureKey: string,
    private readonly reducedMotion: boolean,
  ) {
    this.zone = scene.add.graphics().setDepth(-9000);
    this.tile = scene.add.graphics().setDepth(-8999);
    this.art = anchoredSize(scene, textureKey);
    this.image = scene.add
      .image(0, 0, textureKey)
      .setScale(pixelScale)
      .setAlpha(0.6)
      .setVisible(false);
  }

  /** Pinta las casillas donde se puede construir (rombos tenues). */
  showZone(cells: GridPoint[]): void {
    // Rombos pintados de a píxel de arte, como el suelo.
    const pen = new PixelPen(this.zone).clear().color(okColor, 0.12);
    cells.forEach((cell) => pen.polygon(diamond({ ...cell, w: 1, d: 1 })));
    this.zone.setAlpha(0);
    this.scene.tweens.add({ targets: this.zone, alpha: 1, duration: this.reducedMotion ? 0 : 220, ease: 'Stepped', easeParams: [3] });
  }

  /** Mueve el fantasma a la huella y lo tiñe según se pueda o no. */
  moveTo(footprint: Footprint, valid: boolean): void {
    const color = valid ? okColor : badColor;
    const corners = diamond(footprint);
    const pen = new PixelPen(this.tile).clear().color(color, 0.35).polygon(corners).color(color, 0.95);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      pen.line(a.x, a.y, b.x, b.y);
    });
    layoutIsoArt(this.image, this.art, footprint);
    this.image.setDepth(footprintDepth(footprint) + 1).setVisible(true).setTint(valid ? 0xffffff : 0xff8a8a);
    if (!this.pulse && !this.reducedMotion) {
      this.pulse = this.scene.tweens.add({ targets: this.image, alpha: { from: 0.45, to: 0.75 }, duration: 520, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] });
    }
  }

  destroy(): void {
    this.pulse?.remove();
    this.zone.destroy();
    this.tile.destroy();
    this.image.destroy();
  }
}

/** Rombo isométrico de una huella (en coordenadas de mundo). */
function diamond(footprint: Footprint): { x: number; y: number }[] {
  const f = rectToView(footprint);
  const north = isoRaw(f.col, f.row);
  const halfW = tileWidth / 2;
  const halfH = tileHeight / 2;
  return [
    { x: north.x, y: north.y },
    { x: north.x + halfW * f.w, y: north.y + halfH * f.w },
    { x: north.x + halfW * (f.w - f.d), y: north.y + halfH * (f.w + f.d) },
    { x: north.x - halfW * f.d, y: north.y + halfH * f.d },
  ];
}

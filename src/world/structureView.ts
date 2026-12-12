import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { Footprint } from '../maps/layout';
import type { WorldEntity } from './entity';
import { gridToWorld } from './isoMath';
import { pixelScale } from './textureFactory';
import { anchoredSize, footprintDepth } from './worldBuilder';

export interface StructureViewConfig {
  id: string;
  defId: string;
  team: Team;
  textureKey: string;
  footprint: Footprint;
  teamColor: number;
  /** 0..1: arranca en obra si es menor a 1. */
  progress: number;
  reducedMotion: boolean;
}

const hpColors = { high: 0x5ad15a, mid: 0xf6c445, low: 0xe2453c, back: 0x1a1c2c };
const ringTint: Record<Team, number> = { player: 0x7dff8a, enemy: 0xff5a5a };

/**
 * Vista de un edificio con vida: se levanta de abajo hacia arriba mientras está en obra,
 * tiembla al recibir daño y se derrumba en escombros al caer.
 */
export class StructureView extends Phaser.GameObjects.Container implements WorldEntity {
  readonly unitId: string;
  readonly defId: string;
  team: Team;
  readonly isStructure = true;
  hpRatio = 1;
  private progress: number;
  private teamColor: number;
  private selected = false;
  private readonly image: Phaser.GameObjects.Image;
  private readonly scaffold: Phaser.GameObjects.Graphics;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly top: number;
  private readonly halfWidth: number;
  private readonly fullHeight: number;
  private readonly sourceHeight: number;

  constructor(scene: Phaser.Scene, private readonly config: StructureViewConfig) {
    const f = config.footprint;
    const center = gridToWorld(f.col + f.w / 2, f.row + f.d / 2);
    super(scene, center.x, center.y);
    this.unitId = config.id;
    this.defId = config.defId;
    this.team = config.team;
    this.progress = config.progress;
    this.teamColor = config.teamColor;

    const size = anchoredSize(scene, config.textureKey);
    const north = gridToWorld(f.col, f.row);
    this.sourceHeight = size.height;
    this.image = scene.add
      .image(north.x - center.x, north.y - center.y, config.textureKey)
      .setOrigin(size.anchor.x / size.width, size.anchor.y / size.height)
      .setScale(pixelScale);
    this.top = north.y - center.y - size.anchor.y * pixelScale;
    this.halfWidth = (size.width * pixelScale) / 2;
    this.fullHeight = -this.top;
    this.ring = scene.add.image(0, 0, 'markerRing').setScale(pixelScale * (1 + f.w)).setTint(ringTint[config.team]).setAlpha(0);
    this.scaffold = scene.add.graphics();
    this.hpBar = scene.add.graphics();
    this.add([this.ring, this.image, this.scaffold, this.hpBar]);
    this.setDepth(footprintDepth(f));
    scene.add.existing(this);
    this.drawProgress();
    this.drawHp();
  }

  get bodyCenter(): { x: number; y: number } {
    return { x: this.x, y: this.y + this.top / 2 };
  }

  get isBuilt(): boolean {
    return this.progress >= 1;
  }

  hitTest(worldX: number, worldY: number, slop = 0): boolean {
    const dx = worldX - this.x;
    const dy = worldY - this.y;
    return Math.abs(dx) <= this.halfWidth * 0.8 + slop && dy <= pixelScale * 8 + slop && dy >= this.top - slop;
  }

  /** Avanza la obra; al terminar, destello y salto. */
  setProgress(progress: number): void {
    const was = this.progress;
    this.progress = Phaser.Math.Clamp(progress, 0, 1);
    this.drawProgress();
    if (was < 1 && this.progress >= 1) {
      this.image.setTintFill(0xffffff);
      this.scene.time.delayedCall(90, () => this.image.clearTint());
      if (!this.config.reducedMotion) this.scene.tweens.add({ targets: this.image, scaleY: { from: pixelScale * 1.12, to: pixelScale }, duration: 360, ease: 'Back.easeOut' });
    }
  }

  hit(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.drawHp();
    this.image.setTint(0xffb0a0);
    this.scene.time.delayedCall(80, () => this.image.active && this.image.clearTint());
    if (this.config.reducedMotion) return;
    this.scene.tweens.add({ targets: this.image, x: { from: this.image.x + pixelScale, to: this.image.x }, duration: 90, ease: 'Sine.easeOut' });
  }

  setHp(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.drawHp();
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
    this.drawHp();
  }

  markTargeted(): void {
    this.ring.setTint(ringTint.enemy).setAlpha(1);
    this.scene.tweens.add({ targets: this.ring, alpha: { from: 1, to: 0 }, duration: 160, yoyo: true, repeat: 2, onComplete: () => this.ring.setAlpha(0) });
  }

  popIn(): void {
    this.setScale(0.2);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 360, ease: 'Back.easeOut' });
  }

  /** Privatización: cambia el color de su bando mientras dura. */
  setOwner(team: Team, teamColor: number): void {
    const flipped = team !== this.config.team;
    this.team = team;
    this.teamColor = teamColor;
    this.image.setTint(flipped ? 0xc8ffd9 : 0xffffff);
    if (!flipped) this.image.clearTint();
    this.drawHp();
    if (this.config.reducedMotion) return;
    this.scene.tweens.add({ targets: this.image, scaleX: { from: pixelScale * 0.85, to: pixelScale }, duration: 260, ease: 'Back.easeOut' });
  }

  /** Sabotaje: gris y con chispas un rato. */
  showSabotage(durationMs: number): void {
    this.image.setTint(0x8f93a8);
    const sparks = this.scene.add.particles(0, this.top * 0.6, 'spark', {
      x: { min: -this.halfWidth * 0.5, max: this.halfWidth * 0.5 },
      speedY: { min: -90, max: -40 },
      speedX: { min: -30, max: 30 },
      gravityY: 240,
      lifespan: 500,
      frequency: this.config.reducedMotion ? 600 : 160,
      scale: { start: pixelScale * 0.6, end: 0 },
      tint: [0xf6c445, 0xffffff],
    });
    this.add(sparks);
    this.scene.time.delayedCall(durationMs, () => {
      sparks.destroy();
      if (this.image.active && this.hpRatio > 0) this.image.clearTint();
    });
  }

  /** Se hunde en escombros oscuros: queda como recuerdo en el mapa. */
  collapse(onDone: () => void): void {
    this.hpBar.setVisible(false);
    this.scaffold.clear();
    this.image.setTint(0x6b6b75);
    this.scene.tweens.add({
      targets: this.image,
      scaleY: pixelScale * 0.35,
      scaleX: pixelScale * 1.06,
      alpha: 0.75,
      duration: this.config.reducedMotion ? 200 : 650,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        this.image.setTint(0x3a4155);
        onDone();
      },
    });
  }

  private drawProgress(): void {
    const reveal = Math.max(0.12, this.progress);
    const cropTop = Math.round(this.sourceHeight * (1 - reveal));
    this.image.setCrop(0, cropTop, this.image.width, this.sourceHeight - cropTop);
    this.image.setAlpha(this.progress >= 1 ? 1 : 0.85);
    this.scaffold.clear();
    if (this.progress >= 1) return;
    const width = this.halfWidth * 1.1;
    const height = this.fullHeight * 0.9;
    this.scaffold.lineStyle(pixelScale, 0xd4a83a, 0.9);
    for (let i = 0; i <= 2; i += 1) {
      const x = -width / 2 + (width * i) / 2;
      this.scaffold.lineBetween(x, 0, x, -height);
    }
    for (let y = 0; y > -height; y -= pixelScale * 6) this.scaffold.lineBetween(-width / 2, y, width / 2, y);
    this.drawHp();
  }

  private drawHp(): void {
    const building = this.progress < 1;
    const visible = building || this.selected || this.hpRatio < 0.999;
    this.hpBar.setVisible(visible);
    if (!visible) return;
    const width = Math.min(this.halfWidth * 1.4, 34 * pixelScale);
    const x = -width / 2;
    const y = this.top - 5 * pixelScale;
    const ratio = Phaser.Math.Clamp(building ? this.progress : this.hpRatio, 0, 1);
    const fill = building ? 0x9fd4ff : ratio > 0.5 ? hpColors.high : ratio > 0.25 ? hpColors.mid : hpColors.low;
    const filled = Math.max(pixelScale, Math.round((width * ratio) / pixelScale) * pixelScale);
    this.hpBar.clear();
    this.hpBar.fillStyle(hpColors.back, 1).fillRect(x - pixelScale, y - pixelScale, width + pixelScale * 2, pixelScale * 4);
    this.hpBar.fillStyle(0x3a4155, 1).fillRect(x, y, width, pixelScale * 2);
    this.hpBar.fillStyle(fill, 1).fillRect(x, y, filled, pixelScale * 2);
    this.hpBar.fillStyle(0xffffff, 0.35).fillRect(x, y, filled, pixelScale);
    this.hpBar.fillStyle(this.teamColor, 1).fillRect(x - pixelScale, y - pixelScale, pixelScale, pixelScale * 4);
  }
}

import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { UnitRole } from '../units/types';
import { gridToWorld, worldToGrid } from './isoMath';

const textureByRole: Record<Exclude<UnitRole, 'structure'>, string> = {
  melee: 'unit-melee',
  ranged: 'unit-ranged',
  tank: 'unit-tank',
};

export interface UnitViewConfig {
  id: string;
  defId: string;
  role: Exclude<UnitRole, 'structure'>;
  team: Team;
  tint: number;
  col: number;
  row: number;
  reducedMotion: boolean;
}

/** Vista de una unidad: sombra, cuerpo tintado, anillo de selección y respiración idle. */
export class UnitView extends Phaser.GameObjects.Container {
  readonly unitId: string;
  readonly defId: string;
  readonly team: Team;
  hpRatio = 1;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly shield: Phaser.GameObjects.Graphics;
  private ringTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, config: UnitViewConfig) {
    const p = gridToWorld(config.col, config.row);
    super(scene, p.x, p.y);
    this.unitId = config.id;
    this.defId = config.defId;
    this.team = config.team;

    this.ring = scene.add.graphics();
    this.ring.lineStyle(3, 0xffffff, 0.95).strokeEllipse(0, 0, 54, 26);
    this.ring.lineStyle(6, config.tint, 0.35).strokeEllipse(0, 0, 62, 30);
    this.ring.setVisible(false);

    const shadow = scene.add.image(0, 2, 'shadow');
    this.sprite = scene.add.image(0, 0, textureByRole[config.role]).setOrigin(0.5, 0.95).setTint(config.tint);
    if (config.team === 'enemy') this.sprite.setFlipX(true);

    this.shield = scene.add.graphics();
    this.shield.fillStyle(0xfff3c4, 0.22).fillCircle(0, -24, 30);
    this.shield.lineStyle(2, 0xffe08a, 0.9).strokeCircle(0, -24, 30);
    this.shield.setVisible(false);

    this.add([this.ring, shadow, this.sprite, this.shield]);
    // En un Container el área de toque se mide desde su esquina (0,0 = -26,-28 locales).
    this.setSize(52, 56);
    this.setInteractive(new Phaser.Geom.Rectangle(0, -24, 52, 60), Phaser.Geom.Rectangle.Contains);
    this.setDepth(p.y);
    scene.add.existing(this);

    if (!config.reducedMotion) {
      scene.tweens.add({
        targets: this.sprite,
        scaleY: { from: 1, to: 1.05 },
        scaleX: { from: 1, to: 0.97 },
        duration: 900 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: Math.random() * 600,
      });
    }
  }

  get grid(): { col: number; row: number } {
    return worldToGrid(this.x, this.y);
  }

  setSelected(selected: boolean): void {
    this.ringTween?.stop();
    this.ring.setVisible(selected);
    if (!selected) return;
    this.ring.setScale(0.4).setAlpha(0);
    this.ringTween = this.scene.tweens.add({ targets: this.ring, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.sprite, scaleY: 1.18, scaleX: 0.88, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  showShield(durationMs: number): void {
    this.shield.setVisible(true).setScale(0).setAlpha(1);
    this.scene.tweens.add({ targets: this.shield, scale: 1, duration: 320, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: this.shield,
      alpha: 0,
      delay: durationMs,
      duration: 400,
      onComplete: () => this.shield.setVisible(false),
    });
  }

  /** Aparición con rebote: escala desde 0 y pequeño salto. */
  popIn(): void {
    this.setScale(0);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 420, ease: 'Back.easeOut' });
  }

  walkTo(col: number, row: number, onDone?: () => void): void {
    const target = gridToWorld(col, row);
    const distance = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
    this.scene.tweens.add({
      targets: this,
      x: target.x,
      y: target.y,
      duration: Math.max(300, distance * 9),
      ease: 'Sine.easeInOut',
      onUpdate: () => this.setDepth(this.y),
      onComplete: onDone,
    });
  }
}

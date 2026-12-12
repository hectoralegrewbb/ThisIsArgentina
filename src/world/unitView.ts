import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { Activity, CombatRole } from '../units/battleSim';
import type { WorldEntity } from './entity';
import { personFrame, vehicleFrame } from './pixel/unitArt';
import { pixelScale, textureKeys, unitAnimKey } from './textureFactory';

export interface UnitViewConfig {
  id: string;
  defId: string;
  role: CombatRole;
  team: Team;
  factionId: string;
  x: number;
  y: number;
  reducedMotion: boolean;
}

const ringTint: Record<Team, number> = { player: 0x7dff8a, enemy: 0xff5a5a };
const hpColors = { high: 0x5ad15a, mid: 0xf6c445, low: 0xe2453c, back: 0x1a1c2c };

/** Vista pixel de una unidad: sombra, anillo de selección, sprite animado, barra de vida y escudo. */
export class UnitView extends Phaser.GameObjects.Container implements WorldEntity {
  readonly unitId: string;
  readonly defId: string;
  readonly team: Team;
  readonly role: CombatRole;
  readonly isStructure = false;
  hpRatio = 1;
  private selected = false;
  private attacking = false;
  private activity: Activity = 'idle';
  private readonly textureKey: string;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly shield: Phaser.GameObjects.Image;
  private readonly halfWidth: number;
  private readonly bodyHeight: number;
  /** Tinte permanente (élite); el destello de golpe vuelve a él. */
  private baseTint: number | null = null;

  constructor(scene: Phaser.Scene, config: UnitViewConfig) {
    super(scene, config.x, config.y);
    this.unitId = config.id;
    this.defId = config.defId;
    this.team = config.team;
    this.role = config.role;
    this.textureKey = textureKeys.unit(config.factionId, config.role);
    const vehicle = config.role === 'tank';
    const frame = vehicle ? vehicleFrame : personFrame;
    this.halfWidth = (vehicle ? 16 : 6) * pixelScale;
    this.bodyHeight = (vehicle ? 20 : 19) * pixelScale;

    this.ring = scene.add.image(0, 0, vehicle ? textureKeys.ringLarge : textureKeys.ringSmall).setScale(pixelScale).setTint(ringTint[config.team]).setVisible(false);
    const shadow = scene.add.image(0, 0, vehicle ? textureKeys.shadowLarge : textureKeys.shadowSmall).setScale(pixelScale);
    this.sprite = scene.add
      .sprite(0, 0, this.textureKey, 'idle0')
      .setOrigin((vehicle ? 20 : 12) / frame.width, (vehicle ? 24 : 24) / frame.height)
      .setScale(pixelScale)
      .setFlipX(config.team === 'enemy');
    this.hpBar = scene.add.graphics().setVisible(false);
    this.shield = scene.add.image(0, -this.bodyHeight / 2, 'shield').setScale(pixelScale * (vehicle ? 1.6 : 1)).setVisible(false);
    this.add([this.ring, shadow, this.sprite, this.hpBar, this.shield]);
    this.setDepth(config.y);
    scene.add.existing(this);

    this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.attacking = false;
      this.playState();
    });
    this.sprite.play({ key: unitAnimKey(this.textureKey, 'idle'), startFrame: Math.floor(Math.random() * 2) });
    if (config.reducedMotion) this.sprite.anims.timeScale = 0.6;
  }

  /** Copia posición, mirada y actividad desde la simulación. */
  sync(x: number, y: number, facing: 1 | -1, activity: Activity): void {
    this.setPosition(x, y);
    this.setDepth(y);
    this.sprite.setFlipX(facing < 0);
    if (activity !== this.activity) {
      this.activity = activity;
      if (!this.attacking) this.playState();
    }
  }

  attack(): void {
    this.attacking = true;
    this.sprite.play(unitAnimKey(this.textureKey, 'attack'));
  }

  hit(hpRatio: number): void {
    this.setHp(hpRatio);
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.restoreTint());
  }

  /** Élite (Operativo y similares): dorada y un poco más grande. */
  markElite(): void {
    this.baseTint = 0xffe7a3;
    this.sprite.setScale(pixelScale * 1.12);
    this.restoreTint();
  }

  /** Flechita pixel que sube (buff) o baja (debuff) sobre la cabeza. */
  showBuff(up: boolean, color: number): void {
    if (!this.active) return;
    const arrow = this.scene.add.graphics().setDepth(this.depth + 1);
    const s = pixelScale;
    arrow.fillStyle(0x1a1c2c, 1).fillRect(-3 * s, -2 * s, 6 * s, 4 * s);
    arrow.fillStyle(color, 1);
    const rows = up ? [[0, 1], [-1, 3], [-2, 5]] : [[-2, 5], [-1, 3], [0, 1]];
    rows.forEach(([x, w], i) => arrow.fillRect(x * s, (i - 1.5) * s, w * s, s));
    arrow.setPosition(this.x + 4 * s, this.y - this.bodyHeight - 2 * s);
    this.scene.tweens.add({
      targets: arrow,
      y: arrow.y + (up ? -8 : 8) * s,
      alpha: { from: 1, to: 0 },
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => arrow.destroy(),
    });
  }

  private restoreTint(): void {
    if (!this.sprite.active) return;
    if (this.baseTint === null) this.sprite.clearTint();
    else this.sprite.setTint(this.baseTint);
  }

  setHp(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.drawHp();
  }

  setSelected(selected: boolean): void {
    if (selected === this.selected) return;
    this.selected = selected;
    this.ring.setVisible(selected);
    this.drawHp();
    if (!selected) return;
    this.ring.setScale(pixelScale * 0.5).setAlpha(0);
    this.scene.tweens.add({ targets: this.ring, scale: pixelScale, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.sprite, y: -pixelScale * 2, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  /** Destello rojo cuando la unidad es blanco de una orden de ataque. */
  markTargeted(): void {
    this.ring.setVisible(true).setTint(ringTint.enemy).setAlpha(1);
    this.scene.tweens.add({
      targets: this.ring,
      alpha: { from: 1, to: 0.2 },
      duration: 120,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.ring.setTint(ringTint[this.team]).setAlpha(1).setVisible(this.selected);
      },
    });
  }

  showShield(durationMs: number): void {
    this.shield.setVisible(true).setScale(0).setAlpha(1);
    const scale = this.role === 'tank' ? pixelScale * 1.6 : pixelScale;
    this.scene.tweens.add({ targets: this.shield, scale, duration: 320, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.shield, alpha: 0, delay: durationMs, duration: 400, onComplete: () => this.shield.setVisible(false) });
  }

  popIn(): void {
    this.setScale(0);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 420, ease: 'Back.easeOut' });
  }

  /** Aplasta y desvanece; quien llama se encarga del "puf" de partículas. */
  die(onDone: () => void): void {
    this.hpBar.setVisible(false);
    this.ring.setVisible(false);
    this.sprite.stop().setTintFill(0xffffff);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.2,
      scaleX: 1.3,
      alpha: 0,
      duration: 320,
      ease: 'Back.easeIn',
      onComplete: () => {
        this.destroy();
        onDone();
      },
    });
  }

  /** ¿El punto del mundo cae sobre el cuerpo de la unidad? */
  hitTest(worldX: number, worldY: number, slop = 0): boolean {
    const dx = worldX - this.x;
    const dy = worldY - this.y;
    return Math.abs(dx) <= this.halfWidth + slop && dy <= 3 * pixelScale + slop && dy >= -this.bodyHeight - slop;
  }

  /** Punto que cuenta para la selección por caja (el torso, no los pies). */
  get bodyCenter(): { x: number; y: number } {
    return { x: this.x, y: this.y - this.bodyHeight / 2 };
  }

  private playState(): void {
    this.sprite.play(unitAnimKey(this.textureKey, this.activity === 'moving' ? 'walk' : 'idle'), true);
  }

  private drawHp(): void {
    const visible = this.selected || this.hpRatio < 0.999;
    this.hpBar.setVisible(visible);
    if (!visible) return;
    const width = (this.role === 'tank' ? 16 : 10) * pixelScale;
    const x = -width / 2;
    const y = -this.bodyHeight - 4 * pixelScale;
    const ratio = Phaser.Math.Clamp(this.hpRatio, 0, 1);
    const fill = ratio > 0.5 ? hpColors.high : ratio > 0.25 ? hpColors.mid : hpColors.low;
    const filled = Math.max(pixelScale, Math.round((width * ratio) / pixelScale) * pixelScale);
    this.hpBar.clear();
    this.hpBar.fillStyle(hpColors.back, 1).fillRect(x - pixelScale, y - pixelScale, width + pixelScale * 2, pixelScale * 4);
    this.hpBar.fillStyle(0x3a4155, 1).fillRect(x, y, width, pixelScale * 2);
    this.hpBar.fillStyle(fill, 1).fillRect(x, y, filled, pixelScale * 2);
    this.hpBar.fillStyle(0xffffff, 0.35).fillRect(x, y, filled, pixelScale);
  }
}

import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { Footprint } from '../maps/layout';
import type { WorldEntity } from './entity';
import { HpTrail, hpTrailColor } from './hpTrail';
import { gridToWorld } from './isoMath';
import { structureDamageKey, structureIdleKey } from './structureTextures';
import { dotTexture, PixelPen, ringKey, sizeOverLife, sparkTexture, steppedFade } from './pixelFx';
import { pixelScale } from './textureFactory';
import { anchoredSize, footprintDepth, isoArtPose } from './worldBuilder';
import { ringTintOf, targetTint } from './teamTint';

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

/** Lo que le pasa al edificio ahora (lo calcula Army con los eventos de la simulación). */
export interface StructureCondition {
  attacked: boolean;
  repairing: boolean;
}

type DamageLevel = 'ok' | 'hurt' | 'critical';
type StatusIconKey = 'iconAlert' | 'iconWrench' | 'iconHammer' | null;

const hpColors = { high: 0x5ad15a, mid: 0xf6c445, low: 0xe2453c, back: 0x1a1c2c };

/**
 * Vista de un edificio con vida: se levanta de abajo hacia arriba mientras está en obra,
 * respira tranquilo cuando está bien, avisa si lo atacan, humea y prende fuego con mucho daño,
 * muestra la llave cuando lo reparan y se derrumba en escombros al caer.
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
  private readonly image: Phaser.GameObjects.Sprite;
  /** Alto de reposo del dibujo dentro del contenedor (los saltos se miden desde acá). */
  private restY = 0;
  /** Tiene diseño propio: calma animada y texturas de daño. */
  private readonly hasLook: boolean;
  private bump: Phaser.Tweens.Tween | null = null;
  private readonly scaffold: Phaser.GameObjects.Graphics;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly hpTrail: HpTrail;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly top: number;
  private readonly halfWidth: number;
  private readonly fullHeight: number;
  private readonly sourceHeight: number;
  private readonly icon: Phaser.GameObjects.Image;
  private iconKey: StatusIconKey = null;
  private damage: DamageLevel = 'ok';
  private smoke: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private fallen = false;
  /** Tinte de quemado con mucho daño (no pisa sabotaje ni privatización mientras no cambie). */
  private scorched = false;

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
    const pose = isoArtPose(size, f);
    this.sourceHeight = size.height;
    this.hasLook = scene.textures.exists(structureDamageKey(config.textureKey, 'critical')) && scene.anims.exists(structureIdleKey(config.textureKey));
    this.image = scene.add
      .sprite(pose.x - center.x, pose.y - center.y, config.textureKey)
      .setOrigin(pose.originX, pose.originY)
      .setFlipX(pose.flip)
      .setScale(pixelScale);
    this.restY = pose.y - center.y;
    this.top = pose.y - center.y - size.anchor.y * pixelScale;
    this.halfWidth = (size.width * pixelScale) / 2;
    this.fullHeight = -this.top;
    this.ring = scene.add.image(0, 0, ringKey(scene, 8 * (1 + f.w))).setScale(pixelScale).setTint(ringTintOf(config.team)).setAlpha(0);
    this.scaffold = scene.add.graphics();
    this.hpBar = scene.add.graphics();
    this.hpTrail = new HpTrail(scene, () => this.active && this.drawHp());
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.hpTrail.destroy());
    this.icon = scene.add.image(0, this.top - 11 * pixelScale, 'iconAlert').setScale(pixelScale).setVisible(false);
    this.add([this.ring, this.image, this.scaffold, this.hpBar, this.icon]);
    this.setDepth(footprintDepth(f));
    scene.add.existing(this);
    this.drawProgress();
    this.drawHp();
    this.syncLife();
  }

  /** La vista giró: el edificio vuelve a su huella (y se espeja en cuartos impares). */
  relayout(): void {
    const f = this.config.footprint;
    const center = gridToWorld(f.col + f.w / 2, f.row + f.d / 2);
    const pose = isoArtPose(anchoredSize(this.scene, this.config.textureKey), f);
    this.setPosition(center.x, center.y).setDepth(footprintDepth(f));
    this.restY = pose.y - center.y;
    this.image.setPosition(pose.x - center.x, this.restY).setOrigin(pose.originX, pose.originY).setFlipX(pose.flip);
  }

  get bodyCenter(): { x: number; y: number } {
    return { x: this.x, y: this.y + this.top / 2 };
  }

  get headY(): number {
    return this.y + this.top;
  }

  get isBuilt(): boolean {
    return this.progress >= 1;
  }

  /** Avance de la obra, 0..1. */
  get buildProgress(): number {
    return this.progress;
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
      if (!this.config.reducedMotion) this.hop(3, 320);
    }
    this.syncLife();
  }

  /** Estado visible: alerta si lo atacan, llave si lo reparan, martillo en obra; humo y fuego según el daño. */
  setCondition(condition: StructureCondition): void {
    if (this.fallen) return;
    const icon: StatusIconKey = condition.attacked ? 'iconAlert' : condition.repairing ? 'iconWrench' : this.progress < 1 ? 'iconHammer' : null;
    if (icon !== this.iconKey) this.showIcon(icon);
    const damage: DamageLevel = this.progress < 1 || this.hpRatio > 0.6 ? 'ok' : this.hpRatio > 0.3 ? 'hurt' : 'critical';
    if (damage !== this.damage) {
      this.damage = damage;
      this.syncLife();
    }
  }

  hit(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.hpTrail.follow(hpRatio);
    this.drawHp();
    this.image.setTint(0xffb0a0);
    this.scene.time.delayedCall(80, () => this.image.active && this.image.clearTint());
    if (this.config.reducedMotion || this.bump) return;
    const restX = this.image.x;
    this.image.x = restX + pixelScale;
    this.scene.time.delayedCall(90, () => this.image.active && (this.image.x = restX));
  }

  setHp(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.hpTrail.follow(hpRatio);
    this.drawHp();
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
    this.drawHp();
  }

  markTargeted(): void {
    this.ring.setTint(targetTint).setAlpha(1);
    this.scene.tweens.add({ targets: this.ring, alpha: { from: 1, to: 0 }, duration: 160, yoyo: true, repeat: 2, onComplete: () => this.ring.setAlpha(0) });
  }

  popIn(): void {
    // Aparece de golpe en tres escalones de opacidad y con un saltito, sin crecer.
    this.setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 240, ease: 'Stepped', easeParams: [3] });
    if (!this.config.reducedMotion) this.hop(4, 360);
  }

  /** Privatización: cambia el color de su bando mientras dura. */
  setOwner(team: Team, teamColor: number): void {
    const flipped = team !== this.config.team;
    this.team = team;
    this.teamColor = teamColor;
    this.image.setTint(flipped ? 0xc8ffd9 : 0xffffff);
    if (!flipped) this.image.clearTint();
    this.drawHp();
    if (!this.config.reducedMotion) this.hop(2, 260);
  }

  /** Sabotaje: gris y con chispas un rato. */
  showSabotage(durationMs: number): void {
    this.image.setTint(0x8f93a8);
    const sparks = this.scene.add.particles(0, this.top * 0.6, sparkTexture, {
      x: { min: -this.halfWidth * 0.5, max: this.halfWidth * 0.5 },
      speedY: { min: -90, max: -40 },
      speedX: { min: -30, max: 30 },
      gravityY: 240,
      lifespan: 500,
      frequency: this.config.reducedMotion ? 600 : 160,
      scale: sizeOverLife(sparkTexture, 3, 1),
      tint: [0xf6c445, 0xffffff],
    });
    this.add(sparks);
    this.scene.time.delayedCall(durationMs, () => {
      sparks.destroy();
      if (this.image.active && this.hpRatio > 0) this.image.clearTint();
    });
  }

  /** Se hunde en escombros oscuros de a píxel de arte: queda como recuerdo en el mapa. */
  collapse(onDone: () => void): void {
    this.fallen = true;
    this.bump?.stop();
    this.image.stop();
    if (this.hasLook) this.image.setTexture(structureDamageKey(this.config.textureKey, 'critical'));
    this.showIcon(null);
    this.dust?.stop();
    this.smoke?.stop();
    this.hpBar.setVisible(false);
    this.scaffold.clear();
    this.image.setTint(0x6b6b75).setAlpha(0.85);
    const sink = Math.round(this.sourceHeight * 0.6);
    this.scene.tweens.addCounter({
      from: 0,
      to: sink,
      duration: this.config.reducedMotion ? 200 : 650,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => {
        const rows = Math.round(tween.getValue() ?? sink);
        this.image.y = this.restY + rows * pixelScale;
        this.image.setCrop(0, 0, this.image.width, this.sourceHeight - rows);
      },
      onComplete: () => {
        this.image.setTint(0x3a4155);
        onDone();
      },
    });
  }

  /** Saltito de a píxel de arte (al terminar la obra o cambiar de dueño). */
  private hop(artPixels: number, duration: number): void {
    this.bump?.stop();
    this.bump = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        this.image.y = this.restY - Math.round(Math.sin(t * Math.PI) * artPixels) * pixelScale;
      },
      onComplete: () => {
        this.image.y = this.restY;
        this.bump = null;
      },
    });
  }

  private showIcon(key: StatusIconKey): void {
    this.iconKey = key;
    this.scene.tweens.killTweensOf(this.icon);
    if (!key) {
      this.icon.setVisible(false);
      return;
    }
    const y = this.top - 11 * pixelScale;
    this.icon.setTexture(key).setVisible(true).setAlpha(1).setPosition(0, y).setScale(pixelScale).setFlipX(false);
    if (this.config.reducedMotion) return;
    // Todo en píxeles enteros: la alerta titila, la llave se da vuelta (espejo) y el martillo golpea de a 1 px de arte.
    if (key === 'iconAlert') this.scene.tweens.add({ targets: this.icon, alpha: 0.35, duration: 260, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [1] });
    else if (key === 'iconWrench') this.scene.tweens.add({ targets: this.icon, alpha: 1, duration: 240, repeat: -1, onRepeat: () => this.icon.toggleFlipX() });
    else this.scene.tweens.add({ targets: this.icon, y: y - 2 * pixelScale, duration: 300, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] });
  }

  /** Respiración tranquila, polvo de obra y humo o fuego según cómo está. */
  private syncLife(): void {
    if (this.fallen) return;
    const building = this.progress < 1;
    this.syncLook(!building && this.damage === 'ok' && !this.config.reducedMotion);

    if (building && !this.dust) {
      this.dust = this.scene.add.particles(0, -pixelScale * 2, dotTexture, {
        x: { min: -this.halfWidth * 0.6, max: this.halfWidth * 0.6 },
        speedY: { min: -30, max: -10 },
        speedX: { min: -20, max: 20 },
        lifespan: 700,
        scale: sizeOverLife(dotTexture, 3, 5),
        alpha: { onEmit: () => 0.5, onUpdate: (_p, _k, t) => 0.5 * steppedFade(t) },
        tint: [0xc4bdae, 0xe8e2d4],
        frequency: this.config.reducedMotion ? 900 : 260,
      });
      this.addAt(this.dust, 1);
    } else if (!building && this.dust) {
      this.dust.destroy();
      this.dust = null;
    }

    const critical = this.damage === 'critical';
    if (!this.hasLook && critical !== this.scorched) {
      this.scorched = critical;
      if (critical) this.image.setTint(0xd8c2b8);
      else this.image.clearTint();
    }
    if (this.damage === 'ok') {
      this.smoke?.destroy();
      this.smoke = null;
      return;
    }
    this.smoke?.destroy();
    this.smoke = this.scene.add.particles(0, this.top * 0.55, critical ? 'iconFlame' : dotTexture, {
      x: { min: -this.halfWidth * 0.4, max: this.halfWidth * 0.4 },
      speedY: { min: -70, max: -35 },
      speedX: { min: -10, max: 16 },
      lifespan: { min: 600, max: 1100 },
      scale: critical ? pixelScale : sizeOverLife(dotTexture, 4, 6),
      alpha: { onEmit: () => (critical ? 1 : 0.55), onUpdate: (_p, _k, t) => (critical ? 1 : 0.55) * steppedFade(t) },
      tint: critical ? [0xffffff] : [0x5a5f6e, 0x7d8291],
      frequency: (critical ? 140 : 320) * (this.config.reducedMotion ? 3 : 1),
    });
    this.add(this.smoke);
  }

  /** Dibujo según el estado: animado en calma, golpeado o por caerse (si el edificio tiene diseño propio). */
  private syncLook(calm: boolean): void {
    if (!this.hasLook) return;
    const idle = structureIdleKey(this.config.textureKey);
    if (calm) {
      if (!this.image.anims.isPlaying) this.image.play({ key: idle, startFrame: Math.floor(Math.random() * 2) });
      return;
    }
    this.image.stop();
    const key = structureDamageKey(this.config.textureKey, this.damage);
    if (this.image.texture.key !== key) this.image.setTexture(key);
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
    // Andamio de caños de 1 px de arte, parado sobre la grilla.
    const pen = new PixelPen(this.scaffold).color(0xd4a83a, 0.9);
    for (let i = 0; i <= 2; i += 1) {
      const x = -width / 2 + (width * i) / 2;
      pen.line(x, 0, x, -height);
    }
    for (let y = 0; y > -height; y -= pixelScale * 6) pen.line(-width / 2, y, width / 2, y);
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
    const trail = building ? 0 : Math.round((width * Phaser.Math.Clamp(this.hpTrail.value, 0, 1)) / pixelScale) * pixelScale;
    if (trail > filled) this.hpBar.fillStyle(hpTrailColor, 1).fillRect(x, y, trail, pixelScale * 2);
    this.hpBar.fillStyle(fill, 1).fillRect(x, y, filled, pixelScale * 2);
    this.hpBar.fillStyle(0xffffff, 0.35).fillRect(x, y, filled, pixelScale);
    this.hpBar.fillStyle(this.teamColor, 1).fillRect(x - pixelScale, y - pixelScale, pixelScale, pixelScale * 4);
  }
}

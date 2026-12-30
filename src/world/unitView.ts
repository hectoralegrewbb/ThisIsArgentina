import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { Activity, CombatRole } from '../units/battleSim';
import type { TroopKind } from '../units/troops';
import { isMount } from '../units/customUnits';
import type { WorldEntity } from './entity';
import { HpTrail, hpTrailColor } from './hpTrail';
import { mountFootY } from './pixel/mountArt';
import { personFootY } from './pixel/personArt';
import { personFrame, vehicleFrame } from './pixel/unitArt';
import { pixelScale, textureKeys, unitAnimKey } from './textureFactory';
import { tweenArtPixels, type ArtPixelTween } from './pixelTween';
import { dotTexture, pixelRise, sizeOverLife, steppedFade } from './pixelFx';
import { bodyPose, MotionClock } from './unitMotion';
import { ringTintOf, targetTint } from './teamTint';
import { TemporaryTimer } from './temporaryTimer';

export interface UnitViewConfig {
  id: string;
  defId: string;
  role: CombatRole;
  /** Qué tropa es (elige el dibujo: las de M3 tienen el suyo). */
  kind: TroopKind;
  team: Team;
  factionId: string;
  x: number;
  y: number;
  /** Cuerpo de la persona (índice de bodyTypes); los vehículos lo ignoran. */
  variant: number;
  reducedMotion: boolean;
  /** Dibujo propio de misión (el tractor) en lugar del de la tropa. */
  art?: string;
  /** Héroe del modo historia: su dibujo vale para cualquier bando. */
  hero?: string;
}

const hpColors = { high: 0x5ad15a, mid: 0xf6c445, low: 0xe2453c, back: 0x1a1c2c };

/** Vista pixel de una unidad: sombra, anillo de selección, sprite animado, barra de vida y escudo. */
export class UnitView extends Phaser.GameObjects.Container implements WorldEntity {
  readonly unitId: string;
  readonly defId: string;
  readonly team: Team;
  readonly role: CombatRole;
  readonly isStructure = false;
  /** Protagonista del modo historia que dibuja (si es uno). */
  readonly heroId: string | null;
  hpRatio = 1;
  private selected = false;
  private attacking = false;
  private activity: Activity = 'idle';
  private readonly textureKey: string;
  private readonly sprite: Phaser.GameObjects.Sprite;
  /** Cuerpo que respira y da saltitos de píxel; el sprite adentro hace golpes y caídas. */
  private readonly rig: Phaser.GameObjects.Container;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly motion = new MotionClock();
  private readonly ring: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly hpTrail: HpTrail;
  private readonly shield: Phaser.GameObjects.Image;
  private readonly halfWidth: number;
  private readonly bodyHeight: number;
  private readonly reducedMotion: boolean;
  /** Tinte permanente (élite); el destello de golpe vuelve a él. */
  private baseTint: number | null = null;
  /** Ya está cayendo: el cuerpo deja de respirar. */
  private dying = false;
  /** Saltitos en curso (contadores: killTweensOf no los alcanza). */
  private hops: Phaser.Tweens.Tween[] = [];
  /** Refuerzo de habilidad: reloj de puntitos a los pies (null en las tropas de siempre). */
  private timer: TemporaryTimer | null = null;

  constructor(scene: Phaser.Scene, config: UnitViewConfig) {
    super(scene, config.x, config.y);
    this.unitId = config.id;
    this.defId = config.defId;
    this.team = config.team;
    this.role = config.role;
    this.heroId = config.hero ?? null;
    this.reducedMotion = config.reducedMotion;
    this.textureKey = config.hero ? textureKeys.hero(config.hero) : config.art ? textureKeys.unit(config.factionId, config.art) : textureKeys.unit(config.factionId, config.kind, config.role === 'tank' ? 0 : config.variant);
    const vehicle = config.role === 'tank';
    const mounted = isMount(config.art);
    const wide = vehicle || mounted;
    const frame = wide ? vehicleFrame : personFrame;
    this.halfWidth = (vehicle ? 16 : mounted ? 14 : 6) * pixelScale;
    this.bodyHeight = (vehicle ? 20 : mounted ? 25 : 19) * pixelScale;

    this.ring = scene.add.image(0, 0, wide ? textureKeys.ringLarge : textureKeys.ringSmall).setScale(pixelScale).setTint(ringTintOf(config.team)).setVisible(false);
    this.shadow = scene.add.image(0, 0, wide ? textureKeys.shadowLarge : textureKeys.shadowSmall).setScale(pixelScale);
    this.sprite = scene.add
      .sprite(0, 0, this.textureKey, 'idle0')
      .setOrigin((wide ? 20 : 12) / frame.width, (vehicle ? 24 : mounted ? mountFootY + 1 : personFootY + 1) / frame.height)
      .setScale(pixelScale)
      .setFlipX(config.team === 'enemy' || config.team === 'third');
    this.hpBar = scene.add.graphics().setVisible(false);
    this.hpTrail = new HpTrail(scene, () => this.active && this.drawHp());
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.hpTrail.destroy());
    this.shield = scene.add.image(0, -this.bodyHeight / 2, wide ? 'shieldLarge' : 'shield').setScale(pixelScale).setVisible(false);
    this.rig = scene.add.container(0, 0, [this.sprite]);
    this.add([this.ring, this.shadow, this.rig, this.hpBar, this.shield]);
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
    this.tickTimer();
    if (activity !== this.activity) {
      this.activity = activity;
      if (!this.attacking) this.playState();
    }
    this.animateBody();
  }

  /** Respira, da saltitos al caminar, se agacha al arrancar y rebota al frenar, siempre de a píxel. */
  private animateBody(): void {
    if (this.reducedMotion || this.dying || !this.rig.active) return;
    const now = this.scene.time.now;
    if (this.motion.update(this.activity, now) && this.motion.restBefore > 500) this.kickDust();
    const pose = bodyPose({ role: this.role, activity: this.activity, sinceChange: this.motion.since(now), now, phase: this.motion.phase });
    this.rig.setPosition(0, pose.y * pixelScale);
  }

  /** Saltito del dibujo en píxeles de arte enteros. */
  private hop(config: Omit<ArtPixelTween, 'targets'>): void {
    this.hops = this.hops.filter((tween) => tween.isPlaying());
    this.hops.push(tweenArtPixels(this.scene, { ...config, targets: this.sprite }));
  }

  private stopHops(): void {
    this.hops.forEach((tween) => tween.stop());
    this.hops = [];
  }

  /** Polvito en los pies al arrancar. */
  private kickDust(): void {
    const vehicle = this.role === 'tank';
    const puff = this.scene.add.particles(0, 0, dotTexture, {
      x: { min: -this.halfWidth * 0.6, max: this.halfWidth * 0.6 },
      speedX: { min: -50, max: 50 },
      speedY: { min: -26, max: -6 },
      lifespan: 420,
      scale: sizeOverLife(dotTexture, vehicle ? 3 : 2, vehicle ? 5 : 4),
      alpha: { onEmit: () => 0.6, onUpdate: (_p, _k, t) => 0.6 * steppedFade(t) },
      tint: [0xc4bdae, 0xe8e2d4],
      emitting: false,
    });
    this.addAt(puff, 2);
    puff.explode(vehicle ? 6 : 3);
    this.scene.time.delayedCall(480, () => puff.destroy());
  }

  /**
   * Golpe o disparo: cuerpo a cuerpo se tira hacia adelante, a distancia retrocede (más los vehículos).
   * `kick` es el desplazamiento en píxeles de arte.
   */
  attack(kick = 0): void {
    this.attacking = true;
    this.sprite.play(unitAnimKey(this.textureKey, 'attack'));
    if (!kick || this.reducedMotion) return;
    const facing = this.sprite.flipX ? -1 : 1;
    const lunge = this.role === 'melee' ? kick : -kick;
    this.hop({ prop: 'x', from: 0, to: facing * lunge, duration: this.role === 'melee' ? 90 : 70, yoyo: true });
    // El vehículo se hunde un píxel con el culatazo.
    if (this.role === 'tank') this.hop({ prop: 'y', from: 0, to: 1, duration: 70, yoyo: true, ease: 'Stepped' });
  }


  /** De qué lado mira (para gestos y fogonazos). */
  get facing(): 1 | -1 {
    return this.sprite.flipX ? -1 : 1;
  }

  /** Punto desde donde sale el disparo: la boca del cañón, el megáfono o la mano. */
  get muzzle(): { x: number; y: number } {
    const vehicle = this.role === 'tank';
    return { x: this.x + this.facing * (vehicle ? 17 : 8) * pixelScale, y: this.y - (vehicle ? 15 : 12) * pixelScale };
  }

  hit(hpRatio: number): void {
    this.setHp(hpRatio);
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.restoreTint());
    if (this.reducedMotion || this.role === 'tank' || this.attacking) return;
    // El golpe la corre un píxel para atrás y vuelve.
    this.hop({ prop: 'x', from: 0, to: -this.facing, duration: 60, yoyo: true, ease: 'Stepped' });
  }

  /** Recibió una orden: un saltito de "¡vamos!" de tres píxeles. */
  acknowledge(): void {
    if (this.reducedMotion || this.attacking || this.dying) return;
    this.hop({ prop: 'y', from: 0, to: -3, duration: 120, yoyo: true });
  }

  /** Élite (Operativo y similares): dorada. Mismo tamaño que el resto para no mezclar píxeles. */
  markElite(): void {
    this.baseTint = 0xffe7a3;
    this.restoreTint();
  }

  /** Flechita pixel que sube (buff) o baja (debuff) sobre la cabeza. */
  /** Altura de la coronilla en el mundo (para globos y avisos sobre la cabeza). */
  get headY(): number {
    return this.y - this.bodyHeight;
  }

  showBuff(up: boolean, color: number): void {
    if (!this.active) return;
    const arrow = this.scene.add.graphics().setDepth(this.depth + 1);
    const s = pixelScale;
    arrow.fillStyle(0x1a1c2c, 1).fillRect(-3 * s, -2 * s, 6 * s, 4 * s);
    arrow.fillStyle(color, 1);
    const rows = up ? [[0, 1], [-1, 3], [-2, 5]] : [[-2, 5], [-1, 3], [0, 1]];
    rows.forEach(([x, w], i) => arrow.fillRect(x * s, (i - 2) * s, w * s, s));
    arrow.setPosition(this.x + 4 * s, this.y - this.bodyHeight - 2 * s);
    pixelRise(this.scene, arrow, up ? 8 : -8, 900, 0, () => arrow.destroy());
  }

  private restoreTint(): void {
    if (!this.sprite.active) return;
    if (this.baseTint === null) this.sprite.clearTint();
    else this.sprite.setTint(this.baseTint);
  }

  setHp(hpRatio: number): void {
    this.hpRatio = hpRatio;
    this.hpTrail.follow(hpRatio);
    this.drawHp();
  }

  setSelected(selected: boolean): void {
    if (selected === this.selected) return;
    this.selected = selected;
    this.ring.setVisible(selected);
    this.drawHp();
    if (!selected) return;
    this.ring.setAlpha(0);
    this.scene.tweens.add({ targets: this.ring, alpha: 1, duration: 180, ease: 'Stepped', easeParams: [3] });
    this.hop({ prop: 'y', from: 0, to: -2, duration: 90, yoyo: true });
  }

  /** Destello rojo cuando la unidad es blanco de una orden de ataque. */
  markTargeted(): void {
    this.ring.setVisible(true).setTint(targetTint).setAlpha(1);
    this.scene.tweens.add({
      targets: this.ring,
      alpha: { from: 1, to: 0.2 },
      duration: 120,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.ring.setTint(ringTintOf(this.team)).setAlpha(1).setVisible(this.selected);
      },
    });
  }

  showShield(durationMs: number): void {
    // Aparece titilando (sin crecer) y se apaga de a pasos.
    this.shield.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.shield, alpha: 1, duration: 240, ease: 'Stepped', easeParams: [3] });
    this.scene.tweens.add({ targets: this.shield, alpha: 0, delay: durationMs, duration: 400, ease: 'Stepped', easeParams: [4], onComplete: () => this.shield.setVisible(false) });
  }

  /** Vino por un rato con una habilidad: puntitos que se apagan a los pies y titila antes de irse. */
  markTemporary(seconds: number): void {
    const radius = (this.role === 'tank' ? 18 : 9);
    this.timer = new TemporaryTimer(this.scene, seconds, ringTintOf(this.team), radius);
    this.addAt(this.timer.graphics, 2);
  }

  private tickTimer(): void {
    if (!this.timer || this.dying) return;
    this.timer.draw();
    if (this.reducedMotion) return;
    // Últimos segundos: titila de a pasos para avisar que se va (no que se muere).
    this.sprite.setAlpha(this.timer.leavingSoon() && Math.floor(this.scene.time.now / 200) % 2 === 1 ? 0.45 : 1);
  }

  /**
   * Se va porque terminó su tiempo: saludo con saltito, se apaga de a pasos y deja un poco de humo.
   * Nada de caída ni estrellitas, que eso se lee como una baja.
   */
  leave(onDone: () => void): void {
    this.dying = true;
    this.hpBar.setVisible(false);
    this.ring.setVisible(false);
    this.shield.setVisible(false);
    this.timer?.graphics.setVisible(false);
    this.sprite.setAlpha(1);
    if (!this.reducedMotion) this.hop({ prop: 'y', from: 0, to: -4, duration: 140, yoyo: true });
    this.scene.tweens.add({
      targets: this,
      alpha: { from: 1, to: 0 },
      delay: this.reducedMotion ? 0 : 240,
      duration: 360,
      ease: 'Stepped',
      easeParams: [4],
      onComplete: () => {
        onDone();
        this.destroy();
      },
    });
  }

  /** Cae de arriba de a píxel, se agacha un píxel al aterrizar y rebota; la sombra aparece de a pasos. */
  popIn(): void {
    if (this.reducedMotion) {
      this.setAlpha(0);
      this.scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
      return;
    }
    const drop = this.role === 'tank' ? 10 : 16;
    this.shadow.setAlpha(0.2);
    this.scene.tweens.add({ targets: this.shadow, alpha: 1, duration: 230, ease: 'Stepped', easeParams: [4] });
    this.hop({
      prop: 'y',
      from: -drop,
      to: 0,
      duration: 230,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (!this.sprite.active) return;
        this.kickDust();
        this.hop({ prop: 'y', from: 2, to: 0, duration: 90, ease: 'Stepped', easeParams: [2] });
      },
    });
  }

  /**
   * Cae de verdad: la gente queda knockout con estrellitas (a veces girando) y los vehículos
   * quedan como chatarra humeante un rato. `onDone` corre cuando ya no se ve.
   */
  die(onDone: () => void): void {
    this.dying = true;
    this.hpBar.setVisible(false);
    this.ring.setVisible(false);
    this.shield.setVisible(false);
    this.sprite.stop();
    this.scene.tweens.killTweensOf(this.sprite);
    this.stopHops();
    this.rig.setPosition(0, 0);
    this.sprite.setPosition(0, 0);
    if (this.role === 'tank') this.dieWreck(onDone);
    else this.dieKnockout(onDone);
  }

  private dieKnockout(onDone: () => void): void {
    const back = -this.facing;
    const spin = !this.reducedMotion && Math.random() < 0.3;
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => this.sprite.active && this.sprite.setTint(0xcfc8bb));
    const fall = this.reducedMotion ? 140 : 260;
    this.hop({ prop: 'x', from: 0, to: back * 6, duration: fall });
    this.hop({ prop: 'y', from: 0, to: -5, duration: fall / 2, yoyo: true });
    // Cae de costado de un cuarto de vuelta por vez: a 90° el dibujo sigue en la grilla.
    const turns = spin ? 5 : 1;
    this.scene.tweens.add({
      targets: this.sprite,
      angle: back * 90 * turns,
      duration: fall,
      ease: 'Stepped',
      easeParams: [turns],
      onComplete: () => this.dizzy(onDone),
    });
  }

  /** Estrellitas que giran sobre la cabeza, parpadeo y chau. */
  private dizzy(onDone: () => void): void {
    const head = { x: -this.facing * 14 * pixelScale, y: -4 * pixelScale };
    const stars = this.reducedMotion
      ? []
      : [0, 1, 2].map((i) => this.scene.add.image(0, 0, 'iconStar').setScale(pixelScale).setData('phase', (i / 3) * Math.PI * 2));
    this.add(stars);
    const orbit = this.scene.tweens.addCounter({
      from: 0,
      to: Math.PI * 4,
      duration: 900,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        stars.forEach((star) => {
          const a = t + (star.getData('phase') as number);
          star.setPosition(head.x + Math.round(Math.cos(a) * 5) * pixelScale, head.y + Math.round(Math.sin(a) * 2) * pixelScale);
        });
      },
    });
    this.scene.tweens.add({
      targets: this,
      alpha: { from: 1, to: 0 },
      delay: this.reducedMotion ? 150 : 650,
      duration: 380,
      ease: 'Stepped',
      easeParams: [4],
      onComplete: () => {
        orbit.stop();
        onDone();
        this.destroy();
      },
    });
  }

  /** Chatarra: se oscurece, tiembla, humea y se hunde. */
  private dieWreck(onDone: () => void): void {
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.sprite.active && this.sprite.setTint(0x4a4a55));
    if (!this.reducedMotion) {
      this.scene.tweens.add({ targets: this.sprite, x: { from: -pixelScale * 2, to: pixelScale * 2 }, duration: 50, yoyo: true, repeat: 4, ease: 'Stepped', easeParams: [2] });
      const smoke = this.scene.add.particles(0, -10 * pixelScale, dotTexture, {
        x: { min: -8 * pixelScale, max: 8 * pixelScale },
        speedY: { min: -60, max: -30 },
        speedX: { min: -10, max: 14 },
        lifespan: { min: 700, max: 1100 },
        scale: sizeOverLife(dotTexture, 4, 6),
        alpha: { onEmit: () => 0.65, onUpdate: (_p, _k, t) => 0.65 * steppedFade(t) },
        tint: [0x3a4155, 0x5a5f6e],
        frequency: 110,
      });
      this.add(smoke);
    }
    // Se hunde de a píxel mientras se apaga de a pasos.
    const delay = this.reducedMotion ? 300 : 1500;
    this.hop({ prop: 'y', from: 0, to: 6, delay, duration: 600, ease: 'Quad.easeIn' });
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      delay,
      duration: 600,
      ease: 'Stepped',
      easeParams: [4],
      onComplete: () => {
        onDone();
        this.destroy();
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
    const trail = Math.round((width * Phaser.Math.Clamp(this.hpTrail.value, 0, 1)) / pixelScale) * pixelScale;
    if (trail > filled) this.hpBar.fillStyle(hpTrailColor, 1).fillRect(x, y, trail, pixelScale * 2);
    this.hpBar.fillStyle(fill, 1).fillRect(x, y, filled, pixelScale * 2);
    this.hpBar.fillStyle(0xffffff, 0.35).fillRect(x, y, filled, pixelScale);
  }
}

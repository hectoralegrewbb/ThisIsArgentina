import Phaser from 'phaser';
import { PixelPen, pixelRing, pixelRise, rotatedTexture, snapAngle, sparkTexture, steppedFade } from './pixelFx';
import { pixelScale } from './textureFactory';
import type { MeleeSwing, ShotImpact, ShotStyle } from './weaponStyles';
import type { WorldFx } from './worldFx';

interface Point {
  x: number;
  y: number;
}

/**
 * Disparos y golpes con personalidad: cada facción tira lo suyo y cada impacto suena distinto a la vista.
 * Solo efectos: el daño ya lo resolvió la simulación.
 */
export class WeaponFx {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: WorldFx,
    private readonly reducedMotion: () => boolean,
  ) {}

  /** Dispara según el estilo; `onArrive` corre una vez cuando llega el último proyectil. */
  fire(style: ShotStyle, from: Point, to: Point, teamColor: number, onArrive: () => void): void {
    if (style.muzzle) this.muzzle(from, to);
    const burst = this.reducedMotion() ? Math.min(style.burst, 2) : style.burst;
    let pending = burst;
    const arrive = (at: Point, index: number): void => {
      this.impact(style.impact, at, teamColor, index === 0);
      pending -= 1;
      if (pending === 0) onArrive();
    };
    if (style.path === 'beam') {
      this.beam(from, to, style.tint ?? teamColor, () => arrive(to, 0));
      return;
    }
    for (let i = 0; i < burst; i += 1) {
      const jitter = i === 0 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 8 };
      const target = { x: to.x + jitter.x, y: to.y + jitter.y };
      const gap = style.path === 'stream' ? 55 : style.path === 'wave' ? 110 : 90;
      this.scene.time.delayedCall(i * gap, () => this.travel(style, from, target, () => arrive(target, i)));
    }
  }

  /** Golpe de cuerpo a cuerpo en el punto de contacto, con el gesto de cada facción. */
  strike(swing: MeleeSwing, at: Point, facing: 1 | -1, teamColor: number): void {
    switch (swing) {
      case 'punch':
        this.fx.hit(at.x, at.y, 0xffe7a3);
        this.pop(at, 'iconStar', 0.9);
        break;
      case 'whack':
        this.arc(at, facing, teamColor, 0.9);
        this.fx.hit(at.x, at.y, 0xffffff);
        break;
      case 'swing':
        this.arc(at, facing, 0xffffff, 1.1);
        this.fx.hit(at.x, at.y, 0xf6c445);
        break;
      case 'bash': {
        pixelRing(this.scene, at.x, at.y + 10, { from: 4, to: 14, duration: 260, color: 0xdde7f0, depth: 99998 });
        this.fx.puff(at.x, at.y + 12, 0xdde7f0, 0.6, facing < 0);
        break;
      }
      default:
        break;
    }
  }

  private travel(style: ShotStyle, from: Point, to: Point, onDone: () => void): void {
    const distance = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);
    const angle = Phaser.Math.Angle.Between(from.x, from.y, to.x, to.y);
    const shot = this.scene.add.image(from.x, from.y, style.texture).setScale(pixelScale).setDepth(99995);
    if (style.tint !== undefined) shot.setTint(style.tint);
    const straight = style.path === 'straight' || style.path === 'wave';
    // Mira hacia donde va con un dibujo girado en arte (16 rumbos), nunca girando la textura.
    if (straight && !style.spin) shot.setTexture(rotatedTexture(this.scene, style.texture, undefined, snapAngle(angle)));
    let spinStep = -1;
    const lift = style.path === 'lob' ? Math.min(90, distance * 0.35) : style.path === 'stream' ? Math.min(30, distance * 0.12) : 0;
    const speed = style.path === 'straight' ? 0.55 : style.path === 'wave' ? 1.1 : style.path === 'stream' ? 0.9 : 1.5;
    let lastTrail = 0;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: Math.max(120, distance * speed),
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const x = Phaser.Math.Linear(from.x, to.x, t);
        const y = Phaser.Math.Linear(from.y, to.y, t) - Math.sin(t * Math.PI) * lift;
        shot.setPosition(x, y);
        const step = Math.floor(t * 8) % 4;
        if (style.spin && step !== spinStep) {
          spinStep = step;
          shot.setTexture(step === 0 ? style.texture : rotatedTexture(this.scene, style.texture, undefined, step * 90));
        }
        if (style.path === 'wave') shot.setAlpha(0.5 + 0.5 * steppedFade(t));
        if (style.trail && !this.reducedMotion() && t - lastTrail > 0.18) {
          lastTrail = t;
          this.fx.puff(x, y + 6, style.impact === 'fire' ? 0x5a5f6e : 0xc4bdae, 0.4);
        }
      },
      onComplete: () => {
        shot.destroy();
        onDone();
      },
    });
  }

  /** Haz de señal en zigzag que titila y pega, trazado en la grilla de píxeles de arte. */
  private beam(from: Point, to: Point, tint: number, onDone: () => void): void {
    const g = this.scene.add.graphics().setDepth(99995);
    const pen = new PixelPen(g);
    const draw = (): void => {
      pen.clear().color(tint);
      const steps = 7;
      let prev = from;
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const side = i === steps ? 0 : (i % 2 ? 1 : -1) * (6 + Math.random() * 6);
        const next = { x: Phaser.Math.Linear(from.x, to.x, t), y: Phaser.Math.Linear(from.y, to.y, t) + side };
        pen.line(prev.x, prev.y, next.x, next.y);
        prev = next;
      }
      pen.color(0xffffff).line(from.x, from.y, from.x + (to.x - from.x) * 0.15, from.y + (to.y - from.y) * 0.15);
    };
    draw();
    this.fx.cast(from.x, from.y + 18, tint);
    const flickers = this.reducedMotion() ? 1 : 3;
    this.scene.time.addEvent({ delay: 70, repeat: flickers - 1, callback: draw });
    this.scene.time.delayedCall(70 * flickers + 60, () => {
      g.destroy();
      onDone();
    });
  }

  /** Fogonazo: chispa en cruz que se achica de dibujo en dibujo (7, 5, 3 px). */
  private muzzle(from: Point, _to: Point): void {
    const flash = this.scene.add.image(from.x, from.y, sparkTexture, 's7').setTint(0xfff1a8).setDepth(99996).setScale(pixelScale);
    this.scene.time.delayedCall(40, () => flash.active && flash.setFrame('s5'));
    this.scene.time.delayedCall(80, () => flash.active && flash.setFrame('s3'));
    this.scene.time.delayedCall(120, () => flash.destroy());
  }

  private impact(kind: ShotImpact, at: Point, teamColor: number, main: boolean): void {
    switch (kind) {
      case 'boom':
        this.fx.boom(at.x, at.y + 14, pixelScale * 0.45);
        this.fx.debris(at.x, at.y, 4);
        break;
      case 'fire':
        this.fx.boom(at.x, at.y + 14, pixelScale * 0.35);
        if (main) this.fx.burst(at.x, at.y, [0xffffff], 4, 'iconFlame');
        break;
      case 'splash':
        if (main) this.fx.splash(at.x, at.y + 10, 0.4, 0x9fd4ff);
        else this.fx.burst(at.x, at.y, [0x9fd4ff, 0xffffff], 3, 'softDot');
        break;
      case 'coins':
        this.fx.burst(at.x, at.y, [0xffffff], main ? 5 : 2, 'ammoCoin');
        break;
      case 'paper':
        this.fx.burst(at.x, at.y, [0xffffff], main ? 4 : 2, 'ammoFlyer');
        break;
      case 'signal':
        this.fx.sparkle(at.x, at.y, 0x9fd4ff, 0.9);
        this.fx.hit(at.x, at.y, 0x9fd4ff);
        break;
      default:
        this.fx.hit(at.x, at.y, teamColor);
        break;
    }
  }

  /** Arco de un golpe que barre: se traza en la grilla y se abre un paso antes de apagarse. */
  private arc(at: Point, facing: 1 | -1, color: number, size: number): void {
    const g = this.scene.add.graphics().setDepth(99996);
    const pen = new PixelPen(g);
    const cx = at.x - facing * 10;
    const from = facing > 0 ? -1.3 : Math.PI - 0.2;
    const to = facing > 0 ? 0.2 : Math.PI + 1.3;
    const r = 14 * size * pixelScale * 0.5;
    pen.color(color).arc(cx, at.y, r, from, to);
    this.scene.time.delayedCall(90, () => {
      if (!g.active) return;
      pen.clear().color(color).arc(cx, at.y, r + pixelScale * 2, from, to);
      g.setAlpha(0.5);
    });
    this.scene.time.delayedCall(180, () => g.destroy());
  }

  /** Iconito que salta y se va (estrella del piñazo): sube de a píxel y da un cuarto de vuelta. */
  private pop(at: Point, texture: string, _size: number): void {
    if (this.reducedMotion()) return;
    const icon = this.scene.add.image(at.x + 8, at.y - 6, texture).setScale(pixelScale).setDepth(99997);
    this.scene.time.delayedCall(190, () => icon.active && icon.setTexture(rotatedTexture(this.scene, texture, undefined, 90)));
    pixelRise(this.scene, icon, 6, 380, 0, () => icon.destroy());
  }
}

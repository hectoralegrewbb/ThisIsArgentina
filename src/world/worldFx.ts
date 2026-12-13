import Phaser from 'phaser';
import { fontSafe } from '../core/fontSafe';
import { playFxSprite, type FxSpriteKey } from './fxSprites';
import { pixelScale } from './textureFactory';

const argentinaColors = [0x74acdf, 0xffffff, 0xf6b40e];

/** Efectos del mundo: partículas, ondas, textos flotantes, confetti. Respeta reducedMotion. */
export class WorldFx {
  /** Avisa cada explosión (power 1 = grande) para que el mapa rompa lo que tenga cerca. */
  onExplosion: ((x: number, y: number, power: number) => void) | null = null;
  /** Explosiones que no traen sonido propio (proyectiles, artillería): la escena las hace sonar. */
  onBoom: ((x: number, y: number, power: number) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: () => boolean,
  ) {}

  floatingText(x: number, y: number, text: string, color = '#ffffff'): void {
    const label = this.scene.add
      .text(x, y, fontSafe(text), {
        fontFamily: '"Pixelify Sans Variable", monospace',
        fontSize: '22px',
        fontStyle: '700',
        color,
        stroke: '#1a1c2c',
        strokeThickness: 6,
        resolution: Math.min(2, window.devicePixelRatio || 1),
      })
      .setOrigin(0.5)
      .setDepth(100000)
      .setScale(0.6);
    this.scene.tweens.add({ targets: label, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: label,
      y: y - 60,
      alpha: 0,
      delay: 500,
      duration: 900,
      ease: 'Cubic.easeIn',
      onComplete: () => label.destroy(),
    });
  }

  burst(x: number, y: number, tints: number[], count = 24, texture = 'spark'): void {
    const emitter = this.scene.add.particles(x, y, texture, {
      speed: { min: 120, max: 320 },
      angle: { min: 200, max: 340 },
      gravityY: 520,
      lifespan: { min: 500, max: 900 },
      scale: { start: pixelScale, end: 0 },
      tint: tints,
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? Math.ceil(count / 3) : count);
    this.scene.time.delayedCall(1200, () => emitter.destroy());
  }

  shockwave(x: number, y: number, color: number): void {
    const ring = this.scene.add.image(x, y, 'markerRing').setTint(color).setDepth(99998).setScale(pixelScale);
    this.scene.tweens.add({ targets: ring, scale: pixelScale * 8, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  /** Destino de una orden: anillo que se abre y flecha (o mira) que cae y rebota. */
  orderMarker(x: number, y: number, color: number, kind: 'move' | 'attack' | 'patrol'): void {
    const ring = this.scene.add.image(x, y, 'markerRing').setTint(color).setDepth(y - 1).setScale(pixelScale * 0.4);
    this.scene.tweens.add({ targets: ring, scale: pixelScale * 1.3, alpha: { from: 1, to: 0 }, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    const icon = this.scene.add.image(x, y - 40, kind === 'attack' ? 'markerCross' : 'markerArrow').setTint(color).setDepth(99996).setScale(pixelScale);
    if (kind === 'attack') icon.setY(y - 12);
    this.scene.tweens.add({
      targets: icon,
      y: kind === 'attack' ? y - 12 : y - 12,
      scale: kind === 'attack' ? { from: pixelScale * 2, to: pixelScale } : pixelScale,
      duration: 260,
      ease: 'Bounce.easeOut',
    });
    this.scene.tweens.add({ targets: icon, alpha: 0, delay: 520, duration: 260, onComplete: () => icon.destroy() });
  }

  /** Proyectil en arco del atacante al blanco. */
  projectile(from: { x: number; y: number }, to: { x: number; y: number }, tint: number, onArrive: () => void): void {
    const shot = this.scene.add.image(from.x, from.y, 'projectile').setTint(tint).setScale(pixelScale).setDepth(99995);
    const distance = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);
    const lift = Math.min(70, distance * 0.25);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: Math.max(140, distance * 1.4),
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        shot.setPosition(Phaser.Math.Linear(from.x, to.x, t), Phaser.Math.Linear(from.y, to.y, t) - Math.sin(t * Math.PI) * lift);
      },
      onComplete: () => {
        shot.destroy();
        onArrive();
      },
    });
  }

  /** Golpe: destello pixel art y un par de chispas. */
  hit(x: number, y: number, tint: number): void {
    this.sprite('fxHit', x, y, { scale: pixelScale * 0.7, tint: tint === 0xffffff ? undefined : tint, flipX: Math.random() < 0.5 });
    const emitter = this.scene.add.particles(x, y, 'softDot', {
      speed: { min: 60, max: 160 },
      lifespan: 260,
      scale: { start: pixelScale * 0.8, end: 0 },
      tint: [tint, 0xffffff],
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? 1 : 3);
    this.scene.time.delayedCall(400, () => emitter.destroy());
  }

  /** Cascotes que saltan de un edificio golpeado. */
  debris(x: number, y: number, count = 4): void {
    const emitter = this.scene.add.particles(x, y, 'softDot', {
      speed: { min: 80, max: 200 },
      angle: { min: 200, max: 340 },
      gravityY: 600,
      lifespan: { min: 300, max: 600 },
      scale: { start: pixelScale * 0.7, end: pixelScale * 0.3 },
      tint: [0xc4bdae, 0x8b8578, 0xf4f1ea],
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? 1 : count);
    this.scene.time.delayedCall(800, () => emitter.destroy());
  }

  /** Salpicadura de un golpe en área: anillo corto y chispas bajas. */
  splash(x: number, y: number, radius: number, color: number): void {
    const ring = this.scene.add.image(x, y, 'markerRing').setTint(color).setDepth(99998).setScale(pixelScale).setAlpha(0.9);
    this.scene.tweens.add({ targets: ring, scale: pixelScale * (1 + radius * 2.2), alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    this.burst(x, y - 8, [color, 0xf6c445, 0xffffff], 8, 'softDot');
  }

  /** Andanada de artillería: silbido (caída) y explosión con humo. */
  artillery(x: number, y: number, delayMs: number, onImpact: () => void): void {
    const shell = this.scene.add.image(x + 60, y - 260, 'spark').setScale(pixelScale).setTint(0xffe7a3).setDepth(100000);
    this.scene.tweens.add({
      targets: shell,
      x,
      y,
      delay: delayMs,
      duration: 360,
      ease: 'Quad.easeIn',
      onComplete: () => {
        shell.destroy();
        this.shockwave(x, y, 0xf6c445);
        this.boom(x, y, pixelScale * 0.7);
        this.debris(x, y - 6, 6);
        this.shake(0.006);
        onImpact();
      },
    });
  }

  /** Destellos verdes que suben: alguien se curó. */
  heal(x: number, y: number): void {
    if (this.reducedMotion()) return;
    this.sparkle(x, y, 0x9dffa8, 0.7);
    const emitter = this.scene.add.particles(x, y, 'spark', {
      speedY: { min: -60, max: -30 },
      speedX: { min: -12, max: 12 },
      lifespan: 600,
      scale: { start: pixelScale * 0.6, end: 0 },
      tint: [0x7dff8a, 0xc8ffd0],
      emitting: false,
    });
    emitter.setDepth(99998);
    emitter.explode(2);
    this.scene.time.delayedCall(700, () => emitter.destroy());
  }

  /** Derrumbe: polvo, cascotes, humo y un sacudón. */
  collapse(x: number, y: number, teamColor: number): void {
    this.shockwave(x, y, 0xc4bdae);
    this.explosion(x, y, pixelScale * 1.1);
    this.puff(x - 34, y + 4, 0xc4bdae, 1.1);
    this.puff(x + 34, y + 4, 0xc4bdae, 1.1, true);
    this.debris(x, y - 30, 16);
    this.burst(x, y - 20, [teamColor, 0xffffff, 0x9aa1b0], 12, 'softDot');
    const smoke = this.scene.add.particles(x, y - 10, 'softDot', {
      x: { min: -40, max: 40 },
      speedY: { min: -70, max: -30 },
      speedX: { min: -20, max: 20 },
      lifespan: { min: 900, max: 1600 },
      scale: { start: pixelScale * 1.6, end: pixelScale * 3.2 },
      alpha: { start: 0.6, end: 0 },
      tint: [0x5a5f6e, 0x7d8291, 0x3a4155],
      emitting: false,
    });
    smoke.setDepth(99997);
    smoke.explode(this.reducedMotion() ? 4 : 10);
    this.scene.time.delayedCall(1800, () => smoke.destroy());
    this.shake(0.012);
  }

  /** Explosión que suena: para las que no vienen con un sonido de caída o derrumbe. */
  boom(x: number, y: number, scale = pixelScale): void {
    this.explosion(x, y, scale);
    this.onBoom?.(x, y, scale / pixelScale);
  }

  /** Explosión con fuego y humo; el humo se desvanece antes de tocar el borde de la tira. */
  explosion(x: number, y: number, scale = pixelScale): void {
    const blast = this.sprite('fxExplosion', x, y, { scale, depth: 99996 });
    if (blast) this.scene.tweens.add({ targets: blast, alpha: 0, delay: 1100, duration: 900, ease: 'Quad.easeIn' });
    this.shake(0.004);
    this.onExplosion?.(x, y, scale / pixelScale);
  }

  /** Nube de polvo: aparece algo, se va algo. */
  puff(x: number, y: number, tint = 0xffffff, size = 1, flipX = false): void {
    this.sprite('fxPuff', x, y, { scale: pixelScale * 0.8 * size, tint, depth: y + 1, alpha: 0.9, flipX });
  }

  /** Estrellitas: algo quedó listo o se curó. */
  sparkle(x: number, y: number, tint = 0xffffff, size = 1): void {
    this.sprite('fxSparkle', x, y, { scale: pixelScale * size, tint, depth: 99998 });
  }

  /** Columna de luz al usar una habilidad, del color de quien la usa. */
  cast(x: number, y: number, tint: number): void {
    this.sprite('fxCast', x, y, { scale: pixelScale, tint, depth: y + 2 });
  }

  sunburst(x: number, y: number): void {
    const rays = this.scene.add.graphics({ x, y }).setDepth(99997);
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      rays.fillStyle(0xf6b40e, i % 2 ? 0.35 : 0.55);
      rays.fillTriangle(0, 0, Math.cos(angle - 0.08) * 260, Math.sin(angle - 0.08) * 130, Math.cos(angle + 0.08) * 260, Math.sin(angle + 0.08) * 130);
    }
    rays.fillStyle(0xffe08a, 1).fillCircle(0, 0, 26);
    rays.setScale(0).setAlpha(1);
    this.scene.tweens.add({ targets: rays, scale: 1, angle: 40, duration: 900, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: rays, alpha: 0, delay: 700, duration: 700, onComplete: () => rays.destroy() });
  }

  /** Papelitos de cancha: lluvia celeste, blanca y dorada pegada a la pantalla. */
  confetti(): void {
    const camera = this.scene.cameras.main;
    // scrollFactor 0 pero con zoom: cubrimos de sobra el ancho visible
    const emitter = this.scene.add.particles(0, -camera.height * 0.3, 'paper', {
      x: { min: -camera.width * 0.5, max: camera.width * 1.5 },
      speedY: { min: 120, max: 260 },
      speedX: { min: -60, max: 60 },
      lifespan: 2600,
      rotate: { start: 0, end: 540 },
      scale: { min: pixelScale * 0.8, max: pixelScale * 1.4 },
      tint: argentinaColors,
      quantity: 4,
      frequency: 30,
    });
    emitter.setScrollFactor(0).setDepth(100001);
    this.scene.time.delayedCall(this.reducedMotion() ? 400 : 1100, () => emitter.stop());
    this.scene.time.delayedCall(4000, () => emitter.destroy());
  }

  /** Papelitos sueltos que flotan siempre, muy sutiles: le dan vida al fondo. */
  ambientPapers(bounds: { x: number; y: number; width: number; height: number }): void {
    if (this.reducedMotion()) return;
    const emitter = this.scene.add.particles(0, 0, 'paper', {
      x: { min: bounds.x, max: bounds.x + bounds.width },
      y: { min: bounds.y, max: bounds.y + bounds.height },
      speedX: { min: 10, max: 30 },
      speedY: { min: -6, max: 12 },
      lifespan: 7000,
      alpha: { onEmit: () => 0, onUpdate: (_particle, _key, t) => Math.sin(t * Math.PI) * 0.55 },
      scale: { min: pixelScale * 0.6, max: pixelScale },
      rotate: { start: 0, end: 360 },
      tint: argentinaColors,
      frequency: 260,
    });
    emitter.setDepth(99990);
  }

  private sprite(key: FxSpriteKey, x: number, y: number, options: Parameters<typeof playFxSprite>[4]): Phaser.GameObjects.Sprite | null {
    return playFxSprite(this.scene, key, x, y, options);
  }

  shake(intensity = 0.006): void {
    if (this.reducedMotion()) return;
    this.scene.cameras.main.shake(220, intensity);
  }

  flash(color = 0xffffff): void {
    const { r, g, b } = Phaser.Display.Color.IntegerToRGB(color);
    this.scene.cameras.main.flash(this.reducedMotion() ? 120 : 260, r, g, b, true);
  }
}

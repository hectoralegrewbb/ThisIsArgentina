import Phaser from 'phaser';
import { pixelScale } from './textureFactory';

const argentinaColors = [0x74acdf, 0xffffff, 0xf6b40e];

/** Efectos del mundo: partículas, ondas, textos flotantes, confetti. Respeta reducedMotion. */
export class WorldFx {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: () => boolean,
  ) {}

  floatingText(x: number, y: number, text: string, color = '#ffffff'): void {
    const label = this.scene.add
      .text(x, y, text, {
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

  /** Chispa de golpe, chica y rápida. */
  hit(x: number, y: number, tint: number): void {
    const emitter = this.scene.add.particles(x, y, 'softDot', {
      speed: { min: 60, max: 160 },
      lifespan: 260,
      scale: { start: pixelScale * 0.8, end: 0 },
      tint: [tint, 0xffffff],
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? 2 : 6);
    this.scene.time.delayedCall(400, () => emitter.destroy());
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

  shake(intensity = 0.006): void {
    if (this.reducedMotion()) return;
    this.scene.cameras.main.shake(220, intensity);
  }

  flash(color = 0xffffff): void {
    const { r, g, b } = Phaser.Display.Color.IntegerToRGB(color);
    this.scene.cameras.main.flash(this.reducedMotion() ? 120 : 260, r, g, b, true);
  }
}

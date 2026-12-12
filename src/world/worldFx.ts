import Phaser from 'phaser';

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
        fontFamily: 'Rubik Variable, system-ui, sans-serif',
        fontSize: '20px',
        fontStyle: '700',
        color,
        stroke: '#0c1220',
        strokeThickness: 5,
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
      scale: { start: 0.7, end: 0 },
      rotate: { min: 0, max: 360 },
      tint: tints,
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? Math.ceil(count / 3) : count);
    this.scene.time.delayedCall(1200, () => emitter.destroy());
  }

  shockwave(x: number, y: number, color: number): void {
    const ring = this.scene.add.graphics({ x, y }).setDepth(99998);
    ring.lineStyle(6, color, 1).strokeEllipse(0, 0, 120, 60);
    ring.setScale(0.2);
    this.scene.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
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
      scale: { min: 0.8, max: 1.4 },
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
      scale: { min: 0.5, max: 0.9 },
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

import Phaser from 'phaser';
import { playFxSprite, type FxSpriteKey } from './fxSprites';
import { drawSunburst } from './pixel/fxKitArt';
import { dotTexture, paperSpin, paperTexture, pixelRing, pixelRise, pixelTextImage, sizeOverLife, sparkTexture, steppedFade } from './pixelFx';
import { pixelScale, registerCanvas } from './textureFactory';

const argentinaColors = [0x74acdf, 0xffffff, 0xf6b40e];

/** Color CSS (#rrggbb) a número. */
const cssToNumber = (color: string): number => Number.parseInt(color.replace('#', ''), 16) || 0xffffff;

/** Texturas de partícula: los puntos y chispas cambian de dibujo al achicarse; los iconos no se escalan. */
function particleLook(texture: string, from: number, to: number): { texture: string; scale: ReturnType<typeof sizeOverLife> | number } {
  if (texture === 'softDot') return { texture: dotTexture, scale: sizeOverLife(dotTexture, from, to) };
  if (texture === 'spark') return { texture: sparkTexture, scale: sizeOverLife(sparkTexture, from + 2, to) };
  return { texture, scale: pixelScale };
}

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

  /** Cartel con la letra pixel del juego: salta, flota y se apaga de a escalones. */
  floatingText(x: number, y: number, text: string, color = '#ffffff'): void {
    const label = pixelTextImage(this.scene, x, y, text, cssToNumber(color)).setDepth(100000);
    const hop = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 220,
      onUpdate: (tween) => {
        label.y = y - Math.round(Math.sin((tween.getValue() ?? 0) * Math.PI) * 3) * pixelScale;
      },
    });
    hop.once('complete', () => pixelRise(this.scene, label, 20, 900, 280, () => label.destroy()));
  }

  burst(x: number, y: number, tints: number[], count = 24, texture = 'spark'): void {
    const look = particleLook(texture, 4, 1);
    const emitter = this.scene.add.particles(x, y, look.texture, {
      speed: { min: 120, max: 320 },
      angle: { min: 200, max: 340 },
      gravityY: 520,
      lifespan: { min: 500, max: 900 },
      scale: look.scale,
      alpha: typeof look.scale === 'number' ? { onEmit: () => 1, onUpdate: (_p, _k, t) => steppedFade(t) } : 1,
      tint: tints,
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? Math.ceil(count / 3) : count);
    this.scene.time.delayedCall(1200, () => emitter.destroy());
  }

  shockwave(x: number, y: number, color: number): void {
    pixelRing(this.scene, x, y, { from: 8, to: 64, duration: 700, color, depth: 99998 });
  }

  /** Destino de una orden: anillo que se abre y flecha (o mira) que cae y rebota. */
  orderMarker(x: number, y: number, color: number, kind: 'move' | 'attack' | 'patrol'): void {
    pixelRing(this.scene, x, y, { from: 3, to: 11, duration: 520, color, depth: y - 1 });
    const icon = this.scene.add.image(x, y - 12, kind === 'attack' ? 'markerCross' : 'markerArrow').setTint(color).setDepth(99996).setScale(pixelScale);
    // La flecha cae desde 9 px de arte y rebota; la mira se clava con un saltito.
    const drop = kind === 'attack' ? 3 : 9;
    this.scene.tweens.addCounter({
      from: drop,
      to: 0,
      duration: 260,
      ease: 'Bounce.easeOut',
      onUpdate: (tween) => {
        icon.y = y - 12 - Math.round(tween.getValue() ?? 0) * pixelScale;
      },
    });
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      delay: 520,
      duration: 260,
      onUpdate: (tween) => icon.setAlpha(steppedFade(tween.getValue() ?? 1)),
      onComplete: () => icon.destroy(),
    });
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
    this.sprite('fxHit', x, y, { scale: pixelScale * 0.5, tint: tint === 0xffffff ? undefined : tint, flipX: Math.random() < 0.5 });
    const emitter = this.scene.add.particles(x, y, dotTexture, {
      speed: { min: 60, max: 160 },
      lifespan: 260,
      scale: sizeOverLife(dotTexture, 3, 1),
      tint: [tint, 0xffffff],
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? 1 : 3);
    this.scene.time.delayedCall(400, () => emitter.destroy());
  }

  /** Cascotes que saltan de un edificio golpeado. */
  debris(x: number, y: number, count = 4): void {
    const emitter = this.scene.add.particles(x, y, dotTexture, {
      speed: { min: 80, max: 200 },
      angle: { min: 200, max: 340 },
      gravityY: 600,
      lifespan: { min: 300, max: 600 },
      scale: sizeOverLife(dotTexture, 3, 1),
      tint: [0xc4bdae, 0x8b8578, 0xf4f1ea],
      emitting: false,
    });
    emitter.setDepth(99999);
    emitter.explode(this.reducedMotion() ? 1 : count);
    this.scene.time.delayedCall(800, () => emitter.destroy());
  }

  /** Salpicadura de un golpe en área: anillo corto y chispas bajas. */
  splash(x: number, y: number, radius: number, color: number): void {
    pixelRing(this.scene, x, y, { from: 8, to: Math.round(8 * (1 + radius * 2.2)), duration: 380, color, depth: 99998, alpha: 0.9 });
    this.burst(x, y - 8, [color, 0xf6c445, 0xffffff], 8, 'softDot');
  }

  /** Andanada de artillería: silbido (caída) y explosión con humo. */
  artillery(x: number, y: number, delayMs: number, onImpact: () => void): void {
    const shell = this.scene.add.image(x + 60, y - 260, sparkTexture, 's5').setScale(pixelScale).setTint(0xffe7a3).setDepth(100000);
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
    const emitter = this.scene.add.particles(x, y, sparkTexture, {
      speedY: { min: -60, max: -30 },
      speedX: { min: -12, max: 12 },
      lifespan: 600,
      scale: sizeOverLife(sparkTexture, 5, 1),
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
    // Humo: bolitas que crecen de a un píxel mientras suben y se apagan de a escalones.
    const smoke = this.scene.add.particles(x, y - 10, dotTexture, {
      x: { min: -40, max: 40 },
      speedY: { min: -70, max: -30 },
      speedX: { min: -20, max: 20 },
      lifespan: { min: 900, max: 1600 },
      scale: sizeOverLife(dotTexture, 4, 6),
      alpha: { onEmit: () => 0.75, onUpdate: (_p, _k, t) => 0.75 * steppedFade(t) },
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

  /** Explosión con fuego y humo; el humo se apaga de a escalones antes del final de la tira. */
  explosion(x: number, y: number, scale = pixelScale): void {
    const blast = this.sprite('fxExplosion', x, y, { scale, depth: 99996 });
    if (blast) {
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: 1100,
        duration: 900,
        onUpdate: (tween) => blast.active && blast.setAlpha(steppedFade(tween.getValue() ?? 1)),
      });
    }
    this.shake(0.004);
    this.onExplosion?.(x, y, scale / pixelScale);
  }

  /** Nube de polvo: aparece algo, se va algo. */
  puff(x: number, y: number, tint = 0xffffff, size = 1, flipX = false): void {
    this.sprite('fxPuff', x, y, { scale: pixelScale * size, tint, depth: y + 1, flipX });
  }

  /** Estrellitas: algo quedó listo o se curó. */
  sparkle(x: number, y: number, tint = 0xffffff, size = 1): void {
    this.sprite('fxSparkle', x, y, { scale: pixelScale * size, tint, depth: 99998 });
  }

  /** Columna de luz al usar una habilidad, del color de quien la usa. */
  cast(x: number, y: number, tint: number): void {
    this.sprite('fxCast', x, y, { scale: pixelScale, tint, depth: y + 2 });
  }

  /** Sol de festejo: se abre en cuatro tamaños dibujados y titila alternando los rayos. */
  sunburst(x: number, y: number): void {
    const sizes = [24, 44, 64, 86];
    const key = (size: number, phase: 0 | 1): string => {
      const k = `pxSun:${size}:${phase}`;
      if (!this.scene.textures.exists(k)) registerCanvas(this.scene, k, drawSunburst(size, phase));
      return k;
    };
    const rays = this.scene.add.image(x, y, key(sizes[0], 0)).setScale(pixelScale).setDepth(99997).setAlpha(0.75);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 1400,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const size = sizes[Math.min(sizes.length - 1, Math.floor(t * 8))];
        rays.setTexture(key(size, Math.floor(t * 12) % 2 ? 1 : 0));
        if (t > 0.5) rays.setAlpha(0.75 * steppedFade((t - 0.5) * 2));
      },
      onComplete: () => rays.destroy(),
    });
  }

  /** Papelitos de cancha: lluvia celeste, blanca y dorada pegada a la pantalla. */
  confetti(): void {
    const camera = this.scene.cameras.main;
    // scrollFactor 0 pero con zoom: cubrimos de sobra el ancho visible
    const emitter = this.scene.add.particles(0, -camera.height * 0.3, paperTexture, {
      x: { min: -camera.width * 0.5, max: camera.width * 1.5 },
      speedY: { min: 120, max: 260 },
      speedX: { min: -60, max: 60 },
      lifespan: 2600,
      scale: paperSpin(6),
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
    const emitter = this.scene.add.particles(0, 0, paperTexture, {
      x: { min: bounds.x, max: bounds.x + bounds.width },
      y: { min: bounds.y, max: bounds.y + bounds.height },
      speedX: { min: 10, max: 30 },
      speedY: { min: -6, max: 12 },
      lifespan: 7000,
      alpha: { onEmit: () => 0, onUpdate: (_particle, _key, t) => (t > 0.15 && t < 0.85 ? 0.5 : 0.25) },
      scale: paperSpin(3),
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

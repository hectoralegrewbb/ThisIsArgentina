import Phaser from 'phaser';
import { pixelScale } from './textureFactory';
import type { WorldFx } from './worldFx';

export interface FinaleDeps {
  scene: Phaser.Scene;
  fx: WorldFx;
  reducedMotion: boolean;
  /** Techo de donde despega (en coordenadas del mundo). */
  roof: { x: number; y: number };
  panTo(x: number, y: number): void;
  /** Momentos del cierre, para el diálogo y la vibración. */
  beat(moment: 'rotor' | 'liftoff' | 'gone'): void;
  done(): void;
}

const px = pixelScale;
const ink = 0x1a1c2c;

/** Helicóptero blanco con franja celeste, dibujado con rectángulos de pixel art. */
function drawHelicopter(scene: Phaser.Scene): { body: Phaser.GameObjects.Graphics; rotor: Phaser.GameObjects.Graphics; tailRotor: Phaser.GameObjects.Graphics } {
  const body = scene.add.graphics();
  body.fillStyle(ink, 1).fillRect(-13 * px, -9 * px, 20 * px, 11 * px).fillRect(6 * px, -6 * px, 16 * px, 4 * px).fillRect(19 * px, -10 * px, 4 * px, 7 * px);
  body.fillStyle(0xf4f1ea, 1).fillRect(-12 * px, -8 * px, 18 * px, 9 * px).fillRect(6 * px, -5 * px, 15 * px, 2 * px).fillRect(20 * px, -9 * px, 2 * px, 5 * px);
  body.fillStyle(0x74acdf, 1).fillRect(-12 * px, -3 * px, 18 * px, 2 * px).fillRect(6 * px, -4 * px, 15 * px, 1 * px);
  body.fillStyle(0x3a4a6a, 1).fillRect(-11 * px, -7 * px, 6 * px, 4 * px);
  body.fillStyle(0x9fd8ff, 1).fillRect(-10 * px, -7 * px, 3 * px, 2 * px);
  // Patines.
  body.fillStyle(ink, 1).fillRect(-11 * px, 2 * px, 1 * px, 3 * px).fillRect(2 * px, 2 * px, 1 * px, 3 * px).fillRect(-14 * px, 4 * px, 20 * px, 2 * px);
  body.fillStyle(0x9aa1b0, 1).fillRect(-13 * px, 4 * px, 18 * px, 1 * px);
  // Mástil del rotor.
  body.fillStyle(ink, 1).fillRect(-4 * px, -12 * px, 3 * px, 4 * px);
  const rotor = scene.add.graphics();
  rotor.fillStyle(ink, 1).fillRect(-22 * px, -1 * px, 44 * px, 3 * px);
  rotor.fillStyle(0x6b7385, 1).fillRect(-21 * px, 0, 42 * px, 1 * px);
  rotor.setPosition(-2.5 * px, -12 * px);
  const tailRotor = scene.add.graphics();
  tailRotor.fillStyle(ink, 1).fillRect(-1 * px, -5 * px, 2 * px, 10 * px);
  tailRotor.fillStyle(0x6b7385, 1).fillRect(-0.5 * px, -4 * px, 1 * px, 8 * px);
  tailRotor.setPosition(21 * px, -7 * px);
  return { body, rotor, tailRotor };
}

/**
 * Cierre fijo del capítulo: en el techo de la Rosada arranca el helicóptero, levanta polvo,
 * despega con un bamboleo y se pierde en el cielo. Después, festejo en la plaza.
 * Dura unos siete segundos y no se puede perder: es el remate de la historia.
 */
export function playHelicopterFinale(deps: FinaleDeps): () => void {
  const { scene, fx, roof } = deps;
  const parts = drawHelicopter(scene);
  const heli = scene.add.container(roof.x, roof.y, [parts.body, parts.rotor, parts.tailRotor]).setDepth(99995).setScale(0.2).setAlpha(0);
  const timers: Phaser.Time.TimerEvent[] = [];
  const tweens: Phaser.Tweens.Tween[] = [];
  const at = (ms: number, run: () => void): void => {
    timers.push(scene.time.delayedCall(deps.reducedMotion ? ms * 0.7 : ms, run));
  };

  deps.panTo(roof.x, roof.y + 40);
  tweens.push(scene.tweens.add({ targets: heli, scale: 1, alpha: 1, duration: 500, ease: 'Back.easeOut' }));
  at(500, () => {
    deps.beat('rotor');
    // Rotor: las palas se achican y estiran rapidísimo, como cuando giran vistas de costado.
    tweens.push(scene.tweens.add({ targets: parts.rotor, scaleX: { from: 1, to: 0.15 }, duration: 90, yoyo: true, repeat: -1 }));
    tweens.push(scene.tweens.add({ targets: parts.tailRotor, angle: 360, duration: 220, repeat: -1 }));
    for (let i = 0; i < 6; i += 1) at(500 + i * 180, () => fx.puff(roof.x + (i % 2 ? 40 : -40), roof.y + 10, 0xd8c8a8, 1.3, i % 2 === 0));
  });
  at(1900, () => {
    deps.beat('liftoff');
    fx.shockwave(roof.x, roof.y + 8, 0xffffff);
    tweens.push(scene.tweens.add({ targets: heli, y: roof.y - 170, duration: 1500, ease: 'Sine.easeInOut' }));
    tweens.push(scene.tweens.add({ targets: heli, angle: { from: -4, to: 4 }, duration: 380, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' }));
  });
  at(3500, () => {
    // La trompa (la cabina) mira a la izquierda: se va hacia ese lado, de punta y con la nariz un poco baja.
    tweens.push(scene.tweens.add({ targets: heli, x: roof.x - 520, y: roof.y - 420, scale: 0.35, angle: -10, duration: 1600, ease: 'Cubic.easeIn' }));
  });
  at(5100, () => {
    deps.beat('gone');
    heli.setVisible(false);
    fx.flash(0xffffff);
    fx.sunburst(roof.x, roof.y);
    fx.confetti();
    fx.floatingText(roof.x, roof.y - 40, '¡Se fue!', '#ffd23f');
    const colors = [0x74acdf, 0xffffff, 0xf6c445, 0xff6f91];
    for (let i = 0; i < 6; i += 1) at(5200 + i * 260, () => fx.burst(roof.x - 260 + i * 100, roof.y + 60 + (i % 2) * 70, colors, 18));
  });
  at(7200, () => deps.done());

  return () => {
    timers.forEach((timer) => timer.remove());
    tweens.forEach((tween) => tween.remove());
    heli.destroy();
  };
}

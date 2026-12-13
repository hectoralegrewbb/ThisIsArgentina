import type Phaser from 'phaser';
import type { HeroId } from './pixel/heroLooks';
import { personFrame } from './pixel/unitArt';
import { pixelScale, textureKeys } from './textureFactory';
import type { WorldFx } from './worldFx';

export type PartyMoment = 'parade' | 'cheer';

export interface PartyDeps {
  scene: Phaser.Scene;
  fx: WorldFx;
  reducedMotion: boolean;
  /** Dónde se juntan (en coordenadas del mundo). */
  center: { x: number; y: number };
  /** Quiénes salen a saludar, en orden. */
  heroes: HeroId[];
  panTo(x: number, y: number): void;
  beat(moment: PartyMoment): void;
  done(): void;
}

const colors = [0x74acdf, 0xffffff, 0xf6c445, 0xff6f91];
/** Ancho de cada lugar en la fila (mundo). */
const gap = 40;

/**
 * Cierre del capítulo 7: los personajes de toda la campaña salen de a uno a saludar, de todas las
 * facciones mezclados, y la plaza explota de papelitos. Dura unos ocho segundos y no se puede
 * perder: es la vuelta olímpica de la historia.
 */
export function playPartyFinale(deps: PartyDeps): () => void {
  const { scene, fx, center, heroes } = deps;
  const timers: Phaser.Time.TimerEvent[] = [];
  const tweens: Phaser.Tweens.Tween[] = [];
  const sprites: Phaser.GameObjects.Sprite[] = [];
  const speed = deps.reducedMotion ? 0.7 : 1;
  const at = (ms: number, run: () => void): void => {
    timers.push(scene.time.delayedCall(ms * speed, run));
  };
  // Dos filas: la de atrás un poco más arriba, así entran todos en pantalla.
  const perRow = Math.ceil(heroes.length / 2);
  const spot = (i: number): { x: number; y: number } => {
    const row = i < perRow ? 1 : 0;
    const index = row ? i : i - perRow;
    const count = row ? perRow : heroes.length - perRow;
    return { x: center.x + (index - (count - 1) / 2) * gap, y: center.y + (row ? 26 : -10) };
  };

  deps.panTo(center.x, center.y);
  at(300, () => deps.beat('parade'));
  heroes.forEach((hero, i) => {
    at(400 + i * 220, () => {
      const p = spot(i);
      const sprite = scene.add
        .sprite(p.x, p.y, textureKeys.hero(hero), 'idle0')
        .setOrigin(0.5, 25 / personFrame.height)
        .setScale(pixelScale)
        .setDepth(99990 + p.y / 1000)
        .setAlpha(0);
      sprites.push(sprite);
      tweens.push(scene.tweens.add({ targets: sprite, alpha: 1, y: { from: p.y - 40, to: p.y }, duration: 420, ease: 'Bounce.easeOut' }));
      fx.puff(p.x, p.y, 0xe8e2d4, 0.8);
      fx.burst(p.x, p.y - 40, colors, 6, 'softDot');
    });
  });
  const allIn = 400 + heroes.length * 220;
  at(allIn + 300, () => {
    deps.beat('cheer');
    fx.flash(0xffffff);
    fx.sunburst(center.x, center.y - 30);
    fx.confetti();
    fx.floatingText(center.x, center.y - 90, '¡Campeones!', '#ffd23f');
    // Todos saltan con el brazo arriba, cada uno a su ritmo.
    sprites.forEach((sprite, i) => {
      sprite.setFrame('attack0');
      if (deps.reducedMotion) return;
      tweens.push(scene.tweens.add({ targets: sprite, y: sprite.y - 3 * pixelScale, duration: 210, yoyo: true, repeat: -1, ease: 'Quad.easeOut', delay: (i % 4) * 70 }));
    });
    for (let i = 0; i < 6; i += 1) at(allIn + 400 + i * 300, () => fx.burst(center.x - 240 + i * 96, center.y - 40 - (i % 2) * 50, colors, 18));
  });
  at(allIn + 3400, () => deps.done());

  return () => {
    timers.forEach((timer) => timer.remove());
    tweens.forEach((tween) => tween.remove());
    sprites.forEach((sprite) => sprite.destroy());
  };
}

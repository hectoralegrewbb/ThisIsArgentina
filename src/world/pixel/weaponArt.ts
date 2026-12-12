import { ink } from './factionLooks';
import { PixelCanvas } from './pixelCanvas';

/**
 * Proyectiles e íconos chiquitos con color propio (no se tiñen):
 * cada facción tira algo que cuenta su historia (monedas, gomas, volantes, señal...).
 */
export type WeaponTexture = 'ammoCoin' | 'ammoBill' | 'ammoTire' | 'ammoShell' | 'ammoTracer' | 'ammoFlyer' | 'ammoDrop' | 'ammoNote' | 'ammoWave' | 'ammoStone' | 'ammoBubble' | 'ammoChart';

export type StatusIcon = 'iconWrench' | 'iconAlert' | 'iconStar' | 'iconFlame' | 'iconHammer';

const gold = 0xf6c445;
const goldDark = 0xb7862a;
const white = 0xffffff;

export const weaponTextures: Record<WeaponTexture, () => PixelCanvas> = {
  ammoCoin: () =>
    new PixelCanvas(6, 6)
      .ellipse(2.5, 2.5, 2.5, 2.5, gold)
      .rect(1, 1, 2, 1, 0xfff1a8)
      .rect(3, 2, 1, 2, goldDark)
      .outline(ink),
  ammoBill: () =>
    new PixelCanvas(8, 5)
      .rect(0, 0, 8, 5, 0x7fc77a)
      .rect(1, 1, 6, 3, 0x5aa65a)
      .ellipse(3.5, 2, 1, 1, 0xd8f2c8)
      .outline(ink),
  ammoTire: () =>
    new PixelCanvas(8, 8)
      .ellipse(3.5, 3.5, 3.5, 3.5, 0x2b2f3a)
      .ellipse(3.5, 3.5, 1.2, 1.2, 0x8a90a0)
      .set(1, 2, 0xf6a23c)
      .set(6, 1, 0xff6b3c)
      .set(5, 6, 0xf6c445),
  ammoShell: () => new PixelCanvas(7, 4).rect(0, 1, 5, 2, 0xc8ccd6).rect(5, 1, 2, 2, 0xffe7a3).rect(0, 1, 1, 2, 0x8a90a0).outline(ink),
  ammoTracer: () => new PixelCanvas(8, 3).rect(0, 1, 8, 1, 0xfff1a8).rect(5, 0, 3, 3, white),
  ammoFlyer: () =>
    new PixelCanvas(6, 7)
      .rect(0, 0, 6, 7, 0xf4f1e8)
      .rect(1, 1, 4, 1, 0x3b3b46)
      .rect(1, 3, 3, 1, 0x9aa1b0)
      .rect(1, 5, 4, 1, 0x9aa1b0)
      .outline(ink),
  ammoDrop: () => new PixelCanvas(4, 5).rect(1, 0, 2, 5, 0x9fd4ff).rect(0, 2, 4, 3, 0x9fd4ff).set(1, 2, white),
  ammoNote: () => new PixelCanvas(6, 8).rect(4, 0, 1, 6, white).rect(4, 0, 2, 1, white).ellipse(2, 6, 2, 1.4, white).outline(ink),
  ammoStone: () => new PixelCanvas(5, 4).rect(1, 0, 3, 4, 0x8a8f99).rect(0, 1, 5, 2, 0x8a8f99).set(1, 1, 0xc8ccd6).set(3, 3, 0x5b6170).outline(ink),
  ammoBubble: () =>
    new PixelCanvas(8, 7)
      .rect(0, 0, 8, 5, white)
      .rect(1, 5, 2, 1, white)
      .set(1, 6, white)
      .rect(2, 2, 1, 1, 0x4f7df0)
      .rect(4, 2, 1, 1, 0x4f7df0)
      .rect(6, 2, 1, 1, 0x4f7df0)
      .outline(ink),
  ammoChart: () => new PixelCanvas(7, 7).rect(0, 0, 7, 7, 0xf4f1e8).rect(1, 4, 1, 2, 0xe2453c).rect(3, 3, 1, 3, 0xe2453c).rect(5, 1, 1, 5, 0x5aa65a).outline(ink),
  ammoWave: () => new PixelCanvas(5, 11).rect(0, 0, 2, 1, white).rect(2, 1, 1, 2, white).rect(3, 3, 1, 5, white).rect(2, 8, 1, 2, white).rect(0, 10, 2, 1, white),
};

export const statusIcons: Record<StatusIcon, () => PixelCanvas> = {
  iconWrench: () =>
    new PixelCanvas(9, 9)
      .grid(['.##....', '#..#...', '#...#..', '.#..##.', '..#####', '....###', '.....##'], { '#': 0xdde7f0 }, 1, 1)
      .outline(ink),
  iconHammer: () =>
    new PixelCanvas(9, 9)
      .rect(1, 1, 5, 3, 0xc8ccd6)
      .rect(1, 1, 5, 1, white)
      .rect(3, 4, 2, 5, 0xb07850)
      .outline(ink),
  iconAlert: () =>
    new PixelCanvas(9, 10)
      .polygon([{ x: 4.5, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }], 0xf6c445)
      .rect(4, 3, 1, 3, ink)
      .rect(4, 7, 1, 1, ink),
  iconStar: () => new PixelCanvas(5, 5).rect(2, 0, 1, 5, 0xfff1a8).rect(0, 2, 5, 1, 0xfff1a8).set(2, 2, white),
  iconFlame: () =>
    new PixelCanvas(5, 7)
      .rect(1, 2, 3, 5, 0xff6b3c)
      .rect(2, 0, 1, 2, 0xff6b3c)
      .rect(2, 3, 1, 4, 0xf6c445)
      .set(2, 5, 0xfff1a8),
};

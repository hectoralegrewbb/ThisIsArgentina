import { ink } from './factionLooks';
import { PixelCanvas, shade } from './pixelCanvas';

/**
 * Escombros del capítulo 4 (GDD §7.6): montones de adoquines levantados de la plaza y la piedra
 * suelta que cae en una pedrada. Tres montones distintos para que la plaza no se vea repetida.
 */
export type RubbleArtKind = 'pile0' | 'pile1' | 'pile2' | 'stone';

const stoneTones = [0x8d93a1, 0x9aa1b0, 0x7a8090, 0xa8a196];
const dust = 0xb8a98c;

/** Un adoquín visto desde arriba en diagonal: cara de arriba clara y costado oscuro. */
const cobble = (pc: PixelCanvas, x: number, y: number, tone: number): PixelCanvas =>
  pc.rect(x, y, 5, 3, tone).rect(x, y + 3, 5, 1, shade(tone, -0.28)).set(x + 1, y, shade(tone, 0.22)).set(x + 2, y, shade(tone, 0.22));

/** Montón: polvo en el piso y adoquines apilados en dos o tres capas. */
const pile = (layout: Array<[number, number]>): (() => PixelCanvas) => () => {
  const pc = new PixelCanvas(26, 16).ellipse(13, 12, 12, 3.6, dust).ellipse(12, 12, 9, 2.4, shade(dust, 0.12));
  layout.forEach(([x, y], i) => cobble(pc, x, y, stoneTones[i % stoneTones.length]));
  pc.set(3, 13, shade(dust, -0.2)).set(22, 12, shade(dust, -0.2)).set(18, 14, shade(dust, -0.2));
  return pc.outline(ink);
};

export const rubbleArt: Record<RubbleArtKind, () => PixelCanvas> = {
  pile0: pile([[3, 9], [9, 10], [15, 9], [19, 10], [6, 6], [12, 6], [9, 3]]),
  pile1: pile([[4, 10], [10, 9], [16, 10], [8, 6], [14, 6], [20, 8]]),
  pile2: pile([[2, 10], [8, 10], [14, 10], [20, 10], [5, 7], [11, 6], [17, 7], [11, 3]]),
  stone: () => cobble(new PixelCanvas(7, 6), 1, 1, stoneTones[1]).outline(ink),
};

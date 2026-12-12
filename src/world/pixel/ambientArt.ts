import { ink, skinTones } from './factionLooks';
import { centeredBox } from './propArt';
import { onFace } from './mapArt';
import { PixelCanvas, shade, type Rgb } from './pixelCanvas';

/**
 * Arte del ambiente: vecinos que pasean, autos que circulan y restos de lo que se rompe.
 * Todo neutro (grises, pasteles) para que nunca se confunda con una tropa.
 */

export const civilianFrame = { width: 18, height: 24 };
/** Columna del cuerpo dentro del frame (el perro va a la derecha). */
export const civilianBodyX = 7;
export const civilianFootY = 22;
export const civilianFrameNames = ['walk0', 'walk1', 'stand'] as const;

interface CivilianLook {
  shirt: Rgb;
  pants: Rgb;
  hair: Rgb;
  skin: Rgb;
  extra: 'bag' | 'phone' | 'dog' | 'none';
}

const shirts = [0xe8a87c, 0x9fc4d9, 0xd9c48f, 0xc7a3c9, 0xa9cfa0, 0xf0e6d2, 0xd98f8f, 0x8fb0d9];
const pants = [0x4a5468, 0x6b5a48, 0x3e4a5e, 0x7a7f8c, 0x5c4b60];
const hairs = [0x2a1f1a, 0x5b3a26, 0x9c6b3c, 0xd9c27a, 0x8e8a86, 0x1c1c22];
const extras: CivilianLook['extra'][] = ['bag', 'phone', 'none', 'dog', 'none', 'bag', 'phone', 'none'];

/** Look estable por número de vecino: siempre el mismo para el mismo índice. */
export const civilianLook = (i: number): CivilianLook => ({
  shirt: shirts[i % shirts.length],
  pants: pants[(i * 3) % pants.length],
  hair: hairs[(i * 5) % hairs.length],
  skin: skinTones[(i * 7) % skinTones.length],
  extra: extras[i % extras.length],
});

/** Tira de 3 frames (paso, paso, parado) de un vecino. */
export function drawCivilianStrip(look: CivilianLook): PixelCanvas {
  const strip = new PixelCanvas(civilianFrame.width * civilianFrameNames.length, civilianFrame.height);
  civilianFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(civilianFrame.width, civilianFrame.height);
    drawCivilian(frame, look, name === 'walk0' ? 1 : name === 'walk1' ? -1 : 0);
    frame.outline(ink);
    strip.stamp(frame, i * civilianFrame.width, 0);
  });
  return strip;
}

function drawCivilian(pc: PixelCanvas, look: CivilianLook, step: number): void {
  const foot = civilianFootY;
  const x = civilianBodyX - 1;
  pc.ellipse(x + 1, foot + 1, 4, 1, ink, 60);
  [x - 1 + step, x + 2 - step].forEach((lx, i) => {
    // La pierna que avanza se levanta un píxel: el paso se lee aun chiquito.
    const lift = (i === 0 ? step : -step) > 0 ? 1 : 0;
    pc.rect(lx, foot - 6, 2, 6 - lift, look.pants).rect(lx, foot - lift, 2, 1, ink);
  });
  pc.rect(x - 2, foot - 13, 6, 7, look.shirt).rect(x + 3, foot - 13, 1, 7, shade(look.shirt, -0.2));
  // Brazos que acompañan el paso.
  pc.rect(x - 3, foot - 12 + Math.max(0, step), 1, 5, look.shirt).rect(x + 4, foot - 12 + Math.max(0, -step), 1, 5, shade(look.shirt, -0.2));
  pc.rect(x - 1, foot - 18, 4, 5, look.skin).set(x + 2, foot - 16, ink);
  pc.rect(x - 1, foot - 19, 4, 2, look.hair).set(x - 1, foot - 17, look.hair);
  if (look.extra === 'bag') pc.rect(x - 4, foot - 9, 2, 3, 0x7d573a);
  if (look.extra === 'phone') pc.rect(x + 4, foot - 14, 1, 2, 0x2c3344).set(x + 4, foot - 13, 0x9fd4ff);
  if (look.extra === 'dog') {
    pc.rect(x + 5, foot - 3, 4, 2, 0xc49a6c).rect(x + 8, foot - 5, 2, 2, 0xc49a6c).set(x + 9, foot - 4, ink);
    pc.set(x + 5 + (step > 0 ? 0 : 3), foot - 1, 0x8b6a4a).set(x + 7 - (step > 0 ? 0 : 1), foot - 1, 0x8b6a4a);
    pc.line(x + 4, foot - 9, x + 8, foot - 5, 0xe2453c);
  }
}

export const carColors: readonly Rgb[] = [0xe2453c, 0x3a8fd6, 0xf4f1ea, 0x8e93a3, 0x4f9a49, 0xf2b134];

/** Auto particular visto en iso, con el eje largo sobre las columnas (como el taxi). */
export function drawCarArt(color: Rgb): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const pc = new PixelCanvas(48, 40);
  const base = { x: 24, y: 32 };
  pc.ellipse(base.x, base.y, 11, 4, ink, 70);
  const body = centeredBox(pc, base, 0.95, 0.5, 5, { top: shade(color, 0.15), left: color, right: shade(color, -0.22) }, -1);
  centeredBox(pc, { x: base.x - 1, y: base.y - 5 }, 0.5, 0.42, 4, { top: shade(color, 0.25), left: 0x9fd4ff, right: 0x7fb4df }, -1);
  const lights = onFace(body.south, body.east, 0.5, 3);
  pc.set(lights.x - 2, lights.y, 0xfff1b8).set(lights.x + 2, lights.y - 1, 0xfff1b8);
  [0.2, 0.8].forEach((t) => {
    const w = onFace(body.west, body.south, t, -1);
    pc.ellipse(w.x, w.y, 2, 1, 0x14141a);
  });
  pc.outline(ink);
  return { canvas: pc, anchor: base };
}

/** Tocón que queda cuando cae un árbol o una palmera. */
export function drawStumpArt(): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const pc = new PixelCanvas(24, 16);
  const base = { x: 12, y: 12 };
  pc.ellipse(base.x, base.y, 5, 2, ink, 60);
  pc.rect(base.x - 2, base.y - 4, 5, 4, 0x6d4c35).ellipse(base.x, base.y - 4, 2, 1, 0xc49a6c);
  pc.rect(base.x - 4, base.y - 1, 2, 1, 0x6d4c35).rect(base.x + 3, base.y - 1, 2, 1, 0x6d4c35);
  pc.outline(ink);
  return { canvas: pc, anchor: base };
}

/** Escombros sueltos de un banco, un kiosco o una maceta rotos. */
export function drawRubbleArt(): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const pc = new PixelCanvas(32, 16);
  const base = { x: 16, y: 10 };
  pc.ellipse(base.x, base.y, 9, 3, ink, 50);
  const bits: Array<[number, number, number, number, Rgb]> = [
    [-7, -1, 3, 2, 0x8b8578], [-3, -2, 4, 2, 0xa0714c], [2, -1, 3, 2, 0xc4bdae], [5, 0, 2, 2, 0x7d573a], [-1, 1, 3, 1, 0x6b6b75], [-5, 2, 2, 1, 0xc4bdae],
  ];
  bits.forEach(([dx, dy, w, h, color]) => pc.rect(base.x + dx, base.y + dy, w, h, color));
  pc.outline(ink);
  return { canvas: pc, anchor: base };
}

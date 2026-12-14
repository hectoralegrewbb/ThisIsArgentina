import { createRng } from '../../../core/rng';
import type { CityBlock } from '../../../maps/types';
import { band, block, bricks, column, cornice, doorOn, faceLength, graffiti, onRoof, plinth, quad, type Face } from '../facadeKit';
import { ink } from '../factionLooks';
import type { IsoArt } from '../groundArt';
import { createIsoArt } from '../mapArt';
import { shade, type PixelCanvas, type Rgb } from '../pixelCanvas';

/**
 * Manzanas de estilo 'wall': según su forma son galpones (huella ancha), pared de palacio (fina y alta),
 * reja con pilares (fina, a la altura de una persona) o muro de jardín (fina y baja).
 */

const iron: Rgb = 0x2c2f3a;
const gold: Rgb = 0xd9a83a;

// ——— Galpón ———

/** Chapa acanalada: nervios verticales cada 2 px y alguna mancha de óxido. */
function sheetMetal(pc: PixelCanvas, face: Face, h: number, metal: Rgb, rng: () => number): void {
  const len = faceLength(face);
  for (let x = 1; x < len; x += 2) column(pc, face, x, 5, h, shade(metal, -0.14));
  for (let x = 3; x < len - 2; x += 7) if (rng() < 0.5) column(pc, face, x, h - 6, h - 1, 0x9a5a38);
  bricks(pc, face, 0, 5, 0xb5553a, 0x8c3f2a);
  band(pc, face, 0, len, h - 1, shade(metal, 0.2));
}

function drawShed(cityBlock: CityBlock, seed: number): IsoArt {
  const { w, d, h } = cityBlock;
  const rng = createRng(seed * 59 + 3);
  const { pc, north } = createIsoArt(w, d, h, 10);
  const metal: Rgb = 0x9aa3a8;
  const b = block(pc, north, w, d, h, { top: 0x8a9196, left: metal, right: shade(metal, -0.16) });
  sheetMetal(pc, b.left, h, metal, rng);
  sheetMetal(pc, b.right, h, shade(metal, -0.16), rng);
  // Portón corredizo de chapa roja con su riel.
  const len = faceLength(b.left);
  const door = Math.max(6, Math.min(12, len - 8));
  quad(pc, b.left, 3, 3 + door, 0, h - 5, 0xa04a32);
  for (let x = 4; x < 3 + door; x += 2) column(pc, b.left, x, 0, h - 5, shade(0xa04a32, -0.18));
  band(pc, b.left, 2, 4 + door, h - 5, iron);
  doorOn(pc, b.right, 4, 3, 6, 0x5a6470);
  graffiti(pc, b.right, 10, 7, Math.min(14, faceLength(b.right) - 12), rng() < 0.5 ? [0x8b5cf6, 0xf6c445] : [0x5fb4e8, 0xe2453c], seed);
  // Techo de dientes de sierra: cumbreras con su tira de vidrio.
  for (let u = 0.5; u < w; u += 1) {
    const a = onRoof(b, u, 0.1);
    const z = onRoof(b, u, d - 0.1);
    pc.line(a.x, a.y, z.x, z.y, 0xc9ced8);
    pc.line(a.x + 1, a.y, z.x + 1, z.y, 0x6f9fc8);
  }
  const vent = onRoof(b, w * 0.7, d * 0.3);
  pc.rect(vent.x - 1, vent.y - 5, 3, 5, 0x8a8d96).rect(vent.x - 2, vent.y - 7, 5, 2, 0xc9ced8);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

// ——— Pared de palacio ———

/** Zócalo de madera, boiserie, moldura dorada y cuadros con marco. */
function palaceFace(pc: PixelCanvas, face: Face, h: number, plaster: Rgb, rng: () => number): void {
  const len = faceLength(face);
  plinth(pc, face, 3, 0x8e5f37);
  quad(pc, face, 0, len, 3, 8, shade(plaster, 0.12));
  for (let x = 2; x < len; x += 6) column(pc, face, x, 4, 7, shade(plaster, -0.12));
  band(pc, face, 0, len, 8, gold);
  band(pc, face, 0, len, h - 3, gold);
  cornice(pc, face, h - 2, shade(plaster, 0.25));
  for (let x = 4; x + 8 < len; x += 14) {
    quad(pc, face, x, x + 8, 10, h - 5, gold);
    quad(pc, face, x + 1, x + 7, 11, h - 6, rng() < 0.5 ? 0x5a7d6e : 0x6b5a8a);
    // Paisaje mínimo: cielo arriba y loma abajo.
    quad(pc, face, x + 1, x + 7, h - 9, h - 6, 0x9cc7e0);
    quad(pc, face, x + 1, x + 7, 11, 13, 0x5f8f4a);
  }
}

function drawPalaceWall(cityBlock: CityBlock, seed: number): IsoArt {
  const { w, d, h } = cityBlock;
  const rng = createRng(seed * 37 + 5);
  const { pc, north } = createIsoArt(w, d, h, 4);
  const plaster: Rgb = 0xe39aa2;
  const b = block(pc, north, w, d, h, { top: 0xf6c6cb, left: plaster, right: shade(plaster, -0.12) });
  palaceFace(pc, b.left, h, plaster, rng);
  palaceFace(pc, b.right, h, shade(plaster, -0.12), rng);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

// ——— Reja con pilares ———

/** Barrotes de hierro con punta de lanza sobre el murete; quedan calados (se ve lo de atrás). */
function railing(pc: PixelCanvas, face: Face, base: number, h: number): void {
  const len = faceLength(face);
  for (let x = 1; x < len; x += 3) {
    column(pc, face, x, base, h, iron);
    const tip = { x: Math.round(face.a.x + x), y: Math.round(face.a.y + x * ((face.b.y - face.a.y) / (face.b.x - face.a.x)) - h - 1) };
    pc.set(tip.x, tip.y, 0x6b6b75);
  }
  band(pc, face, 0, len, h - 2, iron);
  band(pc, face, 0, len, base + 1, iron);
}

function drawRailing(cityBlock: CityBlock): IsoArt {
  const { w, d, h } = cityBlock;
  const { pc, north } = createIsoArt(w, d, h, 4);
  const stone: Rgb = 0xcfc6b0;
  const base = 3;
  const b = block(pc, north, w, d, base, { top: shade(stone, 0.15), left: stone, right: shade(stone, -0.14) });
  // Pilares en cada esquina de celda a lo largo de la reja.
  const long = w >= d;
  const count = long ? w : d;
  for (let i = 0; i <= count; i += 1) {
    const t = Math.min(i, count - 0.3);
    const p = long ? onRoof(b, t, 0.35) : onRoof(b, 0.35, t);
    block(pc, { x: p.x, y: p.y + base }, 0.3, 0.3, h + 1, { top: shade(stone, 0.2), left: stone, right: shade(stone, -0.14) });
  }
  pc.outline(ink);
  // Los barrotes van después del contorno para que queden finos y calados.
  railing(pc, b.left, base, h);
  railing(pc, b.right, base, h);
  return { canvas: pc, anchor: north };
}

// ——— Muro de jardín ———

function drawGardenWall(cityBlock: CityBlock, seed: number): IsoArt {
  const { w, d, h } = cityBlock;
  const rng = createRng(seed * 23 + 1);
  const { pc, north } = createIsoArt(w, d, h, 4);
  const b = block(pc, north, w, d, h, { top: 0xd8d2c2, left: 0xb5553a, right: 0x9a4831 });
  [b.left, b.right].forEach((face) => {
    const len = faceLength(face);
    bricks(pc, face, 0, h - 1, face === b.left ? 0xb5553a : 0x9a4831, 0x8c3f2a);
    band(pc, face, 0, len, h - 1, 0xd8d2c2, 1, 1);
    // Enredadera que cae desde el remate.
    for (let x = 2; x < len - 2; x += 5) {
      const drop = 1 + Math.floor(rng() * (h - 3));
      column(pc, face, x, h - 1 - drop, h - 1, 0x4a8f3d);
      if (drop > 2) column(pc, face, x + 1, h - 3, h - 1, 0x6fbf5a);
    }
  });
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Elige la variante por la forma: el mapa solo dice 'wall'. */
export function drawWall(cityBlock: CityBlock, seed: number): IsoArt {
  const thin = Math.min(cityBlock.w, cityBlock.d) <= 1;
  if (!thin) return drawShed(cityBlock, seed);
  if (cityBlock.h <= 8) return drawGardenWall(cityBlock, seed);
  if (cityBlock.h <= 12) return drawRailing(cityBlock);
  return drawPalaceWall(cityBlock, seed);
}

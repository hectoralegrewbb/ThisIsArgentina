import { createRng } from '../../core/rng';
import type { BlockStyle, CityBlock } from '../../maps/types';
import { drawBarrio } from './city/barrioArt';
import { ink } from './factionLooks';
import { type IsoArt } from './groundArt';
import { createIsoArt, isoBox, onFace, type BoxColors } from './mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from './pixelCanvas';

interface StyleLook {
  walls: BoxColors;
  window: Rgb;
  /** Separación entre ventanas a lo largo de la cara (0..1). */
  step: number;
  /** Separación vertical entre pisos (px). */
  floor: number;
}

const looks: Record<BlockStyle, StyleLook> = {
  office: { walls: { top: 0x9aa1b0, left: 0xc9ced8, right: 0xaab0bd }, window: 0x6fa8d6, step: 0.18, floor: 7 },
  colonial: { walls: { top: 0xc66a4c, left: 0xf7f3ea, right: 0xe0d9ca }, window: 0x2f6b4f, step: 0.22, floor: 9 },
  tower: { walls: { top: 0x5b7fa6, left: 0x7fb4df, right: 0x5f93c2 }, window: 0xc9e6ff, step: 0.12, floor: 5 },
  church: { walls: { top: 0xb9a681, left: 0xeee3cc, right: 0xd9c9a7 }, window: 0x6b3a44, step: 0.3, floor: 12 },
  wall: { walls: { top: 0xf6c6cb, left: 0xe39aa2, right: 0xcd7e88 }, window: 0xf6c445, step: 0.35, floor: 30 },
  bank: { walls: { top: 0x8e93a3, left: 0xb9bdc8, right: 0x9a9fae }, window: 0x3a4155, step: 0.16, floor: 8 },
};

/** Ventanas en filas sobre una cara. */
function windows(pc: PixelCanvas, a: Vec, b: Vec, h: number, look: StyleLook, rng: () => number, lit: Rgb): void {
  for (let lift = 4; lift < h - 3; lift += look.floor) {
    for (let t = look.step / 2; t < 1; t += look.step) {
      const p = onFace(a, b, t, lift + 3);
      pc.rect(p.x, p.y, 2, 3, rng() > 0.85 ? lit : look.window);
    }
  }
}

/** Manzana que encuadra el mapa: no se pisa, solo da contexto de ciudad. */
export function drawBlockArt(block: CityBlock, seed: number): IsoArt {
  if (block.style === 'colonial' || block.style === 'office') return drawBarrio(block, seed);
  const look = looks[block.style];
  const extra = block.style === 'church' ? 18 : 6;
  const { pc, north } = createIsoArt(block.w, block.d, block.h, extra);
  const rng = createRng(seed);
  const box = isoBox(pc, north, block.w, block.d, block.h, look.walls);
  const lit = 0xfff1b8;
  if (block.style === 'wall') {
    // Pared interior: cuadros con marco dorado y zócalo.
    for (let t = 0.25; t < 1; t += 0.5) {
      const p = onFace(box.west, box.south, t, block.h - 6);
      pc.rect(p.x - 3, p.y, 7, 5, look.window).rect(p.x - 2, p.y + 1, 5, 3, rng() > 0.5 ? 0x5a7d6e : 0x6b5a8a);
    }
    const s = [onFace(box.west, box.south, 0, 2), onFace(box.west, box.south, 1, 2)];
    pc.line(s[0].x, s[0].y, s[1].x, s[1].y, 0x8e5f37);
  } else {
    windows(pc, box.west, box.south, block.h, look, rng, lit);
    windows(pc, box.south, box.east, block.h, { ...look, window: shade(look.window, -0.15) }, rng, lit);
  }
  const roof = { x: north.x + ((block.w - block.d) * 16) / 2, y: north.y - block.h + ((block.w + block.d) * 8) / 2 };
  if (block.style === 'church') {
    pc.ellipse(roof.x, roof.y - 6, 8, 8, 0x7fa39a).ellipse(roof.x - 2, roof.y - 8, 3, 3, shade(0x7fa39a, 0.25)).rect(roof.x, roof.y - 18, 1, 5, 0xf6c445);
  } else if (block.style === 'tower') {
    pc.rect(roof.x - 3, roof.y - 3, 6, 3, shade(look.walls.top, -0.2)).rect(roof.x + 4, roof.y - 1, 2, 2, shade(look.walls.top, 0.2));
  } else if (block.style === 'bank') {
    for (let t = 0.1; t < 1; t += 0.2) {
      const col = onFace(box.west, box.south, t, 1);
      pc.rect(col.x, col.y - block.h + 3, 1, block.h - 4, 0xe4e7ee);
    }
  }
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

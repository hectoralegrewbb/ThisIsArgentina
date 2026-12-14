import { createRng } from '../../../core/rng';
import type { CityBlock } from '../../../maps/types';
import { acUnit, at, band, block, column, cornice, doorOn, faceLength, flag, onRoof, plinth, quad, roofCenter, windowOn, type Block, type Face } from '../facadeKit';
import { ink } from '../factionLooks';
import type { IsoArt } from '../groundArt';
import { createIsoArt } from '../mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from '../pixelCanvas';

/**
 * Manzanas cívicas dibujadas con el mismo kit de fachadas que los barrios: torre de vidrio,
 * banco de columnas y templo colonial. Todo a píxel entero, colores planos y contorno de tinta;
 * sin letras en las fachadas porque el arte se espeja al girar el mapa.
 */

const lit: Rgb = 0xfff1b8;
const steel: Rgb = 0x3f5672;
const stoneLight: Rgb = 0xece5d3;
const brass: Rgb = 0xf6c445;
const skyFlag: Rgb[] = [0x75aadb, 0xf4efe2, 0x75aadb];

/** Punto redondeado al píxel. */
const snap = (v: Vec): Vec => ({ x: Math.round(v.x), y: Math.round(v.y) });

/** Centro de la tapa redondeado al píxel. */
const roofMid = (b: Block, w: number, d: number): Vec => snap(roofCenter(b, w, d));

// ——— Torre de oficinas ———

/** Muro cortina: piso cada 4 px, parantes de acero y algún reflejo de cielo en diagonal. */
function curtainWall(pc: PixelCanvas, face: Face, h: number, glass: Rgb, rng: () => number): void {
  const len = faceLength(face);
  for (let lift = 7; lift < h - 2; lift += 4) {
    band(pc, face, 0, len, lift, shade(glass, -0.32));
    for (let x = 1; x < len - 2; x += 4) {
      if (rng() < 0.12) quad(pc, face, x, x + 3, lift + 1, lift + 3, lit);
      else if ((x / 4 + lift / 4) % 7 === 0) quad(pc, face, x, x + 2, lift + 1, lift + 3, shade(glass, 0.38));
    }
  }
  for (let x = 0; x < len; x += 4) column(pc, face, x, 6, h - 1, steel);
  // Planta baja: hall vidriado oscuro con marquesina.
  quad(pc, face, 0, len, 0, 6, 0x2c3a4d);
  for (let x = 3; x < len - 2; x += 6) column(pc, face, x, 0, 6, steel);
  band(pc, face, 0, len, 6, 0xc9ced8, 1, 1);
}

function drawTower(cityBlock: CityBlock, seed: number): IsoArt {
  const { w, d, h } = cityBlock;
  const rng = createRng(seed * 131 + 7);
  const { pc, north } = createIsoArt(w, d, h, 16);
  const glass: Rgb = 0x6f9fc8;
  const b = block(pc, north, w, d, h, { top: 0x8a96a8, left: glass, right: shade(glass, -0.16) });
  curtainWall(pc, b.left, h, glass, rng);
  curtainWall(pc, b.right, h, shade(glass, -0.16), rng);
  doorOn(pc, b.left, Math.floor(faceLength(b.left) / 2) - 2, 4, 5, 0x9fc4e4);
  // Coronamiento: sala de máquinas retirada, antena con baliza y aires.
  const crown = block(pc, onRoof(b, 0.25, 0.25), w - 0.5, d - 0.5, 5, { top: 0x9aa1b0, left: 0xc9ced8, right: 0xaab0bd });
  for (let x = 2; x < faceLength(crown.left); x += 3) column(pc, crown.left, x, 1, 4, 0x8a8d96);
  const top = roofMid(crown, w - 0.5, d - 0.5);
  pc.rect(top.x, top.y - 11, 1, 11, 0x6b6b75).set(top.x, top.y - 12, 0xe2453c);
  acUnit(pc, onRoof(b, w - 0.25, 0.4));
  acUnit(pc, onRoof(b, 0.4, d - 0.2));
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

// ——— Banco ———

/** Pórtico: columnas de 2 px con capitel, ventanales entre ellas y escalinata. */
function portico(pc: PixelCanvas, face: Face, h: number, stone: Rgb): void {
  const len = faceLength(face);
  // Escalinata de 3 escalones que salen hacia la vereda.
  [2, 1, 0].forEach((push, i) => band(pc, face, 0, len, i, i % 2 ? stoneLight : shade(stone, -0.12), 1, push));
  plinth(pc, face, 4, shade(stone, -0.08));
  for (let x = 4; x < len - 3; x += 6) {
    windowOn(pc, face, x + 1, 6, 2, h - 15, 'arco', 0x3a4155, shade(stone, -0.2));
  }
  for (let x = 2; x < len - 1; x += 6) {
    column(pc, face, x, 4, h - 7, stoneLight);
    column(pc, face, x + 1, 4, h - 7, shade(stone, -0.18));
    quad(pc, face, x - 1, x + 3, h - 8, h - 7, stoneLight);
  }
  quad(pc, face, 0, len, h - 7, h - 3, stoneLight);
  band(pc, face, 0, len, h - 5, shade(stone, -0.22));
  cornice(pc, face, h - 2, stoneLight);
}

/** Frontis triangular sobre la cara del frente. */
function pediment(pc: PixelCanvas, face: Face, h: number, stone: Rgb): void {
  const mid = Math.floor(faceLength(face) / 2);
  const half = Math.min(14, mid - 2);
  pc.polygon([at(face, mid - half, h), at(face, mid + half, h), at(face, mid, h + 7)], stoneLight);
  pc.polygon([at(face, mid - half + 3, h + 1), at(face, mid + half - 3, h + 1), at(face, mid, h + 5)], shade(stone, -0.1));
  const o = snap(at(face, mid, h + 2));
  pc.set(o.x, o.y, brass).set(o.x - 1, o.y, brass).set(o.x + 1, o.y, brass).set(o.x, o.y - 1, brass);
}

function drawBank(cityBlock: CityBlock): IsoArt {
  const { w, d, h } = cityBlock;
  const { pc, north } = createIsoArt(w, d, h, 20);
  const stone: Rgb = 0xd9d2c1;
  const b = block(pc, north, w, d, h, { top: 0x9a958a, left: stone, right: shade(stone, -0.14) });
  portico(pc, b.left, h, stone);
  portico(pc, b.right, h, shade(stone, -0.14));
  const mid = Math.floor(faceLength(b.left) / 2);
  doorOn(pc, b.left, mid - 2, 4, 8, 0x5a3a24);
  pediment(pc, b.left, h, stone);
  // Cúpula vidriada del hall de operaciones y el mástil.
  const c = roofMid(b, w, d);
  pc.rect(c.x - 6, c.y - 4, 13, 4, stoneLight).rect(c.x - 6, c.y - 1, 13, 1, shade(stone, -0.2));
  for (let x = c.x - 5; x <= c.x + 5; x += 2) pc.set(x, c.y - 3, 0x3a4155);
  pc.ellipse(c.x, c.y - 5, 6, 4, 0x7fa39a).rect(c.x - 6, c.y - 5, 13, 1, 0x5d7f77).ellipse(c.x - 2, c.y - 7, 2, 1, shade(0x7fa39a, 0.3));
  pc.rect(c.x, c.y - 11, 1, 2, brass);
  flag(pc, onRoof(b, w - 0.3, 0.3), 12, skyFlag, 0);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

// ——— Templo colonial ———

/** Nave: pilastras, ventanas de arco y portal con su ojo de buey. */
function nave(pc: PixelCanvas, face: Face, h: number, wall: Rgb, front: boolean): void {
  const len = faceLength(face);
  plinth(pc, face, 3, shade(wall, -0.25));
  for (let x = 0; x <= len; x += 8) {
    column(pc, face, Math.min(x, len - 1), 0, h - 2, shade(wall, 0.12));
    column(pc, face, Math.min(x + 1, len - 1), 0, h - 2, shade(wall, -0.12));
  }
  for (let x = 4; x < len - 4; x += 8) windowOn(pc, face, x, h - 11, 2, 6, 'arco', 0x6b3a44, shade(wall, 0.15));
  cornice(pc, face, h - 2, shade(wall, 0.2));
  if (!front) return;
  const mid = Math.floor(len / 2);
  quad(pc, face, mid - 4, mid + 4, 0, 10, shade(wall, 0.18));
  doorOn(pc, face, mid - 2, 4, 8, 0x6b4429);
  const eye = snap(at(face, mid, h - 5));
  pc.ellipse(eye.x, eye.y, 3, 3, shade(wall, 0.18)).ellipse(eye.x, eye.y, 2, 2, 0x5a6fa8).set(eye.x, eye.y, brass);
}

/** Campanario sobre la nave: arcos con campana, cupulín y cruz. */
function belfry(pc: PixelCanvas, nave: Block, wall: Rgb): void {
  const t = block(pc, onRoof(nave, 0.08, 0.08), 0.84, 0.84, 14, { top: 0xc66a4c, left: wall, right: shade(wall, -0.16) });
  [t.left, t.right].forEach((face) => {
    const len = faceLength(face);
    quad(pc, face, 3, len - 3, 4, 11, 0x3a2c2a);
    band(pc, face, 3, len - 3, 11, shade(wall, 0.15));
    const bell = snap(at(face, Math.floor(len / 2), 9));
    pc.rect(bell.x - 1, bell.y, 3, 3, brass).set(bell.x, bell.y + 3, shade(brass, -0.3));
    cornice(pc, face, 13, shade(wall, 0.2));
  });
  const top = roofMid(t, 0.84, 0.84);
  pc.ellipse(top.x, top.y - 3, 5, 4, 0x7fa39a).set(top.x - 2, top.y - 5, shade(0x7fa39a, 0.35));
  pc.rect(top.x, top.y - 12, 1, 6, brass).rect(top.x - 2, top.y - 10, 5, 1, brass);
}

function drawChurch(cityBlock: CityBlock): IsoArt {
  const { w, d, h } = cityBlock;
  const naveH = Math.max(12, h - 6);
  const { pc, north } = createIsoArt(w, d, naveH, 34);
  const wall: Rgb = 0xeee3cc;
  const b = block(pc, north, w, d, naveH, { top: 0xc66a4c, left: wall, right: shade(wall, -0.16) });
  // Tejas: hiladas sobre la tapa en la dirección del largo.
  for (let v = 0.25; v < d; v += 0.25) pc.line(onRoof(b, 0, v).x, onRoof(b, 0, v).y, onRoof(b, w, v).x, onRoof(b, w, v).y, shade(0xc66a4c, -0.15));
  nave(pc, b.left, naveH, wall, true);
  nave(pc, b.right, naveH, shade(wall, -0.16), false);
  // Cúpula sobre el crucero.
  const c = onRoof(b, w * 0.6, d * 0.55);
  pc.rect(c.x - 5, c.y - 5, 11, 5, shade(wall, -0.08)).rect(c.x - 5, c.y - 5, 11, 1, shade(wall, 0.15));
  pc.ellipse(c.x, c.y - 7, 6, 5, 0x7fa39a).ellipse(c.x - 2, c.y - 9, 2, 1, shade(0x7fa39a, 0.35));
  pc.rect(c.x, c.y - 16, 1, 5, brass).rect(c.x - 1, c.y - 14, 3, 1, brass);
  belfry(pc, b, wall);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

export type CivicStyle = 'tower' | 'bank' | 'church';

/** Manzana cívica según su estilo. */
export function drawCivic(cityBlock: CityBlock & { style: CivicStyle }, seed: number): IsoArt {
  if (cityBlock.style === 'tower') return drawTower(cityBlock, seed);
  if (cityBlock.style === 'bank') return drawBank(cityBlock);
  return drawChurch(cityBlock);
}

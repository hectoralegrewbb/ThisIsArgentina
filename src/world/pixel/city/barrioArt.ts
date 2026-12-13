import { createRng } from '../../../core/rng';
import type { CityBlock } from '../../../maps/types';
import {
  acOnWall, acUnit, awning, balcony, band, block, bricks, clothesline, column, cornice, doorOn, graffiti, ground, onRoof, parrilla, plant, plinth, quad, stairHut, waterTank, windowOn,
  type Block, type Face,
} from '../facadeKit';
import { ink } from '../factionLooks';
import type { IsoArt } from '../groundArt';
import { createIsoArt, type BoxColors } from '../mapArt';
import { shade, type PixelCanvas, type Rgb } from '../pixelCanvas';

/** Revoques pastel de barrio porteño (las casas nunca son del mismo color que la de al lado). */
const plasters: Rgb[] = [0xefe2c5, 0xe2b56c, 0xe8a487, 0xb8d3dc, 0xb9d6b8, 0xd9a5a5, 0xd8d2c2, 0xf1d9a8];
const roofSlab: Rgb = 0xb9b3a6;
const slate: Rgb = 0x4f5868;
const glass: Rgb = 0x4f6f92;
const iron: Rgb = 0x2c2f3a;
const frameLight: Rgb = 0xf4efe2;

/** Negocios de planta baja: toldo a rayas y un pictograma (nunca letras: el arte se espeja). */
type Shop = 'kiosco' | 'verduleria' | 'farmacia' | 'pizzeria' | 'bar' | 'panaderia';
const shops: Record<Shop, [Rgb, Rgb]> = {
  kiosco: [0xe2453c, 0xf4efe2],
  verduleria: [0x3f9b4f, 0xf4efe2],
  farmacia: [0x2fb67c, 0xf4efe2],
  pizzeria: [0xc0392b, 0xf6c445],
  bar: [0x7a2e3a, 0xe9d8b4],
  panaderia: [0xd08a3a, 0xf4efe2],
};

type Lot = 'casa' | 'petit' | 'deptos' | 'ph';

const wallsOf = (color: Rgb): BoxColors => ({ top: roofSlab, left: color, right: shade(color, -0.16) });

/** Planta baja con negocio en la cara que da a la vereda. */
function shopFront(pc: PixelCanvas, face: Face, shop: Shop): void {
  quad(pc, face, 2, 11, 1, 6, glass);
  column(pc, face, 6, 1, 6, frameLight);
  doorOn(pc, face, 12, 2, 6, shade(glass, -0.2));
  awning(pc, face, 1, 15, 8, shops[shop], 2);
  if (shop === 'farmacia') {
    // Cruz verde colgada al costado.
    const c = { x: Math.round(face.a.x + 14), y: Math.round(face.a.y + 7 * ((face.b.y - face.a.y) / (face.b.x - face.a.x)) - 11) };
    pc.rect(c.x - 1, c.y - 3, 3, 7, 0xf4efe2).rect(c.x - 3, c.y - 1, 7, 3, 0xf4efe2).rect(c.x, c.y - 2, 1, 5, shops.farmacia[0]).rect(c.x - 2, c.y, 5, 1, shops.farmacia[0]);
  }
  if (shop === 'verduleria') {
    // Cajones de fruta contra la pared.
    [3, 7].forEach((x, i) => {
      quad(pc, face, x, x + 3, 0, 2, 0x8a5a33, 1);
      band(pc, face, x, x + 3, 2, i ? 0xe2453c : 0xf6c445, 1, 1);
    });
  }
  if (shop === 'bar') {
    // Mesita y silla en la vereda.
    quad(pc, face, 4, 7, 2, 3, 0xe9e8e4, 2);
    column(pc, face, 5, 0, 2, iron, 2);
  }
}

/** Ventanas de un piso alto según el tipo de edificio. */
function upperFloor(pc: PixelCanvas, face: Face, lift: number, lot: Lot, rng: () => number): void {
  const kind = lot === 'deptos' ? 'persiana' : lot === 'petit' ? 'arco' : 'reja';
  [3, 10].forEach((x) => windowOn(pc, face, x, lift, 3, 4, kind, glass, frameLight));
  if (lot === 'deptos' && rng() < 0.45) balcony(pc, face, 2, 14, lift - 1, iron, 0xd8d2c2);
  if (lot === 'petit' && rng() < 0.6) balcony(pc, face, 9, 14, lift - 1, iron, 0xe9e2d0);
  if (lot === 'deptos' && rng() < 0.35) acOnWall(pc, face, 7, lift + 1);
  if (lot === 'deptos' && rng() < 0.3) plant(pc, { x: Math.round(face.a.x + 4), y: Math.round(face.a.y + 2 - lift) });
}

/** Una cara completa: planta baja (casa o negocio) y los pisos de arriba. */
function decorateFace(pc: PixelCanvas, face: Face, height: number, lot: Lot, shop: Shop | null, rng: () => number, seed: number): void {
  if (lot === 'ph') bricks(pc, face, 0, height, 0xb5553a, 0x8c3f2a);
  else plinth(pc, face, 2, 0x8d8a83);
  if (shop) shopFront(pc, face, shop);
  else {
    windowOn(pc, face, 3, 2, 3, 4, 'reja', glass, frameLight);
    doorOn(pc, face, 10, 3, 6, 0x6b4429);
    if (rng() < 0.3) graffiti(pc, face, 1, 3, 8, rng() < 0.5 ? [0x8b5cf6, 0xf6c445] : [0x5fb4e8, 0xe2453c], seed);
  }
  for (let lift = 9; lift + 5 < height - 1; lift += 6) upperFloor(pc, face, lift, lot, rng);
  if (lot !== 'ph') cornice(pc, face, height - 2, frameLight);
}

/** Lo que hay arriba de cada terraza: tanques, aires, ropa tendida, parrillas y casillas. */
function roofLife(pc: PixelCanvas, b: Block, lot: Lot, rng: () => number): void {
  if (lot === 'petit') {
    // Mansarda de pizarra con su ojo de buey.
    const m = block(pc, onRoof(b, 0.12, 0.12), 0.76, 0.76, 6, { top: shade(slate, 0.35), left: slate, right: shade(slate, -0.2) });
    for (let y = 2; y < 6; y += 2) {
      band(pc, m.left, 0, 12, y, shade(slate, 0.18));
      band(pc, m.right, 0, 12, y, shade(slate, -0.05));
    }
    quad(pc, m.left, 4, 8, 1, 5, frameLight);
    quad(pc, m.left, 5, 7, 2, 4, glass);
    column(pc, m.right, 6, 6, 9, iron);
    return;
  }
  if (rng() < 0.7) waterTank(pc, onRoof(b, 0.55, 0.35), 2 + Math.floor(rng() * 2));
  if (lot === 'ph' && rng() < 0.7) clothesline(pc, onRoof(b, 0.15, 0.25), onRoof(b, 0.2, 0.85), [0xe2453c, 0x5fb4e8, 0xf6c445, 0xf4efe2], 0);
  else if (rng() < 0.4) acUnit(pc, onRoof(b, 0.3, 0.7));
  if (lot === 'ph' && rng() < 0.5) parrilla(pc, onRoof(b, 0.8, 0.75), 0);
  if (lot === 'deptos' && rng() < 0.35) stairHut(pc, onRoof(b, 0.1, 0.1), wallsOf(0xd8d2c2), 0x6b4429);
  if (lot === 'casa' && rng() < 0.5) plant(pc, onRoof(b, 0.8, 0.8));
}

/** Qué edificio va en cada lote según el estilo de la manzana. */
function pickLot(style: CityBlock['style'], rng: () => number): Lot {
  const r = rng();
  if (style === 'office') return r < 0.65 ? 'deptos' : r < 0.85 ? 'petit' : 'casa';
  return r < 0.4 ? 'casa' : r < 0.62 ? 'petit' : r < 0.82 ? 'ph' : 'deptos';
}

function lotHeight(lot: Lot, base: number, rng: () => number): number {
  const floors = { casa: [2, 2], ph: [2, 3], petit: [3, 3], deptos: [4, 6] }[lot];
  const n = floors[0] + Math.floor(rng() * (floors[1] - floors[0] + 1));
  // Un piso de 6 px más planta baja de 9: se acerca al alto pensado para la manzana sin pasarse más de un 10% (no tapa el campo de juego).
  return Math.min(Math.round(base * 1.1), 3 + n * 6);
}

/**
 * Manzana porteña: cada celda es un lote con su edificio (casa chorizo, petit hotel con mansarda,
 * PH de ladrillo, departamentos), alturas y revoques distintos, negocios con toldo en planta baja
 * y vida en las terrazas. Se pinta de atrás hacia adelante para que los de adelante tapen.
 */
export function drawBarrio(cityBlock: CityBlock, seed: number): IsoArt {
  const rng = createRng(seed * 977 + 11);
  const lots: { u: number; v: number; lot: Lot; height: number; color: Rgb; shop: Shop | null }[] = [];
  const shopKinds = Object.keys(shops) as Shop[];
  for (let u = 0; u < cityBlock.w; u += 1) {
    for (let v = 0; v < cityBlock.d; v += 1) {
      const lot = pickLot(cityBlock.style, rng);
      const front = u === cityBlock.w - 1 || v === cityBlock.d - 1;
      const shop = front && lot !== 'petit' && rng() < 0.45 ? shopKinds[Math.floor(rng() * shopKinds.length)] : null;
      lots.push({ u, v, lot, height: lotHeight(lot, cityBlock.h, rng), color: plasters[Math.floor(rng() * plasters.length)], shop });
    }
  }
  const tallest = Math.max(...lots.map((l) => l.height + (l.lot === 'petit' ? 6 : 0)));
  const { pc, north } = createIsoArt(cityBlock.w, cityBlock.d, tallest, 12);
  lots
    .sort((a, b) => a.u + a.v - (b.u + b.v))
    .forEach((l, i) => {
      const b = block(pc, ground(north, l.u, l.v), 1, 1, l.height, wallsOf(l.lot === 'ph' ? 0xb5553a : l.color));
      decorateFace(pc, b.left, l.height, l.lot, l.v === cityBlock.d - 1 ? l.shop : null, rng, seed + i);
      decorateFace(pc, b.right, l.height, l.lot, l.u === cityBlock.w - 1 ? l.shop : null, rng, seed + i * 3);
      roofLife(pc, b, l.lot, rng);
    });
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

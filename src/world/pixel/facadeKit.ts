import { tileArtHeight, tileArtWidth } from './groundArt';
import { isoBox, type BoxColors } from './mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from './pixelCanvas';

/**
 * Kit de fachadas porteñas: todo se dibuja alineado a las caras isométricas (pendiente 2:1),
 * en píxeles enteros y con colores planos. Lo usan los edificios de facción y las manzanas.
 */

const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

/** Cara vista de una caja: a y b son sus esquinas de abajo, out es hacia dónde sale (por px). */
export interface Face {
  a: Vec;
  b: Vec;
  out: Vec;
}

export interface Block {
  north: Vec;
  west: Vec;
  south: Vec;
  east: Vec;
  h: number;
  left: Face;
  right: Face;
}

/** Caja con sus dos caras visibles listas para decorar. */
export function block(pc: PixelCanvas, north: Vec, w: number, d: number, h: number, colors: BoxColors): Block {
  const box = isoBox(pc, north, w, d, h, colors);
  return {
    north,
    ...box,
    h,
    left: { a: box.west, b: box.south, out: { x: -1, y: 0.5 } },
    right: { a: box.south, b: box.east, out: { x: 1, y: 0.5 } },
  };
}

/** Largo horizontal de la cara en píxeles. */
export const faceLength = (face: Face): number => face.b.x - face.a.x;

/** Punto sobre la cara: x px a lo largo, lift px de alto, push px hacia afuera. */
export function at(face: Face, x: number, lift: number, push = 0): Vec {
  const slope = (face.b.y - face.a.y) / (face.b.x - face.a.x);
  return { x: face.a.x + x + face.out.x * push, y: face.a.y + x * slope - lift + face.out.y * push };
}

/** Cuadrilátero pegado a la cara: de x0 a x1 a lo largo y de lo a hi de alto. */
export function quad(pc: PixelCanvas, face: Face, x0: number, x1: number, lo: number, hi: number, color: Rgb, push = 0): void {
  pc.polygon([at(face, x0, lo, push), at(face, x1, lo, push), at(face, x1, hi, push), at(face, x0, hi, push)], color);
}

/** Columna de 1 px parada sobre la cara. */
export function column(pc: PixelCanvas, face: Face, x: number, lo: number, hi: number, color: Rgb, push = 0): void {
  const base = at(face, x, lo, push);
  pc.rect(Math.round(base.x), Math.round(base.y - (hi - lo)), 1, hi - lo, color);
}

/** Línea de 1 px que corre a lo largo de la cara (cornisas, zócalos, barandas). */
export function band(pc: PixelCanvas, face: Face, x0: number, x1: number, lift: number, color: Rgb, thick = 1, push = 0): void {
  quad(pc, face, x0, x1, lift, lift + thick, color, push);
}

export type WindowKind = 'plain' | 'reja' | 'persiana' | 'arco';

/** Ventana de w px con marco claro; reja, persiana o arco según el barrio. */
export function windowOn(pc: PixelCanvas, face: Face, x: number, lift: number, w: number, h: number, kind: WindowKind, glass: Rgb, frame: Rgb): void {
  quad(pc, face, x - 1, x + w + 1, lift - 1, lift + h + 1, frame);
  quad(pc, face, x, x + w, lift, lift + h, glass);
  column(pc, face, x, lift + h - 1, lift + h, shade(glass, 0.35));
  if (kind === 'reja') for (let i = 1; i < w; i += 2) column(pc, face, x + i, lift, lift + h, shade(frame, -0.55));
  if (kind === 'persiana') for (let y = lift + h - 1; y > lift + h / 2; y -= 2) band(pc, face, x, x + w, y, shade(frame, -0.1));
  if (kind === 'arco') band(pc, face, x, x + w, lift + h + 1, frame, 1);
}

/** Puerta de dos hojas con picaporte dorado. */
export function doorOn(pc: PixelCanvas, face: Face, x: number, w: number, h: number, wood: Rgb): void {
  quad(pc, face, x - 1, x + w + 1, 0, h + 1, shade(wood, 0.45));
  quad(pc, face, x, x + w, 0, h, wood);
  if (w >= 3) column(pc, face, x + Math.floor(w / 2), 0, h, shade(wood, -0.35));
  const knob = at(face, x + w - 1, Math.floor(h / 2));
  pc.set(knob.x, knob.y, 0xf6c445);
}

/** Toldo a rayas que sale de la pared y cae hacia la vereda. */
export function awning(pc: PixelCanvas, face: Face, x0: number, x1: number, lift: number, colors: [Rgb, Rgb], depth = 3, frame = 0): void {
  for (let x = x0; x < x1; x += 2) {
    const color = ((x - x0) / 2 + frame) % 2 === 0 ? colors[0] : colors[1];
    pc.polygon([at(face, x, lift), at(face, x + 2, lift), at(face, x + 2, lift - depth, depth), at(face, x, lift - depth, depth)], color);
    const fringe = at(face, x, lift - depth - 1, depth);
    pc.set(fringe.x, fringe.y, color);
  }
  band(pc, face, x0, x1, lift, shade(colors[0], -0.35));
}

/** Balcón francés: losa, baranda de hierro y barrotes. */
export function balcony(pc: PixelCanvas, face: Face, x0: number, x1: number, lift: number, iron: Rgb, slab: Rgb): void {
  pc.polygon([at(face, x0, lift), at(face, x1, lift), at(face, x1, lift, 2), at(face, x0, lift, 2)], slab);
  band(pc, face, x0, x1, lift - 1, shade(slab, -0.3), 1, 2);
  band(pc, face, x0, x1, lift + 3, iron, 1, 2);
  for (let x = x0; x <= x1; x += 2) column(pc, face, x, lift, lift + 3, iron, 2);
}

/** Cornisa saliente con dentículos. */
export function cornice(pc: PixelCanvas, face: Face, lift: number, light: Rgb): void {
  const len = faceLength(face);
  band(pc, face, 0, len, lift, light, 1, 1);
  for (let x = 1; x < len; x += 3) {
    const p = at(face, x, lift - 1, 1);
    pc.set(p.x, p.y, shade(light, -0.3));
  }
}

/** Zócalo de otro color al pie de la pared. */
export function plinth(pc: PixelCanvas, face: Face, height: number, color: Rgb): void {
  quad(pc, face, 0, faceLength(face), 0, height, color);
}

/** Pintada en la pared: garabato de dos colores (firma de barrio, sin letras de nadie). */
export function graffiti(pc: PixelCanvas, face: Face, x: number, lift: number, w: number, colors: [Rgb, Rgb], seed: number): void {
  let y = 0;
  for (let i = 0; i < w; i += 1) {
    y += ((seed * (i + 3)) % 5) - 2;
    y = Math.max(-2, Math.min(2, y));
    const p = at(face, x + i, lift + y);
    pc.set(p.x, p.y, colors[0]).set(p.x, p.y + 1, i % 3 === 0 ? colors[1] : colors[0]);
    if (i % 4 === 1) pc.set(p.x, p.y - 1, colors[1]);
  }
}

/** Ladrillo visto: hiladas con juntas corridas. */
export function bricks(pc: PixelCanvas, face: Face, lo: number, hi: number, brick: Rgb, joint: Rgb): void {
  const len = faceLength(face);
  quad(pc, face, 0, len, lo, hi, brick);
  for (let y = lo + 2; y < hi; y += 2) band(pc, face, 0, len, y, joint);
  for (let y = lo; y < hi; y += 2) for (let x = (y / 2) % 2 === 0 ? 1 : 3; x < len; x += 4) column(pc, face, x, y, y + 1, joint);
}

// ——— Techo ———

/** Centro de la tapa de una caja de w×d (y de alto h) en coordenadas del lienzo. */
export const roofCenter = (b: Block, w: number, d: number): Vec => ({ x: b.north.x + ((w - d) * halfW) / 2, y: b.north.y - b.h + ((w + d) * halfH) / 2 });

/** Punto sobre la tapa: u avanza hacia el este, v hacia el oeste (0..1 en celdas). */
export const onRoof = (b: Block, u: number, v: number): Vec => ({ x: Math.round(b.north.x + (u - v) * halfW), y: Math.round(b.north.y - b.h + (u + v) * halfH) });

/** Terraza con muro bajo: piso de baldosas hundido 2 px dentro de la tapa. */
export function terrace(pc: PixelCanvas, b: Block, w: number, d: number, floor: [Rgb, Rgb], innerWall: Rgb, inset = 2): void {
  const k = inset / halfW;
  const diamond = (drop: number): Vec[] => [
    { ...onRoof(b, k, k), y: onRoof(b, k, k).y + drop },
    { ...onRoof(b, w - k, k), y: onRoof(b, w - k, k).y + drop },
    { ...onRoof(b, w - k, d - k), y: onRoof(b, w - k, d - k).y + drop },
    { ...onRoof(b, k, d - k), y: onRoof(b, k, d - k).y + drop },
  ];
  const rim = diamond(0);
  pc.polygon(rim, innerWall);
  const floorPoly = diamond(2);
  const xs = floorPoly.map((p) => p.x);
  const ys = floorPoly.map((p) => p.y);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += 1) {
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) {
      if (inside({ x: x + 0.5, y: y + 0.5 }, floorPoly) && inside({ x: x + 0.5, y: y + 0.5 }, rim)) pc.set(x, y, (x + y * 2) % 4 < 2 ? floor[0] : floor[1]);
    }
  }
}

function inside(p: Vec, poly: Vec[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const c = poly[j];
    if (a.y > p.y !== c.y > p.y && p.x < ((c.x - a.x) * (p.y - a.y)) / (c.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Tanque de agua de fibrocemento sobre su torre de hierro. */
export function waterTank(pc: PixelCanvas, at: Vec, tall = 3): void {
  pc.rect(at.x - 3, at.y - tall, 1, tall, 0x4b5263).rect(at.x + 3, at.y - tall, 1, tall, 0x3a4155);
  pc.rect(at.x - 3, at.y - tall - 6, 7, 6, 0xb9bcc2).rect(at.x + 1, at.y - tall - 6, 3, 6, 0x9a9da6);
  pc.ellipse(at.x, at.y - tall - 6, 3, 1, 0xd6d8dd);
  pc.set(at.x, at.y - tall - 8, 0x8a8d96);
}

/** Aire acondicionado: cajita blanca con rejilla. */
export function acUnit(pc: PixelCanvas, at: Vec): void {
  pc.rect(at.x - 2, at.y - 3, 5, 3, 0xe9e8e4).rect(at.x - 2, at.y - 1, 5, 1, 0xbdbcb6).set(at.x, at.y - 2, 0x8a8d96).set(at.x + 1, at.y - 2, 0x8a8d96);
}

/** Split colgado en la pared (con su gotita). */
export function acOnWall(pc: PixelCanvas, face: Face, x: number, lift: number): void {
  quad(pc, face, x, x + 4, lift, lift + 3, 0xe9e8e4, 1);
  band(pc, face, x + 1, x + 3, lift + 1, 0x8a8d96, 1, 1);
}

/** Casilla de la escalera en la terraza. */
export function stairHut(pc: PixelCanvas, north: Vec, walls: BoxColors, door: Rgb): void {
  const hut = block(pc, north, 0.32, 0.32, 6, walls);
  quad(pc, hut.left, 1, 3, 0, 4, door);
}

/** Soga con ropa tendida entre dos postes (2 cuadros: la ropa se mueve con el viento). */
export function clothesline(pc: PixelCanvas, from: Vec, to: Vec, colors: Rgb[], frame: number): void {
  pc.rect(from.x, from.y - 7, 1, 7, 0x6b6b75).rect(to.x, to.y - 7, 1, 7, 0x6b6b75);
  const steps = Math.max(1, Math.abs(to.x - from.x));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const sag = Math.round(Math.sin(t * Math.PI) * 1.5);
    const p = { x: Math.round(from.x + (to.x - from.x) * t), y: Math.round(from.y - 7 + (to.y - from.y) * t + sag) };
    pc.set(p.x, p.y, 0xdedad0);
    if (i > 0 && i < steps && i % 3 === 1) {
      const color = colors[Math.floor(i / 3) % colors.length];
      const sway = frame && i % 2 ? 1 : 0;
      pc.rect(p.x + sway, p.y + 1, 2, 3, color).set(p.x + sway, p.y + 4, shade(color, -0.25));
    }
  }
}

/** Mástil con bandera de franjas que flamea en 2 cuadros. */
export function flag(pc: PixelCanvas, base: Vec, height: number, stripes: Rgb[], frame: number, length = 7): void {
  pc.rect(base.x, base.y - height, 1, height, 0x6b6b75).set(base.x, base.y - height - 1, 0xf6c445);
  const wave = frame ? [0, 0, 1, 1, 0, 0, -1] : [0, 1, 1, 0, 0, -1, -1];
  for (let i = 0; i < length; i += 1) {
    stripes.forEach((color, s) => pc.set(base.x + 1 + i, base.y - height + s + wave[i % wave.length], i % 2 ? shade(color, -0.1) : color));
  }
}

/** Guirnalda de banderines entre dos puntos. */
export function bunting(pc: PixelCanvas, from: Vec, to: Vec, colors: Rgb[]): void {
  const steps = Math.max(1, Math.abs(to.x - from.x));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const p = { x: Math.round(from.x + (to.x - from.x) * t), y: Math.round(from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 2) };
    pc.set(p.x, p.y, 0x3a3d4a);
    if (i % 3 === 1) pc.set(p.x, p.y + 1, colors[((i / 3) | 0) % colors.length]).set(p.x, p.y + 2, colors[((i / 3) | 0) % colors.length]);
  }
}

/** Humito de 2 cuadros (olla, parrilla, chimenea). */
export function smoke(pc: PixelCanvas, from: Vec, frame: number, color = 0xeeeeee): void {
  const puffs = frame ? [[0, -2], [1, -4], [0, -6]] : [[1, -2], [0, -4], [1, -6]];
  // Opaco siempre (regla pixel): el humo se aclara a medida que sube.
  puffs.forEach(([dx, dy], i) => pc.set(from.x + dx, from.y + dy, shade(color, -0.25 + i * 0.12)));
}

/** Parrilla de ladrillo con chimenea (terrazas y PH). */
export function parrilla(pc: PixelCanvas, base: Vec, frame: number): void {
  pc.rect(base.x - 3, base.y - 5, 7, 5, 0xb5553a).rect(base.x - 3, base.y - 3, 7, 1, 0x8c3f2a);
  pc.rect(base.x - 1, base.y - 9, 3, 4, 0xa84d34).rect(base.x - 2, base.y - 2, 5, 1, 0x2c2c34);
  pc.set(base.x - 1, base.y - 1, frame ? 0xff8a2a : 0xffd23f).set(base.x + 1, base.y - 1, frame ? 0xffd23f : 0xff8a2a);
  smoke(pc, { x: base.x, y: base.y - 10 }, frame);
}

/** Planta en maceta para balcones y veredas. */
export function plant(pc: PixelCanvas, base: Vec): void {
  pc.rect(base.x - 1, base.y - 2, 3, 2, 0xb5553a).rect(base.x - 1, base.y - 4, 3, 2, 0x4a8f3d).set(base.x, base.y - 5, 0x6fbf5a);
}

/** Punto del piso de la huella: u hacia el este, v hacia el oeste (en celdas, desde la esquina norte). */
export const ground = (north: Vec, u: number, v: number): Vec => ({ x: Math.round(north.x + (u - v) * halfW), y: Math.round(north.y + (u + v) * halfH) });

/** Bombo con parche claro y aro del color dado. */
export function bombo(pc: PixelCanvas, base: Vec, hoop: Rgb): void {
  pc.rect(base.x - 2, base.y - 4, 5, 4, hoop).ellipse(base.x, base.y - 4, 2, 1, 0xf1e8d4).set(base.x, base.y - 2, 0xf6f4ee);
}

/** Farol de calle con la luz del color dado. */
export function streetLamp(pc: PixelCanvas, base: Vec, light: Rgb, height = 10): void {
  pc.rect(base.x, base.y - height, 1, height, 0x2c2f3a).rect(base.x - 1, base.y - height - 2, 3, 2, light).set(base.x, base.y - height - 3, 0x2c2f3a);
}

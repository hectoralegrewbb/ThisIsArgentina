import { createRng } from '../../core/rng';
import { ink } from './factionLooks';
import { tileArtHeight, tileArtWidth, type IsoArt } from './groundArt';
import { PixelCanvas, shade, type Rgb, type Vec } from './pixelCanvas';

export { drawGroundArt, tileArtHeight, tileArtWidth, type IsoArt } from './groundArt';

const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

export interface BoxColors {
  top: Rgb;
  left: Rgb;
  right: Rgb;
}

/**
 * Lienzo para un objeto con volumen de w×d celdas y h píxeles de alto.
 * Devuelve dónde quedó su esquina norte para ubicarlo en el mundo.
 */
export function createIsoArt(w: number, d: number, h: number, extraTop = 0): { pc: PixelCanvas; north: Vec } {
  const pad = 2;
  const pc = new PixelCanvas(Math.ceil((w + d) * halfW) + pad * 2, Math.ceil(h + extraTop + (w + d) * halfH) + pad * 2);
  return { pc, north: { x: d * halfW + pad, y: h + extraTop + pad } };
}

/** Caja isométrica con caras sombreadas y aristas marcadas. */
export function isoBox(pc: PixelCanvas, north: Vec, w: number, d: number, h: number, colors: BoxColors): { west: Vec; south: Vec; east: Vec } {
  const n = north;
  const e = { x: n.x + w * halfW, y: n.y + w * halfH };
  const s = { x: n.x + (w - d) * halfW, y: n.y + (w + d) * halfH };
  const west = { x: n.x - d * halfW, y: n.y + d * halfH };
  const up = (v: Vec): Vec => ({ x: v.x, y: v.y - h });
  pc.polygon([west, s, up(s), up(west)], colors.left);
  pc.polygon([s, e, up(e), up(s)], colors.right);
  pc.polygon([up(n), up(e), up(s), up(west)], colors.top);
  const edge = shade(colors.right, -0.35);
  pc.line(up(s).x, up(s).y, s.x, s.y - 1, shade(colors.left, 0.2));
  pc.line(up(west).x, up(west).y, up(s).x, up(s).y, shade(colors.top, 0.25));
  pc.line(up(s).x, up(s).y, up(e).x, up(e).y, shade(colors.top, 0.1));
  pc.line(west.x, west.y - 1, s.x, s.y - 1, edge);
  pc.line(s.x, s.y - 1, e.x, e.y - 1, edge);
  return { west, south: s, east: e };
}

/** Punto a lo largo de una cara (t 0..1) a cierta altura: para ventanas y puertas. */
export const onFace = (a: Vec, b: Vec, t: number, lift: number): Vec => ({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t - lift) });

export function drawCasaRosada(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 26, 18);
  const pink = { top: 0xf6c6cb, left: 0xe39aa2, right: 0xcd7e88 };
  const body = isoBox(pc, north, 3, 2, 18, pink);
  for (let t = 0.08; t < 0.95; t += 0.14) {
    const lower = onFace(body.west, body.south, t, 6);
    const upper = onFace(body.west, body.south, t, 13);
    pc.rect(lower.x, lower.y, 2, 3, 0x6b3a44).rect(upper.x, upper.y, 2, 3, 0x9fd4ff);
  }
  for (let t = 0.06; t < 0.95; t += 0.1) {
    const lower = onFace(body.south, body.east, t, 6);
    const upper = onFace(body.south, body.east, t, 13);
    pc.rect(lower.x, lower.y, 2, 3, 0x6b3a44).rect(upper.x, upper.y, 2, 3, 0x9fd4ff);
  }
  const towerNorth = { x: north.x + 0.6 * halfW, y: north.y + 1.0 * halfH };
  isoBox(pc, towerNorth, 1, 1, 26, { top: 0xfad3d6, left: 0xeaa6ad, right: 0xd68b94 });
  const pole = { x: towerNorth.x, y: towerNorth.y - 26 + halfH };
  pc.rect(pole.x, pole.y - 16, 1, 16, 0x6b6b75);
  [0x74acdf, 0xffffff, 0x74acdf].forEach((color, i) => pc.rect(pole.x + 1, pole.y - 16 + i * 2, 8, 2, color));
  pc.set(pole.x + 5, pole.y - 14, 0xf6b40e);
  return { canvas: pc, anchor: north };
}

export function drawBaseArt(primary: Rgb, accent: Rgb): IsoArt {
  const { pc, north } = createIsoArt(2, 2, 14, 14);
  const walls = isoBox(pc, north, 2, 2, 11, { top: 0xf4f1ea, left: 0xdcd5c7, right: 0xc4bdae });
  isoBox(pc, { x: north.x, y: north.y - 11 }, 2, 2, 3, { top: primary, left: shade(primary, -0.15), right: shade(primary, -0.3) });
  const door = onFace(walls.west, walls.south, 0.5, 6);
  pc.rect(door.x - 1, door.y, 3, 6, 0x5a3b2a);
  const sign = onFace(walls.south, walls.east, 0.45, 9);
  pc.rect(sign.x - 3, sign.y, 7, 3, accent).rect(sign.x - 2, sign.y + 1, 5, 1, primary);
  const flag = { x: north.x, y: north.y - 14 };
  pc.rect(flag.x, flag.y - 12, 1, 12, 0x6b6b75).rect(flag.x + 1, flag.y - 12, 6, 4, primary).set(flag.x + 3, flag.y - 11, accent);
  return { canvas: pc, anchor: north };
}

/** Edificio de facción de 1×1: casita con techo del color propio; con torreta si dispara. */
export function drawOutpostArt(primary: Rgb, accent: Rgb, turret: boolean): IsoArt {
  const { pc, north } = createIsoArt(1, 1, 10, 10);
  const walls = isoBox(pc, north, 1, 1, 8, { top: 0xf4f1ea, left: 0xdcd5c7, right: 0xc4bdae });
  isoBox(pc, { x: north.x, y: north.y - 8 }, 1, 1, 2, { top: primary, left: shade(primary, -0.15), right: shade(primary, -0.3) });
  const door = onFace(walls.west, walls.south, 0.5, 4);
  pc.rect(door.x - 1, door.y, 2, 4, 0x5a3b2a);
  const sign = onFace(walls.south, walls.east, 0.5, 6);
  pc.rect(sign.x - 2, sign.y, 5, 2, accent);
  const top = { x: north.x, y: north.y - 10 + 8 };
  if (turret) {
    pc.rect(top.x - 3, top.y - 4, 7, 3, 0x4b5263).rect(top.x - 2, top.y - 5, 5, 1, 0x6b7385).rect(top.x + 3, top.y - 4, 5, 1, ink);
  } else {
    pc.rect(top.x, top.y - 9, 1, 9, 0x6b6b75).rect(top.x + 1, top.y - 9, 5, 3, primary).set(top.x + 3, top.y - 8, accent);
  }
  return { canvas: pc, anchor: north };
}

/** Barricada de una casilla: vallas cruzadas, cubiertas y un cartel. */
export function drawBarricadeArt(): IsoArt {
  const { pc, north } = createIsoArt(1, 1, 8);
  const y = north.y + 7;
  pc.polygon([{ x: north.x - 10, y: y + 2 }, { x: north.x, y: y - 3 }, { x: north.x + 10, y: y + 2 }, { x: north.x, y: y + 7 }], 0x3a4155);
  [-6, 0, 6].forEach((dx, i) => {
    pc.line(north.x + dx - 4, y + 3, north.x + dx + 4, y - 5, 0x8a6a48).line(north.x + dx - 4, y - 5, north.x + dx + 4, y + 3, 0xa0714c);
    pc.rect(north.x + dx - 4, y - 2, 9, 2, i === 1 ? 0xf6c445 : 0xe2453c).rect(north.x + dx - 4, y - 2, 9, 1, 0xf4f1ea);
  });
  pc.ellipse(north.x - 7, y + 3, 3, 2, 0x2c2c34).ellipse(north.x + 7, y + 3, 3, 2, 0x2c2c34);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

export function drawHedge(): IsoArt {
  const { pc, north } = createIsoArt(1, 1, 6);
  isoBox(pc, { x: north.x, y: north.y + 1 }, 0.9, 0.9, 6, { top: 0x5f9e4f, left: 0x4a7f3d, right: 0x3d6c33 });
  const rng = createRng(7);
  for (let i = 0; i < 12; i += 1) pc.set(north.x - 10 + rng() * 20, north.y - 5 + rng() * 9, i % 3 ? 0x77b866 : 0x9ad07f);
  return { canvas: pc, anchor: north };
}

/** Cobertura de interiores: postes dorados con cordón de terciopelo. */
export function drawRopeArt(): IsoArt {
  const { pc, north } = createIsoArt(1, 1, 10);
  const y = north.y + 8;
  const posts = [{ x: north.x - 9, y: y + 1 }, { x: north.x, y: y - 3 }, { x: north.x + 9, y: y + 1 }];
  posts.forEach((p) => pc.ellipse(p.x, p.y + 1, 2, 1, 0x8e6a2a).rect(p.x, p.y - 8, 1, 9, 0xf6c445).ellipse(p.x, p.y - 9, 1, 1, 0xffe27a));
  for (let i = 0; i < posts.length - 1; i += 1) {
    const a = posts[i];
    const b = posts[i + 1];
    for (let t = 0; t <= 1; t += 0.1) pc.set(a.x + (b.x - a.x) * t, a.y - 7 + (b.y - a.y) * t + Math.sin(t * Math.PI) * 3, 0xb8323a);
  }
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Mástil con bandera ondeando (2 frames) del color del dueño. */
export function drawPointFlag(color: Rgb, frame: number): PixelCanvas {
  const pc = new PixelCanvas(20, 30);
  pc.ellipse(6, 27, 5, 2, ink, 70);
  pc.rect(5, 5, 1, 22, 0x3a4155).rect(4, 26, 3, 1, 0x3a4155);
  const wave = frame ? [0, 1, 1, 0, 0, -1] : [0, 0, -1, -1, 0, 1];
  wave.forEach((dy, i) => pc.rect(6 + i * 2, 5 + dy, 2, 7, i % 2 ? shade(color, -0.12) : color));
  pc.outline(ink);
  return pc;
}


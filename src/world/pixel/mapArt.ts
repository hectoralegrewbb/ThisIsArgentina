import { createRng } from '../../core/rng';
import type { MapDef } from '../../maps/types';
import { ink } from './factionLooks';
import { PixelCanvas, shade, type Rgb, type Vec } from './pixelCanvas';

/** Tamaño nativo de una baldosa isométrica (el juego la muestra ×3). */
export const tileArtWidth = 32;
export const tileArtHeight = 16;
const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

const ground = {
  stone: [0xd9c9a7, 0xd1bf9b, 0xe0d2b3],
  grout: 0xb9a681,
  path: [0xeee3cc, 0xe7dbc1],
  grass: [0x6fb35a, 0x66aa52, 0x79bd62],
  tuft: 0x4e8c41,
  flower: [0xfff1a8, 0xffffff, 0xf2a0b6],
  slabLeft: 0x8a6d4f,
  slabRight: 0x6e5640,
};

export interface IsoArt {
  canvas: PixelCanvas;
  /** Píxel del lienzo que se apoya en la esquina norte de la celda (col,row) del objeto. */
  anchor: Vec;
}

export interface BoxColors {
  top: Rgb;
  left: Rgb;
  right: Rgb;
}

const iso = (col: number, row: number): Vec => ({ x: (col - row) * halfW, y: (col + row) * halfH });

/** Suelo completo del mapa en un solo lienzo: baldosas, pasto, camino y espesor de la losa. */
export function drawGroundArt(map: MapDef): IsoArt {
  const slab = 8;
  const width = (map.cols + map.rows) * halfW;
  const height = (map.cols + map.rows) * halfH + slab + 1;
  const pc = new PixelCanvas(width, height);
  const origin = { x: map.rows * halfW, y: 0 };
  const at = (col: number, row: number): Vec => ({ x: origin.x + iso(col, row).x, y: origin.y + iso(col, row).y });
  const rng = createRng(map.seed);
  const mid = Math.floor(map.cols / 2);

  const west = at(0, map.rows);
  const south = at(map.cols, map.rows);
  const east = at(map.cols, 0);
  pc.polygon([west, south, { x: south.x, y: south.y + slab }, { x: west.x, y: west.y + slab }], ground.slabLeft);
  pc.polygon([south, east, { x: east.x, y: east.y + slab }, { x: south.x, y: south.y + slab }], ground.slabRight);
  for (let x = 0; x < width; x += 3) pc.set(x, west.y + slab / 2 + ((x / 3) % 2) + (x < south.x ? (x - west.x) / 2 : (east.x - x) / 2), shade(ground.slabLeft, -0.15));

  for (let row = 0; row < map.rows; row += 1) {
    for (let col = 0; col < map.cols; col += 1) {
      const p = at(col, row);
      const diamond = [p, { x: p.x + halfW, y: p.y + halfH }, { x: p.x, y: p.y + tileArtHeight }, { x: p.x - halfW, y: p.y + halfH }];
      const edge = Math.min(col, row, map.cols - 1 - col, map.rows - 1 - row);
      const isPath = col === mid || row === mid;
      const pick = Math.floor(rng() * 3);
      if (edge < 2) {
        pc.polygon(diamond, ground.grass[pick]);
        for (let i = 0; i < 5; i += 1) speck(pc, p, rng, rng() > 0.85 ? ground.flower[Math.floor(rng() * 3)] : ground.tuft);
      } else {
        pc.polygon(diamond, isPath ? ground.path[pick % 2] : ground.stone[pick]);
        pc.line(p.x - halfW + 1, p.y + halfH, p.x, p.y + 1, isPath ? ground.stone[0] : ground.grout);
        pc.line(p.x, p.y + 1, p.x + halfW - 1, p.y + halfH, isPath ? ground.stone[0] : ground.grout);
        if (rng() > 0.6) speck(pc, p, rng, shade(ground.stone[pick], -0.12));
        if (map.chokePoints.some((c) => c.col === col && c.row === row)) {
          pc.polygon(diamond.map((v) => ({ x: p.x + (v.x - p.x) * 0.5, y: p.y + halfH + (v.y - p.y - halfH) * 0.5 })), 0xf4f1ea);
        }
      }
    }
  }
  return { canvas: pc, anchor: origin };
}

function speck(pc: PixelCanvas, tileTop: Vec, rng: () => number, color: Rgb): void {
  const u = rng() - 0.5;
  const v = rng() - 0.5;
  pc.set(tileTop.x + (u - v) * halfW * 1.4, tileTop.y + halfH + (u + v) * halfH * 1.4, color);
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
const onFace = (a: Vec, b: Vec, t: number, lift: number): Vec => ({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t - lift) });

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

/** Props sueltos (árbol, farol, banco, monumento, bombo) con su sombra. */
export function drawProp(kind: MapDef['decorativeProps'][number]['kind']): IsoArt {
  const pc = new PixelCanvas(34, 48);
  const base = { x: 17, y: 40 };
  pc.ellipse(base.x, base.y, 8, 3, ink, 70);
  switch (kind) {
    case 'tree':
      pc.rect(base.x - 1, base.y - 12, 3, 12, 0x6d4c35).set(base.x + 1, base.y - 6, 0x4f3526);
      pc.ellipse(base.x, base.y - 20, 10, 9, 0x3f8040).ellipse(base.x - 2, base.y - 22, 8, 7, 0x4f9a49).ellipse(base.x - 4, base.y - 24, 4, 3, 0x67b45d);
      [[-6, -18], [4, -26], [6, -16], [-1, -28]].forEach(([dx, dy]) => pc.set(base.x + dx, base.y + dy, 0x8fd07a));
      break;
    case 'lamp':
      pc.ellipse(base.x, base.y - 24, 6, 5, 0xfff1b8, 40);
      pc.rect(base.x, base.y - 22, 1, 22, 0x2c3344).rect(base.x - 1, base.y - 2, 3, 2, 0x2c3344);
      pc.rect(base.x - 2, base.y - 26, 5, 4, 0x2c3344).rect(base.x - 1, base.y - 25, 3, 2, 0xfff1b8);
      break;
    case 'bench':
      pc.polygon([{ x: base.x - 8, y: base.y - 4 }, { x: base.x + 2, y: base.y - 9 }, { x: base.x + 8, y: base.y - 6 }, { x: base.x - 2, y: base.y - 1 }], 0xa0714c);
      pc.line(base.x - 7, base.y - 3, base.x - 7, base.y, 0x5b3e28).line(base.x + 7, base.y - 6, base.x + 7, base.y - 3, 0x5b3e28);
      pc.line(base.x - 8, base.y - 7, base.x + 2, base.y - 12, 0x7d573a);
      break;
    case 'monument':
      pc.rect(base.x - 6, base.y - 5, 13, 5, 0xd5d0c4).rect(base.x - 6, base.y - 6, 13, 1, 0xf4f1ea);
      pc.polygon([{ x: base.x - 3, y: base.y - 6 }, { x: base.x + 4, y: base.y - 6 }, { x: base.x + 2, y: base.y - 30 }, { x: base.x - 1, y: base.y - 30 }], 0xf4f1ea);
      pc.rect(base.x + 2, base.y - 30, 1, 24, 0xcfcabd);
      pc.rect(base.x - 1, base.y - 35, 3, 5, 0xe8e4da).set(base.x, base.y - 36, 0xe8e4da);
      break;
    case 'bombo':
      pc.ellipse(base.x, base.y - 6, 6, 6, 0xe2453c).ellipse(base.x, base.y - 6, 4, 5, 0xf4f1ea);
      pc.line(base.x - 6, base.y - 6, base.x + 6, base.y - 6, 0x74acdf);
      pc.line(base.x + 5, base.y - 14, base.x + 9, base.y - 18, 0x8a6a48);
      break;
    default:
      break;
  }
  pc.outline(ink);
  return { canvas: pc, anchor: base };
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


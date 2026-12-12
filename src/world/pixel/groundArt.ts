import { createRng } from '../../core/rng';
import { groundAt, groundGrid } from '../../maps/ground';
import type { GroundKind, MapDef } from '../../maps/types';
import { cellFromView } from '../viewRotation';
import { PixelCanvas, shade, type Rgb, type Vec } from './pixelCanvas';

/** Tamaño nativo de una baldosa isométrica (el juego la muestra ×3). */
export const tileArtWidth = 32;
export const tileArtHeight = 16;
const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

export interface IsoArt {
  canvas: PixelCanvas;
  /** Píxel del lienzo que se apoya en la esquina norte de la celda (col,row) del objeto. */
  anchor: Vec;
}

/** Paleta de cada suelo: tres variantes de base y un color de detalle. */
const palette: Record<GroundKind, { fill: Rgb[]; detail: Rgb }> = {
  stone: { fill: [0xd9c9a7, 0xd1bf9b, 0xe0d2b3], detail: 0xb9a681 },
  path: { fill: [0xeee3cc, 0xe7dbc1, 0xf1e8d4], detail: 0xd9c9a7 },
  grass: { fill: [0x6fb35a, 0x66aa52, 0x79bd62], detail: 0x4e8c41 },
  asphalt: { fill: [0x4b4f5e, 0x474a58, 0x50546a], detail: 0x3a3d4a },
  lane: { fill: [0x4b4f5e, 0x474a58, 0x4d5163], detail: 0xf4f1ea },
  metrobus: { fill: [0xa2524a, 0x9a4c45, 0xa85a50], detail: 0xf4f1ea },
  water: { fill: [0x4a8fd0, 0x4589c8, 0x5097d6], detail: 0xa8d8ff },
  parquet: { fill: [0xb9824f, 0xb07a48, 0xc08a56], detail: 0x8e5f37 },
  marble: { fill: [0xeceae4, 0xe4e1d9, 0xf3f1ec], detail: 0xc9c5ba },
  carpet: { fill: [0xb8323a, 0xb02e36, 0xbd3840], detail: 0xf6c445 },
  brick: { fill: [0xc47456, 0xbc6c4f, 0xca7b5c], detail: 0x9c5440 },
  dirt: { fill: [0xa88159, 0xa07a53, 0xb08a62], detail: 0x7d5c3c },
};

/** Color base de un suelo, para vistas chicas como la miniatura del mapa. */
export const groundColor = (kind: GroundKind): Rgb => palette[kind].fill[0];

const flowers = [0xfff1a8, 0xffffff, 0xf2a0b6];
const roads = new Set<GroundKind>(['asphalt', 'lane', 'metrobus']);
const slab = { left: 0x8a6d4f, right: 0x6e5640 };

const iso = (col: number, row: number): Vec => ({ x: (col - row) * halfW, y: (col + row) * halfH });

/** Punto dentro de la baldosa: u a lo largo de las columnas, v de las filas (0..1). */
const inTile = (top: Vec, u: number, v: number): Vec => ({ x: top.x + (u - v) * halfW, y: top.y + (u + v) * halfH });

/** Los cuatro lados de la baldosa con la casilla vecina que tocan. */
const sides = (top: Vec): Array<{ a: Vec; b: Vec; dc: number; dr: number }> => {
  const right = { x: top.x + halfW, y: top.y + halfH };
  const bottom = { x: top.x, y: top.y + tileArtHeight };
  const left = { x: top.x - halfW, y: top.y + halfH };
  return [
    { a: top, b: right, dc: 0, dr: -1 },
    { a: right, b: bottom, dc: 1, dr: 0 },
    { a: bottom, b: left, dc: 0, dr: 1 },
    { a: left, b: top, dc: -1, dr: 0 },
  ];
};

/**
 * Suelo completo del mapa en un solo lienzo: baldosas por tipo, bordes y espesor de la losa.
 * Con `quarter` se dibuja girado (cuartos de vuelta, mapas cuadrados); el detalle de cada baldosa
 * sale de su casilla real, así el piso no cambia de "textura" al girar.
 */
export function drawGroundArt(map: MapDef, quarter = 0): IsoArt {
  const depth = 8;
  const width = (map.cols + map.rows) * halfW;
  const height = (map.cols + map.rows) * halfH + depth + 1;
  const pc = new PixelCanvas(width, height);
  const origin = { x: map.rows * halfW, y: 0 };
  const at = (col: number, row: number): Vec => ({ x: origin.x + iso(col, row).x, y: origin.y + iso(col, row).y });
  const grid = groundGrid(map);
  const real = (col: number, row: number): { col: number; row: number } => cellFromView(col, row, quarter, map.cols);
  const kindAt = (col: number, row: number): GroundKind | null => {
    if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) return null;
    const cell = real(col, row);
    return groundAt(grid, map, cell.col, cell.row);
  };

  const west = at(0, map.rows);
  const south = at(map.cols, map.rows);
  const east = at(map.cols, 0);
  pc.polygon([west, south, { x: south.x, y: south.y + depth }, { x: west.x, y: west.y + depth }], slab.left);
  pc.polygon([south, east, { x: east.x, y: east.y + depth }, { x: south.x, y: south.y + depth }], slab.right);
  for (let x = 0; x < width; x += 3) pc.set(x, west.y + depth / 2 + ((x / 3) % 2) + (x < south.x ? (x - west.x) / 2 : (east.x - x) / 2), shade(slab.left, -0.15));

  for (let row = 0; row < map.rows; row += 1) {
    for (let col = 0; col < map.cols; col += 1) {
      const kind = kindAt(col, row)!;
      const top = at(col, row);
      const cell = real(col, row);
      const rng = createRng(map.seed * 977 + cell.row * map.cols + cell.col);
      const pick = Math.floor(rng() * 3);
      const colors = palette[kind];
      pc.polygon([top, { x: top.x + halfW, y: top.y + halfH }, { x: top.x, y: top.y + tileArtHeight }, { x: top.x - halfW, y: top.y + halfH }], colors.fill[pick]);
      paintTile(pc, kind, top, rng, pick, (dc, dr) => roads.has(kindAt(col + dc, row + dr) ?? 'grass'));
    }
  }
  // Segunda pasada: los bordes van arriba de todas las baldosas para que no los tape la vecina.
  for (let row = 0; row < map.rows; row += 1) {
    for (let col = 0; col < map.cols; col += 1) {
      const kind = kindAt(col, row)!;
      const top = at(col, row);
      sides(top).forEach(({ a, b, dc, dr }) => {
        const other = kindAt(col + dc, row + dr);
        if (other && other !== kind) edge(pc, kind, other, a, b);
      });
      const cell = real(col, row);
      if (map.chokePoints.some((c) => c.col === cell.col && c.row === cell.row)) chokeMark(pc, top);
    }
  }
  return { canvas: pc, anchor: origin };
}

/** ¿La casilla vecina (dc, dr) también es calle? */
type RoadNeighbour = (dc: number, dr: number) => boolean;

/** Detalle de cada suelo. */
function paintTile(pc: PixelCanvas, kind: GroundKind, top: Vec, rng: () => number, pick: number, road: RoadNeighbour): void {
  const colors = palette[kind];
  const dot = (u: number, v: number, color: Rgb): void => {
    const p = inTile(top, u, v);
    pc.set(p.x, p.y, color);
  };
  const seam = (color: Rgb): void => {
    pc.line(top.x - halfW + 1, top.y + halfH, top.x, top.y + 1, color);
    pc.line(top.x, top.y + 1, top.x + halfW - 1, top.y + halfH, color);
  };
  switch (kind) {
    case 'stone':
    case 'path':
      seam(kind === 'path' ? palette.stone.fill[0] : colors.detail);
      if (rng() > 0.6) dot(0.2 + rng() * 0.6, 0.2 + rng() * 0.6, shade(colors.fill[pick], -0.12));
      break;
    case 'grass':
      for (let i = 0; i < 5; i += 1) dot(0.1 + rng() * 0.8, 0.1 + rng() * 0.8, rng() > 0.85 ? flowers[Math.floor(rng() * 3)] : colors.detail);
      break;
    case 'asphalt':
      for (let i = 0; i < 3; i += 1) dot(0.1 + rng() * 0.8, 0.1 + rng() * 0.8, rng() > 0.5 ? colors.detail : shade(colors.fill[0], 0.12));
      break;
    case 'lane':
    case 'metrobus': {
      for (let i = 0; i < 2; i += 1) dot(0.1 + rng() * 0.8, 0.1 + rng() * 0.8, shade(colors.fill[0], -0.15));
      laneDash(pc, top, road, colors.detail);
      break;
    }
    case 'water':
      for (let i = 0; i < 2; i += 1) {
        const p = inTile(top, 0.15 + rng() * 0.6, 0.15 + rng() * 0.6);
        pc.rect(p.x, p.y, 3, 1, colors.detail, 200);
      }
      break;
    case 'parquet':
      for (let t = 0.25; t < 1; t += 0.25) {
        const a = inTile(top, t, 0);
        const b = inTile(top, t, 1);
        pc.line(a.x, a.y, b.x, b.y, colors.detail);
      }
      break;
    case 'marble':
      seam(colors.detail);
      if (rng() > 0.5) {
        const a = inTile(top, 0.2 + rng() * 0.3, 0.3);
        pc.line(a.x, a.y, a.x + 4, a.y + 2, colors.detail).line(a.x + 4, a.y + 2, a.x + 6, a.y + 1, colors.detail);
      }
      break;
    case 'carpet':
      if (rng() > 0.7) dot(0.5, 0.5, shade(colors.fill[0], 0.25));
      break;
    case 'brick':
      for (let t = 0.33; t < 1; t += 0.33) {
        const a = inTile(top, 0, t);
        const b = inTile(top, 1, t);
        pc.line(a.x, a.y, b.x, b.y, colors.detail);
      }
      break;
    case 'dirt':
      // Camino de tierra: huellas de rueda y alguna piedrita.
      for (let i = 0; i < 3; i += 1) dot(0.1 + rng() * 0.8, 0.1 + rng() * 0.8, rng() > 0.7 ? shade(colors.fill[0], 0.2) : colors.detail);
      break;
    default:
      break;
  }
}

/**
 * Raya discontinua en el sentido de la calle. Con dos carriles va sobre la línea que los separa;
 * en los cruces (calle para los dos lados) no se pinta.
 */
function laneDash(pc: PixelCanvas, top: Vec, road: RoadNeighbour, color: Rgb): void {
  const alongCol = Number(road(1, 0)) + Number(road(-1, 0));
  const alongRow = Number(road(0, 1)) + Number(road(0, -1));
  if (alongCol === alongRow) return;
  const runsCol = alongCol > alongRow;
  // Posición transversal: borde compartido con el carril de al lado, o el centro si es de una mano.
  const across = runsCol ? (road(0, 1) ? 1 : road(0, -1) ? 0 : 0.5) : road(1, 0) ? 1 : road(-1, 0) ? 0 : 0.5;
  const a = runsCol ? inTile(top, 0.3, across) : inTile(top, across, 0.3);
  const b = runsCol ? inTile(top, 0.7, across) : inTile(top, across, 0.7);
  pc.line(a.x, a.y, b.x, b.y, color);
}

/** Borde entre dos suelos distintos: cordón de vereda, orilla de agua o guarda de alfombra. */
function edge(pc: PixelCanvas, kind: GroundKind, other: GroundKind, a: Vec, b: Vec): void {
  const line = (color: Rgb): void => {
    pc.line(a.x, a.y, b.x, b.y, color);
  };
  if (roads.has(kind) && !roads.has(other)) line(0xc9c3b4);
  else if (kind === 'water') line(0xd5e7f2);
  else if (kind === 'carpet') line(palette.carpet.detail);
  else if (kind === 'grass' && !roads.has(other) && other !== 'water') line(0x4a7f3d);
}

function chokeMark(pc: PixelCanvas, top: Vec): void {
  const c = { x: top.x, y: top.y + halfH };
  pc.polygon(
    [
      { x: c.x, y: c.y - halfH / 2 },
      { x: c.x + halfW / 2, y: c.y },
      { x: c.x, y: c.y + halfH / 2 },
      { x: c.x - halfW / 2, y: c.y },
    ],
    0xf4f1ea,
  );
}

import { blockCells, groundGrid } from '../../maps/ground';
import { baseFootprint, buildLayout, footprintCells } from '../../maps/layout';
import type { MapDef } from '../../maps/types';
import { groundColor } from '../../world/pixel/groundArt';
import { PixelCanvas, shade, type Rgb } from '../../world/pixel/pixelCanvas';
import { pixelCanvasToSvg, svgNode } from '../pixelSvg';

const cellW = 4;
const cellH = 2;
const colors = { block: 0x6b6f86, objective: 0xf6c445, player: 0x74acdf, enemy: 0xe2584f };
const cache = new Map<string, string>();

/** Miniatura del mapa como SVG, cacheada por id. */
export function mapPreview(map: MapDef): Element {
  let svg = cache.get(map.id);
  if (!svg) {
    svg = pixelCanvasToSvg(drawMapPreview(map), 'picker__mapSvg');
    cache.set(map.id, svg);
  }
  return svgNode(svg);
}

/** Miniatura isométrica: suelo, manzanas, bases y objetivo, en 4x2 px por casilla. */
export function drawMapPreview(map: MapDef): PixelCanvas {
  const width = (map.cols + map.rows) * (cellW / 2);
  const height = (map.cols + map.rows) * (cellH / 2) + 3;
  const pc = new PixelCanvas(width, height);
  const originX = map.rows * (cellW / 2);
  const cell = (col: number, row: number, color: Rgb, lift = 0): void => {
    const x = originX + (col - row) * (cellW / 2);
    const y = (col + row) * (cellH / 2) - lift;
    pc.rect(x - 1, y, 2, 1, color).rect(x - 2, y + 1, 4, 1, color);
    if (lift) pc.rect(x - 2, y + 2, 2, lift, shade(color, -0.2)).rect(x, y + 2, 2, lift, shade(color, -0.35));
  };
  const ground = groundGrid(map);
  const layout = buildLayout(map);
  const marks = new Map<string, { color: Rgb; lift: number }>();
  const mark = (cells: Array<{ col: number; row: number }>, color: Rgb, lift: number): void =>
    cells.forEach((c) => marks.set(`${c.col},${c.row}`, { color, lift }));
  mark(blockCells(map.blocks), colors.block, 2);
  mark(footprintCells(layout.casaRosada), colors.objective, 1);
  mark(footprintCells(baseFootprint('player', map)), colors.player, 1);
  mark(footprintCells(baseFootprint('enemy', map)), colors.enemy, 1);
  // Atrás para adelante, para que lo alto tape lo que queda detrás.
  for (let sum = 0; sum < map.cols + map.rows - 1; sum += 1) {
    for (let col = Math.max(0, sum - map.rows + 1); col <= Math.min(sum, map.cols - 1); col += 1) {
      const row = sum - col;
      const special = marks.get(`${col},${row}`);
      cell(col, row, special?.color ?? groundColor(ground[row * map.cols + col]), special?.lift ?? 0);
    }
  }
  return pc;
}

import type { MinimapSnapshot, Team } from '../../core/gameState';
import { blockCells, groundGrid } from '../../maps/ground';
import type { MapDef } from '../../maps/types';
import { minimapToNormalized, normalizedToMinimap } from '../../world/isoMath';
import { groundColor } from '../../world/pixel/groundArt';
import { PixelCanvas, shade, type Rgb } from '../../world/pixel/pixelCanvas';
import { cellFromView } from '../../world/viewRotation';

/** Aire alrededor del rombo, para que una marca en la punta no se corte. */
export const minimapPad = 4;

const ink: Rgb = 0x1a1c2c;
const roof: Rgb = 0x7d8096;

/** Tamaño del lienzo para un ancho en pantalla: cada pixel del minimapa mide `pixelSize` px. */
export function minimapSize(cssWidth: number, pixelSize: number): { width: number; height: number } {
  const inner = Math.max(24, Math.round(cssWidth / pixelSize) - minimapPad * 2);
  return { width: inner + minimapPad * 2, height: Math.round(inner / 2) + minimapPad * 2 };
}

/** Grilla normalizada (0..1) → pixel del lienzo. */
export function minimapPoint(u: number, v: number, width: number, height: number): { x: number; y: number } {
  const p = normalizedToMinimap(u, v, width - minimapPad * 2, height - minimapPad * 2);
  return { x: Math.round(p.x + minimapPad), y: Math.round(p.y + minimapPad) };
}

/** Pixel del lienzo → grilla normalizada (puede caer afuera del rombo). */
export const minimapCell = (x: number, y: number, width: number, height: number): { u: number; v: number } =>
  minimapToNormalized(x - minimapPad, y - minimapPad, width - minimapPad * 2, height - minimapPad * 2);

/**
 * El piso del mapa visto de lejos: las mismas calles, pasto y manzanas que se pisan, un pixel
 * por pedacito, con contorno. Se dibuja una vez por mapa y por giro.
 */
export function drawMinimapGround(map: MapDef, quarter: number, width: number, height: number): PixelCanvas {
  const pc = new PixelCanvas(width, height);
  const ground = groundGrid(map);
  const blocks = new Set(blockCells(map.blocks).map((cell) => cell.row * map.cols + cell.col));
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const { u, v } = minimapCell(x + 0.5, y + 0.5, width, height);
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const cell = cellFromView(Math.floor(u * map.cols), Math.floor(v * map.rows), quarter, map.cols);
      const index = cell.row * map.cols + cell.col;
      pc.set(x, y, blocks.has(index) ? roof : shade(groundColor(ground[index]), -0.08));
    }
  return pc.outline(ink);
}

/** Con qué color va cada bando. */
export type TeamColor = (team: Team | null) => string;

interface Brush {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
}

/** Cuadradito con contorno, centrado en el punto. */
function chip(g: Brush, x: number, y: number, size: number, color: string, border = '#1a1c2c'): void {
  const half = Math.floor(size / 2);
  g.fillStyle = border;
  g.fillRect(x - half - 1, y - half - 1, size + 2, size + 2);
  g.fillStyle = color;
  g.fillRect(x - half, y - half, size, size);
}

function frame(g: Brush, x0: number, y0: number, x1: number, y1: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(x0, y0, x1 - x0 + 1, 1);
  g.fillRect(x0, y1, x1 - x0 + 1, 1);
  g.fillRect(x0, y0, 1, y1 - y0 + 1);
  g.fillRect(x1, y0, 1, y1 - y0 + 1);
}

/** Tamaños del anillo de "acá te atacan": crece de a dos pixeles, sin suavizar. */
const pingSteps = [1, 3, 5] as const;

/** Todo lo que se mueve, sobre el piso: objetivo, banderas, tropas, recolectables, ataques y la vista. */
export function drawMinimapMarks(g: Brush, snapshot: MinimapSnapshot, size: { width: number; height: number }, colorOf: TeamColor, pulse: number): void {
  const at = (u: number, v: number): { x: number; y: number } => minimapPoint(u, v, size.width, size.height);
  const center = at(0.5, 0.5);
  chip(g, center.x, center.y, 5, '#f6c6cb');
  g.fillStyle = '#cd7e88';
  g.fillRect(center.x - 1, center.y - 2, 2, 2);

  for (const point of snapshot.points) {
    const p = at(point.u, point.v);
    chip(g, p.x, p.y, 3, point.owner ? colorOf(point.owner) : '#f4f6fb');
  }
  // Primero los demás y arriba los tuyos, que son los que buscás.
  const units = [...snapshot.units].sort((a, b) => Number(a.team === 'player') - Number(b.team === 'player'));
  for (const unit of units) {
    const p = at(unit.u, unit.v);
    g.fillStyle = '#1a1c2c';
    g.fillRect(p.x - 1, p.y - 1, 3, 3);
    g.fillStyle = colorOf(unit.team);
    g.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
  for (const relic of snapshot.relics ?? []) {
    const p = at(relic.u, relic.v);
    g.fillStyle = relic.carried ? '#ffffff' : '#1a1c2c';
    g.fillRect(p.x - 2, p.y, 5, 1);
    g.fillRect(p.x, p.y - 2, 1, 5);
    g.fillRect(p.x - 1, p.y - 1, 3, 3);
    g.fillStyle = '#f6c445';
    g.fillRect(p.x - 1, p.y, 3, 1);
    g.fillRect(p.x, p.y - 1, 1, 3);
  }
  const ring = pingSteps[Math.min(pingSteps.length - 1, Math.floor(pulse * pingSteps.length))];
  for (const ping of snapshot.pings) {
    const p = at(ping.u, ping.v);
    frame(g, p.x - ring - 1, p.y - ring - 1, p.x + ring, p.y + ring, '#ff4a40');
    g.fillStyle = '#ff4a40';
    g.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
  if (snapshot.view.length === 4) {
    const corners = snapshot.view.map((corner) => at(corner.u, corner.v));
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    frame(g, Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(size.width - 1, Math.max(...xs)), Math.min(size.height - 1, Math.max(...ys)), '#ffffff');
  }
}

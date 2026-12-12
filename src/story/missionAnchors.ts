import { isWalkable, nearestWalkable, type NavGrid } from '../core/pathfinding';
import type { MapLayout } from '../maps/layout';
import type { GridPoint, MapDef } from '../maps/types';
import type { MissionAnchor } from './missionScript';

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/**
 * Pasa un lugar del guion a una posición caminable del mapa. Un nombre de punto que no
 * existe cae en el centro, así un mapa renombrado no rompe la misión.
 */
export function resolveAnchor(anchor: MissionAnchor, map: MapDef, layout: MapLayout): GridPoint {
  const center = { col: map.cols / 2, row: map.rows / 2 };
  let raw: GridPoint = center;
  if ('u' in anchor) raw = { col: clamp01(anchor.u) * map.cols, row: clamp01(anchor.v) * map.rows };
  else if ('point' in anchor) {
    const name = anchor.point.toLowerCase();
    const point = map.strategicPoints.find((candidate) => candidate.name.toLowerCase() === name);
    raw = point ? { col: point.col + 0.5, row: point.row + 0.5 } : center;
  } else if ('objective' in anchor) {
    // Frente al edificio del objetivo (del lado de abajo en pantalla).
    const casa = layout.casaRosada;
    raw = { col: casa.col + casa.w / 2 + 0.5, row: casa.row + casa.d + 0.5 };
  } else raw = layout.rally[anchor.rally];
  return nearestWalkable(layout.nav, raw);
}

/**
 * Lugares libres para formar una escuadra alrededor de un centro, en anillos:
 * primero el centro, después los vecinos más cercanos. Nunca repite casilla mientras haya lugar.
 */
export function formationSlots(nav: NavGrid, center: GridPoint, count: number): GridPoint[] {
  const col = Math.floor(center.col);
  const row = Math.floor(center.row);
  const cells: GridPoint[] = [];
  for (let radius = 0; radius < 6 && cells.length < count; radius += 1) {
    const ring: GridPoint[] = [];
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius || !isWalkable(nav, col + dc, row + dr)) continue;
        ring.push({ col: col + dc + 0.5, row: row + dr + 0.5 });
      }
    }
    ring.sort((a, b) => Math.hypot(a.col - center.col, a.row - center.row) - Math.hypot(b.col - center.col, b.row - center.row));
    cells.push(...ring);
  }
  if (!cells.length) cells.push(center);
  return Array.from({ length: count }, (_, i) => cells[i % cells.length]);
}

import { zoomLevels } from './zoomMath';

/**
 * Límites y suavizado de la cámara, sin Phaser para poder testearlos.
 * El mapa es un rombo en pantalla: se limita el centro de la cámara en espacio de grilla,
 * así el borde acompaña la forma del mapa y no un rectángulo con esquinas vacías.
 */

export interface GridLike {
  col: number;
  row: number;
}

export interface Projection {
  toGrid(x: number, y: number): GridLike;
  toWorld(col: number, row: number): { x: number; y: number };
}

/** Casillas que el centro de la cámara puede salirse del mapa. */
export const mapMargin = 1.5;
/** Hasta dónde deja pasarse un arrastre antes de frenar del todo (vuelve con resorte al soltar). */
export const dragOvershoot = 3;

/** Punto de mundo más cercano dentro del rombo del mapa (más un margen en casillas). */
export function clampToMap(x: number, y: number, cols: number, rows: number, margin: number, projection: Projection): { x: number; y: number; inside: boolean } {
  const grid = projection.toGrid(x, y);
  const col = Math.min(cols + margin, Math.max(-margin, grid.col));
  const row = Math.min(rows + margin, Math.max(-margin, grid.row));
  if (col === grid.col && row === grid.row) return { x, y, inside: true };
  const world = projection.toWorld(col, row);
  return { x: world.x, y: world.y, inside: false };
}

/**
 * Acerca `current` a `target` de forma exponencial, igual a 30 o a 144 cuadros por segundo.
 * `tau` es el tiempo (s) en que recorre el 63% del camino.
 */
export const approach = (current: number, target: number, dt: number, tau: number): number =>
  tau <= 0 ? target : target + (current - target) * Math.exp(-dt / tau);

/** Factor de frenado de la inercia para este paso (0.9 por cuadro a 60 fps). */
export const inertiaFactor = (dt: number, perFrameAt60 = 0.9): number => Math.pow(perFrameAt60, dt * 60);

/**
 * Zoom más lejano permitido: el nivel que muestra el mapa entero en la pantalla.
 * Si ninguno entra (celular vertical), el más lejano de todos.
 */
export function fitZoom(viewWidth: number, viewHeight: number, mapWidth: number, mapHeight: number): number {
  const fitting = zoomLevels.filter((level) => mapWidth * level <= viewWidth && mapHeight * level <= viewHeight);
  return fitting.length ? fitting[fitting.length - 1] : zoomLevels[0];
}

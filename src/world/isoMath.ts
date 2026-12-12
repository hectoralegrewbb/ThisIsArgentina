import { deltaToView, fromView, toView } from './viewRotation';

/** Proyección isométrica 2:1. Todo el mundo habla en grilla; solo el render habla en píxeles. */
export const tileWidth = 96;
export const tileHeight = 48;

export interface Point {
  x: number;
  y: number;
}

/** Proyección sin giro: para huellas y deltas que ya están en la grilla de la vista. */
export function isoRaw(col: number, row: number): Point {
  return { x: (col - row) * (tileWidth / 2), y: (col + row) * (tileHeight / 2) };
}

/** Grilla canónica → píxeles, con el giro actual de la vista. */
export function gridToWorld(col: number, row: number): Point {
  const view = toView(col, row);
  return isoRaw(view.col, view.row);
}

/** Píxeles → grilla canónica (deshace el giro de la vista). */
export function worldToGrid(x: number, y: number): { col: number; row: number } {
  const a = x / (tileWidth / 2);
  const b = y / (tileHeight / 2);
  return fromView((a + b) / 2, (b - a) / 2);
}

/** Desplazamiento de grilla a desplazamiento en pantalla (sin origen): hacia dónde mira algo. */
export function gridDeltaToWorld(dc: number, dr: number): Point {
  const view = deltaToView(dc, dr);
  return isoRaw(view.col, view.row);
}

/** Límites en píxeles del rombo del mapa, útiles para la cámara (iguales en los cuatro giros). */
export function mapWorldBounds(cols: number, rows: number): { x: number; y: number; width: number; height: number } {
  const left = isoRaw(0, rows).x;
  const right = isoRaw(cols, 0).x;
  const bottom = isoRaw(cols, rows).y;
  return { x: left, y: 0, width: right - left, height: bottom };
}

/** Minimapa: grilla normalizada (u,v en 0..1) a píxeles de un rombo de w×h, y vuelta. */
export function normalizedToMinimap(u: number, v: number, width: number, height: number): Point {
  return { x: ((u - v) * width) / 2 + width / 2, y: ((u + v) * height) / 2 };
}

export function minimapToNormalized(x: number, y: number, width: number, height: number): { u: number; v: number } {
  const a = (x - width / 2) / (width / 2);
  const b = y / (height / 2);
  return { u: (a + b) / 2, v: (b - a) / 2 };
}

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

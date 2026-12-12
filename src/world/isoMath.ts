/** Proyección isométrica 2:1. Todo el mundo habla en grilla; solo el render habla en píxeles. */
export const tileWidth = 96;
export const tileHeight = 48;

export interface Point {
  x: number;
  y: number;
}

export function gridToWorld(col: number, row: number): Point {
  return { x: (col - row) * (tileWidth / 2), y: (col + row) * (tileHeight / 2) };
}

export function worldToGrid(x: number, y: number): { col: number; row: number } {
  const a = x / (tileWidth / 2);
  const b = y / (tileHeight / 2);
  return { col: (a + b) / 2, row: (b - a) / 2 };
}

/** Límites en píxeles del rombo del mapa, útiles para la cámara. */
export function mapWorldBounds(cols: number, rows: number): { x: number; y: number; width: number; height: number } {
  const left = gridToWorld(0, rows).x;
  const right = gridToWorld(cols, 0).x;
  const bottom = gridToWorld(cols, rows).y;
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

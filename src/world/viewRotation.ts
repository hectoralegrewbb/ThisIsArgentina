/**
 * Giro de la vista en cuartos de vuelta. La simulación y los mapas viven siempre en la grilla
 * "canónica"; solo el dibujo pasa por acá. Girar un cuarto lleva la casilla (col,row) a (N−row, col),
 * con N el lado del mapa (los mapas son cuadrados), como si el mundo girara sobre su centro.
 */

export interface GridRect {
  col: number;
  row: number;
  w: number;
  d: number;
}

let quarter = 0;
let side = 24;

/** Cuartos de vuelta actuales (0..3). */
export const viewQuarter = (): number => quarter;

/** Con 1 o 3 cuartos, el arte fijo se dibuja espejado: así una caja de w×d se ve como d×w. */
export const viewMirrored = (): boolean => quarter % 2 === 1;

export const normalizeQuarter = (q: number): number => ((Math.round(q) % 4) + 4) % 4;

export function setViewRotation(q: number, mapSide: number): void {
  quarter = normalizeQuarter(q);
  side = mapSide;
}

/** Punto de grilla canónico → punto de grilla de la vista. */
export function rotatePoint(col: number, row: number, q: number, n: number): { col: number; row: number } {
  let c = col;
  let r = row;
  for (let i = 0; i < normalizeQuarter(q); i += 1) [c, r] = [n - r, c];
  return { col: c, row: r };
}

/** Inversa de rotatePoint. */
export function unrotatePoint(col: number, row: number, q: number, n: number): { col: number; row: number } {
  let c = col;
  let r = row;
  for (let i = 0; i < normalizeQuarter(q); i += 1) [c, r] = [r, n - c];
  return { col: c, row: r };
}

/** Desplazamiento (sin origen) girado: sirve para saber hacia dónde mira algo en pantalla. */
export function rotateDelta(dc: number, dr: number, q: number): { col: number; row: number } {
  let c = dc;
  let r = dr;
  for (let i = 0; i < normalizeQuarter(q); i += 1) [c, r] = [-r, c];
  return { col: c, row: r };
}

/** Huella rectangular girada: sigue siendo un rectángulo, con lados cambiados en cuartos impares. */
export function rotateRect(rect: GridRect, q: number, n: number): GridRect {
  const a = rotatePoint(rect.col, rect.row, q, n);
  const b = rotatePoint(rect.col + rect.w, rect.row + rect.d, q, n);
  return { col: Math.min(a.col, b.col), row: Math.min(a.row, b.row), w: Math.abs(b.col - a.col), d: Math.abs(b.row - a.row) };
}

/** Casilla canónica que se dibuja en la casilla (col,row) de la vista. */
export function cellFromView(col: number, row: number, q: number, n: number): { col: number; row: number } {
  const p = unrotatePoint(col + 0.5, row + 0.5, q, n);
  return { col: Math.floor(p.col), row: Math.floor(p.row) };
}

// Atajos con el giro actual.
export const toView = (col: number, row: number): { col: number; row: number } => rotatePoint(col, row, quarter, side);
export const fromView = (col: number, row: number): { col: number; row: number } => unrotatePoint(col, row, quarter, side);
export const deltaToView = (dc: number, dr: number): { col: number; row: number } => rotateDelta(dc, dr, quarter);
export const rectToView = (rect: GridRect): GridRect => rotateRect(rect, quarter, side);

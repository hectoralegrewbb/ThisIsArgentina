import { aliases, boldRows, glyphRows, marked, type Mark } from './pixelGlyphs.ts';

/**
 * Letra bitmap propia: todo texto que se dibuja dentro de un arte (diarios, carteles) usa estos
 * glifos, pixel por pixel, sin suavizado. La versión grande no es un estirón: pasa por Scale2x,
 * que redondea las diagonales con pixeles de verdad, así no se mezclan tamaños de pixel.
 */
export interface TextStyle {
  /** Doble trazo: una columna más de tinta. */
  bold?: boolean;
  /** Versión al doble con Scale2x (títulos y nombres de diario). */
  big?: boolean;
}

export interface Bitmap {
  w: number;
  h: number;
  on: boolean[][];
}

/** Filas libres arriba de la mayúscula para tildes y eñes. */
export const markRoom = 2;
/** Alto de la celda: acentos (2) + cuerpo (7) + bajadas (2). */
export const cellHeight = 11;
const gap = 1;
const lineGap = 2;

function parse(rows: string): string[] {
  return rows.split('/');
}

function blank(w: number, h: number): boolean[][] {
  return Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
}

function markPixels(mark: Mark, w: number, upper: boolean): Array<[number, number]> {
  const top = upper ? -2 : 0;
  const mid = Math.floor((w - 1) / 2);
  if (mark.kind === 'acute') return [[mid + 1, top], [mid, top + 1]];
  if (mark.kind === 'dieresis') return [[0, upper ? -1 : 0], [w - 1, upper ? -1 : 0]];
  const shift = Math.max(0, Math.floor((w - 4) / 2));
  return [[shift + 1, top], [shift + 3, top], [shift, top + 1], [shift + 2, top + 1]];
}

function baseBitmap(char: string): Bitmap {
  const resolved = aliases[char] ?? char;
  const mark = marked[resolved];
  const source = glyphRows[mark ? mark.base : resolved] ?? glyphRows['?'];
  const rows = parse(source);
  const extra: Array<[number, number]> = mark ? markPixels(mark, rows[0].length, mark.base !== mark.base.toLowerCase()) : [];
  const w = Math.max(rows[0].length, ...extra.map(([x]) => x + 1));
  const on = blank(w, cellHeight);
  rows.forEach((row, y) => [...row].forEach((c, x) => (on[y + markRoom][x] = c === '#')));
  extra.forEach(([x, y]) => (on[y + markRoom][x] = true));
  return { w, h: cellHeight, on };
}

/** Bitmap de una letra escrita como filas de '#' (sin acentos). */
function fromRows(rows: string): Bitmap {
  const lines = parse(rows);
  const on = blank(lines[0].length, cellHeight);
  lines.forEach((row, y) => [...row].forEach((c, x) => (on[y + markRoom][x] = c === '#')));
  return { w: lines[0].length, h: cellHeight, on };
}

function embolden(b: Bitmap): Bitmap {
  const on = blank(b.w + 1, b.h);
  for (let y = 0; y < b.h; y += 1) for (let x = 0; x < b.w; x += 1) if (b.on[y][x]) on[y][x] = on[y][x + 1] = true;
  return { w: b.w + 1, h: b.h, on };
}

/** Scale2x (EPX): agranda al doble y suaviza escalones con pixeles enteros. */
export function scale2x(b: Bitmap): Bitmap {
  const at = (x: number, y: number): boolean => (x >= 0 && y >= 0 && x < b.w && y < b.h ? b.on[y][x] : false);
  const on = blank(b.w * 2, b.h * 2);
  for (let y = 0; y < b.h; y += 1)
    for (let x = 0; x < b.w; x += 1) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const r = at(x + 1, y);
      const l = at(x - 1, y);
      const d = at(x, y + 1);
      on[y * 2][x * 2] = l === a && l !== d && a !== r ? a : p;
      on[y * 2][x * 2 + 1] = a === r && a !== l && r !== d ? r : p;
      on[y * 2 + 1][x * 2] = d === l && d !== r && l !== a ? l : p;
      on[y * 2 + 1][x * 2 + 1] = r === d && r !== a && d !== l ? d : p;
    }
  return { w: b.w * 2, h: b.h * 2, on };
}

const cache = new Map<string, Bitmap>();

function glyph(char: string, style: TextStyle): Bitmap {
  const key = `${char}|${style.bold ? 1 : 0}|${style.big ? 1 : 0}`;
  let b = cache.get(key);
  if (!b) {
    const drawnBold = style.bold ? boldRows[char] : undefined;
    b = drawnBold ? fromRows(drawnBold) : baseBitmap(char);
    if (style.bold && !drawnBold) b = embolden(b);
    if (style.big) b = scale2x(b);
    cache.set(key, b);
  }
  return b;
}

const unit = (style: TextStyle): number => (style.big ? 2 : 1);

/** Todos los caracteres con dibujo (los usa `tools/buildPixelFont.mjs` para armar la webfont). */
export const drawableChars = (): string[] => [...new Set([...Object.keys(glyphRows), ...Object.keys(marked), ...Object.keys(aliases)])].filter((char) => char !== 'ı');

/** Grilla de un caracter, tal como sale en los diarios y en los textos flotantes del mapa. */
export const glyphBitmap = (char: string, style: TextStyle = {}): Bitmap => glyph(char, style);

/** ¿Tiene dibujo propio este caracter? (lo demás sale como '?'). */
export function hasGlyph(char: string): boolean {
  const resolved = aliases[char] ?? char;
  return resolved in glyphRows || resolved in marked;
}

export function lineHeight(style: TextStyle = {}): number {
  return (cellHeight + lineGap) * unit(style);
}

/** Ancho en pixeles del arte, sin el espacio final. */
export function measureText(text: string, style: TextStyle = {}): number {
  let width = 0;
  for (const char of text) width += glyph(char, style).w + gap * unit(style);
  return Math.max(0, width - gap * unit(style));
}

/** Corta en renglones que entren en el ancho; respeta los saltos de línea del texto. */
export function wrapText(text: string, maxWidth: number, style: TextStyle = {}): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (!line || measureText(next, style) <= maxWidth) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Pinta el texto con `plot(x, y)` por cada pixel prendido. (x, y) es la esquina de arriba de la
 * celda: la mayúscula arranca dos filas (o cuatro, en grande) más abajo, por los acentos.
 */
export function drawText(text: string, x: number, y: number, plot: (px: number, py: number) => void, style: TextStyle = {}): number {
  let cursor = x;
  for (const char of text) {
    const b = glyph(char, style);
    for (let gy = 0; gy < b.h; gy += 1) for (let gx = 0; gx < b.w; gx += 1) if (b.on[gy][gx]) plot(cursor + gx, y + gy);
    cursor += b.w + gap * unit(style);
  }
  return cursor - x;
}

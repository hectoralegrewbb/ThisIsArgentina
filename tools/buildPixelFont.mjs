/**
 * Arma la webfont "Tia Pixel" con la misma letra bitmap de los diarios y del mapa
 * (src/ui/pixel/pixelGlyphs.ts), así el HUD y el mundo hablan con una sola tipografía.
 *
 * Uso: npm run font   (después de tocar un glifo; los .woff2 quedan versionados)
 *
 * - "Tia Pixel": normal y negrita, un cuadradito por pixel.
 * - "Tia Pixel Grande": la versión Scale2x para títulos, con pixeles del mismo tamaño que el texto.
 *
 * El cuadratín mide 8 pixeles de letra: a 16 px cada pixel ocupa 2 px, a 12 px ocupa 1,5 y a 24 px ocupa 3.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import { compress } from 'wawoff2';
import { cellHeight, drawableChars, glyphBitmap, markRoom } from '../src/ui/pixel/pixelFont.ts';

const dotsPerEm = 8;
const unitsPerEm = 1024;
const capDots = 7;

/** Contornos del dibujo: une los cuadraditos vecinos en polígonos para que no queden juntas. */
function trace({ w, h, on }) {
  const lit = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y][x];
  const edges = new Map();
  const add = (x0, y0, x1, y1) => {
    const key = `${x0},${y0}`;
    edges.set(key, [...(edges.get(key) ?? []), { x: x1, y: y1 }]);
  };
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (!lit(x, y)) continue;
      if (!lit(x, y - 1)) add(x, y, x + 1, y);
      if (!lit(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!lit(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!lit(x - 1, y)) add(x, y + 1, x, y);
    }
  const loops = [];
  while (edges.size) {
    const [start] = edges.keys();
    const points = [];
    let key = start;
    do {
      const [x, y] = key.split(',').map(Number);
      points.push({ x, y });
      const next = edges.get(key);
      const to = next.shift();
      if (!next.length) edges.delete(key);
      key = `${to.x},${to.y}`;
    } while (key !== start);
    loops.push(points.filter((p, i) => {
      const a = points[(i + points.length - 1) % points.length];
      const b = points[(i + 1) % points.length];
      return !((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
    }));
  }
  return loops;
}

function glyphFor(char, style) {
  const bitmap = glyphBitmap(char, style);
  const scale = style.big ? 2 : 1;
  const unit = unitsPerEm / dotsPerEm / scale;
  const baseline = (markRoom + capDots) * scale;
  const path = new opentype.Path();
  for (const loop of trace(bitmap)) {
    loop.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](p.x * unit, (baseline - p.y) * unit));
    path.close();
  }
  return new opentype.Glyph({
    name: `u${char.codePointAt(0).toString(16).padStart(4, '0')}`,
    unicode: char.codePointAt(0),
    advanceWidth: (bitmap.w + scale) * unit,
    path,
  });
}

async function build(familyName, styleName, weightClass, style, file) {
  const unit = unitsPerEm / dotsPerEm;
  const notdef = new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: unit * 5, path: new opentype.Path() });
  const chars = drawableChars().sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  const font = new opentype.Font({
    familyName,
    styleName,
    weightClass,
    unitsPerEm,
    ascender: unit * (capDots + markRoom),
    descender: -unit * (cellHeight - capDots - markRoom),
    glyphs: [notdef, ...chars.map((char) => glyphFor(char, style))],
  });
  const woff = await compress(new Uint8Array(font.toArrayBuffer()));
  const out = fileURLToPath(new URL(`../src/assets/fonts/${file}`, import.meta.url));
  writeFileSync(out, woff);
  console.log(`${file}: ${chars.length} letras, ${woff.length} bytes`);
}

await build('Tia Pixel', 'Regular', 400, {}, 'tiaPixel.woff2');
await build('Tia Pixel', 'Bold', 700, { bold: true }, 'tiaPixelBold.woff2');
await build('Tia Pixel Grande', 'Regular', 400, { big: true }, 'tiaPixelGrande.woff2');
await build('Tia Pixel Grande', 'Bold', 700, { big: true, bold: true }, 'tiaPixelGrandeBold.woff2');

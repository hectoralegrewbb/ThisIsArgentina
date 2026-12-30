import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { decompress } from 'wawoff2';
import { drawableChars, glyphBitmap } from '../src/ui/pixel/pixelFont';

const unitsPerDot = 128;
const files = [
  ['tiaPixel', {}],
  ['tiaPixelBold', { bold: true }],
  ['tiaPixelGrande', { big: true }],
  ['tiaPixelGrandeBold', { big: true, bold: true }],
] as const;

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.ts') ? [path] : [];
  });

/** Lo que está entre comillas en el código, sin los comentarios, las cuentas de las plantillas ni los escapes. */
function strings(path: string): string {
  const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const texts = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((match) => match[1] ?? match[2]);
  return texts.join('').replace(/\$\{[^}]*\}/g, '').replace(/[{}\\]/g, '');
}

describe('letra del juego', () => {
  it.each(files)('%s.woff2 está al día con la tabla de glifos (npm run font)', async (file, style) => {
    const font = opentype.parse(Uint8Array.from(await decompress(readFileSync(`src/assets/fonts/${file}.woff2`))).buffer);
    const scale = 'big' in style ? 2 : 1;
    drawableChars().forEach((char) => {
      const glyph = font.charToGlyph(char);
      expect(glyph.unicode, `${file}: ${char}`).toBe(char.codePointAt(0));
      expect(glyph.advanceWidth, `${file}: ${char}`).toBe((glyphBitmap(char, style).w + scale) * (unitsPerDot / scale));
    });
  });

  it('puede escribir todos los textos: ningún carácter cae en otra letra', () => {
    const drawable = new Set(drawableChars());
    const missing = new Map<string, string>();
    ['src/ui', 'src/story', 'src/factions', 'src/units', 'src/maps', 'src/match', 'src/core'].flatMap(sources).forEach((path) => {
      // Los emojis de los datos no se muestran nunca (los saca fontSafe); acá importan letras y signos.
      for (const char of strings(path)) if (/[\p{L}\p{N}\p{P}\p{Sc}\p{Sm}]/u.test(char) && !drawable.has(char)) missing.set(char, path);
    });
    // La i sin punto es una pieza del propio alfabeto, para armar la í.
    missing.delete('ı');
    expect([...missing]).toEqual([]);
  });
});

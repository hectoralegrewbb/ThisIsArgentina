import { describe, expect, it } from 'vitest';
import { clippings } from '../src/story/clippings';
import { drawText, hasGlyph, lineHeight, measureText, scale2x, wrapText } from '../src/ui/pixel/pixelFont';
import { integerFit, rotateNearest } from '../src/ui/pixel/pixelTransform';

describe('letra bitmap', () => {
  it('tiene dibujo para cada letra de los diarios', () => {
    const texts = Object.values(clippings).flatMap((c) => [c.paper, c.date, c.headline, c.deck, c.caption]);
    const missing = new Set([...texts.join(''), ...'Tocá para seguir ▸'].filter((char) => !hasGlyph(char)));
    expect([...missing]).toEqual([]);
  });

  it('mide lo mismo que dibuja y corta renglones que entran', () => {
    let right = 0;
    const width = drawText('Página/13', 0, 0, (x) => (right = Math.max(right, x + 1)));
    expect(right).toBe(measureText('Página/13'));
    expect(width).toBeGreaterThan(right);
    const deck = clippings.dic1.deck;
    const lines = wrapText(deck, 144);
    lines.forEach((line) => expect(measureText(line)).toBeLessThanOrEqual(144));
    expect(lines.join(' ')).toBe(deck);
  });

  it('la letra grande es el doble exacto (Scale2x, sin pixeles a medias)', () => {
    expect(measureText('AB', { big: true })).toBe(measureText('AB') * 2);
    expect(lineHeight({ big: true })).toBe(lineHeight() * 2);
    const doubled = scale2x({ w: 2, h: 2, on: [[true, false], [false, true]] });
    expect(doubled.w).toBe(4);
    expect(doubled.on.flat().filter(Boolean).length).toBeGreaterThanOrEqual(4);
  });
});

describe('giro por vecino más cercano', () => {
  const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });

  it('sin giro copia el dibujo tal cual', () => {
    const src = image(5, 3);
    src.data.forEach((_, i) => (src.data[i] = (i * 37) % 256));
    const out = image(5, 3);
    rotateNearest(src, out, 0, 1);
    expect(Array.from(out.data)).toEqual(Array.from(src.data));
  });

  it('girado nunca inventa colores: cada pixel sale entero del original', () => {
    const src = image(8, 8);
    for (let i = 0; i < 64; i += 1) src.data.set(i % 2 ? [200, 30, 30, 255] : [20, 20, 90, 255], i * 4);
    const out = image(12, 12);
    rotateNearest(src, out, 0.7, 0.8);
    const colors = new Set<string>();
    for (let i = 0; i < out.data.length; i += 4) if (out.data[i + 3]) colors.add(Array.from(out.data.slice(i, i + 4)).join(','));
    expect([...colors].sort()).toEqual(['20,20,90,255', '200,30,30,255']);
  });

  it('agranda solo en escalas enteras', () => {
    expect(integerFit(160, 250, 344, 676)).toBe(2);
    expect(integerFit(160, 250, 100, 100)).toBe(1);
    expect(integerFit(160, 250, 1400, 820)).toBe(3);
  });
});

import { describe, expect, it } from 'vitest';
import { bodyTypes, drawPersonStrip, personFootY } from '../src/world/pixel/personArt';
import { personFrame } from '../src/world/pixel/unitArt';

const palette = { primary: 0xe2453c, secondary: 0xffffff, accent: 0xf6c445 };

/** Primera y última fila con algo dibujado en el frame idle0. */
function rows(strip: ReturnType<typeof drawPersonStrip>): { top: number; bottom: number } {
  let top = Infinity;
  let bottom = -1;
  for (let y = 0; y < personFrame.height; y += 1)
    for (let x = 0; x < personFrame.width; x += 1)
      if (strip.alphaAt(x, y) > 0) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  return { top, bottom };
}

describe('variedad de cuerpos', () => {
  it('hay mujeres, varones, altos, bajitos y gorditos', () => {
    expect(bodyTypes.some((body) => body.female)).toBe(true);
    expect(bodyTypes.some((body) => !body.female)).toBe(true);
    expect(bodyTypes.some((body) => body.rise > 0)).toBe(true);
    expect(bodyTypes.some((body) => body.rise < 0)).toBe(true);
    expect(bodyTypes.some((body) => body.wide)).toBe(true);
  });

  it('todos apoyan los pies en el mismo lugar y entran en el frame', () => {
    bodyTypes.forEach((body) => {
      const { top, bottom } = rows(drawPersonStrip('derecha', 'melee', palette, body));
      expect(bottom).toBe(personFootY + 1);
      expect(top).toBeGreaterThanOrEqual(0);
    });
  });

  it('los altos son más altos que los bajitos', () => {
    const tall = rows(drawPersonStrip('peronismo', 'melee', palette, bodyTypes.find((body) => body.rise === 2)!));
    const short = rows(drawPersonStrip('peronismo', 'melee', palette, bodyTypes.find((body) => body.rise === -2)!));
    expect(tall.top).toBeLessThan(short.top);
  });
});

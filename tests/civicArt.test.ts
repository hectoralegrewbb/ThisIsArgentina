import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { hexToNumber } from '../src/factions/types';
import type { CityBlock } from '../src/maps/types';
import { drawBlockArt } from '../src/world/pixel/cityArt';
import { drawMountStrip, mountFrame } from '../src/world/pixel/mountArt';
import type { PixelCanvas } from '../src/world/pixel/pixelCanvas';
import { unitFrameNames } from '../src/world/pixel/unitArt';

/** La regla pixel: cada píxel es opaco o vacío, nunca a medias. */
function onlySolidPixels(canvas: PixelCanvas): boolean {
  for (let i = 3; i < canvas.data.length; i += 4) if (canvas.data[i] !== 0 && canvas.data[i] !== 255) return false;
  return true;
}

const painted = (canvas: PixelCanvas): number => {
  let n = 0;
  for (let i = 3; i < canvas.data.length; i += 4) if (canvas.data[i]) n += 1;
  return n;
};

const civic: CityBlock[] = [
  { col: 0, row: 0, w: 4, d: 3, h: 44, style: 'tower' },
  { col: 0, row: 0, w: 3, d: 2, h: 20, style: 'bank' },
  { col: 0, row: 0, w: 3, d: 3, h: 22, style: 'church' },
  { col: 0, row: 0, w: 2, d: 2, h: 24, style: 'church' },
  { col: 0, row: 0, w: 3, d: 3, h: 18, style: 'wall' },
  { col: 0, row: 0, w: 11, d: 1, h: 20, style: 'wall' },
  { col: 0, row: 0, w: 1, d: 9, h: 10, style: 'wall' },
  { col: 0, row: 0, w: 3, d: 1, h: 8, style: 'wall' },
  { col: 0, row: 0, w: 1, d: 1, h: 18, style: 'wall' },
];

describe('manzanas cívicas en pixel art', () => {
  it('torres, bancos, templos, galpones y muros se dibujan con píxeles enteros y opacos', () => {
    civic.forEach((block, i) => {
      const { canvas } = drawBlockArt(block, 10 + i);
      expect(canvas.width, block.style).toBe((block.w + block.d) * 16 + 4);
      expect(onlySolidPixels(canvas), `${block.style} ${block.w}x${block.d}`).toBe(true);
      expect(painted(canvas), block.style).toBeGreaterThan(200);
    });
  });

  it('la misma semilla da la misma manzana', () => {
    civic.forEach((block) => {
      expect(Array.from(drawBlockArt(block, 3).canvas.data)).toEqual(Array.from(drawBlockArt(block, 3).canvas.data));
    });
  });
});

describe('La Montada', () => {
  it('tiene su propio caballo: un cuadro por pose y nada a medio pintar', () => {
    const f = factions.derecha;
    const strip = drawMountStrip('derecha', { primary: hexToNumber(f.palette.primary), secondary: hexToNumber(f.palette.secondary), accent: hexToNumber(f.palette.accent) });
    expect(strip.width).toBe(mountFrame.width * unitFrameNames.length);
    expect(strip.height).toBe(mountFrame.height);
    expect(onlySolidPixels(strip)).toBe(true);
    expect(painted(strip) / unitFrameNames.length).toBeGreaterThan(250);
  });
});

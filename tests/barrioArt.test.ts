import { describe, expect, it } from 'vitest';
import type { CityBlock } from '../src/maps/types';
import { drawBlockArt } from '../src/world/pixel/cityArt';

const blocks: CityBlock[] = [
  { col: 0, row: 0, w: 3, d: 2, h: 18, style: 'colonial' },
  { col: 0, row: 0, w: 4, d: 6, h: 22, style: 'colonial' },
  { col: 0, row: 0, w: 4, d: 4, h: 30, style: 'office' },
];

describe('manzanas porteñas', () => {
  it('cada lote se dibuja dentro de la huella de la manzana y en píxeles opacos', () => {
    blocks.forEach((block, i) => {
      const { canvas, anchor } = drawBlockArt(block, 40 + i);
      // Ancho de la huella isométrica (16 px por media celda) más el margen de 2.
      expect(canvas.width).toBe((block.w + block.d) * 16 + 4);
      expect(anchor.y).toBeLessThan(canvas.height);
      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          const alpha = canvas.alphaAt(x, y);
          expect(alpha === 0 || alpha === 255).toBe(true);
        }
      }
    });
  });

  it('la misma semilla da la misma manzana (el mapa no cambia entre partidas)', () => {
    const a = drawBlockArt(blocks[0], 7).canvas.data;
    const b = drawBlockArt(blocks[0], 7).canvas.data;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});

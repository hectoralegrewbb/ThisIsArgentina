import { describe, expect, it } from 'vitest';
import { drawPlant, plantKey, plantSpecies, speciesAt, speciesCut } from '../src/world/pixel/plantArt';

const all = [...plantSpecies.tree!, ...plantSpecies.plant!];

describe('flora de acá', () => {
  it('cada especie tiene tronco o maceta debajo del corte y copa arriba (para que el viento la meza)', () => {
    all.forEach((species) => {
      const { canvas, anchor } = drawPlant(species);
      const rowHasInk = (y: number): boolean => Array.from({ length: canvas.width }, (_v, x) => canvas.alphaAt(x, y)).some((a) => a === 255);
      expect(rowHasInk(anchor.y - species.cut + 1), `${species.id} abajo`).toBe(true);
      expect(rowHasInk(anchor.y - species.cut - 3), `${species.id} arriba`).toBe(true);
    });
  });

  it('la especie de cada casilla es fija y un mapa mezcla varias', () => {
    expect(speciesAt('tree', 3, 4, 9)).toBe(speciesAt('tree', 3, 4, 9));
    const ids = new Set(Array.from({ length: 12 }, (_v, i) => speciesAt('tree', i, i * 2, 5)?.id));
    expect(ids.size).toBeGreaterThan(3);
    expect(speciesAt('bench', 1, 1, 1)).toBeNull();
  });

  it('el viento encuentra el corte de cada especie por su textura', () => {
    expect(speciesCut(plantKey('tree', 'jacaranda'))).toBe(plantSpecies.tree!.find((s) => s.id === 'jacaranda')!.cut);
    expect(speciesCut('prop:bench')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { mapArtId } from '../src/maps/artId';
import { allMaps, getMatchMap, storyMaps } from '../src/maps';
import { rotateRect } from '../src/world/viewRotation';

const everyMap = () => [...allMaps, ...storyMaps, ...allMaps.map((map) => getMatchMap(map.id, 'freeForAll'))];

describe('arte de los mapas al girar', () => {
  it('el mano a mano y el de varios bandos no comparten suelo ni manzanas en la caché', () => {
    allMaps.forEach((map) => {
      const crowded = getMatchMap(map.id, 'freeForAll');
      expect(crowded.cols).toBeGreaterThan(map.cols);
      expect(mapArtId(crowded)).not.toBe(mapArtId(map));
    });
  });

  it('cada arte de mapa tiene su propio nombre', () => {
    const ids = everyMap().map(mapArtId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('todos los mapas son cuadrados: el giro los deja sobre su propio piso', () => {
    everyMap().forEach((map) => expect(map.cols).toBe(map.rows));
  });

  it('manzanas y props quedan dentro del mapa en los cuatro giros', () => {
    everyMap().forEach((map) => {
      const things = [...map.blocks, ...map.decorativeProps.map((p) => ({ ...p, w: 1, d: 1 })), ...map.coverTiles.map((p) => ({ ...p, w: 1, d: 1 }))];
      [0, 1, 2, 3].forEach((q) =>
        things.forEach((thing) => {
          const r = rotateRect(thing, q, map.cols);
          expect(r.col).toBeGreaterThanOrEqual(0);
          expect(r.row).toBeGreaterThanOrEqual(0);
          expect(r.col + r.w).toBeLessThanOrEqual(map.cols);
          expect(r.row + r.d).toBeLessThanOrEqual(map.rows);
        }),
      );
    });
  });
});

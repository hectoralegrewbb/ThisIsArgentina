import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * Monumento a la Bandera (Rosario): la torre sobre su explanada, el Parque a la Bandera
 * alrededor, la Plaza 25 de Mayo arriba y el Paraná que corta el paso abajo.
 */
export const monumentoBandera: MapDef = {
  id: 'monumentoBandera',
  name: 'Monumento a la Bandera',
  blurb: 'Parque, explanada y el Paraná de fondo. Ojo con la costanera.',
  cols: 24,
  rows: 24,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 9, row: 13 },
    { col: 13, row: 19 },
  ]),
  coverTiles: mirrorPoints([
    { col: 8, row: 16 },
    { col: 7, row: 11 },
    { col: 17, row: 17 },
    { col: 11, row: 18 },
  ]),
  objectiveTile: { col: 13, row: 13 },
  objective: { art: 'monumentoBandera', name: 'el Monumento' },
  strategicPoints: [
    { col: 5, row: 5, name: 'Plaza 25 de Mayo' },
    { col: 18, row: 18, name: 'Costanera' },
    { col: 8, row: 15, name: 'Pasaje Juramento' },
    { col: 15, row: 8, name: 'Parque a la Bandera' },
  ],
  decorativeProps: [
    ...props('fountain', [[3, 3]]),
    ...props('flagpole', [[10, 10]]),
    ...mirrorPoints([
      ...props('tree', [[1, 10], [3, 12], [6, 13], [2, 16], [11, 21], [9, 19], [13, 17], [16, 20], [0, 6]]),
      ...props('lamp', [[6, 3], [10, 15]]),
      ...props('bench', [[7, 4], [9, 16]]),
      ...props('flagpole', [[11, 9]]),
      ...props('statue', [[16, 11]]),
    ]),
  ],
  ground: {
    base: 'grass',
    zones: mirrorZones([
      // Plaza 25 de Mayo.
      { kind: 'stone', shape: 'rect', col: 0, row: 0, w: 8, d: 8 },
      { kind: 'path', shape: 'circle', col: 3.5, row: 3.5, r: 2.2 },
      // Explanada del Monumento y el Pasaje Juramento que baja desde la plaza.
      { kind: 'stone', shape: 'rect', col: 9, row: 9, w: 9, d: 9 },
      { kind: 'brick', shape: 'rect', col: 8, row: 8, w: 2, d: 2 },
      { kind: 'brick', shape: 'rect', col: 7, row: 7, w: 1, d: 1 },
      { kind: 'path', shape: 'rect', col: 2, row: 14, w: 7, d: 1 },
      // Costanera y el río.
      { kind: 'lane', shape: 'rect', col: 9, row: 19, w: 15, d: 2 },
      { kind: 'water', shape: 'rect', col: 12, row: 22, w: 12, d: 2 },
      { kind: 'water', shape: 'rect', col: 21, row: 21, w: 3, d: 3 },
      { kind: 'path', shape: 'rect', col: 9, row: 21, w: 3, d: 1 },
    ]),
  },
  blocks: [
    { col: 0, row: 0, w: 2, d: 2, h: 24, style: 'church' },
    ...mirrorBlocks([
      { col: 0, row: 8, w: 2, d: 3, h: 22, style: 'colonial' },
      { col: 6, row: 22, w: 3, d: 2, h: 20, style: 'office' },
    ]),
  ],
  seed: 1957,
};

import { props } from '../ground';
import type { MapDef } from '../types';

/**
 * Ruta en la pampa (solo modo historia, capítulo del campo): la ruta nacional baja derecho de
 * norte a sur y cruza el arroyo por un puente; el camino de tierra une la chacra con el pueblo
 * y se embarra cuando llueve. No va en espejo: es un lugar, no un mapa de dos bandos.
 */
export const rutaPampa: MapDef = {
  id: 'rutaPampa',
  name: 'Ruta en la pampa',
  blurb: 'Una ruta, un arroyo, un pueblo chico y mucho campo.',
  cols: 24,
  rows: 24,
  spawnPoints: [{ col: 3, row: 19 }],
  chokePoints: [{ col: 11, row: 15 }],
  coverTiles: [
    { col: 8, row: 11 },
    { col: 15, row: 22 },
  ],
  objectiveTile: { col: 20, row: 8 },
  objective: { art: 'cartel', name: 'el cartel del pueblo' },
  strategicPoints: [
    { col: 12, row: 2, name: 'Peaje' },
    { col: 12, row: 5, name: 'Puente' },
    { col: 11, row: 15, name: 'Cruce' },
    { col: 12, row: 21, name: 'Ruta sur' },
    { col: 3, row: 19, name: 'Chacra' },
    { col: 20, row: 11, name: 'Pueblo' },
    { col: 15, row: 19, name: 'Parador' },
    { col: 6, row: 15, name: 'Tranquera' },
  ],
  decorativeProps: [
    ...props('tree', [[1, 14], [3, 13], [5, 14], [7, 13], [16, 13], [2, 6], [6, 6], [17, 6], [21, 4], [4, 1], [19, 1]]),
    ...props('fardo', [[5, 21], [6, 19], [4, 22], [7, 22], [16, 21], [18, 22], [20, 20], [8, 20], [21, 18]]),
    ...props('silo', [[0, 18], [1, 16]]),
    ...props('kiosk', [[9, 2], [16, 19]]),
    ...props('lamp', [[9, 8], [14, 11], [9, 18], [14, 23], [14, 3]]),
    ...props('bench', [[19, 13]]),
    ...props('taxi', [[22, 15]]),
  ],
  ground: {
    base: 'grass',
    zones: [
      // El patio de la chacra, el camino de tierra y el arroyo que cruza todo el campo.
      { kind: 'dirt', shape: 'circle', col: 3, row: 19, r: 2.2 },
      { kind: 'dirt', shape: 'rect', col: 0, row: 15, w: 24, d: 2 },
      { kind: 'water', shape: 'rect', col: 0, row: 5, w: 24, d: 1 },
      // La ruta nacional con sus dos manos; pasa el arroyo por el puente.
      { kind: 'asphalt', shape: 'rect', col: 10, row: 0, w: 4, d: 24 },
      { kind: 'lane', shape: 'rect', col: 11, row: 0, w: 2, d: 24 },
      // La plaza del pueblo y sus veredas.
      { kind: 'stone', shape: 'rect', col: 17, row: 9, w: 7, d: 5 },
      { kind: 'brick', shape: 'circle', col: 20, row: 11, r: 1.5 },
    ],
  },
  blocks: [
    { col: 17, row: 7, w: 2, d: 2, h: 30, style: 'church' },
    { col: 22, row: 7, w: 2, d: 3, h: 16, style: 'colonial' },
    { col: 22, row: 12, w: 2, d: 2, h: 16, style: 'colonial' },
    { col: 17, row: 12, w: 2, d: 2, h: 14, style: 'colonial' },
    { col: 0, row: 21, w: 3, d: 3, h: 16, style: 'wall' },
  ],
  seed: 2008,
};

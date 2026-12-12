import { props } from '../ground';
import type { MapDef } from '../types';

/**
 * Puente Pueyrredón (solo modo historia): el Riachuelo cruza el mapa y el único paso a la
 * Capital es la avenida sobre el puente. Abajo, Avellaneda con sus galpones; arriba, la ciudad.
 * No va en espejo: no es un mapa de dos bandos, es un camino.
 */
export const puentePueyrredon: MapDef = {
  id: 'puentePueyrredon',
  name: 'Puente Pueyrredón',
  blurb: 'El Riachuelo, un solo puente y la Capital del otro lado.',
  cols: 24,
  rows: 24,
  spawnPoints: [{ col: 19, row: 20 }],
  chokePoints: [{ col: 12, row: 12 }],
  coverTiles: [
    { col: 16, row: 18 },
    { col: 7, row: 9 },
  ],
  objectiveTile: { col: 4, row: 9 },
  objective: { art: 'cartel', name: 'el cartel de la Capital' },
  strategicPoints: [
    { col: 7, row: 22, name: 'Galpones' },
    { col: 22, row: 8, name: 'Estación' },
    { col: 15, row: 22, name: 'Mercado' },
    { col: 11, row: 11, name: 'Cabecera' },
    { col: 6, row: 6, name: 'Capital' },
  ],
  decorativeProps: [
    ...props('lamp', [[10, 15], [15, 10], [9, 8], [14, 17], [17, 14]]),
    ...props('tree', [[3, 3], [9, 2], [2, 13], [21, 18], [18, 22], [5, 19]]),
    ...props('kiosk', [[18, 17]]),
    ...props('bench', [[8, 5], [20, 21]]),
    ...props('taxi', [[4, 2]]),
    ...props('bus', [[21, 13]]),
  ],
  ground: {
    base: 'path',
    zones: [
      // Las barrancas a los dos lados del río, el Riachuelo y la avenida que lo cruza por el puente.
      { kind: 'grass', shape: 'band', axis: 'anti', offset: 25, width: 8 },
      { kind: 'water', shape: 'band', axis: 'anti', offset: 25, width: 3 },
      { kind: 'stone', shape: 'band', axis: 'main', offset: 0, width: 5 },
      { kind: 'lane', shape: 'band', axis: 'main', offset: 0, width: 3 },
      // Calles de los dos barrios.
      { kind: 'asphalt', shape: 'rect', col: 0, row: 4, w: 9, d: 1 },
      { kind: 'asphalt', shape: 'rect', col: 15, row: 19, w: 9, d: 1 },
      { kind: 'asphalt', shape: 'rect', col: 19, row: 13, w: 1, d: 6 },
      { kind: 'brick', shape: 'circle', col: 7.5, row: 22, r: 1.6 },
    ],
  },
  blocks: [
    { col: 0, row: 0, w: 3, d: 2, h: 34, style: 'tower' },
    { col: 12, row: 0, w: 4, d: 3, h: 26, style: 'office' },
    { col: 0, row: 14, w: 2, d: 4, h: 22, style: 'colonial' },
    { col: 21, row: 0, w: 3, d: 3, h: 18, style: 'wall' },
    { col: 21, row: 21, w: 3, d: 3, h: 16, style: 'wall' },
    { col: 10, row: 21, w: 3, d: 3, h: 14, style: 'wall' },
    { col: 21, row: 10, w: 3, d: 2, h: 14, style: 'wall' },
  ],
  seed: 2001,
};

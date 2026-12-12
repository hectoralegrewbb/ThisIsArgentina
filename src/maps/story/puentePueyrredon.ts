import { props } from '../ground';
import type { MapDef } from '../types';

/**
 * Puente Pueyrredón (solo modo historia): el Riachuelo cruza el mapa y el único paso a la
 * Capital es la avenida sobre el puente. Abajo, Avellaneda: un barrio grande con galpones,
 * estación, mercado, club y hospital; arriba, la avenida que sube hasta el cartel de la Capital.
 * Es el mapa más largo del capítulo (GDD §7.2.1, regla 3). No va en espejo: es un camino.
 */
export const puentePueyrredon: MapDef = {
  id: 'puentePueyrredon',
  name: 'Puente Pueyrredón',
  blurb: 'Un barrio entero, el Riachuelo, un solo puente y la Capital del otro lado.',
  cols: 32,
  rows: 32,
  spawnPoints: [{ col: 27, row: 28 }],
  chokePoints: [{ col: 15, row: 15 }],
  coverTiles: [
    { col: 24, row: 25 },
    { col: 10, row: 8 },
  ],
  objectiveTile: { col: 3, row: 4 },
  objective: { art: 'cartel', name: 'el cartel de la Capital' },
  strategicPoints: [
    { col: 27, row: 28, name: 'Barrio' },
    { col: 6, row: 30, name: 'Galpones' },
    { col: 29, row: 9, name: 'Estación' },
    { col: 18, row: 29, name: 'Mercado' },
    { col: 29, row: 19, name: 'Club' },
    { col: 22, row: 20, name: 'Hospital' },
    { col: 18, row: 18, name: 'Cabecera' },
    { col: 9, row: 9, name: 'Avenida' },
    { col: 5, row: 12, name: 'Parrilla' },
    { col: 5, row: 5, name: 'Capital' },
  ],
  decorativeProps: [
    ...props('lamp', [[14, 18], [18, 14], [11, 8], [8, 11], [21, 24], [24, 21], [26, 14], [13, 27]]),
    ...props('tree', [[3, 3], [12, 2], [2, 16], [30, 24], [23, 30], [4, 26], [10, 31], [31, 13], [16, 3], [3, 21]]),
    ...props('kiosk', [[19, 27]]),
    ...props('bench', [[8, 4], [26, 30], [30, 17]]),
    ...props('taxi', [[4, 2], [25, 11]]),
    ...props('bus', [[28, 12]]),
    ...props('flagpole', [[28, 21]]),
  ],
  ground: {
    base: 'path',
    zones: [
      // Las barrancas a los dos lados del río, el Riachuelo y la avenida que lo cruza por el puente.
      { kind: 'grass', shape: 'band', axis: 'anti', offset: 30, width: 8 },
      { kind: 'water', shape: 'band', axis: 'anti', offset: 30, width: 3 },
      { kind: 'stone', shape: 'band', axis: 'main', offset: 0, width: 5 },
      { kind: 'lane', shape: 'band', axis: 'main', offset: 0, width: 3 },
      // Calles del barrio de Avellaneda.
      { kind: 'asphalt', shape: 'rect', col: 19, row: 26, w: 13, d: 1 },
      { kind: 'asphalt', shape: 'rect', col: 26, row: 8, w: 1, d: 24 },
      { kind: 'asphalt', shape: 'rect', col: 4, row: 32 - 3, w: 15, d: 1 },
      { kind: 'asphalt', shape: 'rect', col: 20, row: 15, w: 12, d: 1 },
      { kind: 'brick', shape: 'circle', col: 6, row: 30, r: 1.8 },
      { kind: 'grass', shape: 'circle', col: 29, row: 19, r: 2 },
      { kind: 'stone', shape: 'circle', col: 22, row: 20, r: 1.6 },
      // Del lado de la Capital: la avenida y la vereda de la parrilla.
      { kind: 'asphalt', shape: 'rect', col: 0, row: 4, w: 12, d: 1 },
      { kind: 'brick', shape: 'circle', col: 5, row: 12, r: 1.4 },
    ],
  },
  blocks: [
    // Capital.
    { col: 0, row: 0, w: 3, d: 2, h: 34, style: 'tower' },
    { col: 13, row: 0, w: 4, d: 3, h: 26, style: 'office' },
    { col: 0, row: 14, w: 2, d: 4, h: 22, style: 'colonial' },
    { col: 7, row: 14, w: 3, d: 2, h: 18, style: 'colonial' },
    // Avellaneda: galpones, manzanas y paredones que arman las calles del barrio.
    { col: 29, row: 0, w: 3, d: 3, h: 18, style: 'wall' },
    { col: 29, row: 29, w: 3, d: 3, h: 16, style: 'wall' },
    { col: 10, row: 28, w: 4, d: 4, h: 16, style: 'wall' },
    { col: 2, row: 27, w: 3, d: 2, h: 14, style: 'wall' },
    { col: 22, row: 28, w: 3, d: 3, h: 16, style: 'colonial' },
    { col: 22, row: 10, w: 3, d: 3, h: 18, style: 'colonial' },
    { col: 28, row: 3, w: 3, d: 2, h: 14, style: 'wall' },
    { col: 15, row: 23, w: 3, d: 2, h: 16, style: 'colonial' },
    { col: 27, row: 23, w: 2, d: 2, h: 14, style: 'colonial' },
  ],
  seed: 2001,
};

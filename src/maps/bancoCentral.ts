import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * Banco Central (bonus): manzanas apretadas del microcentro, la calle Reconquista dando la vuelta,
 * la basílica en la punta y la bóveda en un patio con árboles.
 */
export const bancoCentral: MapDef = {
  id: 'bancoCentral',
  name: 'Banco Central',
  blurb: 'Mapa bonus: microcentro, lingotes y la bóveda en el patio.',
  cols: 24,
  rows: 24,
  bonus: true,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 6, row: 12 },
    { col: 12, row: 18 },
  ]),
  coverTiles: mirrorPoints([
    { col: 9, row: 15 },
    { col: 3, row: 14 },
    { col: 15, row: 15 },
  ]),
  objectiveTile: { col: 12, row: 12 },
  objective: { art: 'boveda', name: 'la Bóveda' },
  strategicPoints: [
    { col: 6, row: 15, name: 'Reconquista' },
    { col: 15, row: 6, name: 'San Martín' },
    { col: 5, row: 5, name: 'Basílica' },
    { col: 18, row: 18, name: 'Casa de Moneda' },
  ],
  decorativeProps: [
    ...props('gold', [[14, 14], [10, 10]]),
    ...mirrorPoints([
      ...props('tree', [[8, 9], [8, 12], [9, 16], [13, 16]]),
      ...props('lamp', [[8, 15], [16, 11]]),
      ...props('taxi', [[5, 9], [18, 14]]),
      ...props('kiosk', [[4, 16]]),
      ...props('gold', [[11, 15]]),
      ...props('bench', [[10, 14]]),
    ]),
  ],
  ground: {
    base: 'path',
    zones: mirrorZones([
      // Reconquista y San Martín dan la vuelta a la manzana del Banco.
      { kind: 'lane', shape: 'rect', col: 5, row: 5, w: 14, d: 2 },
      { kind: 'lane', shape: 'rect', col: 5, row: 17, w: 14, d: 2 },
      // Patio de la bóveda.
      { kind: 'marble', shape: 'rect', col: 7, row: 7, w: 10, d: 10 },
      { kind: 'grass', shape: 'rect', col: 7, row: 12, w: 2, d: 5 },
      { kind: 'carpet', shape: 'rect', col: 12, row: 14, w: 1, d: 3 },
    ]),
  },
  blocks: [
    { col: 1, row: 1, w: 3, d: 3, h: 20, style: 'church' },
    { col: 20, row: 20, w: 3, d: 3, h: 24, style: 'bank' },
    ...mirrorBlocks([
      { col: 0, row: 7, w: 4, d: 3, h: 26, style: 'bank' },
      { col: 8, row: 20, w: 3, d: 3, h: 22, style: 'office' },
      { col: 12, row: 20, w: 4, d: 3, h: 28, style: 'tower' },
    ]),
  ],
  seed: 1935,
};

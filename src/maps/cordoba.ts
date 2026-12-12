import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * Córdoba capital: el Cabildo frente a la Plaza San Martín, la rotonda que la rodea,
 * dos plazas redondas y La Cañada con sus puentes del lado de abajo.
 */
export const cordoba: MapDef = {
  id: 'cordoba',
  name: 'Córdoba Capital',
  blurb: 'Cabildo, rotonda y La Cañada: se cruza por los puentes.',
  cols: 24,
  rows: 24,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 14, row: 20 },
    { col: 22, row: 20 },
  ]),
  coverTiles: mirrorPoints([
    { col: 9, row: 16 },
    { col: 4, row: 12 },
    { col: 12, row: 18 },
  ]),
  objectiveTile: { col: 9, row: 9 },
  objective: { art: 'cabildo', name: 'el Cabildo' },
  strategicPoints: [
    { col: 5, row: 15, name: 'Plaza Vélez Sarsfield' },
    { col: 15, row: 5, name: 'Plaza España' },
    { col: 22, row: 22, name: 'La Cañada' },
    { col: 3, row: 3, name: 'Paseo Sobremonte' },
  ],
  decorativeProps: [
    ...props('statue', [[14, 14]]),
    ...mirrorPoints([
      ...props('tree', [[12, 15], [15, 16], [13, 17], [1, 4], [0, 1], [11, 19], [16, 19], [12, 21], [17, 21], [21, 23]]),
      ...props('palm', [[16, 13]]),
      ...props('fountain', [[5, 16]]),
      ...props('lamp', [[11, 12], [7, 11], [19, 21]]),
      ...props('bench', [[6, 17]]),
      ...props('taxi', [[8, 18]]),
      ...props('kiosk', [[8, 13]]),
    ]),
  ],
  ground: {
    base: 'stone',
    zones: mirrorZones([
      // Paseo Sobremonte arriba.
      { kind: 'grass', shape: 'rect', col: 0, row: 0, w: 6, d: 6 },
      // La rotonda alrededor de la Plaza San Martín.
      { kind: 'asphalt', shape: 'circle', col: 14.5, row: 14.5, r: 5.2 },
      { kind: 'grass', shape: 'circle', col: 14.5, row: 14.5, r: 3.6 },
      { kind: 'path', shape: 'ring', col: 14.5, row: 14.5, r: 2.2, width: 0.9 },
      // Calles que llegan a la rotonda.
      { kind: 'lane', shape: 'rect', col: 0, row: 13, w: 10, d: 2 },
      // Explanada del Cabildo, de ladrillo.
      { kind: 'brick', shape: 'rect', col: 6, row: 6, w: 6, d: 6 },
      // Dos plazas redondas.
      { kind: 'grass', shape: 'circle', col: 5.5, row: 16.5, r: 2.4 },
      // La Cañada con sus puentes.
      { kind: 'water', shape: 'rect', col: 10, row: 20, w: 4, d: 1 },
      { kind: 'water', shape: 'rect', col: 15, row: 20, w: 3, d: 1 },
      { kind: 'water', shape: 'rect', col: 19, row: 20, w: 3, d: 1 },
      { kind: 'water', shape: 'rect', col: 23, row: 20, w: 1, d: 1 },
    ]),
  },
  blocks: [
    ...mirrorBlocks([
      { col: 3, row: 7, w: 2, d: 3, h: 22, style: 'church' },
      { col: 0, row: 10, w: 2, d: 3, h: 26, style: 'office' },
    ]),
  ],
  seed: 1573,
};

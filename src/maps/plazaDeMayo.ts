import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * Plaza de Mayo: avenidas que la rodean, la Casa Rosada en la punta de arriba, la Pirámide al centro
 * y el Cabildo abajo. Cada bando entra por una esquina.
 */
export const plazaDeMayo: MapDef = {
  id: 'plazaDeMayo',
  name: 'Plaza de Mayo',
  blurb: 'La plaza de siempre: palmeras, Pirámide y la Rosada esperando dueño.',
  cols: 24,
  rows: 24,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 7, row: 14 },
    { col: 14, row: 19 },
  ]),
  coverTiles: mirrorPoints([
    { col: 9, row: 15 },
    { col: 12, row: 17 },
    { col: 4, row: 12 },
    { col: 16, row: 17 },
  ]),
  objectiveTile: { col: 10, row: 10 },
  objective: { art: 'casaRosada', name: 'la Casa Rosada' },
  strategicPoints: [
    { col: 3, row: 10, name: 'Catedral' },
    { col: 10, row: 3, name: 'Banco Nación' },
    { col: 19, row: 19, name: 'Cabildo' },
    { col: 2, row: 2, name: 'Parque Colón' },
  ],
  decorativeProps: [
    ...props('piramide', [[14, 14]]),
    ...props('statue', [[12, 12]]),
    ...mirrorPoints([
      ...props('palm', [[9, 14], [10, 16], [12, 15], [15, 16], [8, 12]]),
      ...props('tree', [[0, 4], [1, 1], [4, 0], [0, 0]]),
      ...props('lamp', [[13, 16], [8, 9], [17, 15]]),
      ...props('bench', [[11, 14]]),
      ...props('flagpole', [[8, 10]]),
      ...props('kiosk', [[5, 15]]),
    ]),
    ...props('bombo', [[7, 21]]),
  ],
  ground: {
    base: 'stone',
    zones: mirrorZones([
      // Parque Colón en la punta de arriba, detrás de la Rosada.
      { kind: 'grass', shape: 'rect', col: 0, row: 0, w: 6, d: 6 },
      // Avenidas que rodean la plaza (Rivadavia, Yrigoyen, Paseo Colón y Bolívar).
      { kind: 'lane', shape: 'rect', col: 6, row: 6, w: 14, d: 2 },
      { kind: 'lane', shape: 'rect', col: 6, row: 18, w: 14, d: 2 },
      // La plaza: paseo claro, canteros con palmeras y la ronda de la Pirámide.
      { kind: 'path', shape: 'rect', col: 8, row: 8, w: 10, d: 10 },
      { kind: 'grass', shape: 'rect', col: 8, row: 13, w: 3, d: 4 },
      { kind: 'stone', shape: 'ring', col: 14.5, row: 14.5, r: 2, width: 0.8 },
      // Recova de ladrillo frente al Cabildo.
      { kind: 'brick', shape: 'rect', col: 20, row: 20, w: 4, d: 4 },
    ]),
  },
  blocks: [
    { col: 0, row: 9, w: 2, d: 3, h: 20, style: 'church' },
    { col: 9, row: 0, w: 3, d: 2, h: 20, style: 'bank' },
    { col: 21, row: 21, w: 2, d: 2, h: 18, style: 'colonial' },
    ...mirrorBlocks([
      { col: 11, row: 22, w: 3, d: 2, h: 24, style: 'office' },
      { col: 15, row: 22, w: 2, d: 2, h: 30, style: 'office' },
    ]),
  ],
  seed: 1810,
};

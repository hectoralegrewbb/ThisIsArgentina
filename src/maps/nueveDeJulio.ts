import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * 9 de Julio: la avenida más ancha del mundo cruza Corrientes y en el medio está el Obelisco.
 * Los bandos esperan en las veredas y las manzanas encajonan el resto.
 */
export const nueveDeJulio: MapDef = {
  id: 'nueveDeJulio',
  name: '9 de Julio',
  blurb: 'Carriles, Metrobús y el Obelisco en el cruce con Corrientes.',
  cols: 24,
  rows: 24,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 9, row: 12 },
    { col: 15, row: 12 },
  ]),
  coverTiles: mirrorPoints([
    { col: 7, row: 15 },
    { col: 16, row: 18 },
    { col: 4, row: 8 },
  ]),
  objectiveTile: { col: 12, row: 12 },
  objective: { art: 'obelisco', name: 'el Obelisco' },
  strategicPoints: [
    { col: 4, row: 4, name: 'Teatro Colón' },
    { col: 19, row: 19, name: 'Constitución' },
    { col: 7, row: 17, name: 'Corrientes' },
    { col: 17, row: 7, name: 'Retiro' },
  ],
  decorativeProps: mirrorPoints([
    ...props('tree', [[2, 11], [5, 11], [18, 11], [21, 11], [8, 13]]),
    ...props('bus', [[3, 10], [19, 14]]),
    ...props('taxi', [[6, 14], [21, 10]]),
    ...props('lamp', [[9, 15], [15, 9], [6, 9], [17, 15]]),
    ...props('kiosk', [[5, 16]]),
    ...props('bench', [[8, 18]]),
    ...props('fountain', [[9, 8]]),
  ]),
  ground: {
    base: 'path',
    zones: mirrorZones([
      // La avenida: carriles a los costados, cantero con árboles y Metrobús en el medio.
      { kind: 'lane', shape: 'rect', col: 0, row: 10, w: 24, d: 5 },
      { kind: 'grass', shape: 'rect', col: 0, row: 11, w: 24, d: 1 },
      { kind: 'metrobus', shape: 'rect', col: 0, row: 12, w: 24, d: 1 },
      { kind: 'grass', shape: 'rect', col: 0, row: 13, w: 24, d: 1 },
      // Plaza de la República alrededor del Obelisco.
      { kind: 'stone', shape: 'circle', col: 12.5, row: 12.5, r: 3.2 },
      // Calles de las manzanas.
      { kind: 'asphalt', shape: 'rect', col: 3, row: 0, w: 1, d: 10 },
      { kind: 'asphalt', shape: 'rect', col: 18, row: 15, w: 1, d: 9 },
    ]),
  },
  blocks: [
    { col: 0, row: 0, w: 3, d: 3, h: 30, style: 'office' },
    { col: 5, row: 5, w: 3, d: 3, h: 22, style: 'church' },
    { col: 16, row: 16, w: 2, d: 2, h: 20, style: 'colonial' },
    { col: 20, row: 20, w: 3, d: 3, h: 24, style: 'office' },
    ...mirrorBlocks([
      { col: 4, row: 0, w: 4, d: 3, h: 44, style: 'tower' },
      { col: 19, row: 15, w: 4, d: 3, h: 22, style: 'office' },
    ]),
  ],
  seed: 1936,
};

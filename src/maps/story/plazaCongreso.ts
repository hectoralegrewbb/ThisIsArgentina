import { props } from '../ground';
import type { MapDef } from '../types';

/**
 * Plaza del Congreso (solo modo historia, capítulo 4): la columna baja por la Avenida de Mayo
 * desde la confitería y cruza la plaza, con el monumento en el medio, hasta la escalinata del
 * Congreso. Rivadavia e Yrigoyen la cierran por los costados. No va en espejo: es un camino.
 */
export const plazaCongreso: MapDef = {
  id: 'plazaCongreso',
  name: 'Plaza del Congreso',
  blurb: 'La Avenida de Mayo, la plaza con su monumento y la escalinata del Congreso al fondo.',
  cols: 32,
  rows: 32,
  spawnPoints: [{ col: 27, row: 28 }],
  chokePoints: [{ col: 16, row: 16 }],
  coverTiles: [
    { col: 21, row: 21 },
    { col: 11, row: 11 },
  ],
  objectiveTile: { col: 3, row: 3 },
  objective: { art: 'congreso', name: 'el Congreso' },
  strategicPoints: [
    { col: 27, row: 28, name: 'Avenida de Mayo' },
    { col: 22, row: 27, name: 'Confitería' },
    { col: 29, row: 21, name: 'Sanatorio' },
    { col: 26, row: 14, name: 'Yrigoyen' },
    { col: 13, row: 27, name: 'Rivadavia' },
    { col: 21, row: 20, name: 'Esquina' },
    { col: 18, row: 15, name: 'Monumento' },
    { col: 14, row: 19, name: 'Fuente' },
    { col: 10, row: 10, name: 'Plaza' },
    { col: 7, row: 6, name: 'Escalinata' },
  ],
  decorativeProps: [
    ...props('monument', [[16, 16]]),
    ...props('fountain', [[12, 21]]),
    ...props('lamp', [[19, 23], [23, 19], [13, 14], [14, 13], [9, 12], [12, 9], [25, 25], [6, 9]]),
    ...props('tree', [[8, 15], [15, 8], [11, 17], [17, 11], [20, 9], [9, 20], [2, 12], [12, 2], [30, 30], [4, 26]]),
    ...props('bench', [[10, 14], [14, 10], [18, 20]]),
    ...props('kiosk', [[24, 26]]),
    ...props('taxi', [[28, 25], [6, 29]]),
    ...props('bus', [[27, 9]]),
    ...props('flagpole', [[6, 3], [3, 6]]),
  ],
  ground: {
    base: 'path',
    zones: [
      // La plaza: césped con senderos y el gran círculo del monumento.
      { kind: 'grass', shape: 'rect', col: 5, row: 5, w: 18, d: 18 },
      { kind: 'stone', shape: 'band', axis: 'main', offset: 0, width: 3 },
      { kind: 'stone', shape: 'circle', col: 16, row: 16, r: 4.2 },
      { kind: 'brick', shape: 'ring', col: 16, row: 16, r: 4.6, width: 1 },
      { kind: 'stone', shape: 'circle', col: 12, row: 21, r: 2 },
      { kind: 'marble', shape: 'rect', col: 2, row: 2, w: 7, d: 7 },
      // Avenida de Mayo hasta la confitería, Rivadavia e Yrigoyen a los costados.
      { kind: 'asphalt', shape: 'rect', col: 23, row: 23, w: 9, d: 3 },
      { kind: 'lane', shape: 'rect', col: 23, row: 24, w: 9, d: 1 },
      { kind: 'asphalt', shape: 'rect', col: 0, row: 25, w: 23, d: 2 },
      { kind: 'asphalt', shape: 'rect', col: 25, row: 0, w: 2, d: 23 },
      { kind: 'brick', shape: 'circle', col: 22, row: 27, r: 1.4 },
      { kind: 'stone', shape: 'circle', col: 29, row: 21, r: 1.4 },
    ],
  },
  blocks: [
    // Edificios de la Avenida de Mayo y los costados de la plaza.
    { col: 28, row: 0, w: 4, d: 4, h: 30, style: 'office' },
    { col: 28, row: 5, w: 4, d: 3, h: 22, style: 'colonial' },
    { col: 0, row: 28, w: 4, d: 4, h: 30, style: 'office' },
    { col: 5, row: 28, w: 3, d: 4, h: 22, style: 'colonial' },
    { col: 16, row: 28, w: 4, d: 4, h: 24, style: 'colonial' },
    { col: 28, row: 16, w: 4, d: 3, h: 24, style: 'colonial' },
    { col: 0, row: 14, w: 2, d: 6, h: 20, style: 'tower' },
    { col: 14, row: 0, w: 6, d: 2, h: 20, style: 'tower' },
    { col: 9, row: 0, w: 3, d: 2, h: 16, style: 'church' },
  ],
  seed: 2017,
};

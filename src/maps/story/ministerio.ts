import { props } from '../ground';
import type { MapDef } from '../types';

/**
 * Ministerio (solo modo historia, capítulo 5): la fila de la vacuna da vuelta a la manzana por
 * la vereda de abajo; el jardín del ministerio tiene muros bajos para esconderse de los guardias;
 * adentro, pasillos de mármol y el despacho con la lista. El móvil de la tele espera en la otra
 * punta, cruzando la calle. No va en espejo: es un recorrido.
 */
export const ministerio: MapDef = {
  id: 'ministerio',
  name: 'El Ministerio',
  blurb: 'La fila de la vacuna, el jardín con guardias, los pasillos y el móvil de la tele.',
  cols: 32,
  rows: 32,
  spawnPoints: [{ col: 28, row: 28 }],
  chokePoints: [{ col: 13, row: 13 }],
  coverTiles: [
    { col: 19, row: 15 },
    { col: 15, row: 20 },
  ],
  objectiveTile: { col: 27, row: 4 },
  objective: { art: 'movilTele', name: 'el móvil de la tele' },
  strategicPoints: [
    { col: 28, row: 28, name: 'Esquina' },
    { col: 22, row: 27, name: 'La fila' },
    { col: 12, row: 27, name: 'Fin de la fila' },
    { col: 25, row: 20, name: 'Portón' },
    { col: 18, row: 18, name: 'Jardín' },
    { col: 21, row: 13, name: 'Fuente' },
    { col: 14, row: 13, name: 'Puerta' },
    { col: 9, row: 10, name: 'Pasillo' },
    { col: 4, row: 4, name: 'Despacho' },
    { col: 10, row: 3, name: 'Archivo' },
    { col: 3, row: 16, name: 'Salida de atrás' },
    { col: 22, row: 6, name: 'Vereda de enfrente' },
    { col: 27, row: 8, name: 'Móvil' },
  ],
  decorativeProps: [
    ...props('fountain', [[21, 15]]),
    ...props('tree', [[17, 23], [23, 17], [12, 18], [18, 12], [30, 23], [23, 30], [2, 22], [7, 28]]),
    ...props('lamp', [[25, 25], [20, 25], [15, 25], [25, 15], [26, 11], [21, 9]]),
    ...props('bench', [[19, 21], [24, 13]]),
    ...props('plant', [[12, 9], [7, 12], [6, 6], [11, 6]]),
    ...props('desk', [[4, 3], [9, 2], [3, 8]]),
    ...props('column', [[13, 11], [11, 13]]),
    ...props('flagpole', [[15, 11], [11, 15]]),
    ...props('taxi', [[30, 18], [18, 30]]),
  ],
  ground: {
    base: 'path',
    zones: [
      // La calle de abajo con la vereda de la fila, y la de enfrente hasta el móvil.
      { kind: 'asphalt', shape: 'rect', col: 0, row: 28, w: 32, d: 4 },
      { kind: 'lane', shape: 'rect', col: 0, row: 29, w: 32, d: 1 },
      { kind: 'stone', shape: 'rect', col: 6, row: 26, w: 26, d: 2 },
      { kind: 'asphalt', shape: 'rect', col: 28, row: 0, w: 4, d: 28 },
      { kind: 'asphalt', shape: 'rect', col: 17, row: 0, w: 11, d: 3 },
      // Jardín del ministerio con su fuente.
      { kind: 'grass', shape: 'rect', col: 14, row: 10, w: 13, d: 15 },
      { kind: 'stone', shape: 'circle', col: 21, row: 15, r: 2 },
      { kind: 'brick', shape: 'band', axis: 'main', offset: 0, width: 2 },
      // Adentro: mármol en los pasillos y parquet en el despacho y el archivo.
      { kind: 'marble', shape: 'rect', col: 1, row: 1, w: 13, d: 13 },
      { kind: 'parquet', shape: 'rect', col: 1, row: 1, w: 6, d: 6 },
      { kind: 'carpet', shape: 'rect', col: 6, row: 9, w: 8, d: 2 },
      { kind: 'parquet', shape: 'rect', col: 8, row: 1, w: 5, d: 4 },
    ],
  },
  blocks: [
    // Muros del ministerio: la puerta del frente queda en (14, 12-13); la salida de atrás en (3, 14).
    { col: 0, row: 14, w: 3, d: 1, h: 20, style: 'wall' },
    { col: 4, row: 14, w: 11, d: 1, h: 20, style: 'wall' },
    { col: 14, row: 0, w: 1, d: 12, h: 20, style: 'wall' },
    // Paredes de adentro: el despacho y el archivo con su puerta.
    { col: 7, row: 1, w: 1, d: 4, h: 18, style: 'wall' },
    { col: 1, row: 7, w: 4, d: 1, h: 18, style: 'wall' },
    { col: 6, row: 7, w: 1, d: 1, h: 18, style: 'wall' },
    { col: 8, row: 6, w: 5, d: 1, h: 18, style: 'wall' },
    // Muros bajos del jardín para esconderse de los guardias.
    { col: 17, row: 19, w: 3, d: 1, h: 8, style: 'wall' },
    { col: 22, row: 17, w: 1, d: 3, h: 8, style: 'wall' },
    { col: 16, row: 14, w: 1, d: 3, h: 8, style: 'wall' },
    { col: 19, row: 11, w: 3, d: 1, h: 8, style: 'wall' },
    // La reja del ministerio hacia la calle, con el portón en (25, 20).
    { col: 13, row: 25, w: 12, d: 1, h: 10, style: 'wall' },
    { col: 26, row: 10, w: 1, d: 9, h: 10, style: 'wall' },
    { col: 26, row: 21, w: 1, d: 5, h: 10, style: 'wall' },
    // Edificios de la otra cuadra.
    { col: 0, row: 17, w: 5, d: 8, h: 26, style: 'office' },
    { col: 6, row: 18, w: 4, d: 6, h: 22, style: 'colonial' },
    { col: 17, row: 4, w: 4, d: 4, h: 22, style: 'colonial' },
  ],
  seed: 2021,
};

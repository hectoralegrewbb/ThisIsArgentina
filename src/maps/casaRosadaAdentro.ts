import { mirrorBlocks, mirrorPoints, mirrorZones, props } from './ground';
import type { MapDef } from './types';

/**
 * Casa Rosada por dentro: galerías con alfombra roja que se cruzan en el despacho,
 * el Patio de las Palmeras arriba y el Patio de Honor abajo. Cada bando entra por un salón.
 */
export const casaRosadaAdentro: MapDef = {
  id: 'casaRosadaAdentro',
  name: 'Casa Rosada · Adentro',
  blurb: 'Galerías, salones y el sillón más disputado del país.',
  cols: 24,
  rows: 24,
  indoor: true,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: mirrorPoints([
    { col: 4, row: 9 },
    { col: 14, row: 18 },
  ]),
  coverTiles: mirrorPoints([
    { col: 8, row: 14 },
    { col: 10, row: 16 },
    { col: 16, row: 21 },
    { col: 2, row: 13 },
  ]),
  objectiveTile: { col: 12, row: 12 },
  objective: { art: 'sillon', name: 'el Sillón' },
  strategicPoints: [
    { col: 5, row: 5, name: 'Patio de las Palmeras' },
    { col: 19, row: 19, name: 'Patio de Honor' },
    { col: 7, row: 16, name: 'Salón de los Bustos' },
    { col: 16, row: 7, name: 'Salón Blanco' },
  ],
  decorativeProps: [
    ...props('fountain', [[3, 3]]),
    ...mirrorPoints([
      ...props('palm', [[1, 2], [2, 6], [6, 1], [1, 5]]),
      ...props('column', [[9, 10], [14, 10], [9, 13], [6, 10], [17, 10]]),
      ...props('plant', [[1, 10], [8, 21], [12, 8]]),
      ...props('desk', [[4, 15], [6, 21]]),
      ...props('flagpole', [[17, 18], [20, 16]]),
      ...props('lamp', [[3, 7]]),
      ...props('bench', [[5, 18]]),
    ]),
    ...props('statue', [[20, 20]]),
  ],
  ground: {
    base: 'marble',
    zones: mirrorZones([
      // Salones de parquet a cada lado.
      { kind: 'parquet', shape: 'rect', col: 0, row: 14, w: 10, d: 10 },
      // Patios.
      { kind: 'grass', shape: 'rect', col: 0, row: 0, w: 8, d: 8 },
      { kind: 'path', shape: 'rect', col: 2, row: 2, w: 3, d: 3 },
      { kind: 'stone', shape: 'rect', col: 16, row: 16, w: 8, d: 8 },
      // Galerías con alfombra roja que se cruzan en el despacho.
      { kind: 'carpet', shape: 'rect', col: 0, row: 11, w: 24, d: 2 },
      { kind: 'carpet', shape: 'rect', col: 10, row: 10, w: 5, d: 4 },
    ]),
  },
  blocks: mirrorBlocks([
    // Paredes de los salones, con puertas.
    { col: 0, row: 9, w: 3, d: 1, h: 22, style: 'wall' },
    { col: 5, row: 9, w: 4, d: 1, h: 22, style: 'wall' },
    { col: 15, row: 16, w: 1, d: 2, h: 22, style: 'wall' },
    { col: 15, row: 20, w: 1, d: 4, h: 22, style: 'wall' },
    { col: 0, row: 14, w: 2, d: 1, h: 22, style: 'wall' },
  ]),
  seed: 1898,
};

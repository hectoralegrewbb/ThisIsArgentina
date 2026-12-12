import type { MapDef } from './types';

/** Plaza de Mayo (M1): bases en esquinas opuestas, 4 puntos estratégicos y la Casa Rosada al centro. */
export const plazaDeMayo: MapDef = {
  id: 'plazaDeMayo',
  name: 'Plaza de Mayo',
  cols: 24,
  rows: 24,
  spawnPoints: [
    { col: 3, row: 20 },
    { col: 20, row: 3 },
  ],
  chokePoints: [
    { col: 12, row: 6 },
    { col: 12, row: 18 },
  ],
  coverTiles: [
    { col: 8, row: 10 },
    { col: 9, row: 10 },
    { col: 15, row: 13 },
    { col: 16, row: 13 },
    { col: 10, row: 15 },
    { col: 14, row: 8 },
  ],
  objectiveTile: { col: 12, row: 12 },
  strategicPoints: [
    { col: 6, row: 12, name: 'Cabildo' },
    { col: 18, row: 12, name: 'Catedral' },
    { col: 12, row: 4, name: 'Banco Nación' },
    { col: 12, row: 20, name: 'Avenida de Mayo' },
  ],
  decorativeProps: [
    { col: 11, row: 9, kind: 'monument' },
    { col: 5, row: 5, kind: 'tree' },
    { col: 6, row: 4, kind: 'tree' },
    { col: 18, row: 19, kind: 'tree' },
    { col: 19, row: 18, kind: 'tree' },
    { col: 4, row: 16, kind: 'lamp' },
    { col: 20, row: 8, kind: 'lamp' },
    { col: 8, row: 18, kind: 'bench' },
    { col: 16, row: 6, kind: 'bench' },
    { col: 7, row: 21, kind: 'bombo' },
    { col: 2, row: 2, kind: 'tree' },
    { col: 21, row: 21, kind: 'tree' },
  ],
  seed: 1810,
};

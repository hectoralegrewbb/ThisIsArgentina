/** Coordenadas de grilla (columna, fila). La conversión a isométrico vive en world/isoMath. */
export interface GridPoint {
  col: number;
  row: number;
}

export type PropKind = 'tree' | 'bench' | 'lamp' | 'monument' | 'bombo';

export interface MapDef {
  id: string;
  name: string;
  cols: number;
  rows: number;
  spawnPoints: GridPoint[];
  chokePoints: GridPoint[];
  coverTiles: GridPoint[];
  objectiveTile: GridPoint;
  strategicPoints: Array<GridPoint & { name: string }>;
  decorativeProps: Array<GridPoint & { kind: PropKind }>;
  /** Semilla para variación visual del suelo. */
  seed: number;
}

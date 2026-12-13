/** Coordenadas de grilla (columna, fila). La conversión a isométrico vive en world/isoMath. */
export interface GridPoint {
  col: number;
  row: number;
}

export type PropKind =
  | 'tree'
  | 'bench'
  | 'lamp'
  | 'monument'
  | 'bombo'
  | 'piramide'
  | 'statue'
  | 'palm'
  | 'fountain'
  | 'bus'
  | 'taxi'
  | 'column'
  | 'desk'
  | 'plant'
  | 'flagpole'
  | 'kiosk'
  | 'gold'
  | 'olla'
  | 'etiquetas'
  | 'fardo'
  | 'silo'
  | 'hospital';

export const propKinds: PropKind[] = [
  'tree', 'bench', 'lamp', 'monument', 'bombo', 'piramide', 'statue', 'palm', 'fountain',
  'bus', 'taxi', 'column', 'desk', 'plant', 'flagpole', 'kiosk', 'gold', 'olla', 'etiquetas', 'fardo', 'silo', 'hospital',
];

/** Lo que se pisa: cada tipo tiene su pixel art y algunos frenan el paso (agua). */
export type GroundKind =
  | 'stone'
  | 'path'
  | 'grass'
  | 'asphalt'
  | 'lane'
  | 'metrobus'
  | 'water'
  | 'parquet'
  | 'marble'
  | 'carpet'
  | 'brick'
  | 'dirt';

/**
 * Zona de suelo. `band` sigue una diagonal de la grilla: `main` (col−row) se ve como franja
 * vertical en pantalla y `anti` (col+row) como franja horizontal.
 */
export type GroundZone =
  | { kind: GroundKind; shape: 'rect'; col: number; row: number; w: number; d: number }
  | { kind: GroundKind; shape: 'circle'; col: number; row: number; r: number }
  | { kind: GroundKind; shape: 'ring'; col: number; row: number; r: number; width: number }
  | { kind: GroundKind; shape: 'band'; axis: 'main' | 'anti'; offset: number; width: number };

export interface GroundDef {
  base: GroundKind;
  /** Se pintan en orden: la última gana. */
  zones: GroundZone[];
}

/** Edificio de manzana: no se pisa, solo encuadra el mapa. */
export type BlockStyle = 'office' | 'colonial' | 'tower' | 'church' | 'wall' | 'bank';

export interface CityBlock extends GridPoint {
  w: number;
  d: number;
  /** Alto en píxeles de arte. */
  h: number;
  style: BlockStyle;
}

/** El objetivo central de cada mapa (lo que hay que sostener 30 s). */
export type ObjectiveArt = 'casaRosada' | 'obelisco' | 'sillon' | 'monumentoBandera' | 'cabildo' | 'boveda' | 'cartel' | 'congreso' | 'movilTele';

export interface MapObjective {
  art: ObjectiveArt;
  /** Con artículo: "la Casa Rosada". */
  name: string;
}

export interface MapDef {
  id: string;
  name: string;
  /** Una línea para el selector. */
  blurb: string;
  cols: number;
  rows: number;
  spawnPoints: GridPoint[];
  chokePoints: GridPoint[];
  coverTiles: GridPoint[];
  objectiveTile: GridPoint;
  objective: MapObjective;
  strategicPoints: Array<GridPoint & { name: string }>;
  decorativeProps: Array<GridPoint & { kind: PropKind }>;
  ground: GroundDef;
  blocks: CityBlock[];
  /** Interior: la cobertura son cordones en vez de cercos de ligustro. */
  indoor?: boolean;
  /** Cuánto se agrandó desde el diseño original de 24×24 (bases y lotes quedan en su lugar proporcional). */
  scale?: number;
  /** Mapa bonus: se abre al ganar una partida. */
  bonus?: boolean;
  /** Semilla para variación visual del suelo. */
  seed: number;
}

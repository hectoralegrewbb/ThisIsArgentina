import type { FactionId } from '../factions';

/** Reglas de la partida 1v1 (GDD §6–7). Valores de M1, se ajustan en el balance de M3. */
export const matchRules = {
  startingInfluence: 150,
  /** Influencia por segundo del Centro de Mando y de cada punto estratégico propio. */
  baseIncome: 3,
  pointIncome: 2,
  /** Influencia por derribar una unidad rival. */
  killBounty: 8,
  captureSeconds: 6,
  captureRadius: 1.8,
  objectiveSeconds: 30,
  objectiveRadius: 3,
  commandCenterHp: 1200,
  commandCenterTurret: { dmg: 10, range: 4 },
  queueLimit: 5,
  structureCost: 100,
  /** Edificios por bando a la vez (en obra o en pie). */
  maxStructures: 3,
} as const;

/** Efecto económico o de apoyo del edificio de cada facción (GDD, tabla de estructuras). */
export interface StructureTraits {
  incomePerSecond: number;
  healPerSecond: number;
  healRadius: number;
  /** Cuánto acelera la producción del Centro de Mando cada edificio terminado (0.3 = 30%). */
  productionBoost: number;
}

export const structureTraits: Record<FactionId, StructureTraits> = {
  peronismo: { incomePerSecond: 2, healPerSecond: 4, healRadius: 3, productionBoost: 0 },
  zurdos: { incomePerSecond: 1, healPerSecond: 0, healRadius: 0, productionBoost: 0.35 },
  liberales: { incomePerSecond: 4, healPerSecond: 0, healRadius: 0, productionBoost: 0 },
  derecha: { incomePerSecond: 0, healPerSecond: 0, healRadius: 0, productionBoost: 0 },
  k: { incomePerSecond: 1, healPerSecond: 0, healRadius: 0, productionBoost: 0 },
};

/** Mejoras que trae cada nivel (GDD §6): N2 la unidad básica, N3 el tanque. */
export const levelUpgrades: Record<number, { role: 'melee' | 'tank'; hp: number; dmg: number }> = {
  2: { role: 'melee', hp: 1.25, dmg: 1.2 },
  3: { role: 'tank', hp: 1.25, dmg: 1.25 },
};

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyProfile {
  label: string;
  /** Multiplica la Influencia que junta la IA. */
  incomeScale: number;
  thinkEvery: number;
  firstWaveAt: number;
  waveEvery: number;
  waveSize: number;
  waveGrowth: number;
  captureSquads: number;
  buildAfter: number;
  maxStructures: number;
  /** Desde cuándo la IA intenta quedarse con la Casa Rosada. */
  objectiveAfter: number;
  /** Cuántos niveles de mejora compra en la tienda como mucho. */
  maxUpgrades: number;
}

export const difficulties: Record<Difficulty, DifficultyProfile> = {
  easy: { label: 'Fácil', incomeScale: 0.75, thinkEvery: 2, firstWaveAt: 150, waveEvery: 80, waveSize: 4, waveGrowth: 1, captureSquads: 1, buildAfter: 240, maxStructures: 1, objectiveAfter: Infinity, maxUpgrades: 2 },
  normal: { label: 'Normal', incomeScale: 1, thinkEvery: 1.5, firstWaveAt: 110, waveEvery: 65, waveSize: 5, waveGrowth: 1, captureSquads: 2, buildAfter: 150, maxStructures: 1, objectiveAfter: 420, maxUpgrades: 6 },
  hard: { label: 'Difícil', incomeScale: 1.3, thinkEvery: 1, firstWaveAt: 80, waveEvery: 50, waveSize: 6, waveGrowth: 2, captureSquads: 2, buildAfter: 100, maxStructures: 2, objectiveAfter: 300, maxUpgrades: 14 },
};

export const difficultyOrder: Difficulty[] = ['easy', 'normal', 'hard'];

/** Influencia por segundo de un bando. */
export const incomePerSecond = (points: number, structureIncome: number): number =>
  matchRules.baseIncome + points * matchRules.pointIncome + structureIncome;

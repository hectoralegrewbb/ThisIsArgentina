/**
 * Progresión de facción (GDD §6). El requisito es igual para todas las facciones.
 * Decisión M0: el nivel se calcula con la Influencia ACUMULADA (influenceTotal),
 * separada del saldo gastable, para que gastar no baje la barra de nivel.
 */
export const levelThresholds = [500, 1200, 2500] as const;
/**
 * Puntos de bandera que pide cada nivel. N1 con uno solo: con dos el rival podía dejarte
 * sin habilidades toda la partida con solo pisar una bandera más que vos.
 */
export const levelPoints = [1, 2, 2] as const;
/** Puntos que pide el objetivo guía "Tomá la calle". */
export const requiredStrategicPoints = 2;
export const maxLevel = levelThresholds.length;

/** Puntos que pide el nivel `level` (1..3); 0 si ya no hay más niveles. */
export function pointsForLevel(level: number): number {
  return levelPoints[level - 1] ?? 0;
}

export function computeLevel(influenceTotal: number, controlledPoints: number): number {
  let level = 0;
  while (level < maxLevel && influenceTotal >= levelThresholds[level] && controlledPoints >= levelPoints[level]) level += 1;
  return level;
}

export interface LevelProgress {
  level: number;
  /** 0..1 dentro del tramo actual hacia el próximo nivel. 1 si ya es nivel máximo. */
  ratio: number;
  nextThreshold: number | null;
}

/** Progreso hacia el próximo nivel a partir del nivel ya alcanzado. */
export function levelProgress(influenceTotal: number, level: number): LevelProgress {
  if (level >= maxLevel) return { level, ratio: 1, nextThreshold: null };
  const floor = level === 0 ? 0 : levelThresholds[level - 1];
  const nextThreshold = levelThresholds[level];
  const ratio = Math.min(1, Math.max(0, (influenceTotal - floor) / (nextThreshold - floor)));
  return { level, ratio, nextThreshold };
}

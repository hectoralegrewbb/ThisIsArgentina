/**
 * Progresión de facción (GDD §6). El requisito es igual para todas las facciones.
 * Decisión M0: el nivel se calcula con la Influencia ACUMULADA (influenceTotal),
 * separada del saldo gastable, para que gastar no baje la barra de nivel.
 */
export const levelThresholds = [500, 1200, 2500] as const;
export const requiredStrategicPoints = 2;
export const maxLevel = levelThresholds.length;

export function computeLevel(influenceTotal: number, controlledPoints: number): number {
  if (controlledPoints < requiredStrategicPoints) return 0;
  let level = 0;
  for (const threshold of levelThresholds) {
    if (influenceTotal >= threshold) level += 1;
  }
  return level;
}

export interface LevelProgress {
  level: number;
  /** 0..1 dentro del tramo actual hacia el próximo nivel. 1 si ya es nivel máximo. */
  ratio: number;
  nextThreshold: number | null;
}

export function levelProgress(influenceTotal: number, controlledPoints: number): LevelProgress {
  const level = computeLevel(influenceTotal, controlledPoints);
  if (level >= maxLevel) return { level, ratio: 1, nextThreshold: null };
  const floor = level === 0 ? 0 : levelThresholds[level - 1];
  const nextThreshold = levelThresholds[level];
  const ratio = Math.min(1, Math.max(0, (influenceTotal - floor) / (nextThreshold - floor)));
  return { level, ratio, nextThreshold };
}

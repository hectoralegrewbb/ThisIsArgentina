import type { BuildingDef, LeaderDef } from '../factions';

/** Lo que suman los edificios que trabajan para un bando. */
export interface BuildingTotals {
  income: number;
  production: number;
  cooldown: number;
}

export function buildingTotals(buildings: BuildingDef[]): BuildingTotals {
  return buildings.reduce<BuildingTotals>(
    (sum, { effect }) => ({
      income: sum.income + (effect.income ?? 0),
      production: sum.production + (effect.production ?? 0),
      cooldown: sum.cooldown + (effect.cooldown ?? 0),
    }),
    { income: 0, production: 0, cooldown: 0 },
  );
}

/** La recarga nunca baja de la mitad, por más líder y antenas que se junten. */
export const minCooldownScale = 0.5;

export function cooldownScale(leader: LeaderDef, buildingCooldown: number): number {
  return Math.max(minCooldownScale, (leader.bonus.cooldown ?? 1) * (1 - buildingCooldown));
}

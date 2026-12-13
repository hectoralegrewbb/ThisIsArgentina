import type { MissionAnchor, MissionStep, MissionTroops } from '../missionScript';

/**
 * Vecinos que bajan a dar una mano mientras la columna aguanta: cada `every` segundos entra un
 * grupito propio desde `at` y camina hasta `to`. Así esperar también suma y perder gente no se
 * siente injusto.
 */
export function neighborsJoin(opts: {
  every: number;
  max: number;
  at: MissionAnchor;
  to: MissionAnchor;
  alert: string;
  troops?: MissionTroops[];
}): NonNullable<MissionStep['reinforce']> {
  const troops = opts.troops ?? [{ kind: 'melee', count: 2 }];
  return {
    every: opts.every,
    max: opts.max,
    event: { alert: opts.alert, squads: [{ team: 'player', at: opts.at, troops, to: opts.to }] },
  };
}

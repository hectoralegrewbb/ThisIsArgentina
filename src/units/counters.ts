import type { UnitRole } from './types';

type FightingRole = Exclude<UnitRole, 'structure'>;

/**
 * Piedra, papel o tijera entre roles: cada uno le pega más fuerte a uno y sufre a otro.
 * Cuerpo a cuerpo acorta distancia a los de lejos, los de lejos desarman al tanque lento
 * y el tanque aplasta a la infantería. Los edificios quedan afuera del triángulo.
 */
export const beats: Record<FightingRole, FightingRole> = { melee: 'ranged', ranged: 'tank', tank: 'melee' };

/** Daño extra contra el rol al que le gana. */
export const counterBonus = 0.3;

const isFighting = (role: UnitRole): role is FightingRole => role !== 'structure';

export const isCounter = (attacker: UnitRole, target: UnitRole): boolean =>
  isFighting(attacker) && isFighting(target) && beats[attacker] === target;

export const counterMult = (attacker: UnitRole, target: UnitRole): number => (isCounter(attacker, target) ? 1 + counterBonus : 1);

/** Contra quién es fuerte y de quién tiene que cuidarse (null para edificios). */
export function counterOf(role: UnitRole): { strong: FightingRole; weak: FightingRole } | null {
  if (!isFighting(role)) return null;
  const weak = (Object.keys(beats) as FightingRole[]).find((other) => beats[other] === role) ?? role;
  return { strong: beats[role], weak };
}

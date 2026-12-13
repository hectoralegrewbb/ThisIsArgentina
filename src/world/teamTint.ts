import type { Team } from '../core/gameState';
import { Alliances } from '../core/teams';

/** Anillo bajo los pies: verde lo tuyo, celeste tu aliado, rojo los que te pelean. */
const tints = { own: 0x7dff8a, ally: 0x7dc8ff, foe: 0xff5a5a } as const;

/** Bandos de la partida en curso (una sola a la vez); la escena lo fija al arrancar. */
let current = new Alliances();

export function setTintAlliances(alliances: Alliances): void {
  current = alliances;
}

export function ringTintOf(team: Team): number {
  if (team === 'player') return tints.own;
  return current.hostile('player', team) ? tints.foe : tints.ally;
}

/** Color del anillo que marca un blanco del jugador. */
export const targetTint = tints.foe;

/** ¿Es del lado del jugador? (para la selección, los clics y los avisos). */
export const isFoeOfPlayer = (team: Team): boolean => current.hostile('player', team);

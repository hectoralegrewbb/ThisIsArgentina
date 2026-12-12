import type { FactionDef } from '../factions/types';
import type { UnitDef, UnitRole } from './types';

type FighterRole = Exclude<UnitRole, 'structure'>;

/**
 * Las seis tropas que se producen: las tres de siempre (una por rol) y las tres de M3,
 * que comparten rol con las de siempre pero cambian cómo juegan (GDD §6.4).
 */
export type TroopKind = 'melee' | 'ranged' | 'tank' | 'meleeAlt' | 'rangedAlt' | 'tankAlt';

export const troopKinds: readonly TroopKind[] = ['melee', 'ranged', 'tank', 'meleeAlt', 'rangedAlt', 'tankAlt'];

const roleByKind: Record<TroopKind, FighterRole> = {
  melee: 'melee',
  ranged: 'ranged',
  tank: 'tank',
  meleeAlt: 'melee',
  rangedAlt: 'ranged',
  tankAlt: 'tank',
};

export const kindRole = (kind: TroopKind): FighterRole => roleByKind[kind];

export const isAltKind = (kind: TroopKind): boolean => kind.endsWith('Alt');

/** Nivel que abre cada tropa: las nuevas a pie con N1, el blindado nuevo con N2. */
export const unlockLevel: Record<TroopKind, number> = { melee: 0, ranged: 0, tank: 0, meleeAlt: 1, rangedAlt: 1, tankAlt: 2 };

export const isUnlocked = (kind: TroopKind, level: number): boolean => level >= unlockLevel[kind];

/** Tropas del mismo rol (las mejoras de la tienda y de los líderes valen para las dos). */
export const kindsOfRole = (role: FighterRole): TroopKind[] => troopKinds.filter((kind) => roleByKind[kind] === role);

export function troopDef(faction: FactionDef, kind: TroopKind): UnitDef {
  const role = roleByKind[kind];
  return isAltKind(kind) ? faction.extras[role] : faction.units[role];
}

/** Qué tropa es una definición de esta facción (las de otra facción no se encuentran). */
export function kindOf(faction: FactionDef, defId: string): TroopKind | null {
  return troopKinds.find((kind) => troopDef(faction, kind).id === defId) ?? null;
}

import { derecha } from './derecha';
import { k } from './k';
import { liberales } from './liberales';
import { peronismo } from './peronismo';
import type { FactionDef, FactionId } from './types';
import { zurdos } from './zurdos';

export const factions: Record<FactionId, FactionDef> = { peronismo, zurdos, liberales, derecha, k };

export const getFaction = (id: FactionId): FactionDef => factions[id];

export type { AbilityDef, FactionDef, FactionId } from './types';

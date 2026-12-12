import { derecha } from './derecha';
import { k } from './k';
import { liberales } from './liberales';
import { peronismo } from './peronismo';
import type { BuildingDef, FactionDef, FactionId, LeaderDef } from './types';
import { zurdos } from './zurdos';

export const factions: Record<FactionId, FactionDef> = { peronismo, zurdos, liberales, derecha, k };

export const getFaction = (id: FactionId): FactionDef => factions[id];

/** Líder por id; si no es de esta facción (o viene vacío) toca el primero. */
export const getLeader = (factionId: FactionId, leaderId: string | null | undefined): LeaderDef =>
  factions[factionId].leaders.find((leader) => leader.id === leaderId) ?? factions[factionId].leaders[0];

/** Edificio de la facción por id; si no existe, el primero. */
export const getBuilding = (factionId: FactionId, buildingId: string | null | undefined): BuildingDef =>
  factions[factionId].buildings.find((building) => building.id === buildingId) ?? factions[factionId].buildings[0];

export type { AbilityDef, BuildingDef, FactionDef, FactionId, LeaderDef } from './types';

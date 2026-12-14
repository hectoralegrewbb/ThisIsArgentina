import type { FactionId } from '../factions/types';
import type { Vehicle } from '../world/pixel/factionLooks';
import type { HeroId } from '../world/pixel/heroLooks';
import type { TroopKind } from './troops';
import type { UnitDef } from './types';

/**
 * Tropas con nombre propio que no se producen: personajes y tropas de misión (Rulo, la montada,
 * los caceroleros). Se dibujan como una tropa de su facción (`kind`) pero tienen ficha propia.
 */
export interface CustomUnit {
  unit: UnitDef;
  factionId: FactionId;
  kind: TroopKind;
  /** Dibujo propio de la misión en lugar del de la tropa (el tractor, el caballo de la Montada). */
  art?: MissionArt;
  /** Héroe del modo historia: dibujo propio con los colores de su facción. */
  hero?: HeroId;
}

/** Vehículos que existen solo en las misiones: se dibujan para todas las facciones al cargar. */
export type MissionVehicle = Extract<Vehicle, 'tractor' | 'cosecha'>;
export const missionVehicles: MissionVehicle[] = ['tractor', 'cosecha'];

/** Monturas de misión: gente a caballo, con el frame ancho pero las reglas de una tropa a pie. */
export type MissionMount = 'montada';
export const missionMounts: MissionMount[] = ['montada'];
export type MissionArt = MissionVehicle | MissionMount;
export const isMount = (art?: string): art is MissionMount => (missionMounts as string[]).includes(art ?? '');

const registry = new Map<string, CustomUnit>();

export function registerCustomUnit(entry: CustomUnit): void {
  registry.set(entry.unit.id, entry);
}

export const customUnit = (defId: string): CustomUnit | undefined => registry.get(defId);

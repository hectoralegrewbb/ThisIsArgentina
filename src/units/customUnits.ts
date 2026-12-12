import type { FactionId } from '../factions/types';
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
}

const registry = new Map<string, CustomUnit>();

export function registerCustomUnit(entry: CustomUnit): void {
  registry.set(entry.unit.id, entry);
}

export const customUnit = (defId: string): CustomUnit | undefined => registry.get(defId);

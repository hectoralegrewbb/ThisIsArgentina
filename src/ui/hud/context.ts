import type { GameActions } from '../../core/actions';
import type { EventBus, GameEvents } from '../../core/events';
import type { GameState } from '../../core/gameState';
import type { Store } from '../../core/store';
import { factions, type FactionDef } from '../../factions';
import { commandCenterDef, isCommandCenter } from '../../units/buildingInfo';
import { customUnit, type MissionVehicle } from '../../units/customUnits';
import { kindOf, type TroopKind } from '../../units/troops';
import type { UnitDef } from '../../units/types';
import type { HeroId } from '../../world/pixel/heroLooks';

export interface HudContext {
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  faction: FactionDef;
}
export interface HudComponent {
  el: HTMLElement;
  /** Se llama en cada frame del loop del HUD (solo si el componente lo necesita). */
  update?(now: number): void;
  destroy(): void;
}

/** Definición, facción y tropa (null para edificios) de un defId. */
export function findUnitDef(defId: string): { unit: UnitDef; faction: FactionDef; kind: TroopKind | 'structure'; art?: MissionVehicle; hero?: HeroId } | null {
  const custom = customUnit(defId);
  if (custom) return { unit: custom.unit, faction: factions[custom.factionId], kind: custom.kind, art: custom.art, hero: custom.hero };
  for (const faction of Object.values(factions)) {
    if (isCommandCenter(defId) && defId === commandCenterDef(faction).id) return { unit: commandCenterDef(faction), faction, kind: 'structure' };
    const unit = [...Object.values(faction.units), ...Object.values(faction.extras), ...faction.buildings].find((candidate) => candidate.id === defId);
    if (unit) return { unit, faction, kind: kindOf(faction, defId) ?? 'structure' };
  }
  return null;
}

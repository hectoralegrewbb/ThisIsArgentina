import type { GameActions } from '../../core/actions';
import type { EventBus, GameEvents } from '../../core/events';
import type { GameState } from '../../core/gameState';
import type { Store } from '../../core/store';
import { factions, type FactionDef } from '../../factions';
import { kindOf, type TroopKind } from '../../units/troops';
import type { UnitDef } from '../../units/types';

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
export function findUnitDef(defId: string): { unit: UnitDef; faction: FactionDef; kind: TroopKind | 'structure' } | null {
  for (const faction of Object.values(factions)) {
    const unit = [...Object.values(faction.units), ...Object.values(faction.extras)].find((candidate) => candidate.id === defId);
    if (unit) return { unit, faction, kind: kindOf(faction, defId) ?? 'structure' };
  }
  return null;
}

import { getFaction } from '../factions';
import type { EventBus, GameEvents } from './events';
import { applyAbilityCast, applyResourceGain, applySpend, type GameState, type Selection } from './gameState';
import type { Haptics } from './haptics';
import { safeStorage, savePreferences } from './preferences';
import type { Store } from './store';

/**
 * Fachada de comandos: única puerta para mutar el juego desde HUD, teclado o mundo.
 * Coordina estado + eventos + haptics, así ninguna vista conoce a las otras.
 */
export class GameActions {
  constructor(
    private readonly store: Store<GameState>,
    private readonly events: EventBus<GameEvents>,
    private readonly haptics: Haptics,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  gainResources(gold: number, influence: number, worldX = 0, worldY = 0): void {
    const before = this.store.getState();
    this.store.setState(applyResourceGain(before, gold, influence));
    const after = this.store.getState();
    this.events.emit('resourceGain', { gold, influence, worldX, worldY });
    if (after.level > before.level) {
      const ability = getFaction(after.factionId).abilities[after.level - 1];
      this.haptics.play('levelUp');
      this.events.emit('levelUp', { level: after.level, abilityName: ability.name });
    }
  }

  castAbility(slot: number): boolean {
    const state = this.store.getState();
    const ability = getFaction(state.factionId).abilities[slot];
    if (!ability) return false;
    const patch = applyAbilityCast(state, ability, slot, this.clock());
    if (!patch) {
      this.deny(state.level < ability.level ? `Se desbloquea en nivel ${ability.level}` : 'Todavía se está recargando');
      return false;
    }
    this.store.setState(patch);
    this.haptics.play('ability');
    this.events.emit('abilityCast', { abilityId: ability.id, slot });
    return true;
  }

  produceBasicUnit(): boolean {
    const state = this.store.getState();
    const unit = getFaction(state.factionId).units.melee;
    if (state.population >= state.populationCap) {
      this.deny('Población al máximo');
      return false;
    }
    const patch = applySpend(state, unit.cost);
    if (!patch) {
      this.deny(`Necesitás ${unit.cost} de oro`);
      return false;
    }
    this.store.setState({ ...patch, population: state.population + 1 });
    this.haptics.play('confirm');
    this.events.emit('unitProduced', { unitId: unit.id });
    return true;
  }

  select(selection: Selection | null): void {
    this.store.setState({ selection });
    if (selection) this.haptics.play('select');
  }

  centerCamera(): void {
    this.haptics.play('tap');
    this.events.emit('centerCamera');
  }

  jumpCamera(u: number, v: number): void {
    this.haptics.play('tap');
    this.events.emit('cameraJump', { u, v });
  }

  tapFeedback(): void {
    this.haptics.play('tap');
  }

  toggleHud(): void {
    this.haptics.play('tap');
    this.store.setState((state) => ({ hudCollapsed: !state.hudCollapsed }));
  }

  setJoystick(x: number, y: number): void {
    this.store.setState({ joystick: { x, y } });
  }

  setHapticsEnabled(enabled: boolean): void {
    this.haptics.setEnabled(enabled);
    const preferences = { ...this.store.getState().preferences, haptics: enabled };
    this.store.setState({ preferences });
    savePreferences(safeStorage(), preferences);
    if (enabled) this.haptics.play('confirm');
  }

  private deny(reason: string): void {
    this.haptics.play('denied');
    this.events.emit('denied', { reason });
  }
}

import { getFaction } from '../factions';
import { needsTarget, type OrderKind } from '../units/orders';
import type { EventBus, GameEvents } from './events';
import { applyAbilityCast, applyResourceGain, applySpend, commandable, sameSelectionIds, type GameState, type SelectedUnit } from './gameState';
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

  /**
   * Cambia la selección. `feedback` decide la vibración: un toque, una caja o nada
   * (cuando la escena solo refresca vida y estado de lo ya elegido).
   */
  setSelection(selection: SelectedUnit[], feedback: 'single' | 'box' | 'silent' = 'single'): void {
    const before = this.store.getState();
    const changed = !sameSelectionIds(before.selection, selection);
    if (!changed && !selection.length) return;
    const pendingOrder = commandable({ ...before, selection }).length ? before.pendingOrder : null;
    this.store.setState({ selection, pendingOrder });
    if (feedback === 'silent' || !changed || !selection.length) return;
    this.haptics.play(feedback === 'box' && selection.length > 1 ? 'boxSelect' : 'select');
  }

  deselect(): void {
    this.store.setState({ selection: [], pendingOrder: null });
  }

  focusUnits(ids: string[]): void {
    this.events.emit('selectIdsRequested', { ids });
  }

  selectAllArmy(): void {
    this.events.emit('selectAllRequested');
  }

  /** Botón u atajo de orden: las de destino esperan un toque en el mapa, el resto sale ya. */
  requestOrder(kind: OrderKind): boolean {
    const state = this.store.getState();
    if (!commandable(state).length) {
      this.deny('Seleccioná tropas primero');
      return false;
    }
    if (needsTarget(kind)) {
      const pendingOrder = state.pendingOrder === kind ? null : kind;
      this.store.setState({ pendingOrder });
      this.haptics.play('tap');
      return true;
    }
    this.store.setState({ pendingOrder: null });
    this.events.emit('orderRequested', { kind });
    return true;
  }

  /** La escena confirma que la orden salió (con su destino, si tenía). */
  orderIssued(kind: OrderKind, count: number): void {
    this.store.setState({ pendingOrder: null });
    if (!count) return;
    this.haptics.play(kind === 'attack' ? 'attack' : 'order');
    this.events.emit('orderIssued', { kind, count });
  }

  cancelOrder(): void {
    if (!this.store.getState().pendingOrder) return;
    this.store.setState({ pendingOrder: null });
    this.haptics.play('tap');
  }

  assignGroup(slot: number): void {
    if (!commandable(this.store.getState()).length) {
      this.deny('Seleccioná tropas para armar un grupo');
      return;
    }
    this.haptics.play('confirm');
    this.events.emit('groupAssign', { slot });
  }

  recallGroup(slot: number): void {
    this.events.emit('groupRecall', { slot });
  }

  notify(text: string): void {
    this.events.emit('notice', { text });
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

  deny(reason: string): void {
    this.haptics.play('denied');
    this.events.emit('denied', { reason });
  }
}

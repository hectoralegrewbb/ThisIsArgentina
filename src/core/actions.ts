import { getFaction } from '../factions';
import { needsTarget, type OrderKind } from '../units/orders';
import { matchRules, type Difficulty } from '../match/rules';
import type { CombatRole } from '../units/battleSim';
import type { EventBus, GameEvents } from './events';
import {
  applyAbilityCast,
  applyControlledPoints,
  applyResourceGain,
  applySpend,
  commandable,
  createInitialState,
  isPlaying,
  sameSelectionIds,
  type GameState,
  type SelectedUnit,
  type Team,
} from './gameState';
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

  gainResources(influence: number, worldX = 0, worldY = 0): void {
    const before = this.store.getState();
    this.store.setState(applyResourceGain(before, influence));
    this.events.emit('resourceGain', { influence, worldX, worldY });
    this.announceLevel(before.level);
  }

  /** La escena avisa cuántos puntos estratégicos controla el jugador. */
  setControlledPoints(count: number): void {
    const before = this.store.getState();
    if (before.controlledPoints === count) return;
    this.store.setState(applyControlledPoints(before, count));
    this.announceLevel(before.level);
  }

  private announceLevel(previous: number): void {
    const after = this.store.getState();
    if (after.level <= previous) return;
    const ability = getFaction(after.factionId).abilities[after.level - 1];
    this.haptics.play('levelUp');
    this.events.emit('levelUp', { level: after.level, abilityName: ability.name });
  }

  castAbility(slot: number): boolean {
    const state = this.store.getState();
    const ability = getFaction(state.factionId).abilities[slot];
    if (!ability || !isPlaying(state)) return false;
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

  /** Paga y encola una unidad en el Centro de Mando (la población se reserva ya). */
  produce(role: CombatRole): boolean {
    const state = this.store.getState();
    if (!isPlaying(state)) return false;
    const unit = getFaction(state.factionId).units[role];
    if (state.production.queue.length >= matchRules.queueLimit) {
      this.deny('La cola está llena');
      return false;
    }
    if (state.population >= state.populationCap) {
      this.deny('Población al máximo');
      return false;
    }
    const patch = applySpend(state, unit.cost);
    if (!patch) {
      this.deny(`Necesitás ${unit.cost} de Influencia`);
      return false;
    }
    this.store.setState({ ...patch, population: state.population + 1, production: { ...state.production, queue: [...state.production.queue, role] } });
    this.haptics.play('confirm');
    this.events.emit('productionQueued', { role });
    return true;
  }

  /** Paga el edificio de facción; la escena lo levanta en el próximo lugar libre. */
  buildStructure(): boolean {
    const state = this.store.getState();
    if (!isPlaying(state)) return false;
    const structure = getFaction(state.factionId).units.structure;
    if (state.production.buildSlotsFree <= 0) {
      this.deny('No queda lugar para construir');
      return false;
    }
    const patch = applySpend(state, structure.cost);
    if (!patch) {
      this.deny(`Necesitás ${structure.cost} de Influencia`);
      return false;
    }
    this.store.setState({ ...patch, production: { ...state.production, buildSlotsFree: state.production.buildSlotsFree - 1 } });
    this.haptics.play('confirm');
    this.events.emit('buildRequested');
    return true;
  }

  /** Cierra la partida una sola vez (victoria o derrota). */
  endMatch(phase: 'won' | 'lost', reason: 'base' | 'objective'): void {
    const state = this.store.getState();
    if (!isPlaying(state)) return;
    this.store.setState({ match: { ...state.match, phase, reason }, selection: [], pendingOrder: null });
    this.haptics.play(phase === 'won' ? 'victory' : 'defeat');
    this.events.emit('matchEnded', { phase, reason });
  }

  /** Partida nueva con la misma facción y preferencias. */
  rematch(difficulty: Difficulty): void {
    const state = this.store.getState();
    this.store.setState({ ...createInitialState(state.factionId, state.preferences, difficulty), hudCollapsed: state.hudCollapsed });
    this.haptics.play('confirm');
    this.events.emit('rematch', { difficulty });
  }

  /** Un punto estratégico cambió de manos: vibra si es tuyo y avisa al HUD. */
  pointChanged(name: string, team: Team | null, previous: Team | null): void {
    if (team === 'player') this.haptics.play('capture');
    else if (previous === 'player') this.haptics.play('alert');
    this.events.emit('pointChanged', { name, team, previous });
  }

  alert(text: string, tone: 'good' | 'bad'): void {
    if (tone === 'bad') this.haptics.play('alert');
    this.events.emit('alert', { text, tone });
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

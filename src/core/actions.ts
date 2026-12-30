import { factions, getBuilding, getFaction, getLeader, type FactionId } from '../factions';
import { needsTarget, type OrderKind } from '../units/orders';
import { matchRules, type Difficulty } from '../match/rules';
import { offerFor, roman, shopBonuses, upgradeById, type UpgradeId } from '../match/shop';
import { dailyChallenge, dailyMet, dayKey, recordDaily } from '../match/dailyChallenge';
import { getChapter } from '../story/chapters';
import { missionPar, missionResult } from '../story/missionScore';
import { isUnlocked, troopDef, unlockLevel, type TroopKind } from '../units/troops';
import type { EventBus, GameEvents } from './events';
import { GameClock } from './gameClock';
import {
  applyAbilityCast,
  applyControlledPoints,
  applyResourceGain,
  applySpend,
  commandable,
  createInitialState,
  inMatch,
  isPlaying,
  priceOf,
  sameSelectionIds,
  type GameState,
  type PlacementSnapshot,
  type SelectedUnit,
  type Team,
} from './gameState';
import type { HapticKind, HapticLevel, Haptics } from './haptics';
import { bestMedal, loadProgress, safeStorage, saveLastSetup, savePreferences, saveProgress, type Preferences, type TouchSwitch, type VolumeChannel } from './preferences';
import type { Store } from './store';
import { pickExtraSeats, type ExtraSeats } from './seats';
import type { MatchMode } from './teams';

/** Lo que se elige en la pantalla de facciones (o lo que arma un capítulo de la historia). */
export interface MatchChoice {
  factionId: FactionId;
  /** null: rival al azar. */
  rival: FactionId | null;
  difficulty: Difficulty;
  mapId: string;
  leaderId?: string;
  /** Modo de partida; sin dato, 1 contra 1. */
  mode?: MatchMode;
}

/**
 * Fachada de comandos: única puerta para mutar el juego desde HUD, teclado o mundo.
 * Coordina estado + eventos + haptics, así ninguna vista conoce a las otras.
 */
export class GameActions {
  constructor(
    private readonly store: Store<GameState>,
    private readonly events: EventBus<GameEvents>,
    private readonly haptics: Haptics,
    private readonly clock: GameClock = new GameClock(),
  ) {}

  /** Reloj de partida (se frena con la pausa). */
  now(): number {
    return this.clock.now();
  }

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
    const patch = applyAbilityCast(state, ability, slot, this.clock.now());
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
  produce(kind: TroopKind): boolean {
    const state = this.store.getState();
    if (!isPlaying(state) || this.inMission(state)) return false;
    const unit = troopDef(getFaction(state.factionId), kind);
    if (!isUnlocked(kind, state.level)) {
      this.deny(`${unit.name}: se abre en el nivel ${unlockLevel[kind]}`);
      return false;
    }
    if (state.production.queue.length >= matchRules.queueLimit) {
      this.deny('La cola está llena');
      return false;
    }
    if (state.population >= state.populationCap) {
      this.deny('Población al máximo');
      return false;
    }
    const cost = priceOf(state, unit.cost);
    const patch = applySpend(state, cost);
    if (!patch) {
      this.deny(`Necesitás ${cost} de Influencia`);
      return false;
    }
    this.store.setState({ ...patch, population: state.population + 1, production: { ...state.production, queue: [...state.production.queue, kind] } });
    this.haptics.play('confirm');
    this.events.emit('productionQueued', { kind });
    return true;
  }

  /**
   * Botón o tecla de construir (slot 0..2 de los edificios de la facción): entra al modo
   * para elegir dónde levantarlo. Con el mismo edificio en mano, sale; con otro, lo cambia.
   */
  buildStructure(slot = 0): boolean {
    const state = this.store.getState();
    if (!isPlaying(state) || this.inMission(state)) return false;
    const building = getFaction(state.factionId).buildings[slot];
    if (!building) return false;
    if (state.placing?.buildingId === building.id) {
      this.cancelPlacement();
      return true;
    }
    if (state.production.buildSlotsFree <= 0) {
      this.deny('Llegaste al máximo de edificios');
      return false;
    }
    const cost = priceOf(state, building.cost);
    if (state.influence < cost) {
      this.deny(`Necesitás ${cost} de Influencia`);
      return false;
    }
    this.store.setState({ placing: { buildingId: building.id, hasSpot: false, valid: false, problem: null }, pendingOrder: null, shopOpen: false, trayOpen: false, sheetOpen: false });
    this.haptics.play('tap');
    return true;
  }

  /** La escena cuenta qué marca el fantasma del edificio. */
  setPlacementPreview(preview: Omit<PlacementSnapshot, 'buildingId'>): void {
    const placing = this.store.getState().placing;
    if (!placing) return;
    if (placing.hasSpot === preview.hasSpot && placing.valid === preview.valid && placing.problem === preview.problem) return;
    this.store.setState({ placing: { ...placing, ...preview } });
  }

  /** Paga y manda levantar el edificio en la casilla elegida (la escena ya validó el lugar). */
  confirmPlacement(col: number, row: number): boolean {
    const state = this.store.getState();
    if (!isPlaying(state) || !state.placing) return false;
    const building = getBuilding(state.factionId, state.placing.buildingId);
    const cost = priceOf(state, building.cost);
    const patch = applySpend(state, cost);
    if (!patch) {
      this.deny(`Necesitás ${cost} de Influencia`);
      return false;
    }
    const buildingId = building.id;
    this.store.setState({ ...patch, placing: null, production: { ...state.production, buildSlotsFree: state.production.buildSlotsFree - 1 } });
    this.haptics.play('confirm');
    this.events.emit('buildRequested', { buildingId, col, row });
    return true;
  }

  /** Botón "Colocar aquí" del HUD táctil. */
  requestPlacementConfirm(): void {
    if (this.store.getState().placing) this.events.emit('placementConfirm');
  }

  cancelPlacement(): void {
    if (!this.store.getState().placing) return;
    this.store.setState({ placing: null });
    this.haptics.play('tap');
  }

  /** Pausa o reanuda (solo con la partida en curso). */
  togglePause(force?: boolean): void {
    const state = this.store.getState();
    const paused = force ?? !state.paused;
    if (paused === state.paused || !inMatch(state)) return;
    if (paused) this.clock.pause();
    else this.clock.resume();
    this.store.setState({ paused, pendingOrder: null, shopOpen: false, trayOpen: false, placing: null, areaSelect: false });
    this.haptics.play(paused ? 'tap' : 'confirm');
    this.events.emit('pauseChanged', { paused });
  }

  /** Cierra la partida una sola vez (victoria o derrota). */
  endMatch(phase: 'won' | 'lost', reason: 'base' | 'objective'): void {
    const state = this.store.getState();
    if (!isPlaying(state)) return;
    this.store.setState({ match: { ...state.match, phase, reason }, selection: [], pendingOrder: null, placing: null, trayOpen: false, sheetOpen: false });
    if (phase === 'won') {
      const storage = safeStorage();
      const progress = loadProgress(storage);
      const chapters = state.chapterId && !progress.chapters.includes(state.chapterId) ? [...progress.chapters, state.chapterId] : progress.chapters;
      const won = { ...state, match: { ...state.match, phase } };
      const daily = state.dailyKey && dailyMet(dailyChallenge(state.dailyKey), won) ? recordDaily(progress.daily, state.dailyKey) : progress.daily;
      const script = getChapter(state.chapterId)?.mission?.script;
      const stars = { ...progress.stars };
      const changas = { ...progress.changas };
      const medals = { ...progress.medals };
      if (state.chapterId && script) {
        const id = state.chapterId;
        const earned = missionResult(state.match.stats, state.match.elapsed, missionPar(script), true).stars;
        stars[id] = Math.max(stars[id] ?? 0, earned);
        const made = state.sideGoals.filter((goal) => goal.status === 'done').map((goal) => goal.id);
        if (made.length) changas[id] = [...new Set([...(changas[id] ?? []), ...made])];
        medals[id] = bestMedal(medals[id], state.match.difficulty);
      }
      saveProgress(storage, { wins: progress.wins + 1, chapters, daily, stars, changas, medals });
    }
    this.haptics.play(phase === 'won' ? 'victory' : 'defeat');
    this.events.emit('matchEnded', { phase, reason });
  }

  /** Partida nueva con las mismas facciones y preferencias. */
  rematch(difficulty: Difficulty): void {
    const state = this.store.getState();
    this.begin(
      { factionId: state.factionId, difficulty, mapId: state.mapId, leaderId: state.leaderId, mode: state.mode, seats: state.seats, chapterId: state.chapterId, routeId: state.routeId, dailyKey: state.dailyKey },
      state.enemyFactionId,
      state.enemyLeaderId,
    );
  }

  /** Arranca el desafío del día: facción, rival, mapa y dificultad salen de la fecha. */
  startDaily(today: Date = new Date()): void {
    const challenge = dailyChallenge(dayKey(today));
    const leaderId = getLeader(challenge.factionId, null).id;
    this.begin({ factionId: challenge.factionId, difficulty: challenge.difficulty, mapId: challenge.mapId, leaderId, dailyKey: challenge.key }, challenge.enemyFactionId, challenge.enemyLeaderId);
    this.events.emit('alert', { text: `Desafío del día: ${challenge.goal.text.toLowerCase()}`, tone: 'good' });
  }

  /**
   * Arranca un capítulo del modo historia con su facción, líder, rival y mapa fijos. Las misiones
   * por objetivos aceptan dificultad y entrada; las escaramuzas del Camino usan la suya.
   */
  startChapter(chapterId: string, options: { level?: Difficulty; routeId?: string | null } = {}): void {
    const chapter = getChapter(chapterId);
    const mission = chapter?.mission;
    if (!chapter || !mission) return;
    const difficulty = mission.script ? (options.level ?? 'normal') : mission.difficulty;
    this.begin(
      { factionId: chapter.factionId, difficulty, mapId: chapter.mapId, leaderId: mission.leaderId, chapterId, routeId: options.routeId ?? null },
      mission.enemyFactionId,
      mission.enemyLeaderId,
    );
  }

  /** Vuelve al menú con el modo historia abierto. */
  openStory(chapterId: string | null = null): void {
    this.openSetup();
    this.events.emit('storyRequested', { chapterId });
  }

  /** Abre la guía ilustrada "Cómo jugar"; si es en partida, la deja en pausa detrás. */
  openHelp(): void {
    if (isPlaying(this.store.getState())) this.togglePause(true);
    this.tapFeedback();
    this.events.emit('helpRequested');
  }

  /**
   * Arranca la partida elegida en la pantalla de facciones y la recuerda para la próxima.
   * Rival `null`: al azar entre las otras cuatro; su líder siempre sale al azar.
   */
  startMatch(choice: MatchChoice, random: () => number = Math.random): void {
    const { factionId, rival } = choice;
    const others = (Object.keys(factions) as FactionId[]).filter((id) => id !== factionId);
    const enemyFactionId = rival ?? others[Math.floor(random() * others.length) % others.length];
    const enemyLeaders = factions[enemyFactionId].leaders;
    const enemyLeaderId = enemyLeaders[Math.floor(random() * enemyLeaders.length) % enemyLeaders.length].id;
    const leaderId = getLeader(factionId, choice.leaderId).id;
    const mode = choice.mode ?? 'duel';
    const seats = pickExtraSeats(mode, [factionId, enemyFactionId], random);
    saveLastSetup(safeStorage(), { factionId, enemyFactionId: rival, difficulty: choice.difficulty, mapId: choice.mapId, leaderId, mode });
    this.begin({ ...choice, leaderId, mode, seats }, enemyFactionId, enemyLeaderId);
  }

  /** La escena escucha `rematch` y se reinicia leyendo las facciones del store. */
  private begin(
    choice: Omit<MatchChoice, 'rival'> & { chapterId?: string | null; routeId?: string | null; dailyKey?: string | null; seats?: ExtraSeats },
    enemyFactionId: FactionId,
    enemyLeaderId: string,
  ): void {
    const state = this.store.getState();
    const { factionId, difficulty, mapId, leaderId, mode = 'duel', seats = {}, chapterId = null, routeId = null, dailyKey = null } = choice;
    this.clock.resume();
    this.store.setState({
      ...createInitialState(factionId, state.preferences, { difficulty, enemyFactionId, mapId, leaderId, enemyLeaderId, mode, seats, chapterId, routeId, dailyKey }),
      hudCollapsed: state.hudCollapsed,
    });
    this.haptics.play('confirm');
    this.events.emit('rematch', { difficulty });
  }

  /** Compra el próximo nivel de una mejora de la tienda. */
  buyUpgrade(id: UpgradeId): boolean {
    const state = this.store.getState();
    if (!isPlaying(state)) return false;
    const offer = offerFor(upgradeById[id], state.upgrades, state.level, state.influence);
    if (offer.status === 'maxed') {
      this.deny(`${offer.upgrade.name} ya está al máximo`);
      return false;
    }
    if (offer.status === 'locked') {
      this.deny(`${offer.upgrade.name} ${roman(offer.tier)} pide N${offer.needsLevel}`);
      return false;
    }
    const patch = applySpend(state, offer.cost);
    if (!patch) {
      this.deny(`Necesitás ${offer.cost} de Influencia`);
      return false;
    }
    const upgrades = { ...state.upgrades, [id]: offer.tier };
    this.store.setState({ ...patch, upgrades, populationCap: shopBonuses(upgrades).populationCap });
    this.haptics.play('levelUp');
    this.events.emit('upgradeBought', { id, tier: offer.tier });
    this.events.emit('alert', { text: `Mejora: ${offer.upgrade.name} ${roman(offer.tier)}`, tone: 'good' });
    return true;
  }

  /** Vuelve a la pantalla de elección de facción. */
  openSetup(): void {
    this.clock.resume();
    this.store.setState((state) => ({ match: { ...state.match, phase: 'setup' }, paused: false, placing: null }));
    this.tapFeedback();
  }

  /** Un punto estratégico cambió de manos: vibra si es tuyo y avisa al HUD. */
  pointChanged(name: string, team: Team | null, previous: Team | null): void {
    if (team === 'player') this.haptics.play('capture');
    else if (previous === 'player') this.haptics.play('lost');
    this.events.emit('pointChanged', { name, team, previous });
  }

  /** Novedades de los recolectables: aparece uno, lo levantás o lo entregás vos, o se lo lleva el rival. */
  relicNews(text: string, mood: 'spawned' | 'mine' | 'theirs'): void {
    this.haptics.play(mood === 'mine' ? 'relic' : mood === 'theirs' ? 'alert' : 'tap');
    this.events.emit('alert', { text, tone: mood === 'theirs' ? 'bad' : 'good' });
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
    this.store.setState({ selection, pendingOrder, ...(changed ? { sheetOpen: false } : {}) });
    if (feedback === 'silent' || !changed || !selection.length) return;
    this.haptics.play(feedback === 'box' && selection.length > 1 ? 'boxSelect' : 'select');
  }

  deselect(): void {
    this.store.setState({ selection: [], pendingOrder: null, sheetOpen: false });
  }

  focusUnits(ids: string[]): void {
    this.events.emit('selectIdsRequested', { ids });
  }

  selectAllArmy(): void {
    this.events.emit('selectAllRequested');
  }

  /** Elige las tropas que llevan rato quietas y lleva la cámara hasta ellas. */
  selectIdleTroops(): boolean {
    const state = this.store.getState();
    if (!isPlaying(state) || !state.idleUnits.length) return false;
    this.events.emit('selectIdsRequested', { ids: state.idleUnits });
    this.events.emit('centerCamera');
    return true;
  }

  /** Gira el mundo un cuarto de vuelta (botones ⟲ ⟳ o teclas Z y X). */
  turnView(direction: 1 | -1): void {
    if (!inMatch(this.store.getState())) return;
    this.haptics.play('turn');
    this.events.emit('viewTurn', { direction });
  }

  /** Abre el recuadro que sigue a estas tropas; sin ids usa la selección (tecla F). */
  followTroops(ids?: string[], pinned = false): boolean {
    const state = this.store.getState();
    const troops = ids ?? commandable(state).map((unit) => unit.id);
    if (!inMatch(state) || !troops.length) {
      if (!ids) this.events.emit('notice', { text: 'Elegí tropas para seguirlas en el recuadro' });
      return false;
    }
    if (ids && state.follow?.pinned) return false;
    if (!state.follow) this.haptics.play('tap');
    this.store.setState({ follow: { ids: troops, pinned: pinned || Boolean(state.follow?.pinned), showing: 'troops' } });
    return true;
  }

  closeFollow(): void {
    if (!this.store.getState().follow) return;
    this.store.setState({ follow: null });
  }

  /** Tecla F: abre con la selección o cierra si ya está abierto. */
  toggleFollow(): void {
    if (this.store.getState().follow) {
      this.haptics.play('tap');
      this.closeFollow();
    } else this.followTroops(undefined, true);
  }

  toggleFollowPin(): void {
    const follow = this.store.getState().follow;
    if (!follow) return;
    this.haptics.play('tap');
    this.store.setState({ follow: { ...follow, pinned: !follow.pinned } });
  }

  /** Intercambia la vista grande con la del recuadro. */
  swapFollow(): void {
    const follow = this.store.getState().follow;
    if (!follow) return;
    this.haptics.play('select');
    this.store.setState({ follow: { ...follow, showing: follow.showing === 'troops' ? 'spot' : 'troops' } });
    this.events.emit('followSwap');
  }

  /** Botón u atajo de orden: las de destino esperan un toque en el mapa, el resto sale ya. */
  requestOrder(kind: OrderKind): boolean {
    const state = this.store.getState();
    if (!isPlaying(state)) return false;
    if (!commandable(state).length) {
      this.deny('Seleccioná tropas primero');
      return false;
    }
    if (needsTarget(kind)) {
      const pendingOrder = state.pendingOrder === kind ? null : kind;
      this.store.setState({ pendingOrder, placing: null });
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
    this.events.emit('cameraJump', { u, v, glide: true });
  }

  /** Barrer el minimapa con el dedo: la cámara va pegada a él (el minimapa marca los topes). */
  sweepCamera(u: number, v: number): void {
    this.events.emit('cameraJump', { u, v, glide: false });
  }

  tapFeedback(): void {
    this.haptics.play('tap');
  }

  /**
   * En las misiones del modo historia no se produce, no se construye y no hay tienda:
   * la tropa crece sumando gente en el camino. Lo avisa una vez por intento.
   */
  private inMission(state: GameState): boolean {
    if (!state.mission) return false;
    this.deny('En esta misión no se produce: sumá gente en el camino');
    return true;
  }

  /** ¿Este navegador deja vibrar? Si no, los ajustes lo dicen en vez de ofrecer algo que no anda. */
  canVibrate(): boolean {
    return this.haptics.isSupported();
  }

  /** Vibración (y su sonido) de un momento del juego que no pasa por un botón. */
  feel(kind: HapticKind): void {
    this.haptics.play(kind);
  }

  /** Abre o cierra la bandeja de producción (botón Producir o la ficha del Centro de Mando). */
  toggleTray(open?: boolean): void {
    const state = this.store.getState();
    const next = open ?? !state.trayOpen;
    if (next === state.trayOpen || (next && (!isPlaying(state) || this.inMission(state)))) return;
    this.haptics.play('tap');
    this.store.setState({ trayOpen: next, ...(next ? { shopOpen: false, sheetOpen: false } : {}) });
  }

  /** Abre o cierra la tienda de mejoras (solo durante la partida). */
  toggleShop(open?: boolean): void {
    const state = this.store.getState();
    const next = open ?? !state.shopOpen;
    if (next === state.shopOpen || (next && (!isPlaying(state) || this.inMission(state)))) return;
    this.haptics.play('tap');
    this.store.setState({ shopOpen: next, ...(next ? { trayOpen: false, sheetOpen: false } : {}) });
  }

  /** Los menús avisan cuándo tapan toda la plaza (y dejan de gastar batería en dibujarla). */
  setCurtain(curtain: boolean): void {
    this.store.setState({ curtain });
  }

  /** Abre o cierra la ficha de papel de la única tropa elegida. */
  toggleSheet(open?: boolean): void {
    const state = this.store.getState();
    const next = open ?? !state.sheetOpen;
    if (next === state.sheetOpen || (next && state.selection.length !== 1)) return;
    this.haptics.play('tap');
    this.store.setState({ sheetOpen: next });
  }

  toggleHud(): void {
    this.haptics.play('tap');
    this.store.setState((state) => ({ hudCollapsed: !state.hudCollapsed }));
  }

  /** Táctil: arma (o desarma) la caja de selección para el próximo arrastre. */
  toggleAreaSelect(force?: boolean): void {
    const state = this.store.getState();
    const next = force ?? !state.areaSelect;
    if (next === state.areaSelect || (next && !isPlaying(state))) return;
    this.haptics.play('tap');
    this.store.setState({ areaSelect: next, pendingOrder: next ? null : state.pendingOrder, placing: next ? null : state.placing });
  }

  setJoystick(x: number, y: number): void {
    this.store.setState({ joystick: { x, y } });
  }

  /** Volumen de efectos o música (0..1), se guarda al toque. Con preview suena un toque de muestra. */
  setVolume(channel: VolumeChannel, value: number, preview = false): void {
    this.savePreference({ [channel]: Math.round(Math.max(0, Math.min(1, value)) * 100) / 100 });
    if (preview && channel === 'sfxVolume') this.haptics.play('tap');
  }

  setHapticsEnabled(enabled: boolean): void {
    this.haptics.setEnabled(enabled);
    this.savePreference({ haptics: enabled });
    if (enabled) this.haptics.play('confirm');
  }

  /** Fuerza de la vibración; null la apaga. Al elegirla se siente una muestra. */
  setHapticLevel(level: HapticLevel | null): void {
    if (!level) {
      this.setHapticsEnabled(false);
      return;
    }
    this.haptics.setLevel(level);
    this.savePreference({ hapticLevel: level });
    this.setHapticsEnabled(true);
  }

  /** Menos movimiento: el mundo achica sacudidas, partículas y giros. */
  setReducedMotion(reduced: boolean): void {
    this.savePreference({ reducedMotion: reduced });
    this.haptics.play('tap');
  }

  /** Ajustes del celular: joystick, mano hábil y pantalla completa. */
  setTouchSwitch(key: TouchSwitch, on: boolean): void {
    this.savePreference({ [key]: on });
    this.haptics.play('tap');
  }

  private savePreference(patch: Partial<Preferences>): void {
    const preferences = { ...this.store.getState().preferences, ...patch };
    this.store.setState({ preferences });
    savePreferences(safeStorage(), preferences);
  }

  deny(reason: string): void {
    this.haptics.play('denied');
    this.events.emit('denied', { reason });
  }
}

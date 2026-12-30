import Phaser from 'phaser';
import { spatialize } from '../audio/mixing';
import type { SfxId } from '../audio/sfxRecipes';
import type { SoundEngine } from '../audio/soundEngine';
import type { GameActions } from '../core/actions';
import type { EventBus, GameEvents } from '../core/events';
import { commandable, inMatch, isPlaying, type GameState, type Team } from '../core/gameState';
import { assignGroup, boxSelection, clickSelection, pruneGroups, type ControlGroups, type ScreenRect } from '../core/selection';
import type { Store } from '../core/store';
import type { WorldProbe } from '../core/worldProbe';
import { getBuilding, getFaction, type FactionDef } from '../factions';
import { hexToNumber } from '../factions/types';
import { buildLayout, type Footprint, type MapLayout } from '../maps/layout';
import { getMap, getMatchMap } from '../maps';
import { seatFaction } from '../core/seats';
import { Alliances, getMode, modes, perTeam } from '../core/teams';
import { isFoeOfPlayer, setTintAlliances } from '../world/teamTint';
import type { GridPoint, MapDef } from '../maps/types';
import { AttackWatch } from '../match/attackWatch';
import { IdleWatch, sameIds } from '../match/idleWatch';
import type { Director } from '../match/director';
import { MatchDirector } from '../match/matchDirector';
import { MissionDirector } from '../match/missionDirector';
import { getChapter, isScripted } from '../story/chapters';
import type { SpeakerIcon } from '../story/missionScript';
import { buildMissionScript } from '../story/missionSetup';
import { loadProgress, safeStorage } from '../core/preferences';
import { footprintAt, placementProblem, problemText, validCells } from '../match/placement';
import type { CombatRole } from '../units/battleSim';
import type { OrderKind } from '../units/orders';
import { Army, type ArmyDeath, type WorldCue } from '../world/army';
import { CameraController } from '../world/cameraController';
import { FollowCamera } from '../world/followCamera';
import type { WorldEntity } from '../world/entity';
import { HitStop, hitStopMs } from '../world/hitStop';
import { gridToWorld, mapWorldBounds, worldToGrid } from '../world/isoMath';
import { PlacementGhost } from '../world/placementGhost';
import { SelectionInput, type SelectionIntents } from '../world/selectionInput';
import { StrategicPoint } from '../world/strategicPoint';
import { pixelScale, textureKeys } from '../world/textureFactory';
import { buildWorld } from '../world/worldBuilder';
import { fromView, toView } from '../world/viewRotation';
import { ViewTurn } from '../world/viewTurn';
import type { RelicKind } from '../match/relics';
import { MapLife } from '../world/ambient/mapLife';
import { WorldFx } from '../world/worldFx';
import { pixelAudit, type AuditNode } from '../world/pixelAudit';

export interface BattleServices {
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  probe?: WorldProbe;
  /** Sin sonido (tests o navegador sin Web Audio) el mundo sigue igual. */
  sound?: Pick<SoundEngine, 'play'>;
  /** Ganchito para depurar y para el E2E (terminar la partida al instante). */
  registerDebug?(api: BattleDebug): void;
}

export interface BattleDebug {
  finish(phase: 'won' | 'lost'): void;
  /** Con el modo construcción abierto, coloca en el primer lugar válido. */
  placeAnywhere(): void;
  /** Hace explotar algo rompible del mapa; false si no queda nada. */
  boom(): boolean;
  /** Vecinos, autos y cosas rotas del mapa. */
  life(): { civilians: number; cars: number; broken: number };
  /** Zoom actual de la cámara. */
  zoom(): number;
  /** Casilla que mira el centro de la cámara. */
  view(): { col: number; row: number };
  /** ¿Se está dibujando la plaza? No, con un menú que la tapa entera. */
  worldDrawn(): boolean;
  /** Recuadro de seguimiento: si se dibuja y qué mira. */
  follow(): { visible: boolean; x: number; y: number; width: number };
  /** Toca el Centro de Mando de un bando como lo haría el jugador. */
  tapBase(team: Team): boolean;
  /** Pone un recolectable a los pies de una tropa del jugador. */
  relic(kind: RelicKind): boolean;
  relics(): { onMap: number; carried: number; delivered: Record<Team, number> };
  /** Muestra un globo sobre la primera tropa del jugador; devuelve cuántos globos hay. */
  emote(): number;
  /** Lo que en escena se sale de la regla pixel (vacío si está todo bien). */
  pixelAudit(): string[];
}

const syncEveryMs = 150;
const doubleRecallMs = 400;
/** Pantalla de celular (parada o apaisada): arranca un escalón más lejos, para ver más plaza. */
const smallScreen = 600;
/** Desde esta fuerza una explosión en pantalla se siente en la mano. */
const rumblePower = 0.7;
/** Paseo de la cámara detrás del menú: una vuelta lenta alrededor del objetivo del mapa. */
const stroll = { cols: 6, periodMs: 90_000 };

/** Color de cada orden en el mapa (marcadores y anillos). */
const orderColors: Record<OrderKind, number> = {
  move: 0x7dff8a,
  attack: 0xff5a5a,
  patrol: 0x9fd4ff,
  defend: 0xf6c445,
  guard: 0xc59bff,
  returnBase: 0xffffff,
  repair: 0x5ad1c8,
  stop: 0x9aa1b0,
};

/** Arranque parejo: 2 cuerpo a cuerpo y 1 a distancia por bando, junto al punto de reunión y en espejo. */
const startingSquad: Array<[CombatRole, number, number]> = [
  ['melee', 0, -0.5], ['melee', 1, 0.5], ['ranged', -1, -0.5],
];

/** Batalla en el mapa elegido: mundo pixel, combate simulado, selección RTS y órdenes. */
export class BattleScene extends Phaser.Scene implements SelectionIntents {
  private cameraController!: CameraController;
  private followCamera!: FollowCamera;
  private selectionInput!: SelectionInput;
  private fx!: WorldFx;
  private army!: Army;
  private life!: MapLife;
  private director!: Director;
  /** Misión por objetivos del modo historia (null en escaramuza). */
  private mission: MissionDirector | null = null;
  private layout!: MapLayout;
  private map!: MapDef;
  private points: StrategicPoint[] = [];
  private teamColors!: Record<Team, number>;
  private selected: string[] = [];
  private groups: ControlGroups = {};
  private lastRecall: { slot: number; at: number } | null = null;
  private sinceSync = 0;
  private cleanups: Array<() => void> = [];
  private ghost: PlacementGhost | null = null;
  /** Casilla marcada para construir (en táctil, el segundo toque o el botón confirman). */
  private placingSpot: Footprint | null = null;
  private viewTurn: ViewTurn | null = null;
  private relayoutWorld: () => void = () => undefined;

  constructor(private readonly services: BattleServices) {
    super('battle');
  }

  private get factions(): Record<Team, FactionDef> {
    const state = this.services.store.getState();
    return perTeam((team) => getFaction(seatFaction(state, team)));
  }

  /** Bandos de la partida: el modo elegido, o mano a mano en el modo historia. */
  private alliances = new Alliances();

  private readonly hitStop = new HitStop();
  private attackWatch = new AttackWatch();
  private idleWatch = new IdleWatch();

  private reducedMotion = (): boolean => this.services.store.getState().preferences.reducedMotion;

  create(): void {
    const { store } = this.services;
    const state = store.getState();
    const scripted = isScripted(state.chapterId);
    const mode = scripted ? modes.duel : getMode(state.mode);
    this.alliances = new Alliances(mode);
    setTintAlliances(this.alliances);
    const map = scripted ? getMap(state.mapId) : getMatchMap(state.mapId, mode.id);
    this.map = map;
    const factions = this.factions;
    this.points = [];
    this.selected = [];
    this.groups = {};
    this.lastRecall = null;
    this.sinceSync = 0;
    this.cleanups = [];
    this.ghost = null;
    this.placingSpot = null;
    this.teamColors = perTeam((team) => hexToNumber(factions[team].palette.primary));
    this.tweens.timeScale = 1;
    this.attackWatch = new AttackWatch();
    this.idleWatch = new IdleWatch();
    this.cameras.main.setBackgroundColor('#1a1c2c');
    this.cameras.main.setRoundPixels(true);
    // El giro arranca derecho en cada partida (también al revancha): todo lo que sigue proyecta con él.
    this.viewTurn = null;
    this.fx = new WorldFx(this, this.reducedMotion);
    this.layout = buildLayout(map, !scripted, this.alliances.seats);
    store.setState({ viewQuarter: 0 });
    const turnBase = new ViewTurn({
      scene: this,
      mapSide: map.cols,
      lockCamera: (locked) => this.cameraController.setLocked(locked),
      jumpTo: (x, y) => this.cameraController.jumpTo(x, y),
      relayout: () => this.relayoutWorld(),
      turned: (quarter) => store.setState({ viewQuarter: quarter }),
      reducedMotion: this.reducedMotion,
      ground: () => world.ground,
    });
    const world = buildWorld(this, map, this.layout);
    this.relayoutWorld = () => {
      world.relayout();
      this.army.relayout();
      this.life.relayout();
      this.points.forEach((point) => point.relayout());
      this.mission?.relayout();
    };
    const written = getChapter(state.chapterId)?.mission?.script;
    const script =
      written && state.chapterId
        ? buildMissionScript(state.chapterId, written, { level: state.match.difficulty, routeId: state.routeId, done: loadProgress(safeStorage()).changas })
        : undefined;
    // En las misiones los puntos estratégicos no se disputan: el guion dice a dónde ir.
    if (!script) this.spawnPoints();

    this.army = new Army(this, {
      nav: this.layout.nav,
      rally: this.layout.rally,
      alliances: this.alliances,
      factions,
      teamColors: this.teamColors,
      fx: this.fx,
      reducedMotion: this.reducedMotion,
      onDeath: (death) => this.onUnitGone(death),
      onRepaired: (_id, team) => {
        if (team === 'player') this.services.actions.alert('Edificio reparado', 'good');
      },
      onCue: (cue, x, y) => this.onWorldCue(cue, x, y),
      onHurt: (team, x, y, structure) => this.onHurt(team, x, y, structure),
    });
    this.life = new MapLife(this, {
      map,
      layout: this.layout,
      props: world.props,
      troops: () => this.army.simUnits().filter((unit) => !unit.isStatic).map((unit) => unit.pos),
      fx: this.fx,
      reducedMotion: this.reducedMotion,
      onBreak: (x, y, vehicle) => this.playCue(vehicle ? 'vehicleDeath' : 'structureHit', x, y),
    });
    this.fx.onExplosion = (x, y, power) => {
      this.life.blast(x, y, power);
      if (power >= rumblePower && this.onScreen(x, y)) this.services.actions.feel('boom');
    };
    this.fx.onBoom = (x, y, power) => this.playSfx('explosion', x, y, Math.min(1, 0.5 + power * 0.7));
    const rules = {
      scene: this,
      army: this.army,
      layout: this.layout,
      map,
      store,
      actions: this.services.actions,
      events: this.services.events,
      factions,
      teamColors: this.teamColors,
      alliances: this.alliances,
      fx: this.fx,
      focus: (team: Team) => this.armyFocus(team),
    };
    this.mission = script ? new MissionDirector({ ...rules, script, panTo: (x, y) => this.cameraController.panTo(x, y, 700) }) : null;
    this.director = this.mission ?? new MatchDirector({ ...rules, points: this.points });
    this.services.registerDebug?.({
      finish: (phase) => this.director.forceEnd(phase),
      placeAnywhere: () => {
        const cell = validCells(this.director.placementWorld('player'))[0];
        if (cell && this.isPlacing()) this.tryPlace({ ...cell, w: 1, d: 1 });
      },
      boom: () => {
        const at = this.life.firstBreakable();
        if (at) this.fx.explosion(at.x, at.y, pixelScale);
        return Boolean(at);
      },
      life: () => this.life.stats(),
      zoom: () => this.cameras.main.zoom,
      view: () => worldToGrid(this.cameras.main.midPoint.x, this.cameras.main.midPoint.y),
      worldDrawn: () => this.cameras.main.visible,
      follow: () => this.followCamera.info(),
      tapBase: (team) => {
        const base = this.army.get(this.director.baseIdOf(team));
        if (base) this.selectUnit(base, false);
        return Boolean(base);
      },
      relic: (kind) => this.director.debugRelic(kind),
      relics: () => this.director.relicStats(),
      emote: () => {
        const id = this.army.ids('player')[0];
        if (id) this.army.emotes.force(id, 'heart');
        return this.army.emotes.visible();
      },
      pixelAudit: () => pixelAudit(this.children.list as unknown as AuditNode[]),
    });
    if (!this.mission) this.spawnStartingSquads();

    const bounds = mapWorldBounds(map.cols, map.rows);
    this.followCamera = new FollowCamera(this, this.army, {
      close: (reason) => {
        this.services.actions.closeFollow();
        if (reason === 'fallen') this.services.actions.alert('Cayeron las tropas que seguías', 'bad');
      },
      updateIds: (ids) => store.setState((state) => (state.follow ? { follow: { ...state.follow, ids } } : {})),
    });
    this.selectionInput = new SelectionInput(this, this);
    this.cameraController = new CameraController(
      this,
      {
        joystick: () => store.getState().joystick,
        isBoxing: () => this.selectionInput.isBoxing(),
        twist: (direction) => this.services.actions.turnView(direction),
        twoFingerTap: () => this.stepBack(),
        zoomNotch: () => this.services.actions.feel('tick'),
      },
      Math.min(this.scale.width, this.scale.height) < smallScreen ? 2 / 3 : 1,
      { cols: map.cols, rows: map.rows },
    );
    if (this.services.probe) this.services.probe.speakerAt = this.speakerAt;
    const start = this.mission?.startFocus;
    const home = start ? gridToWorld(start.col, start.row) : gridToWorld(this.layout.rally.player.col + 1, this.layout.rally.player.row - 1);
    this.cameras.main.centerOn(home.x, home.y);
    this.fx.ambientPapers(bounds);

    this.viewTurn = turnBase;
    this.bindServices();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanups.forEach((cleanup) => cleanup());
      this.endPlacement();
      this.director.destroy();
      this.life.destroy();
    });
    if (!this.mission) this.time.delayedCall(600, () => this.services.actions.alert(`Tomá los puntos y ${map.objective.name}, o derribá su Centro de Mando`, 'good'));
  }

  /** Arranque parejo de la escaramuza, junto al punto de reunión y en espejo. */
  private spawnStartingSquads(): void {
    const rally = this.layout.rally;
    startingSquad.forEach(([role, dc, dr]) => this.army.spawn('player', role, { col: rally.player.col + dc, row: rally.player.row + dr }));
    this.alliances.rivals.forEach((team) => {
      // Mismo escuadrón que el tuyo, del lado de su rally que mira al centro del mapa.
      const toward = { col: Math.sign(this.map.cols / 2 - rally[team].col) || 1, row: Math.sign(this.map.rows / 2 - rally[team].row) || 1 };
      startingSquad.forEach(([role, dc, dr]) => {
        // El primer rival mantiene el espejo de siempre (su rally está transpuesto al tuyo).
        const spot = team === 'enemy'
          ? { col: rally.enemy.col + dr, row: rally.enemy.row + dc }
          : { col: rally[team].col + Math.abs(dr) * toward.col + dc * 0.5, row: rally[team].row + Math.abs(dc) * toward.row + dr * 0.5 };
        this.army.spawn(team, role, spot, { kind: 'guard', anchor: spot });
      });
    });
    this.services.store.setState({ population: startingSquad.length });
  }

  update(_time: number, delta: number): void {
    const covered = this.isCovered();
    this.cameras.main.setVisible(!covered);
    if (covered) return;
    // Mientras gira la maqueta el mundo queda quieto: solo se mueve el giro.
    if (this.viewTurn?.turning) return;
    this.cameraController.update(delta);
    this.followCamera.update(inMatch(this.services.store.getState()) ? this.services.store.getState().follow : null, delta);
    // Con la partida cerrada el mundo queda congelado detrás de la pantalla final.
    const frozen = this.updateHitStop();
    if (this.services.store.getState().match.phase === 'setup') this.strollBehindMenu();
    // El barrio sigue vivo detrás de los menús; solo se detiene en pausa o en un impacto.
    if (!frozen && !this.services.store.getState().paused) this.life.update(delta);
    if (!isPlaying(this.services.store.getState()) || frozen) return;
    this.army.update(delta);
    this.director.update(delta);
    this.sinceSync += delta;
    if (this.sinceSync >= syncEveryMs) {
      this.sinceSync = 0;
      this.pushSelection('silent');
      this.pushMinimap();
      this.pushIdle();
    }
  }

  /** Detrás del menú la cámara pasea por la plaza, así la portada es el juego y no un fondo. */
  private strollBehindMenu(): void {
    if (this.reducedMotion()) return;
    const angle = (this.time.now / stroll.periodMs) * Math.PI * 2;
    const at = gridToWorld(this.map.cols / 2 + Math.cos(angle) * stroll.cols, this.map.rows / 2 + Math.sin(angle) * stroll.cols);
    this.cameraController.followTo(at.x, at.y);
  }

  /** Hay un menú que tapa toda la plaza. */
  private isCovered(): boolean {
    const { curtain, match } = this.services.store.getState();
    return curtain && match.phase === 'setup';
  }

  private onScreen(x: number, y: number): boolean {
    return this.cameras.main.worldView.contains(x, y);
  }

  /** Quien habla: el protagonista en el mapa o, si es un líder, su Centro de Mando. */
  private speakerAt = (icon: SpeakerIcon): { x: number; y: number } | null => {
    const [kind, id] = icon.split(':');
    const own = id === this.services.store.getState().factionId;
    const who = kind === 'hero' ? this.army.hero(id) : this.army.get(this.director.baseIdOf(own ? 'player' : 'enemy'));
    if (!who?.active || !this.onScreen(who.x, who.headY)) return null;
    const { worldView, zoom } = this.cameras.main;
    return { x: (who.x - worldView.x) * zoom, y: (who.headY - worldView.y) * zoom };
  };

  // ── Sonido del mundo y pausa de impacto ─────────────────────────────

  private onWorldCue(cue: WorldCue, x: number, y: number): void {
    this.playCue(cue, x, y);
    this.life.onCue(cue, x, y);
    if (cue === 'vehicleDeath' || cue === 'collapse') this.freeze(hitStopMs[cue]);
  }

  private playCue(cue: WorldCue, x: number, y: number): void {
    this.playSfx(cue, x, y);
  }

  private playSfx(id: SfxId, x: number, y: number, level = 1): void {
    const { pan, gain } = spatialize({ x, y }, this.cameras.main.worldView);
    this.services.sound?.play(id, { pan, gain: gain * level });
  }

  private freeze(durationMs: number): void {
    if (this.reducedMotion()) return;
    if (this.hitStop.trigger(this.time.now, durationMs)) this.tweens.timeScale = 0;
  }

  /** true mientras el mundo está congelado por un impacto fuerte. */
  private updateHitStop(): boolean {
    if (this.hitStop.isFrozen(this.time.now)) return true;
    if (this.tweens.timeScale === 0) this.tweens.timeScale = 1;
    return false;
  }

  // ── Avisos: dónde te atacan y quién está quieto ─────────────────────

  private onHurt(team: Team, x: number, y: number, structure: boolean): void {
    if (team !== 'player') return;
    const grid = worldToGrid(x, y);
    const { alert } = this.attackWatch.report(grid.col / this.map.cols, grid.row / this.map.rows, this.time.now, this.onScreen(x, y));
    // El Centro de Mando y los edificios ya tienen su aviso; acá solo las tropas.
    if (alert && !structure) this.services.actions.alert('¡Atacan a tus tropas! Mirá el minimapa', 'bad');
  }

  private pushIdle(): void {
    const { store } = this.services;
    const idle = this.idleWatch.update(this.army.idleIds('player'), this.time.now);
    if (!sameIds(idle, store.getState().idleUnits)) store.setState({ idleUnits: idle });
  }

  // ── SelectionIntents ────────────────────────────────────────────────

  hasPendingOrder = (): boolean => this.services.store.getState().pendingOrder !== null;

  /** Tropa propia (los edificios se pueden elegir para ver su ficha, pero no reciben órdenes). */
  private isOwnTroop(id: string): boolean {
    const entity = this.army.get(id);
    return entity?.team === 'player' && !entity.isStructure;
  }

  hasCommandable = (): boolean => this.selected.some((id) => this.isOwnTroop(id));

  pick = (worldX: number, worldY: number, slop: number): WorldEntity | undefined => this.army.pick(worldX, worldY, slop);

  selectUnit(unit: WorldEntity, additive: boolean): void {
    if (unit.isStructure) {
      // Con tropas, tocar uno rival lo ataca y uno propio dañado lo repara. Si no, se elige y su
      // ficha cuenta para qué sirve y qué se puede hacer con él.
      if (this.hasCommandable() && isFoeOfPlayer(unit.team)) return this.issueAt('attack', unit.x, unit.y, unit);
      if (this.hasCommandable() && this.army.canRepair(unit.unitId)) return this.issueAt('repair', unit.x, unit.y, unit);
      return this.setSelected([unit.unitId], 'single');
    }
    if (unit.team !== 'player') return this.setSelected([unit.unitId], 'single');
    const own = this.selected.filter((id) => this.isOwnTroop(id));
    this.setSelected(clickSelection(own, unit.unitId, additive), 'single');
  }

  selectSameType(unit: WorldEntity): void {
    if (unit.isStructure) return;
    this.setSelected(this.army.sameTypeOnScreen(unit.unitId, this.cameras.main), 'box');
  }

  selectBox(rect: ScreenRect, additive: boolean): void {
    const inside = this.army.inScreenRect(rect, this.cameras.main, 'player');
    const own = this.selected.filter((id) => this.isOwnTroop(id));
    this.setSelected(boxSelection(own, inside, additive), 'box');
  }

  clearSelection(): void {
    if (this.selected.length) this.setSelected([], 'silent');
  }

  command(worldX: number, worldY: number, unit: WorldEntity | undefined): void {
    if (unit && isFoeOfPlayer(unit.team)) this.issueAt('attack', worldX, worldY, unit);
    else if (unit?.isStructure && this.army.canRepair(unit.unitId)) this.issueAt('repair', worldX, worldY, unit);
    else this.issueAt('move', worldX, worldY, undefined);
  }

  completePending(worldX: number, worldY: number, unit: WorldEntity | undefined): void {
    const kind = this.services.store.getState().pendingOrder;
    if (!kind) return;
    if (kind === 'repair') {
      if (unit?.isStructure && this.army.canRepair(unit.unitId)) this.issueAt('repair', worldX, worldY, unit);
      else this.services.actions.deny('Tocá un edificio tuyo que esté dañado');
      return;
    }
    this.issueAt(kind, worldX, worldY, unit && isFoeOfPlayer(unit.team) ? unit : undefined);
  }

  cancelPending(): void {
    this.services.actions.cancelOrder();
  }

  charge(worldX: number, worldY: number): void {
    this.issueAt('attack', worldX, worldY, undefined);
  }

  /** Toque con dos dedos: el "clic derecho en la nada" del celular, deshace de a un paso. */
  private stepBack(): void {
    const { store, actions } = this.services;
    const { placing, pendingOrder } = store.getState();
    if (placing) actions.cancelPlacement();
    else if (pendingOrder) actions.cancelOrder();
    else if (this.selected.length) {
      actions.feel('tick');
      this.clearSelection();
      actions.deselect();
    }
  }

  longPressFeedback(): void {
    this.services.actions.feel('select');
  }

  countInBox = (rect: ScreenRect): number => this.army.inScreenRect(rect, this.cameras.main, 'player').length;

  boxTick(): void {
    this.services.actions.feel('tick');
  }

  isMenuOpen = (): boolean => this.services.store.getState().trayOpen;

  isAreaArmed = (): boolean => this.services.store.getState().areaSelect;

  disarmArea(): void {
    this.services.actions.toggleAreaSelect(false);
  }

  isPlacing = (): boolean => this.services.store.getState().placing !== null;

  placementMove(worldX: number, worldY: number): void {
    if (this.ghost) this.previewSpot(footprintAt(worldToGrid(worldX, worldY)));
  }

  placementTap(worldX: number, worldY: number, touch: boolean): void {
    const spot = footprintAt(worldToGrid(worldX, worldY));
    // En táctil el primer toque marca el lugar y el segundo (en la misma casilla) confirma.
    if (touch && (spot.col !== this.placingSpot?.col || spot.row !== this.placingSpot?.row)) {
      this.previewSpot(spot);
      this.services.actions.tapFeedback();
      return;
    }
    this.tryPlace(spot);
  }

  placementCancel(): void {
    this.services.actions.cancelPlacement();
  }

  // ── Colocación de edificios ─────────────────────────────────────────

  private beginPlacement(): void {
    this.endPlacement();
    const world = this.director.placementWorld('player');
    const building = getBuilding(this.factions.player.id, this.services.store.getState().placing?.buildingId);
    this.ghost = new PlacementGhost(this, textureKeys.building(building.id), this.reducedMotion());
    this.ghost.showZone(validCells(world));
    this.input.setDefaultCursor('copy');
  }

  private endPlacement(): void {
    this.ghost?.destroy();
    this.ghost = null;
    this.placingSpot = null;
    this.input.setDefaultCursor('default');
  }

  private previewSpot(spot: Footprint): void {
    const problem = placementProblem(this.director.placementWorld('player'), spot);
    this.placingSpot = spot;
    this.ghost?.moveTo(spot, !problem);
    this.services.actions.setPlacementPreview({ hasSpot: true, valid: !problem, problem: problem ? problemText[problem] : null });
  }

  private tryPlace(spot: Footprint): void {
    const problem = placementProblem(this.director.placementWorld('player'), spot);
    if (problem) {
      this.previewSpot(spot);
      this.services.actions.deny(problemText[problem]);
      return;
    }
    const at = gridToWorld(spot.col + 0.5, spot.row + 0.5);
    if (this.services.actions.confirmPlacement(spot.col, spot.row)) this.fx.shockwave(at.x, at.y, 0x7dff8a);
  }

  // ── Órdenes y selección ─────────────────────────────────────────────

  private issueAt(kind: OrderKind, worldX: number, worldY: number, target: WorldEntity | undefined): void {
    const grid = worldToGrid(worldX, worldY);
    const point: GridPoint = { col: grid.col, row: grid.row };
    const count = this.army.issue(this.selected, kind, point, target?.unitId ?? null);
    if (count) {
      this.army.acknowledge(this.selected);
      this.followIfFar(kind, worldX, worldY);
      if (target && kind === 'repair') {
        this.fx.orderMarker(target.x, target.y, orderColors.repair, 'move');
      } else if (target) {
        target.markTargeted();
        this.fx.orderMarker(target.x, target.y, orderColors.attack, 'attack');
      } else {
        this.fx.orderMarker(worldX, worldY, orderColors[kind], kind === 'attack' ? 'attack' : kind === 'patrol' ? 'patrol' : 'move');
      }
    }
    this.services.actions.orderIssued(kind, count);
  }

  /** Mandar tropas fuera de la vista abre el recuadro que las sigue, para no perderlas. */
  private followIfFar(kind: OrderKind, worldX: number, worldY: number): void {
    if (kind === 'repair' || this.cameras.main.worldView.contains(worldX, worldY)) return;
    const troops = commandable(this.services.store.getState()).map((unit) => unit.id);
    this.services.actions.followTroops(troops);
  }

  /** Tocar el recuadro: la cámara grande va a lo que mostraba y el recuadro queda en el otro lugar. */
  private swapFollow(): void {
    const follow = this.services.store.getState().follow;
    if (!follow) return;
    const here = { x: this.cameras.main.midPoint.x, y: this.cameras.main.midPoint.y };
    const target = follow.showing === 'spot' ? this.army.centerOf(follow.ids) : this.followCamera.focus({ ...follow, showing: 'spot' });
    if (follow.showing === 'spot') this.followCamera.rememberSpot(here.x, here.y);
    if (target) this.cameraController.panTo(target.x, target.y, 380);
  }

  /** Órdenes sin destino: defender y guardia en el lugar, volver a la base, detener. */
  private issueInPlace(kind: OrderKind): void {
    const count = this.army.issue(this.selected, kind, null, null);
    if (count) {
      this.army.acknowledge(this.selected);
      if (kind === 'returnBase') {
        const rally = gridToWorld(this.layout.rally.player.col, this.layout.rally.player.row);
        this.fx.orderMarker(rally.x, rally.y, orderColors.returnBase, 'move');
      }
      this.selected.forEach((id) => {
        const view = this.army.get(id);
        if (view?.team === 'player') this.fx.shockwave(view.x, view.y, orderColors[kind]);
      });
    }
    this.services.actions.orderIssued(kind, count);
  }

  private setSelected(ids: string[], feedback: 'single' | 'box' | 'silent'): void {
    this.selected = ids.filter((id) => this.army.get(id));
    this.army.highlight(new Set(this.selected));
    this.pushSelection(feedback);
  }

  private pushSelection(feedback: 'single' | 'box' | 'silent'): void {
    this.services.actions.setSelection(this.army.snapshot(this.selected), feedback);
  }

  private onUnitGone(death: ArmyDeath): void {
    const { id, team, structure, temporary } = death;
    this.director.onDeath(death);
    if (structure) {
      if (this.selected.includes(id)) this.setSelected(this.selected.filter((other) => other !== id), 'silent');
      return;
    }
    if (team === 'player' && !temporary) this.services.store.setState((state) => ({ population: Math.max(0, state.population - 1) }));
    if (team === 'player' && death.killerTeam && this.onScreen(death.at.x, death.at.y)) this.services.actions.feel('fallen');
    this.groups = pruneGroups(this.groups, [id]);
    if (this.selected.includes(id)) {
      this.selected = this.selected.filter((other) => other !== id);
      this.pushSelection('silent');
    }
  }

  private recallGroup(slot: number): void {
    const ids = (this.groups[slot] ?? []).filter((id) => this.army.get(id));
    if (!ids.length) {
      this.services.actions.notify(`El grupo ${slot} está vacío. Armalo con Ctrl+${slot}`);
      return;
    }
    const now = this.time.now;
    const twice = this.lastRecall?.slot === slot && now - this.lastRecall.at < doubleRecallMs;
    this.lastRecall = { slot, at: now };
    this.setSelected(ids, 'box');
    const center = this.army.centerOf(ids);
    if (twice && center) this.cameraController.panTo(center.x, center.y, 320);
  }

  // ── Servicios, economía y habilidades ───────────────────────────────

  private bindServices(): void {
    const { store, events, actions } = this.services;
    this.cleanups.push(
      store.select(
        (state) => state.pendingOrder,
        (pending) => this.input.setDefaultCursor(pending ? 'crosshair' : 'default'),
      ),
      // El HUD puede soltar la selección (Esc o la cruz): la escena la sigue para no reponerla.
      store.select(
        (state) => state.selection.length === 0,
        (empty) => {
          if (!empty || !this.selected.length) return;
          this.selected = [];
          this.army.highlight(new Set());
        },
      ),
      store.select(
        (state) => state.placing?.buildingId ?? null,
        (buildingId) => (buildingId ? this.beginPlacement() : this.endPlacement()),
      ),
      // La pausa congela todo: tweens, timers, partículas e input del mundo.
      store.select(
        (state) => state.paused,
        (paused) => (paused ? this.scene.pause() : this.scene.resume()),
      ),
      events.on('placementConfirm', () => {
        if (this.placingSpot) this.tryPlace(this.placingSpot);
        else actions.deny('Tocá el mapa para elegir el lugar');
      }),
      events.on('orderRequested', ({ kind }) => this.issueInPlace(kind)),
      events.on('selectAllRequested', () => this.setSelected(this.army.ids('player'), 'box')),
      events.on('selectIdsRequested', ({ ids }) => this.setSelected(ids, 'single')),
      events.on('groupAssign', ({ slot }) => {
        const own = this.selected.filter((id) => this.isOwnTroop(id));
        this.groups = assignGroup(this.groups, slot, own);
        actions.notify(`Grupo ${slot}: ${own.length} ${own.length === 1 ? 'unidad' : 'unidades'}`);
      }),
      events.on('groupRecall', ({ slot }) => this.recallGroup(slot)),
      events.on('abilityCast', ({ slot }) => {
        if (slot === 2) this.freeze(hitStopMs.ultimate);
      }),
      events.on('levelUp', () => {
        this.fx.confetti();
        this.fx.flash(0xffffff);
      }),
      events.on('matchEnded', ({ phase }) => this.celebrateEnd(phase)),
      events.on('rematch', () => {
        this.scene.resume();
        this.scene.restart();
      }),
      events.on('centerCamera', () => {
        const center = this.army.centerOf(this.selected);
        const home = gridToWorld(this.layout.rally.player.col, this.layout.rally.player.row);
        this.cameraController.panTo(center?.x ?? home.x, center?.y ?? home.y);
      }),
      events.on('followSwap', () => this.swapFollow()),
      events.on('viewTurn', ({ direction }) => {
        if (store.getState().placing) actions.cancelPlacement();
        this.viewTurn?.turn(direction);
      }),
      // El minimapa se dibuja girado igual que el mundo: sus coordenadas vienen en la vista.
      events.on('cameraJump', ({ u, v, glide }) => {
        const cell = fromView(u * this.map.cols, v * this.map.rows);
        const target = gridToWorld(cell.col, cell.row);
        if (glide) this.cameraController.panTo(target.x, target.y, 380);
        else this.cameraController.followTo(target.x, target.y);
      }),
    );
  }

  private spawnPoints(): void {
    const factions = this.factions;
    this.map.strategicPoints.forEach((point) =>
      this.points.push(new StrategicPoint(this, point.col, point.row, null, perTeam((team) => factions[team].id), this.teamColors, this.reducedMotion())),
    );
  }

  /** Cierre: la cámara va a la base que cayó (o a la Casa Rosada) y festeja o se apaga. */
  private celebrateEnd(phase: 'won' | 'lost'): void {
    const { reason } = this.services.store.getState().match;
    const casa = this.layout.casaRosada;
    const fallen = phase === 'won' ? this.layout.bases.enemy : this.layout.bases.player;
    const army = this.armyFocus('player');
    const focus = this.mission && this.map.objective.art !== 'casaRosada'
      ? gridToWorld(army.col, army.row)
      : reason === 'objective'
        ? gridToWorld(casa.col + casa.w / 2, casa.row + casa.d / 2)
        : gridToWorld(fallen.col + 1, fallen.row + 1);
    this.cameraController.panTo(focus.x, focus.y, 700);
    this.army.highlight(new Set());
    this.army.emotes.celebrate((team) => (this.alliances.friendly(team, 'player') ? phase === 'won' : phase === 'lost'));
    if (phase === 'won') {
      this.fx.sunburst(focus.x, focus.y - 40);
      this.fx.confetti();
      this.fx.flash(0xffffff);
    } else {
      this.fx.flash(0xe2453c);
      this.fx.shake(0.012);
    }
  }

  /**
   * Dónde caen las habilidades de un bando: la selección del jugador manda; si no,
   * el centro de quienes están peleando, y si nadie pelea, el de todo el ejército.
   */
  private armyFocus(team: Team): GridPoint {
    const mobile = this.army.simUnits().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0);
    const chosen = team === 'player' ? mobile.filter((unit) => this.selected.includes(unit.id)) : [];
    const engaged = mobile.filter((unit) => unit.targetId);
    const pool = chosen.length ? chosen : engaged.length ? engaged : mobile;
    if (!pool.length) return this.layout.rally[team];
    const sum = pool.reduce((acc, unit) => ({ col: acc.col + unit.pos.col, row: acc.row + unit.pos.row }), { col: 0, row: 0 });
    return { col: sum.col / pool.length, row: sum.row / pool.length };
  }

  private pushMinimap(): void {
    const { store } = this.services;
    const map = this.map;
    // Todo en coordenadas de la vista, así el minimapa gira con el mundo.
    const fromGrid = (col: number, row: number): { u: number; v: number } => {
      const seen = toView(col, row);
      return { u: seen.col / map.cols, v: seen.row / map.rows };
    };
    const toNormalized = (x: number, y: number): { u: number; v: number } => {
      const grid = worldToGrid(x, y);
      return fromGrid(grid.col, grid.row);
    };
    const view = this.cameras.main.worldView;
    store.setState({
      minimap: {
        units: this.army.all().map((unit) => ({ ...toNormalized(unit.x, unit.y), team: unit.team })),
        points: this.points.map((point) => ({ ...fromGrid(point.col + 0.5, point.row + 0.5), owner: point.owner })),
        view: [
          toNormalized(view.x, view.y),
          toNormalized(view.right, view.y),
          toNormalized(view.right, view.bottom),
          toNormalized(view.x, view.bottom),
        ],
        pings: this.attackWatch.active(this.time.now).map((ping) => ({ ...ping, ...fromGrid(ping.u * map.cols, ping.v * map.rows) })),
        relics: this.director.relicMarks().map(({ pos, carried }) => ({ ...fromGrid(pos.col, pos.row), carried })),
      },
    });
  }
}

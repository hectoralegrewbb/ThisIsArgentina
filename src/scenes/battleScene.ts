import Phaser from 'phaser';
import type { GameActions } from '../core/actions';
import type { EventBus, GameEvents } from '../core/events';
import { isPlaying, type GameState, type Team } from '../core/gameState';
import { assignGroup, boxSelection, clickSelection, pruneGroups, type ControlGroups, type ScreenRect } from '../core/selection';
import type { Store } from '../core/store';
import { getFaction, type FactionDef } from '../factions';
import { hexToNumber } from '../factions/types';
import { buildLayout, type MapLayout } from '../maps/layout';
import type { GridPoint, MapDef } from '../maps/types';
import { MatchDirector } from '../match/matchDirector';
import type { CombatRole } from '../units/battleSim';
import type { OrderKind } from '../units/orders';
import { Army } from '../world/army';
import { CameraController } from '../world/cameraController';
import type { WorldEntity } from '../world/entity';
import { gridToWorld, mapWorldBounds, worldToGrid } from '../world/isoMath';
import { SelectionInput, type SelectionIntents } from '../world/selectionInput';
import { StrategicPoint } from '../world/strategicPoint';
import { buildWorld } from '../world/worldBuilder';
import { WorldFx } from '../world/worldFx';

export interface BattleServices {
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  map: MapDef;
  enemyFactionId: FactionDef['id'];
  /** Ganchito para depurar y para el E2E (terminar la partida al instante). */
  registerDebug?(api: { finish(phase: 'won' | 'lost'): void }): void;
}

const syncEveryMs = 150;
const doubleRecallMs = 400;
const temporaryUnitMs = 10000;

/** Color de cada orden en el mapa (marcadores y anillos). */
const orderColors: Record<OrderKind, number> = {
  move: 0x7dff8a,
  attack: 0xff5a5a,
  patrol: 0x9fd4ff,
  defend: 0xf6c445,
  guard: 0xc59bff,
  returnBase: 0xffffff,
  stop: 0x9aa1b0,
};

/** Arranque parejo: 2 cuerpo a cuerpo y 1 a distancia por bando, en espejo. */
const startingPlayer: Array<[CombatRole, number, number]> = [
  ['melee', 6.5, 16.5], ['melee', 7.5, 17.5], ['ranged', 5.5, 16.5],
];
const startingEnemy: Array<[CombatRole, number, number]> = startingPlayer.map(([role, col, row]) => [role, row, col]);

/** Batalla en Plaza de Mayo: mundo pixel, combate simulado, selección RTS y órdenes. */
export class BattleScene extends Phaser.Scene implements SelectionIntents {
  private cameraController!: CameraController;
  private selectionInput!: SelectionInput;
  private fx!: WorldFx;
  private army!: Army;
  private director!: MatchDirector;
  private layout!: MapLayout;
  private points: StrategicPoint[] = [];
  private teamColors!: Record<Team, number>;
  private selected: string[] = [];
  private groups: ControlGroups = {};
  private lastRecall: { slot: number; at: number } | null = null;
  private sinceSync = 0;
  private cleanups: Array<() => void> = [];

  constructor(private readonly services: BattleServices) {
    super('battle');
  }

  private get factions(): Record<Team, FactionDef> {
    return { player: getFaction(this.services.store.getState().factionId), enemy: getFaction(this.services.enemyFactionId) };
  }

  private reducedMotion = (): boolean => this.services.store.getState().preferences.reducedMotion;

  create(): void {
    const { map, store } = this.services;
    const factions = this.factions;
    this.points = [];
    this.selected = [];
    this.groups = {};
    this.lastRecall = null;
    this.sinceSync = 0;
    this.cleanups = [];
    this.teamColors = { player: hexToNumber(factions.player.palette.primary), enemy: hexToNumber(factions.enemy.palette.primary) };
    this.cameras.main.setBackgroundColor('#1a1c2c');
    this.cameras.main.setRoundPixels(true);
    this.fx = new WorldFx(this, this.reducedMotion);
    this.layout = buildLayout(map);
    buildWorld(this, map, this.layout);
    this.spawnPoints();

    this.army = new Army(this, {
      nav: this.layout.nav,
      rally: this.layout.rally,
      factions,
      teamColors: this.teamColors,
      fx: this.fx,
      reducedMotion: this.reducedMotion,
      onDeath: (id, team, structure, killerTeam, at) => this.onUnitGone(id, team, structure, killerTeam, at),
    });
    this.director = new MatchDirector({
      scene: this,
      army: this.army,
      layout: this.layout,
      map,
      store,
      actions: this.services.actions,
      events: this.services.events,
      factions,
      teamColors: this.teamColors,
      fx: this.fx,
      points: this.points,
    });
    this.services.registerDebug?.({ finish: (phase) => this.director.forceEnd(phase) });
    startingPlayer.forEach(([role, col, row]) => this.army.spawn('player', role, { col, row }));
    startingEnemy.forEach(([role, col, row]) => this.army.spawn('enemy', role, { col, row }, { kind: 'guard', anchor: { col, row } }));
    store.setState({ population: startingPlayer.length });

    const bounds = mapWorldBounds(map.cols, map.rows);
    const margin = 240;
    this.cameras.main.setBounds(bounds.x - margin, bounds.y - margin, bounds.width + margin * 2, bounds.height + margin * 2);
    this.selectionInput = new SelectionInput(this, this);
    this.cameraController = new CameraController(
      this,
      { joystick: () => store.getState().joystick, isBoxing: () => this.selectionInput.isBoxing() },
      this.scale.width < 768 ? 2 / 3 : 1,
    );
    const home = gridToWorld(this.layout.rally.player.col + 1, this.layout.rally.player.row - 1);
    this.cameras.main.centerOn(home.x, home.y);
    this.fx.ambientPapers(bounds);

    this.bindServices();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanups.forEach((cleanup) => cleanup());
      this.director.destroy();
    });
    this.time.delayedCall(600, () => this.services.actions.alert('Tomá los puntos y la Casa Rosada, o derribá su Centro de Mando', 'good'));
  }

  update(_time: number, delta: number): void {
    this.cameraController.update(delta);
    // Con la partida cerrada el mundo queda congelado detrás de la pantalla final.
    if (!isPlaying(this.services.store.getState())) return;
    this.army.update(delta);
    this.director.update(delta);
    this.sinceSync += delta;
    if (this.sinceSync >= syncEveryMs) {
      this.sinceSync = 0;
      this.pushSelection('silent');
      this.pushMinimap();
    }
  }

  // ── SelectionIntents ────────────────────────────────────────────────

  hasPendingOrder = (): boolean => this.services.store.getState().pendingOrder !== null;

  hasCommandable = (): boolean => this.selected.some((id) => this.army.get(id)?.team === 'player');

  pick = (worldX: number, worldY: number, slop: number): WorldEntity | undefined => this.army.pick(worldX, worldY, slop);

  selectUnit(unit: WorldEntity, additive: boolean): void {
    if (unit.isStructure) {
      // Los edificios no se eligen: si hay tropas, tocar uno rival es la orden de atacarlo.
      if (unit.team === 'enemy' && this.hasCommandable()) this.issueAt('attack', unit.x, unit.y, unit);
      return;
    }
    if (unit.team === 'enemy') return this.setSelected([unit.unitId], 'single');
    const own = this.selected.filter((id) => this.army.get(id)?.team === 'player');
    this.setSelected(clickSelection(own, unit.unitId, additive), 'single');
  }

  selectSameType(unit: WorldEntity): void {
    if (unit.isStructure) return;
    this.setSelected(this.army.sameTypeOnScreen(unit.unitId, this.cameras.main), 'box');
  }

  selectBox(rect: ScreenRect, additive: boolean): void {
    const inside = this.army.inScreenRect(rect, this.cameras.main, 'player');
    const own = this.selected.filter((id) => this.army.get(id)?.team === 'player');
    this.setSelected(boxSelection(own, inside, additive), 'box');
  }

  clearSelection(): void {
    if (this.selected.length) this.setSelected([], 'silent');
  }

  command(worldX: number, worldY: number, unit: WorldEntity | undefined): void {
    if (unit?.team === 'enemy') this.issueAt('attack', worldX, worldY, unit);
    else this.issueAt('move', worldX, worldY, undefined);
  }

  completePending(worldX: number, worldY: number, unit: WorldEntity | undefined): void {
    const kind = this.services.store.getState().pendingOrder;
    if (!kind) return;
    this.issueAt(kind, worldX, worldY, unit?.team === 'enemy' ? unit : undefined);
  }

  cancelPending(): void {
    this.services.actions.cancelOrder();
  }

  longPressFeedback(): void {
    this.services.actions.tapFeedback();
  }

  // ── Órdenes y selección ─────────────────────────────────────────────

  private issueAt(kind: OrderKind, worldX: number, worldY: number, target: WorldEntity | undefined): void {
    const grid = worldToGrid(worldX, worldY);
    const point: GridPoint = { col: grid.col, row: grid.row };
    const count = this.army.issue(this.selected, kind, point, target?.unitId ?? null);
    if (count) {
      if (target) {
        target.markTargeted();
        this.fx.orderMarker(target.x, target.y, orderColors.attack, 'attack');
      } else {
        this.fx.orderMarker(worldX, worldY, orderColors[kind], kind === 'attack' ? 'attack' : kind === 'patrol' ? 'patrol' : 'move');
      }
    }
    this.services.actions.orderIssued(kind, count);
  }

  /** Órdenes sin destino: defender y guardia en el lugar, volver a la base, detener. */
  private issueInPlace(kind: OrderKind): void {
    const count = this.army.issue(this.selected, kind, null, null);
    if (count) {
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

  private onUnitGone(id: string, team: Team, structure: boolean, killerTeam: Team | null, at: { x: number; y: number }): void {
    this.director.onDeath(id, team, structure, killerTeam, at);
    if (structure) return;
    if (team === 'player') this.services.store.setState((state) => ({ population: Math.max(0, state.population - 1) }));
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
      events.on('orderRequested', ({ kind }) => this.issueInPlace(kind)),
      events.on('selectAllRequested', () => this.setSelected(this.army.ids('player'), 'box')),
      events.on('selectIdsRequested', ({ ids }) => this.setSelected(ids, 'single')),
      events.on('groupAssign', ({ slot }) => {
        const own = this.selected.filter((id) => this.army.get(id)?.team === 'player');
        this.groups = assignGroup(this.groups, slot, own);
        actions.notify(`Grupo ${slot}: ${own.length} ${own.length === 1 ? 'unidad' : 'unidades'}`);
      }),
      events.on('groupRecall', ({ slot }) => this.recallGroup(slot)),
      events.on('abilityCast', ({ abilityId, slot }) => this.playAbility(abilityId, slot)),
      events.on('levelUp', () => {
        this.fx.confetti();
        this.fx.flash(0xffffff);
      }),
      events.on('matchEnded', ({ phase }) => this.celebrateEnd(phase)),
      events.on('rematch', () => this.scene.restart()),
      events.on('centerCamera', () => {
        const center = this.army.centerOf(this.selected);
        const home = gridToWorld(this.layout.rally.player.col, this.layout.rally.player.row);
        this.cameraController.panTo(center?.x ?? home.x, center?.y ?? home.y);
      }),
      events.on('cameraJump', ({ u, v }) => {
        const target = gridToWorld(u * this.services.map.cols, v * this.services.map.rows);
        this.cameraController.panTo(target.x, target.y, 380);
      }),
    );
  }

  private spawnPoints(): void {
    const factions = this.factions;
    this.services.map.strategicPoints.forEach((point) =>
      this.points.push(new StrategicPoint(this, point.col, point.row, null, { player: factions.player.id, enemy: factions.enemy.id }, this.teamColors, this.reducedMotion())),
    );
  }

  /** Cierre: la cámara va a la base que cayó (o a la Casa Rosada) y festeja o se apaga. */
  private celebrateEnd(phase: 'won' | 'lost'): void {
    const { reason } = this.services.store.getState().match;
    const casa = this.layout.casaRosada;
    const fallen = phase === 'won' ? this.layout.bases.enemy : this.layout.bases.player;
    const focus = reason === 'objective' ? gridToWorld(casa.col + casa.w / 2, casa.row + casa.d / 2) : gridToWorld(fallen.col + 1, fallen.row + 1);
    this.cameraController.panTo(focus.x, focus.y, 700);
    this.army.highlight(new Set());
    if (phase === 'won') {
      this.fx.sunburst(focus.x, focus.y - 40);
      this.fx.confetti();
      this.fx.flash(0xffffff);
    } else {
      this.fx.flash(0xe2453c);
      this.fx.shake(0.012);
    }
  }

  /** Cada habilidad tiene su firma visual; las de otras facciones caen en el genérico por slot. */
  private playAbility(abilityId: string, slot: number): void {
    const own = this.selected.filter((id) => this.army.get(id)?.team === 'player');
    const rally = this.army.centerOf(own.length ? own : this.army.ids('player')) ?? gridToWorld(this.layout.rally.player.col, this.layout.rally.player.row);
    const palette = [this.teamColors.player, 0xffffff, hexToNumber(this.factions.player.palette.accent)];
    this.fx.shockwave(rally.x, rally.y, palette[slot % palette.length]);
    this.fx.burst(rally.x, rally.y - 20, palette, 30);

    if (abilityId === 'movilizacion' || slot === 0) {
      const grid = worldToGrid(rally.x, rally.y);
      for (let i = 0; i < 5; i += 1) {
        const anchor = { col: grid.col - 2 + i, row: grid.row + 1.5 };
        const temp = this.army.spawn('player', 'melee', anchor, { kind: 'guard', anchor });
        temp.popIn();
        temp.setAlpha(0.85);
        this.time.delayedCall(temporaryUnitMs + i * 120, () => this.army.dismiss(temp.unitId));
      }
      this.services.store.setState((state) => ({ population: state.population + 5 }));
    } else if (abilityId === 'lealtad' || slot === 1) {
      this.army.shield('player', 4500);
    } else {
      this.fx.sunburst(rally.x, rally.y - 30);
      this.fx.confetti();
      this.fx.shake(0.01);
      return;
    }
    this.fx.shake();
  }

  private pushMinimap(): void {
    const { map, store } = this.services;
    const toNormalized = (x: number, y: number): { u: number; v: number } => {
      const grid = worldToGrid(x, y);
      return { u: grid.col / map.cols, v: grid.row / map.rows };
    };
    const view = this.cameras.main.worldView;
    store.setState({
      minimap: {
        units: this.army.all().map((unit) => ({ ...toNormalized(unit.x, unit.y), team: unit.team })),
        points: this.points.map((point) => ({ u: (point.col + 0.5) / map.cols, v: (point.row + 0.5) / map.rows, owner: point.owner })),
        view: [
          toNormalized(view.x, view.y),
          toNormalized(view.right, view.y),
          toNormalized(view.right, view.bottom),
          toNormalized(view.x, view.bottom),
        ],
      },
    });
  }
}

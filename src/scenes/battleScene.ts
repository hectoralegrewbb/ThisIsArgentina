import Phaser from 'phaser';
import type { GameActions } from '../core/actions';
import type { EventBus, GameEvents } from '../core/events';
import type { GameState, Team } from '../core/gameState';
import type { Store } from '../core/store';
import { getFaction, type FactionDef } from '../factions';
import { hexToNumber } from '../factions/types';
import type { MapDef } from '../maps/types';
import { CameraController } from '../world/cameraController';
import { gridToWorld, mapWorldBounds, worldToGrid } from '../world/isoMath';
import { drawGround, drawIsoBox, drawStructures } from '../world/mapRenderer';
import { StrategicPoint } from '../world/strategicPoint';
import { UnitView } from '../world/unitView';
import { WorldFx } from '../world/worldFx';

export interface BattleServices {
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  map: MapDef;
  enemyFactionId: FactionDef['id'];
}

const incomeEveryMs = 2000;
const incomeGold = 20;
const incomeInfluence = 50;
const minimapEveryMs = 120;

type UnitRoleKey = 'melee' | 'ranged' | 'tank';

/** Escena de prueba de M0: mapa placeholder, unidades, ingreso de recursos y FX conectados al HUD. */
export class BattleScene extends Phaser.Scene {
  private cameraController!: CameraController;
  private fx!: WorldFx;
  private units: UnitView[] = [];
  private points: StrategicPoint[] = [];
  private teamColors!: Record<Team, number>;
  private basePosition = { col: 4, row: 19 };
  private unitCounter = 0;
  private sinceMinimap = 0;
  private cleanups: Array<() => void> = [];

  constructor(private readonly services: BattleServices) {
    super('battle');
  }

  private get player(): FactionDef {
    return getFaction(this.services.store.getState().factionId);
  }

  private get enemy(): FactionDef {
    return getFaction(this.services.enemyFactionId);
  }

  private reducedMotion = (): boolean => this.services.store.getState().preferences.reducedMotion;

  create(): void {
    const { map, store } = this.services;
    this.teamColors = { player: hexToNumber(this.player.palette.primary), enemy: hexToNumber(this.enemy.palette.primary) };
    this.cameras.main.setBackgroundColor('#16213a');
    this.fx = new WorldFx(this, this.reducedMotion);

    drawGround(this, map);
    drawStructures(this, map);
    this.drawBase();
    this.spawnPoints();
    this.spawnStartingUnits();

    const bounds = mapWorldBounds(map.cols, map.rows);
    const margin = 240;
    this.cameras.main.setBounds(bounds.x - margin, bounds.y - margin, bounds.width + margin * 2, bounds.height + margin * 2);
    const initialZoom = this.scale.width < 768 ? 0.72 : 1;
    this.cameraController = new CameraController(this, { joystick: () => store.getState().joystick }, initialZoom);
    const base = gridToWorld(this.basePosition.col + 3, this.basePosition.row - 3);
    this.cameras.main.centerOn(base.x, base.y);
    this.fx.ambientPapers(bounds);

    this.input.on('pointerup', this.onPointerUp, this);
    this.time.addEvent({ delay: incomeEveryMs, loop: true, callback: this.collectIncome, callbackScope: this });
    this.bindServices();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanups.forEach((cleanup) => cleanup()));
  }

  update(_time: number, delta: number): void {
    this.cameraController.update(delta);
    this.sinceMinimap += delta;
    if (this.sinceMinimap >= minimapEveryMs) {
      this.sinceMinimap = 0;
      this.pushMinimap();
    }
  }

  private bindServices(): void {
    const { store, events } = this.services;
    this.cleanups.push(
      store.select(
        (state) => state.selection?.unitId ?? null,
        (unitId) => this.units.forEach((unit) => unit.setSelected(unit.unitId === unitId)),
      ),
      events.on('abilityCast', ({ abilityId, slot }) => this.playAbility(abilityId, slot)),
      events.on('levelUp', () => {
        this.fx.confetti();
        this.fx.flash(0xffffff);
      }),
      events.on('unitProduced', () => this.produceUnit()),
      events.on('centerCamera', () => {
        const base = gridToWorld(this.basePosition.col + 2, this.basePosition.row - 2);
        this.cameraController.panTo(base.x, base.y);
      }),
      events.on('cameraJump', ({ u, v }) => {
        const target = gridToWorld(u * this.services.map.cols, v * this.services.map.rows);
        this.cameraController.panTo(target.x, target.y, 380);
      }),
    );
  }

  private drawBase(): void {
    const { col, row } = this.basePosition;
    const g = this.add.graphics();
    const primary = this.teamColors.player;
    const roof = Phaser.Display.Color.IntegerToColor(primary);
    drawIsoBox(g, col - 1, row - 1, 2, 2, 34, { top: 0xf4f1ea, left: 0xd9d3c6, right: 0xc4bdae });
    drawIsoBox(g, col - 1.1, row - 1.1, 2.2, 2.2, 6, {
      top: primary,
      left: roof.clone().darken(15).color,
      right: roof.clone().darken(25).color,
    });
    g.setDepth(gridToWorld(col + 1, row + 1).y);
    const zone = this.add.zone(gridToWorld(col, row).x, gridToWorld(col, row).y - 10, 110, 70).setInteractive();
    zone.setData('structure', this.player.units.structure.id);
    zone.setDepth(g.depth + 1);
  }

  private spawnPoints(): void {
    const { map } = this.services;
    const owners: Array<Team | null> = ['player', 'enemy', null, 'player'];
    this.points = map.strategicPoints.map(
      (point, index) => new StrategicPoint(this, point.col, point.row, owners[index] ?? null, this.teamColors, this.reducedMotion()),
    );
  }

  private spawnStartingUnits(): void {
    const playerLayout: Array<[UnitRoleKey, number, number]> = [
      ['melee', 6, 16], ['melee', 7, 17], ['melee', 6, 18], ['ranged', 5, 16.5], ['ranged', 5.2, 18], ['tank', 8, 15],
    ];
    const enemyLayout: Array<[UnitRoleKey, number, number]> = [
      ['melee', 17, 6], ['melee', 18, 7], ['ranged', 19, 5], ['tank', 16, 8],
    ];
    playerLayout.forEach(([role, col, row]) => this.addUnit('player', role, col, row));
    enemyLayout.forEach(([role, col, row]) => this.addUnit('enemy', role, col, row).hpRatio = 0.55 + Math.random() * 0.45);
    this.services.store.setState({ population: playerLayout.length });
  }

  private addUnit(team: Team, role: UnitRoleKey, col: number, row: number): UnitView {
    const faction = team === 'player' ? this.player : this.enemy;
    this.unitCounter += 1;
    const unit = new UnitView(this, {
      id: `${team}-${this.unitCounter}`,
      defId: faction.units[role].id,
      role,
      team,
      tint: this.teamColors[team],
      col,
      row,
      reducedMotion: this.reducedMotion(),
    });
    this.units.push(unit);
    return unit;
  }

  private onPointerUp(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    // Phaser escucha el pointerup en window: ignoramos los toques que empezaron o terminaron sobre el HUD.
    const canvas = this.game.canvas;
    if (pointer.downElement !== canvas || pointer.upElement !== canvas) return;
    if (this.cameraController.wasDrag()) return;
    const unit = over.find((object): object is UnitView => object instanceof UnitView);
    if (unit) {
      this.services.actions.select({ unitId: unit.unitId, defId: unit.defId, team: unit.team, hpRatio: unit.hpRatio });
      return;
    }
    const structure = over.find((object) => object.getData?.('structure'));
    if (structure) {
      this.services.actions.select({ unitId: 'base', defId: structure.getData('structure') as string, team: 'player', hpRatio: 1 });
      return;
    }
    this.services.actions.select(null);
  }

  private collectIncome(): void {
    const p = gridToWorld(this.basePosition.col, this.basePosition.row);
    this.services.actions.gainResources(incomeGold, incomeInfluence, p.x, p.y);
    this.fx.floatingText(p.x - 22, p.y - 70, `+${incomeGold} oro`, '#ffd76a');
    this.time.delayedCall(140, () => this.fx.floatingText(p.x + 26, p.y - 52, `+${incomeInfluence} ✦`, '#9fd4ff'));
  }

  private produceUnit(): void {
    const { col, row } = this.basePosition;
    const unit = this.addUnit('player', 'melee', col + 0.6, row - 0.2);
    unit.popIn();
    const spot = gridToWorld(col + 0.6, row - 0.2);
    this.fx.burst(spot.x, spot.y - 10, [0xffffff, 0xd8c8a8], 14, 'softDot');
    unit.walkTo(col + 2 + Math.random() * 4, row - 2 - Math.random() * 4);
  }

  private rallyPoint(): { x: number; y: number } {
    const playerUnits = this.units.filter((unit) => unit.team === 'player');
    const x = playerUnits.reduce((sum, unit) => sum + unit.x, 0) / Math.max(1, playerUnits.length);
    const y = playerUnits.reduce((sum, unit) => sum + unit.y, 0) / Math.max(1, playerUnits.length);
    return { x, y };
  }

  /** Cada habilidad tiene su firma visual; las de otras facciones caen en el genérico por slot. */
  private playAbility(abilityId: string, slot: number): void {
    const rally = this.rallyPoint();
    const palette = [this.teamColors.player, 0xffffff, hexToNumber(this.player.palette.accent)];
    this.fx.shockwave(rally.x, rally.y, palette[slot % palette.length]);
    this.fx.burst(rally.x, rally.y - 20, palette, 30);

    if (abilityId === 'movilizacion' || slot === 0) {
      const grid = worldToGrid(rally.x, rally.y);
      for (let i = 0; i < 5; i += 1) {
        const temp = this.addUnit('player', 'melee', grid.col - 2 + i, grid.row + 2);
        temp.popIn();
        temp.setAlpha(0.85);
        this.time.delayedCall(8000 + i * 120, () => this.removeUnit(temp));
      }
    } else if (abilityId === 'lealtad' || slot === 1) {
      this.units.filter((unit) => unit.team === 'player').forEach((unit, i) => this.time.delayedCall(i * 40, () => unit.showShield(4500)));
    } else {
      this.fx.sunburst(rally.x, rally.y - 30);
      this.fx.confetti();
      this.fx.shake(0.01);
      return;
    }
    this.fx.shake();
  }

  private removeUnit(unit: UnitView): void {
    this.tweens.add({
      targets: unit,
      alpha: 0,
      scale: 0.4,
      duration: 380,
      ease: 'Back.easeIn',
      onComplete: () => {
        this.units = this.units.filter((other) => other !== unit);
        if (this.services.store.getState().selection?.unitId === unit.unitId) this.services.actions.select(null);
        unit.destroy();
      },
    });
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
        units: this.units.map((unit) => ({ ...toNormalized(unit.x, unit.y), team: unit.team })),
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

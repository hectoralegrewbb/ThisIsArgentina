import type Phaser from 'phaser';
import type { SelectedUnit, Team } from '../core/gameState';
import type { NavGrid } from '../core/pathfinding';
import type { ScreenRect } from '../core/selection';
import { rectContains } from '../core/selection';
import type { FactionDef } from '../factions';
import type { GridPoint } from '../maps/types';
import { BattleSim, type CombatRole, type SimEvent } from '../units/battleSim';
import { describeOrder, type Order, type OrderKind } from '../units/orders';
import { gridToWorld } from './isoMath';
import { UnitView } from './unitView';
import type { WorldFx } from './worldFx';

export interface ArmyConfig {
  nav: NavGrid;
  rally: Record<Team, GridPoint>;
  factions: Record<Team, FactionDef>;
  teamColors: Record<Team, number>;
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Avisa muertes para población y selección. */
  onDeath(unitId: string, team: Team): void;
}

/**
 * Une la simulación con sus vistas: crea unidades, avanza el combate,
 * traduce eventos a efectos y responde consultas de selección.
 */
export class Army {
  private readonly sim: BattleSim;
  private readonly views = new Map<string, UnitView>();
  private counter = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: ArmyConfig,
  ) {
    this.sim = new BattleSim(config.nav, config.rally);
  }

  spawn(team: Team, role: CombatRole, pos: GridPoint, order?: Order): UnitView {
    const faction = this.config.factions[team];
    this.counter += 1;
    const id = `${team}-${this.counter}`;
    const sim = this.sim.addUnit({ id, team, def: faction.units[role], pos, order });
    const p = gridToWorld(sim.pos.col, sim.pos.row);
    const view = new UnitView(this.scene, {
      id,
      defId: faction.units[role].id,
      role,
      team,
      factionId: faction.id,
      x: p.x,
      y: p.y,
      reducedMotion: this.config.reducedMotion(),
    });
    this.views.set(id, view);
    return view;
  }

  /** Saca una unidad sin pelea (las temporales de Movilización). */
  dismiss(id: string): void {
    const view = this.views.get(id);
    if (!view) return;
    this.sim.removeUnit(id);
    this.views.delete(id);
    this.config.fx.burst(view.x, view.y - 20, [0xffffff, 0xd8c8a8], 8, 'softDot');
    view.die(() => undefined);
    this.config.onDeath(id, view.team);
  }

  update(deltaMs: number): void {
    const events = this.sim.step(deltaMs / 1000);
    events.forEach((event) => this.handle(event));
    for (const unit of this.sim.all()) {
      const view = this.views.get(unit.id);
      if (!view) continue;
      const p = gridToWorld(unit.pos.col, unit.pos.row);
      view.sync(p.x, p.y, unit.facing, unit.activity);
    }
  }

  issue(ids: string[], kind: OrderKind, point: GridPoint | null, targetId: string | null): number {
    const own = ids.filter((id) => this.views.get(id)?.team === 'player');
    return this.sim.issue(own, kind, point, targetId);
  }

  shield(team: Team, ms: number): void {
    const ids = this.ids(team);
    this.sim.shieldUnits(ids, ms / 1000);
    ids.forEach((id, i) => this.scene.time.delayedCall(i * 40, () => this.views.get(id)?.showShield(ms)));
  }

  get(id: string): UnitView | undefined {
    return this.views.get(id);
  }

  ids(team?: Team): string[] {
    return [...this.views.values()].filter((view) => !team || view.team === team).map((view) => view.unitId);
  }

  all(): UnitView[] {
    return [...this.views.values()];
  }

  /** La unidad de más adelante (mayor profundidad) bajo el puntero, con un margen para dedos. */
  pick(worldX: number, worldY: number, slop: number): UnitView | undefined {
    return this.all()
      .filter((view) => view.hitTest(worldX, worldY, slop))
      .sort((a, b) => b.depth - a.depth)[0];
  }

  /** Unidades propias cuyo torso cae dentro del rectángulo de pantalla. */
  inScreenRect(rect: ScreenRect, camera: Phaser.Cameras.Scene2D.Camera, team: Team): string[] {
    return this.all()
      .filter((view) => view.team === team)
      .filter((view) => {
        const body = view.bodyCenter;
        return rectContains(rect, (body.x - camera.worldView.x) * camera.zoom, (body.y - camera.worldView.y) * camera.zoom);
      })
      .map((view) => view.unitId);
  }

  /** Mismo tipo que la unidad dada y visibles en pantalla (doble clic). */
  sameTypeOnScreen(id: string, camera: Phaser.Cameras.Scene2D.Camera): string[] {
    const reference = this.views.get(id);
    if (!reference) return [];
    const view = camera.worldView;
    return this.all()
      .filter((unit) => unit.team === reference.team && unit.defId === reference.defId && view.contains(unit.x, unit.y))
      .map((unit) => unit.unitId);
  }

  highlight(ids: Set<string>): void {
    this.views.forEach((view, id) => view.setSelected(ids.has(id)));
  }

  snapshot(ids: string[]): SelectedUnit[] {
    return ids.flatMap((id) => {
      const unit = this.sim.get(id);
      const view = this.views.get(id);
      if (!unit || !view) return [];
      return [{ id, defId: unit.defId, team: unit.team, role: unit.role, hpRatio: unit.hp / unit.maxHp, status: describeOrder(unit.order, unit.activity) }];
    });
  }

  centerOf(ids: string[]): { x: number; y: number } | null {
    const views = ids.map((id) => this.views.get(id)).filter((view): view is UnitView => Boolean(view));
    if (!views.length) return null;
    return {
      x: views.reduce((sum, view) => sum + view.x, 0) / views.length,
      y: views.reduce((sum, view) => sum + view.y, 0) / views.length,
    };
  }

  private handle(event: SimEvent): void {
    switch (event.type) {
      case 'attack': {
        const attacker = this.views.get(event.attackerId);
        const target = this.views.get(event.targetId);
        attacker?.attack();
        if (!attacker || !target || !event.ranged) break;
        const tint = this.config.teamColors[attacker.team];
        this.config.fx.projectile({ x: attacker.x, y: attacker.y - 36 }, { x: target.x, y: target.y - 24 }, tint, () => {
          if (target.active) this.config.fx.hit(target.x, target.y - 24, tint);
        });
        break;
      }
      case 'damage': {
        const view = this.views.get(event.unitId);
        if (!view) break;
        view.hit(event.hpRatio);
        this.config.fx.hit(view.x, view.y - 24, 0xffffff);
        break;
      }
      case 'death': {
        const view = this.views.get(event.unitId);
        if (!view) break;
        this.views.delete(event.unitId);
        this.config.fx.burst(view.x, view.y - 20, [this.config.teamColors[view.team], 0xffffff, 0x9aa1b0], 14, 'softDot');
        view.die(() => undefined);
        this.config.onDeath(event.unitId, event.team);
        break;
      }
      default:
        break;
    }
  }
}

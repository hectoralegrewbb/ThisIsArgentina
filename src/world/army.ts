import type Phaser from 'phaser';
import type { SelectedUnit, Team } from '../core/gameState';
import type { NavGrid } from '../core/pathfinding';
import type { ScreenRect } from '../core/selection';
import { rectContains } from '../core/selection';
import type { FactionDef } from '../factions';
import type { GridPoint } from '../maps/types';
import type { Footprint } from '../maps/layout';
import { BattleSim, type CombatRole, type SimEvent, type SimUnit } from '../units/battleSim';
import type { UnitDef } from '../units/types';
import { describeOrder, type Order, type OrderKind } from '../units/orders';
import { gridToWorld } from './isoMath';
import type { WorldEntity } from './entity';
import { StructureView } from './structureView';
import { UnitView } from './unitView';
import type { WorldFx } from './worldFx';

export interface ArmyConfig {
  nav: NavGrid;
  rally: Record<Team, GridPoint>;
  factions: Record<Team, FactionDef>;
  teamColors: Record<Team, number>;
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Avisa muertes (y edificios caídos) para población, selección y partida. */
  onDeath(unitId: string, team: Team, structure: boolean, killerTeam: Team | null, at: { x: number; y: number }): void;
}

export interface StructurePlacement {
  team: Team;
  def: UnitDef;
  footprint: Footprint;
  textureKey: string;
  /** 0..1; si es menor a 1 nace en obra con la vida proporcional. */
  progress: number;
  heal?: { perSecond: number; radius: number } | null;
  /** Prefijo legible del id (base, ub, bunker...). */
  tag: string;
}

/**
 * Une la simulación con sus vistas: crea unidades, avanza el combate,
 * traduce eventos a efectos y responde consultas de selección.
 */
export class Army {
  private readonly sim: BattleSim;
  private readonly views = new Map<string, UnitView>();
  private readonly structures = new Map<string, StructureView>();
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
    this.config.onDeath(id, view.team, false, null, { x: view.x, y: view.y });
  }

  /** Edificio fijo en el sim con su vista; nace en obra si progress < 1. */
  addStructure(spec: StructurePlacement): StructureView {
    this.counter += 1;
    const id = `${spec.team}-${spec.tag}-${this.counter}`;
    const f = spec.footprint;
    const hp = spec.def.hp * (spec.progress >= 1 ? 1 : 0.1 + 0.9 * spec.progress);
    this.sim.addStructure({ id, team: spec.team, def: spec.def, center: { col: f.col + f.w / 2, row: f.row + f.d / 2 }, radius: (Math.max(f.w, f.d) / 2) * 1.05, hp, heal: spec.heal });
    const view = new StructureView(this.scene, {
      id,
      defId: spec.def.id,
      team: spec.team,
      textureKey: spec.textureKey,
      footprint: f,
      teamColor: this.config.teamColors[spec.team],
      progress: spec.progress,
      reducedMotion: this.config.reducedMotion(),
    });
    this.structures.set(id, view);
    return view;
  }

  /** Suma obra: sube la vida en proporción y avisa a la vista. */
  advanceConstruction(id: string, progress: number, deltaProgress: number): void {
    const unit = this.sim.get(id);
    const view = this.structures.get(id);
    if (!unit || !view) return;
    this.sim.restore(id, unit.maxHp * 0.9 * deltaProgress);
    view.setProgress(progress);
    view.setHp(unit.hp / unit.maxHp);
  }

  structure(id: string): StructureView | undefined {
    return this.structures.get(id);
  }

  simUnit(id: string): SimUnit | undefined {
    return this.sim.get(id);
  }

  simUnits(): SimUnit[] {
    return this.sim.all();
  }

  isIdle(id: string): boolean {
    return this.sim.isIdle(id);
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

  issue(ids: string[], kind: OrderKind, point: GridPoint | null, targetId: string | null, team: Team = 'player'): number {
    const own = ids.filter((id) => this.views.get(id)?.team === team);
    return this.sim.issue(own, kind, point, targetId);
  }

  shield(team: Team, ms: number): void {
    const ids = this.ids(team);
    this.sim.shieldUnits(ids, ms / 1000);
    ids.forEach((id, i) => this.scene.time.delayedCall(i * 40, () => this.views.get(id)?.showShield(ms)));
  }

  get(id: string): WorldEntity | undefined {
    return this.views.get(id) ?? this.structures.get(id);
  }

  unit(id: string): UnitView | undefined {
    return this.views.get(id);
  }

  /** Ids de unidades (no edificios), para selección y órdenes. */
  ids(team?: Team): string[] {
    return [...this.views.values()].filter((view) => !team || view.team === team).map((view) => view.unitId);
  }

  all(): UnitView[] {
    return [...this.views.values()];
  }

  /** Lo de más adelante bajo el puntero, con un margen para dedos; las unidades ganan a los edificios. */
  pick(worldX: number, worldY: number, slop: number): WorldEntity | undefined {
    const unit = this.all()
      .filter((view) => view.hitTest(worldX, worldY, slop))
      .sort((a, b) => b.depth - a.depth)[0];
    if (unit) return unit;
    return [...this.structures.values()].filter((view) => view.hitTest(worldX, worldY, 0)).sort((a, b) => b.depth - a.depth)[0];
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
    this.structures.forEach((view, id) => view.setSelected(ids.has(id)));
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
        const view = this.get(event.unitId);
        if (!view) break;
        view.hit(event.hpRatio);
        if (view.isStructure) this.config.fx.debris(view.bodyCenter.x, view.bodyCenter.y, 3);
        else this.config.fx.hit(view.x, view.y - 24, 0xffffff);
        break;
      }
      case 'heal': {
        event.unitIds.forEach((id) => {
          const view = this.views.get(id);
          if (view) this.config.fx.heal(view.x, view.y - 30);
        });
        break;
      }
      case 'death': {
        const killerTeam: Team = event.team === 'player' ? 'enemy' : 'player';
        const structure = this.structures.get(event.unitId);
        if (structure) {
          this.structures.delete(event.unitId);
          this.config.fx.collapse(structure.bodyCenter.x, structure.y, this.config.teamColors[structure.team]);
          structure.collapse(() => undefined);
          this.config.onDeath(event.unitId, event.team, true, killerTeam, { x: structure.x, y: structure.y });
          break;
        }
        const view = this.views.get(event.unitId);
        if (!view) break;
        this.views.delete(event.unitId);
        this.config.fx.burst(view.x, view.y - 20, [this.config.teamColors[view.team], 0xffffff, 0x9aa1b0], 14, 'softDot');
        view.die(() => undefined);
        this.config.onDeath(event.unitId, event.team, false, killerTeam, { x: view.x, y: view.y });
        break;
      }
      default:
        break;
    }
  }
}

import type Phaser from 'phaser';
import type { NavGrid } from '../../core/pathfinding';
import type { MapLayout } from '../../maps/layout';
import type { GridPoint, MapDef } from '../../maps/types';
import type { WorldCue } from '../army';
import { gridToWorld, worldToGrid } from '../isoMath';
import { pixelScale } from '../textureFactory';
import type { WorldFx } from '../worldFx';
import type { PlacedProp } from '../worldBuilder';
import { Crowd } from './crowd';
import { blastRadius } from './propBreak';
import { PropLife } from './propLife';
import { Traffic } from './traffic';
import { trafficRoutes } from './trafficRoutes';

export interface MapLifeDeps {
  map: MapDef;
  layout: MapLayout;
  props: PlacedProp[];
  /** Posiciones de las tropas (los autos frenan ante ellas). */
  troops: () => GridPoint[];
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Algo del mapa se rompió: que suene. */
  onBreak: (x: number, y: number, vehicle: boolean) => void;
}

/** Lo que asusta a los vecinos y con qué fuerza. */
const scares: Partial<Record<WorldCue, number>> = { hit: 1, shot: 0.8, splash: 1, death: 1, vehicleDeath: 1.4, collapse: 1.6 };

/** Vida del mapa: viento en los árboles, vecinos que pasean, tránsito y cosas que se rompen con las explosiones. */
export class MapLife {
  private readonly props: PropLife;
  private readonly crowd: Crowd;
  private readonly traffic: Traffic;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly deps: MapLifeDeps,
  ) {
    const nav: NavGrid = deps.layout.nav;
    this.props = new PropLife(scene, { props: deps.props, nav, fx: deps.fx, reducedMotion: deps.reducedMotion, onBreak: deps.onBreak });
    const nearBase = (cell: GridPoint): boolean =>
      deps.layout.seats.map((team) => deps.layout.bases[team]).some((b) => cell.col >= b.col - 3 && cell.col < b.col + b.w + 3 && cell.row >= b.row - 3 && cell.row < b.row + b.d + 3);
    this.crowd = new Crowd(scene, { nav, cols: deps.map.cols, rows: deps.map.rows, avoid: nearBase, count: deps.map.indoor ? 4 : 7 });
    this.traffic = new Traffic(scene, { nav, routes: trafficRoutes(deps.map, nav), obstacles: deps.troops });
  }

  update(deltaMs: number): void {
    this.props.update(deltaMs);
    this.crowd.update(deltaMs);
    this.traffic.update(deltaMs);
  }

  /** La vista giró: props, vecinos y autos vuelven a su lugar, aunque estén quietos o en pausa. */
  relayout(): void {
    this.props.relayout();
    this.crowd.relayout();
    this.traffic.relayout();
  }

  /** Un ruido de pelea en el mundo: los vecinos cercanos se asustan. */
  onCue(cue: WorldCue, x: number, y: number): void {
    const strength = scares[cue];
    if (strength) this.crowd.scare(worldToGrid(x, y), strength);
  }

  /** Una explosión en (x,y) del mundo; `power` 1 es una explosión grande. */
  blast(x: number, y: number, power: number): void {
    const center = worldToGrid(x, y);
    const radius = blastRadius(power);
    this.props.blast(center, radius, x);
    this.traffic.blast(center, radius).forEach((pos, i) => {
      const at = gridToWorld(pos.col, pos.row);
      this.scene.time.delayedCall(120 + i * 90, () => {
        this.deps.fx.explosion(at.x, at.y - 10, pixelScale * 0.55);
        this.deps.onBreak(at.x, at.y, true);
      });
    });
    this.crowd.scare(center, 1.5);
  }

  /** Cuántos vecinos, autos y cosas rotas hay (para depurar y para los tests). */
  stats(): { civilians: number; cars: number; broken: number } {
    return { civilians: this.crowd.size, cars: this.traffic.size, broken: this.props.brokenCount };
  }

  firstBreakable(): { x: number; y: number } | null {
    return this.props.firstBreakable();
  }

  destroy(): void {
    this.crowd.destroy();
    this.traffic.destroy();
  }
}

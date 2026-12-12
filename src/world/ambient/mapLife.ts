import type Phaser from 'phaser';
import type { NavGrid } from '../../core/pathfinding';
import type { MapLayout } from '../../maps/layout';
import type { GridPoint, MapDef } from '../../maps/types';
import type { WorldCue } from '../army';
import { worldToGrid } from '../isoMath';
import type { PlacedProp } from '../worldBuilder';
import { Crowd } from './crowd';
import { PropLife } from './propLife';
import { Traffic } from './traffic';
import { trafficRoutes } from './trafficRoutes';

export interface MapLifeDeps {
  map: MapDef;
  layout: MapLayout;
  props: PlacedProp[];
  /** Posiciones de las tropas (los autos frenan ante ellas). */
  troops: () => GridPoint[];
  reducedMotion: () => boolean;
}

/** Lo que asusta a los vecinos y con qué fuerza. */
const scares: Partial<Record<WorldCue, number>> = { hit: 1, shot: 0.8, splash: 1, death: 1, vehicleDeath: 1.4, collapse: 1.6 };

/** Vida del mapa: viento en los árboles, vecinos que pasean y tránsito. Todo decorativo. */
export class MapLife {
  private readonly props: PropLife;
  private readonly crowd: Crowd;
  private readonly traffic: Traffic;

  constructor(scene: Phaser.Scene, deps: MapLifeDeps) {
    const nav: NavGrid = deps.layout.nav;
    this.props = new PropLife(scene, deps.props, deps.reducedMotion);
    const nearBase = (cell: GridPoint): boolean =>
      Object.values(deps.layout.bases).some((b) => cell.col >= b.col - 3 && cell.col < b.col + b.w + 3 && cell.row >= b.row - 3 && cell.row < b.row + b.d + 3);
    this.crowd = new Crowd(scene, { nav, cols: deps.map.cols, rows: deps.map.rows, avoid: nearBase, count: deps.map.indoor ? 4 : 7 });
    this.traffic = new Traffic(scene, { nav, routes: trafficRoutes(deps.map, nav), obstacles: deps.troops });
  }

  update(deltaMs: number): void {
    this.props.update(deltaMs);
    this.crowd.update(deltaMs);
    this.traffic.update(deltaMs);
  }

  /** Un ruido de pelea en el mundo: los vecinos cercanos se asustan. */
  onCue(cue: WorldCue, x: number, y: number): void {
    const strength = scares[cue];
    if (strength) this.crowd.scare(worldToGrid(x, y), strength);
  }

  destroy(): void {
    this.crowd.destroy();
    this.traffic.destroy();
  }
}

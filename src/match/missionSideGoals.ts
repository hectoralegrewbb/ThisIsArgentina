import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import type { GridPoint } from '../maps/types';
import { defaultVisitRadius, SideGoalBook, sideGoalPlace, type SideGoal, type SideGoalOutput, type SideGoalSnapshot } from '../story/sideGoals';
import type { MissionWorld } from '../story/missionRunner';
import type { MissionAnchor, MissionEvent, StoryLine } from '../story/missionScript';
import { gridToWorld } from '../world/isoMath';
import { MissionMarker } from '../world/missionMarker';
import type { WorldFx } from '../world/worldFx';

/** Celeste: se distingue del dorado del objetivo principal. */
const sideColor = 0x74acdf;

interface MissionSideGoalsDeps {
  scene: Phaser.Scene;
  fx: WorldFx;
  reducedMotion(): boolean;
  resolve(at: MissionAnchor): GridPoint;
  /** Corre un evento del guion (custodia, premio). */
  run(event: MissionEvent): void;
  say(lines: StoryLine[]): void;
  alert(text: string, tone: 'good' | 'bad'): void;
  feel(kind: HapticKind): void;
}

/** Changas en escena: las marca en celeste, avisa cuando aparecen o se cumplen y paga el premio. */
export class MissionSideGoals {
  private readonly book: SideGoalBook;
  private readonly markers = new Map<string, { marker: MissionMarker; at: GridPoint }>();

  constructor(
    goals: readonly SideGoal[],
    private readonly deps: MissionSideGoalsDeps,
  ) {
    this.book = new SideGoalBook(goals);
  }

  update(dt: number, stepIndex: number, world: MissionWorld, losses: number): void {
    this.handle(this.book.step(dt, stepIndex, world, losses));
    this.syncMarkers();
  }

  /** Al ganar se cobran las que se miden al final. */
  finish(losses: number): void {
    this.handle(this.book.finish(losses));
  }

  snapshot(): SideGoalSnapshot[] {
    return this.book.snapshot();
  }

  /** Lugares abiertos, para el minimapa. */
  marks(): GridPoint[] {
    return [...this.markers.values()].map(({ at }) => at);
  }

  relayout(): void {
    this.markers.forEach(({ marker }) => marker.relayout());
  }

  destroy(): void {
    this.markers.forEach(({ marker }) => marker.destroy());
    this.markers.clear();
  }

  private handle(outputs: SideGoalOutput[]): void {
    for (const { type, goal } of outputs) {
      if (type === 'staged') {
        if (goal.stage) this.deps.run(goal.stage);
      } else if (type === 'shown') {
        this.deps.alert(`¡Encontraste una changa! ${goal.title}`, 'good');
        this.deps.feel('select');
      } else if (type === 'done') this.pay(goal);
    }
  }

  private pay(goal: SideGoal): void {
    const { deps } = this;
    deps.alert(`¡Changa hecha! ${goal.rewardText}`, 'good');
    deps.feel('capture');
    const place = sideGoalPlace(goal);
    if (place) {
      const cell = deps.resolve(place);
      const at = gridToWorld(cell.col, cell.row);
      deps.fx.shockwave(at.x, at.y, sideColor);
      deps.fx.sparkle(at.x, at.y - 40, 0xbfe4ff, 1.4);
    }
    // El aviso de la changa ya cuenta el premio: el evento entra sin cartel propio.
    if (goal.reward) deps.run({ ...goal.reward, alert: undefined });
    if (goal.say?.length) deps.say(goal.say);
  }

  private syncMarkers(): void {
    const open = new Map(this.book.openPlaces.map(({ id, at }) => [id, at]));
    for (const [id, { marker }] of this.markers) {
      if (open.has(id)) continue;
      marker.destroy();
      this.markers.delete(id);
    }
    for (const [id, anchor] of open) {
      if (this.markers.has(id)) continue;
      const at = this.deps.resolve(anchor);
      this.markers.set(id, { at, marker: new MissionMarker(this.deps.scene, at, defaultVisitRadius, this.deps.reducedMotion(), sideColor) });
    }
    const progress = new Map(this.book.snapshot().map((goal) => [goal.id, goal.progress]));
    this.markers.forEach(({ marker }, id) => marker.setProgress(progress.get(id) ?? 0));
  }
}

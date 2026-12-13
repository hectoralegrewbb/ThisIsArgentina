import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import type { GridPoint } from '../maps/types';
import { cutLabels, type CutKind } from '../story/cutLedger';
import type { MissionAnchor } from '../story/missionScript';
import type { Army } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import { MissionMarker } from '../world/missionMarker';
import { pixelScale } from '../world/textureFactory';
import type { WorldFx } from '../world/worldFx';

export interface CutsDeps {
  scene: Phaser.Scene;
  army: Army;
  fx: WorldFx;
  reducedMotion: () => boolean;
  resolve(at: MissionAnchor): GridPoint;
  feel(kind: HapticKind): void;
  alert(text: string, tone: 'good' | 'bad'): void;
}

/** Celeste de los ministerios para recuperar (distinto del dorado del objetivo). */
const officeColor = 0x74acdf;

/**
 * Recortes del capítulo 6 en la escena (GDD §7.8): marca los ministerios que se pueden recuperar
 * con su barra de avance, y cuenta cada recorte y cada recuperación con aviso, efecto y vibración.
 * El peso de los recortes lo aplica sobre la tropa propia.
 */
export class MissionCuts {
  private markers: Array<MissionMarker | null> = [];
  private spots: GridPoint[] = [];

  constructor(private readonly deps: CutsDeps) {}

  /** Pone los ministerios del guion. */
  setOffices(offices: MissionAnchor[], radius: number): void {
    this.destroy();
    const reduced = this.deps.reducedMotion();
    this.spots = offices.map((at) => this.deps.resolve(at));
    this.markers = this.spots.map((at) => new MissionMarker(this.deps.scene, at, radius, reduced, officeColor));
  }

  /** Avance de cada ministerio (1 = recuperado). */
  update(progress: number[]): void {
    progress.forEach((ratio, office) => this.markers[office]?.setProgress(ratio));
  }

  /** Te cortaron algo: la tropa propia lo siente, con un tajo y un temblor. */
  cut(kind: CutKind, bonus: { dmg: number; taken: number; speed: number }): void {
    const { army, fx, feel, alert, reducedMotion } = this.deps;
    army.setTeamBonus('player', bonus);
    alert(`${cutLabels[kind].icon} ${cutLabels[kind].cut}`, 'bad');
    feel('alert');
    if (!reducedMotion()) fx.shake(0.008);
    army
      .simUnits()
      .filter((unit) => unit.team === 'player' && unit.hp > 0 && !unit.isStatic)
      .slice(0, 8)
      .forEach((unit) => {
        const p = gridToWorld(unit.pos.col, unit.pos.row);
        fx.floatingText(p.x, p.y - pixelScale * 26, '¡Recorte!', '#ff6b6b');
        fx.burst(p.x, p.y - pixelScale * 14, [0xff4a4a, 0xffffff], 6);
      });
  }

  /** Recuperaste un ministerio: vuelve lo último que te sacaron. */
  restore(kind: CutKind | null, office: number, bonus: { dmg: number; taken: number; speed: number }): void {
    const { army, fx, feel, alert } = this.deps;
    army.setTeamBonus('player', bonus);
    alert(kind ? `${cutLabels[kind].icon} ${cutLabels[kind].back}` : 'Ministerio recuperado: el próximo recorte se demora', 'good');
    feel('capture');
    const spot = this.spots[office];
    this.markers[office]?.destroy();
    this.markers[office] = null;
    if (!spot) return;
    const p = gridToWorld(spot.col, spot.row);
    fx.shockwave(p.x, p.y, officeColor);
    fx.burst(p.x, p.y - 30, [officeColor, 0xffffff, 0xffd23f], 16);
    fx.sparkle(p.x, p.y - 40, 0xe9f4f6, 1.3);
  }

  relayout(): void {
    this.markers.forEach((marker) => marker?.relayout());
  }

  destroy(): void {
    this.markers.forEach((marker) => marker?.destroy());
    this.markers = [];
    this.spots = [];
  }
}

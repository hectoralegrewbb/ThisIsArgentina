import Phaser from 'phaser';
import type { Team } from '../core/gameState';
import { gridToWorld } from './isoMath';

/** Punto estratégico: mástil, bandera del dueño y anillo que late. */
export class StrategicPoint {
  owner: Team | null;
  readonly col: number;
  readonly row: number;
  private readonly flag: Phaser.GameObjects.Graphics;
  private readonly pulse: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    col: number,
    row: number,
    owner: Team | null,
    private readonly teamColors: Record<Team, number>,
    reducedMotion: boolean,
  ) {
    this.col = col;
    this.row = row;
    this.owner = owner;
    const p = gridToWorld(col + 0.5, row + 0.5);

    this.pulse = scene.add.graphics({ x: p.x, y: p.y }).setDepth(p.y - 1);
    this.flag = scene.add.graphics({ x: p.x, y: p.y }).setDepth(p.y);
    this.redraw();

    if (!reducedMotion) {
      scene.tweens.add({ targets: this.pulse, scale: { from: 0.7, to: 1.25 }, alpha: { from: 0.9, to: 0 }, duration: 1600, repeat: -1, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: this.flag, angle: { from: -2, to: 2 }, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  get color(): number {
    return this.owner ? this.teamColors[this.owner] : 0xf4f6fb;
  }

  setOwner(owner: Team | null): void {
    this.owner = owner;
    this.redraw();
    this.scene.tweens.add({ targets: this.flag, scaleY: { from: 0.3, to: 1 }, duration: 380, ease: 'Back.easeOut' });
  }

  private redraw(): void {
    this.pulse.clear().lineStyle(3, this.color, 1).strokeEllipse(0, 0, 70, 34);
    this.flag.clear();
    this.flag.fillStyle(0x000000, 0.2).fillEllipse(0, 2, 34, 12);
    this.flag.fillStyle(0x3a4155, 1).fillRect(-2, -58, 4, 60);
    this.flag.fillStyle(this.color, 1).fillTriangle(2, -58, 30, -50, 2, -40);
    this.flag.lineStyle(2, 0x1a2236, 0.25).strokeTriangle(2, -58, 30, -50, 2, -40);
  }
}

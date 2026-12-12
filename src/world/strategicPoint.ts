import type Phaser from 'phaser';
import type { Team } from '../core/gameState';
import type { FactionId } from '../factions';
import { gridToWorld } from './isoMath';
import { pixelScale, textureKeys } from './textureFactory';

const neutralColor = 0xf4f6fb;

/** Punto estratégico: mástil pixel con la bandera del dueño ondeando y un anillo que late. */
export class StrategicPoint {
  owner: Team | null;
  readonly col: number;
  readonly row: number;
  private readonly flag: Phaser.GameObjects.Sprite;
  private readonly pulse: Phaser.GameObjects.Image;

  constructor(
    private readonly scene: Phaser.Scene,
    col: number,
    row: number,
    owner: Team | null,
    private readonly factions: Record<Team, FactionId>,
    private readonly teamColors: Record<Team, number>,
    reducedMotion: boolean,
  ) {
    this.col = col;
    this.row = row;
    this.owner = owner;
    const p = gridToWorld(col + 0.5, row + 0.5);
    this.pulse = scene.add.image(p.x, p.y, 'markerRing').setScale(pixelScale * 1.4).setDepth(p.y - 1).setAlpha(0.8);
    this.flag = scene.add.sprite(p.x, p.y, textureKeys.flag('neutral'), 'f0').setOrigin(6 / 20, 27 / 30).setScale(pixelScale).setDepth(p.y);
    this.redraw();

    if (!reducedMotion) {
      scene.tweens.add({ targets: this.pulse, scale: { from: pixelScale, to: pixelScale * 1.9 }, alpha: { from: 0.9, to: 0 }, duration: 1600, repeat: -1, ease: 'Sine.easeOut' });
    }
  }

  get color(): number {
    return this.owner ? this.teamColors[this.owner] : neutralColor;
  }

  setOwner(owner: Team | null): void {
    this.owner = owner;
    this.redraw();
    this.scene.tweens.add({ targets: this.flag, scaleY: { from: pixelScale * 0.3, to: pixelScale }, duration: 380, ease: 'Back.easeOut' });
  }

  private redraw(): void {
    const key = textureKeys.flag(this.owner ? this.factions[this.owner] : 'neutral');
    this.flag.play({ key, startFrame: Math.floor(Math.random() * 2) });
    this.pulse.setTint(this.color);
  }
}

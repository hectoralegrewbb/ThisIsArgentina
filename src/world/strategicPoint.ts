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
  private readonly meter: Phaser.GameObjects.Graphics;
  private shownProgress = Number.NaN;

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
    this.meter = scene.add.graphics({ x: p.x, y: p.y + pixelScale * 4 }).setDepth(p.y + 1);
    this.flag = scene.add.sprite(p.x, p.y, textureKeys.flag('neutral'), 'f0').setOrigin(6 / 20, 27 / 30).setScale(pixelScale).setDepth(p.y);
    this.redraw();

    if (!reducedMotion) {
      scene.tweens.add({ targets: this.pulse, scale: { from: pixelScale, to: pixelScale * 1.9 }, alpha: { from: 0.9, to: 0 }, duration: 1600, repeat: -1, ease: 'Sine.easeOut' });
    }
  }

  /** La vista giró: el mástil vuelve al centro de su casilla. */
  relayout(): void {
    const p = gridToWorld(this.col + 0.5, this.row + 0.5);
    this.pulse.setPosition(p.x, p.y).setDepth(p.y - 1);
    this.meter.setPosition(p.x, p.y + pixelScale * 4).setDepth(p.y + 1);
    this.flag.setPosition(p.x, p.y).setDepth(p.y);
  }

  get color(): number {
    return this.owner ? this.teamColors[this.owner] : neutralColor;
  }

  setOwner(owner: Team | null): void {
    this.owner = owner;
    this.redraw();
    this.scene.tweens.add({ targets: this.flag, scaleY: { from: pixelScale * 0.3, to: pixelScale }, duration: 380, ease: 'Back.easeOut' });
  }

  /** Barra de captura bajo el mástil: -1 rival, 0 neutral, 1 propio. Oculta si está quieto. */
  setProgress(progress: number): void {
    const settled = Math.abs(progress) >= 0.999 || (Math.abs(progress) < 0.001 && !this.owner);
    const rounded = Math.round(progress * 40) / 40;
    if (rounded === this.shownProgress) return;
    this.shownProgress = rounded;
    this.meter.clear();
    if (settled) return;
    const width = 18 * pixelScale;
    const half = width / 2;
    const team: Team = progress >= 0 ? 'player' : 'enemy';
    this.meter.fillStyle(0x1a1c2c, 1).fillRect(-half - pixelScale, -pixelScale, width + pixelScale * 2, pixelScale * 4);
    this.meter.fillStyle(0x3a4155, 1).fillRect(-half, 0, width, pixelScale * 2);
    const filled = Math.round((half * Math.min(1, Math.abs(progress))) / pixelScale) * pixelScale;
    this.meter.fillStyle(this.teamColors[team], 1).fillRect(progress >= 0 ? 0 : -filled, 0, filled, pixelScale * 2);
    this.meter.fillStyle(0xffffff, 1).fillRect(-pixelScale / 2, -pixelScale, pixelScale, pixelScale * 4);
  }

  private redraw(): void {
    const key = textureKeys.flag(this.owner ? this.factions[this.owner] : 'neutral');
    this.flag.play({ key, startFrame: Math.floor(Math.random() * 2) });
    this.pulse.setTint(this.color);
  }
}

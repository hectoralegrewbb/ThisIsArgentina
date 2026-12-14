import type Phaser from 'phaser';
import type { Team } from '../core/gameState';
import { allTeams } from '../core/teams';
import type { FactionId } from '../factions';
import { gridToWorld } from './isoMath';
import { pixelHop, pixelRing } from './pixelFx';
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
    // Onda que late de a radios dibujados; quieta si se pidió menos movimiento.
    this.pulse = reducedMotion
      ? scene.add.image(p.x, p.y, 'markerRing').setScale(pixelScale).setDepth(p.y - 1).setAlpha(0.8)
      : pixelRing(scene, p.x, p.y, { from: 8, to: 15, duration: 1600, color: neutralColor, depth: p.y - 1, alpha: 0.9, ease: 'Sine.easeOut', repeat: -1 });
    this.meter = scene.add.graphics({ x: p.x, y: p.y + pixelScale * 4 }).setDepth(p.y + 1);
    this.flag = scene.add.sprite(p.x, p.y, textureKeys.flag('neutral'), 'f0').setOrigin(6 / 20, 27 / 30).setScale(pixelScale).setDepth(p.y);
    this.redraw();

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
    // La bandera nueva sube al mástil con un saltito de píxeles.
    pixelHop(this.scene, this.flag, 5, 380);
  }

  /**
   * Barra de captura bajo el mástil, llena con el color de quien la tiene o la está tomando.
   * Oculta cuando está firme o vacía.
   */
  setProgress(progress: number, team: Team | null): void {
    const settled = progress >= 0.999 || progress < 0.001 || !team;
    const rounded = settled ? -1 : Math.round(progress * 40) / 40 + (team ? allTeams.indexOf(team) : 0);
    if (rounded === this.shownProgress) return;
    this.shownProgress = rounded;
    this.meter.clear();
    if (settled || !team) return;
    const width = 18 * pixelScale;
    const half = width / 2;
    this.meter.fillStyle(0x1a1c2c, 1).fillRect(-half - pixelScale, -pixelScale, width + pixelScale * 2, pixelScale * 4);
    this.meter.fillStyle(0x3a4155, 1).fillRect(-half, 0, width, pixelScale * 2);
    const filled = Math.round((width * Math.min(1, progress)) / pixelScale) * pixelScale;
    this.meter.fillStyle(this.teamColors[team], 1).fillRect(-half, 0, filled, pixelScale * 2);
  }

  private redraw(): void {
    const key = textureKeys.flag(this.owner ? this.factions[this.owner] : 'neutral');
    this.flag.play({ key, startFrame: Math.floor(Math.random() * 2) });
    this.pulse.setTint(this.color);
  }
}

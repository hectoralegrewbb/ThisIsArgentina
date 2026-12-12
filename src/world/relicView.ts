import Phaser from 'phaser';
import type { RelicKind } from '../match/relics';
import { pixelScale, textureKeys } from './textureFactory';

const carriedLift = 62;
const carriedScale = 0.75;

/**
 * Un recolectable en el mapa: flota con un brillo dorado que late y una sombra que lo ancla al piso.
 * Cuando una tropa lo levanta, viaja sobre su cabeza más chico y sin sombra.
 */
export class RelicView extends Phaser.GameObjects.Container {
  private readonly glow: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly icon: Phaser.GameObjects.Image;
  private carried = false;
  private readonly phase = Math.random() * Math.PI * 2;

  constructor(scene: Phaser.Scene, kind: RelicKind, x: number, y: number) {
    super(scene, x, y);
    this.shadow = scene.add.image(0, 2, textureKeys.shadowSmall).setScale(pixelScale).setAlpha(0.5);
    this.glow = scene.add.image(0, -24, 'softDot').setTint(0xf6c445).setBlendMode(Phaser.BlendModes.ADD).setScale(pixelScale * 5);
    this.icon = scene.add.image(0, -24, textureKeys.relic(kind)).setScale(pixelScale);
    this.add([this.shadow, this.glow, this.icon]);
    scene.add.existing(this);
    this.setDepth(y + 2).setScale(0.2);
    scene.tweens.add({ targets: this, scale: 1, duration: 420, ease: 'Back.easeOut' });
  }

  /** Lo levantaron o lo soltaron: cambia de tamaño con un saltito. */
  setCarried(carried: boolean): void {
    if (carried === this.carried) return;
    this.carried = carried;
    this.shadow.setVisible(!carried);
    this.glow.setScale(pixelScale * (carried ? 3 : 5));
    this.scene.tweens.add({ targets: this, scale: { from: carried ? 1.3 : 0.6, to: carried ? carriedScale : 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  /** Lugar en el mundo (pies de quien lo lleva o el piso) y latido del brillo. */
  place(x: number, y: number, timeMs: number): void {
    const t = timeMs / 1000 + this.phase;
    const bob = this.carried ? Math.sin(t * 6) * 2 : Math.sin(t * 2.6) * 4;
    this.setPosition(x, y - (this.carried ? carriedLift : 0)).setDepth(y + (this.carried ? 40 : 2));
    this.icon.setY(-24 + bob);
    this.glow.setY(-24 + bob).setAlpha(0.35 + Math.sin(t * 3.2) * 0.15);
    this.shadow.setScale(pixelScale * (1 - bob / 40), pixelScale);
  }

  /** Llegó a la base: sube, se agranda y se desvanece. */
  deliver(): void {
    this.scene.tweens.add({ targets: this, y: this.y - 50, scale: 1.6, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => this.destroy() });
  }
}

import Phaser from 'phaser';
import type { RelicKind } from '../match/relics';
import { glowKey, pixelRise } from './pixelFx';
import { pixelScale, textureKeys } from './textureFactory';

const carriedLift = 62;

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
  /** Saltito en curso (aparecer, levantar, soltar): alto en px de arte, duración y comienzo. */
  private hop = { art: 6, duration: 420, startMs: -1 };

  constructor(scene: Phaser.Scene, kind: RelicKind, x: number, y: number) {
    super(scene, x, y);
    this.shadow = scene.add.image(0, 2, textureKeys.shadowSmall).setScale(pixelScale).setAlpha(0.5);
    this.glow = scene.add.image(0, -24, glowKey(scene, 11)).setTint(0xf6c445).setScale(pixelScale);
    this.icon = scene.add.image(0, -24, textureKeys.relic(kind)).setScale(pixelScale);
    this.add([this.shadow, this.glow, this.icon]);
    scene.add.existing(this);
    this.setDepth(y + 2);
  }

  /** Lo levantaron o lo soltaron: cambia de tamaño con un saltito. */
  setCarried(carried: boolean): void {
    if (carried === this.carried) return;
    this.carried = carried;
    this.shadow.setVisible(!carried);
    this.glow.setTexture(glowKey(this.scene, carried ? 7 : 11));
    this.hop = { art: 3, duration: 260, startMs: -1 };
  }

  /** Lugar en el mundo (pies de quien lo lleva o el piso) y latido del brillo. */
  place(x: number, y: number, timeMs: number): void {
    const t = timeMs / 1000 + this.phase;
    // Flota de a píxel de arte entero.
    if (this.hop.startMs < 0) this.hop.startMs = timeMs;
    const hopT = (timeMs - this.hop.startMs) / this.hop.duration;
    const hop = hopT < 1 ? Math.round(Math.sin(hopT * Math.PI) * this.hop.art) : 0;
    const float = Math.round(this.carried ? Math.sin(t * 6) * 0.7 : Math.sin(t * 2.6) * 1.4);
    const bob = (float - hop) * pixelScale;
    this.setPosition(x, y - (this.carried ? carriedLift : 0)).setDepth(y + (this.carried ? 40 : 2));
    this.icon.setY(-24 + bob);
    this.glow.setY(-24 + bob).setAlpha(Math.sin(t * 3.2) > 0 ? 0.5 : 0.3);
  }

  /** Llegó a la base: sube, se agranda y se desvanece. */
  deliver(): void {
    pixelRise(this.scene, this, 17, 520, 0, () => this.destroy());
  }
}

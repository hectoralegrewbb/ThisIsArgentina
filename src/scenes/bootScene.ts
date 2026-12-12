import Phaser from 'phaser';

/** Genera texturas procedurales (sin assets externos en M0) y pasa a la batalla. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly onReady: () => void) {
    super('boot');
  }

  create(): void {
    this.makeSoftDot();
    this.makeSpark();
    this.makePaper();
    this.makeShadow();
    this.makePerson('unit-melee', false);
    this.makePerson('unit-ranged', true);
    this.makeTank();
    this.scene.start('battle');
    this.onReady();
  }

  private graphics(): Phaser.GameObjects.Graphics {
    return this.make.graphics({}, false);
  }

  private makeSoftDot(): void {
    const g = this.graphics();
    for (let r = 16; r > 0; r -= 1) {
      g.fillStyle(0xffffff, 0.08 + (1 - r / 16) * 0.5);
      g.fillCircle(16, 16, r);
    }
    g.generateTexture('softDot', 32, 32);
    g.destroy();
  }

  private makeSpark(): void {
    const g = this.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(12, 0),
        new Phaser.Math.Vector2(15, 9),
        new Phaser.Math.Vector2(24, 12),
        new Phaser.Math.Vector2(15, 15),
        new Phaser.Math.Vector2(12, 24),
        new Phaser.Math.Vector2(9, 15),
        new Phaser.Math.Vector2(0, 12),
        new Phaser.Math.Vector2(9, 9),
      ],
      true,
    );
    g.generateTexture('spark', 24, 24);
    g.destroy();
  }

  private makePaper(): void {
    const g = this.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 6, 10);
    g.generateTexture('paper', 6, 10);
    g.destroy();
  }

  private makeShadow(): void {
    const g = this.graphics();
    g.fillStyle(0x000000, 0.28);
    g.fillEllipse(24, 10, 44, 18);
    g.generateTexture('shadow', 48, 20);
    g.destroy();
  }

  /** Persona "peg" redondeada en blancos y grises: el tinte la pinta del color de facción. */
  private makePerson(key: string, withFlag: boolean): void {
    const g = this.graphics();
    if (withFlag) {
      g.fillStyle(0x9a9a9a, 1);
      g.fillRect(30, 2, 3, 30);
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(33, 3, 46, 8, 33, 14);
    }
    g.fillStyle(0xbdbdbd, 1);
    g.fillRoundedRect(6, 22, 28, 26, 11);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(8, 22, 24, 22, 10);
    g.fillStyle(0xf1d9c4, 1);
    g.fillCircle(20, 15, 10);
    g.fillStyle(0xffffff, 0.7);
    g.fillCircle(16, 11, 3);
    g.lineStyle(2, 0x1a2236, 0.35);
    g.strokeRoundedRect(6, 22, 28, 26, 11);
    g.generateTexture(key, 48, 50);
    g.destroy();
  }

  private makeTank(): void {
    const g = this.graphics();
    g.fillStyle(0xb0b0b0, 1);
    g.fillRoundedRect(2, 16, 60, 30, 10);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(4, 10, 56, 30, 10);
    g.fillStyle(0x7fb5e0, 1);
    for (let i = 0; i < 4; i += 1) g.fillRoundedRect(9 + i * 12, 15, 9, 9, 3);
    g.fillStyle(0x2b2f3a, 1);
    g.fillCircle(16, 44, 6);
    g.fillCircle(48, 44, 6);
    g.generateTexture('unit-tank', 64, 52);
    g.destroy();
  }
}

import type Phaser from 'phaser';
import { carColors, civilianFrame, civilianFrameNames, civilianLook, drawCarArt, drawCivilianStrip, drawRubbleArt, drawStumpArt } from '../pixel/ambientArt';
import { registerCanvas, registerStrip } from '../textureFactory';

export const civilianVariants = 8;

export const ambientKeys = {
  civilian: (i: number): string => `civilian:${i}`,
  civilianWalk: (i: number): string => `civilian:${i}:walk`,
  car: (i: number): string => `car:${i}`,
  stump: 'rubble:stump',
  rubble: 'rubble:debris',
} as const;

/** Sube a Phaser los vecinos, los autos y los restos; los llama BootScene una sola vez. */
export function registerAmbientTextures(scene: Phaser.Scene): void {
  for (let i = 0; i < civilianVariants; i += 1) {
    const key = ambientKeys.civilian(i);
    registerStrip(scene, key, drawCivilianStrip(civilianLook(i)), civilianFrame.width, civilianFrameNames);
    const walk = ambientKeys.civilianWalk(i);
    if (!scene.anims.exists(walk)) {
      scene.anims.create({ key: walk, frames: [{ key, frame: 'walk0' }, { key, frame: 'stand' }, { key, frame: 'walk1' }, { key, frame: 'stand' }], frameRate: 7, repeat: -1 });
    }
  }
  carColors.forEach((color, i) => {
    const art = drawCarArt(color);
    registerCanvas(scene, ambientKeys.car(i), art.canvas).customData = { anchor: art.anchor };
  });
  const stump = drawStumpArt();
  registerCanvas(scene, ambientKeys.stump, stump.canvas).customData = { anchor: stump.anchor };
  const rubble = drawRubbleArt();
  registerCanvas(scene, ambientKeys.rubble, rubble.canvas).customData = { anchor: rubble.anchor };
}

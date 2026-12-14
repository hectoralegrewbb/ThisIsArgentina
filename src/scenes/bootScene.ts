import Phaser from 'phaser';
import { registerPixelFx } from '../world/pixelFx';
import type { RelicKind } from '../match/relics';
import { relicArt } from '../world/pixel/relicArt';
import { passArt } from '../world/pixel/passArt';
import { rubbleArt } from '../world/pixel/rubbleArt';
import { snackArt } from '../world/pixel/snackArt';
import { factions } from '../factions';
import { hexToNumber, type FactionDef } from '../factions/types';
import { propKinds } from '../maps/types';
import { drawDot, drawMarkerArrow, drawMarkerCross, drawMarkerRing, drawPaper, drawProjectile, drawSelectionRing, drawShadow, drawShieldBubble, drawSpark } from '../world/pixel/fxArt';
import { drawBuildingArt } from '../world/pixel/buildingArt';
import { drawBarricadeArt, drawBaseArt, drawPointFlag, type IsoArt } from '../world/pixel/mapArt';
import { drawStructure, structureSpec } from '../world/pixel/structures';
import { registerStructureTextures } from '../world/structureTextures';
import { drawProp } from '../world/pixel/propArt';
import { drawPlant, plantKey, plantSpecies } from '../world/pixel/plantArt';
import { PixelCanvas } from '../world/pixel/pixelCanvas';
import { statusIcons, weaponTextures } from '../world/pixel/weaponArt';
import { preloadFxSprites, registerFxAnims } from '../world/fxSprites';
import { bodyTypes, drawTroopStrip } from '../world/pixel/personArt';
import { resolveLook } from '../world/pixel/troopLooks';
import { kindRole, troopKinds } from '../units/troops';
import { missionMounts, missionVehicles } from '../units/customUnits';
import { drawMountStrip, mountFrame } from '../world/pixel/mountArt';
import { drawHeroStrip } from '../world/pixel/heroArt';
import { heroIds } from '../world/pixel/heroLooks';
import { drawVehicleStrip, personFrame, unitFrameNames, vehicleFrame, type UnitPalette } from '../world/pixel/unitArt';
import { registerCanvas, registerStrip, registerUnitAnims, textureKeys } from '../world/textureFactory';
import { drawEmoteStrip, emoteFrame, emoteFrameNames } from '../world/emotes/emoteArt';
import { emoteTexture } from '../world/emotes/emoteLayer';
import { registerAmbientTextures } from '../world/ambient/ambientTextures';

const neutralFlag = 0xf4f6fb;

/** Carga los efectos de Pixelwright, dibuja el resto del arte pixel por código y arranca la batalla. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly onReady: () => void) {
    super('boot');
  }

  preload(): void {
    preloadFxSprites(this);
  }

  create(): void {
    this.makeFx();
    registerFxAnims(this);
    Object.values(factions).forEach((faction) => this.makeFaction(faction));
    const barricade = drawBarricadeArt();
    registerCanvas(this, textureKeys.barricade, barricade.canvas).customData = { anchor: barricade.anchor };
    propKinds.forEach((kind) => {
      const art = drawProp(kind);
      registerCanvas(this, textureKeys.prop(kind), art.canvas).customData = { anchor: art.anchor };
      // Flora de acá: cada especie con su textura (el mapa elige cuál va en cada casilla).
      plantSpecies[kind]?.forEach((species) => {
        const plant = drawPlant(species);
        registerCanvas(this, plantKey(kind, species.id), plant.canvas).customData = { anchor: plant.anchor };
      });
    });
    // Héroes del modo historia: un dibujo cada uno, con los colores de su facción.
    heroIds.forEach((id) => {
      const key = textureKeys.hero(id);
      registerStrip(this, key, drawHeroStrip(id), personFrame.width, unitFrameNames);
      registerUnitAnims(this, key);
    });
    this.makeFlag('neutral', neutralFlag);
    registerAmbientTextures(this);
    this.scene.start('battle');
    this.onReady();
  }

  private makeFx(): void {
    registerPixelFx(this);
    registerCanvas(this, 'spark', drawSpark());
    registerCanvas(this, 'softDot', drawDot());
    registerCanvas(this, 'paper', drawPaper());
    registerCanvas(this, 'projectile', drawProjectile());
    registerCanvas(this, 'shield', drawShieldBubble());
    registerCanvas(this, 'shieldLarge', drawShieldBubble(true));
    registerCanvas(this, 'markerRing', drawMarkerRing());
    registerCanvas(this, 'markerArrow', drawMarkerArrow());
    registerCanvas(this, 'markerCross', drawMarkerCross());
    registerCanvas(this, textureKeys.shadowSmall, drawShadow(14));
    registerCanvas(this, textureKeys.shadowLarge, drawShadow(30));
    registerCanvas(this, textureKeys.ringSmall, drawSelectionRing(20));
    registerCanvas(this, textureKeys.ringLarge, drawSelectionRing(36));
    Object.entries({ ...weaponTextures, ...statusIcons }).forEach(([key, draw]) => registerCanvas(this, key, draw()));
    Object.entries(snackArt).forEach(([kind, draw]) => registerCanvas(this, textureKeys.snack(kind), draw()));
    Object.entries(rubbleArt).forEach(([kind, draw]) => registerCanvas(this, textureKeys.rubble(kind), draw()));
    registerCanvas(this, textureKeys.pass, passArt());
    registerStrip(this, emoteTexture, drawEmoteStrip(), emoteFrame.width, emoteFrameNames);
    Object.entries(relicArt).forEach(([kind, draw]) => registerCanvas(this, textureKeys.relic(kind as RelicKind), draw()));
  }

  private makeFaction(faction: FactionDef): void {
    const palette: UnitPalette = {
      primary: hexToNumber(faction.palette.primary),
      secondary: hexToNumber(faction.palette.secondary),
      accent: hexToNumber(faction.palette.accent),
    };
    troopKinds.forEach((kind) => {
      const role = kindRole(kind);
      const { look, prop, swapShirt, bodies } = resolveLook(faction, kind, role);
      if (role === 'tank') {
        const key = textureKeys.unit(faction.id, kind);
        registerStrip(this, key, drawVehicleStrip(faction.id, palette, look.vehicle), vehicleFrame.width, unitFrameNames);
        registerUnitAnims(this, key);
        return;
      }
      const shirt = swapShirt ? { ...palette, primary: palette.secondary, secondary: palette.primary } : palette;
      // Cada variante tiene su textura; las tropas de cuerpo fijo reparten solo los suyos.
      bodyTypes.forEach((_body, variant) => {
        const body = bodyTypes[bodies ? bodies[variant % bodies.length] : variant];
        const key = textureKeys.unit(faction.id, kind, variant);
        registerStrip(this, key, drawTroopStrip(look, prop, shirt, body), personFrame.width, unitFrameNames);
        registerUnitAnims(this, key);
      });
    });

    // Vehículos que solo usan las misiones (los tractores del campo), uno por facción.
    missionVehicles.forEach((vehicle) => {
      const key = textureKeys.unit(faction.id, vehicle);
      registerStrip(this, key, drawVehicleStrip(faction.id, palette, vehicle), vehicleFrame.width, unitFrameNames);
      registerUnitAnims(this, key);
    });
    // Monturas de misión (la Montada): jinete y caballo con los colores de la facción.
    missionMounts.forEach((mount) => {
      const key = textureKeys.unit(faction.id, mount);
      registerStrip(this, key, drawMountStrip(faction.id, palette), mountFrame.width, unitFrameNames);
      registerUnitAnims(this, key);
    });

    this.makeStructure(faction.id, 'base', textureKeys.base(faction.id), palette, () => drawBaseArt(palette.primary, palette.accent));
    faction.buildings.forEach((building) => {
      this.makeStructure(faction.id, building.id, textureKeys.building(building.id), palette, () => drawBuildingArt(building.shape, palette.primary, palette.accent, building.dmg > 0));
    });
    this.makeFlag(faction.id, palette.primary);
  }

  /** Edificio con diseño propio (calma animada y estados de daño) o, si no tiene, el arte genérico de antes. */
  private makeStructure(factionId: FactionDef['id'], id: string, key: string, look: UnitPalette, fallback: () => IsoArt): void {
    const spec = structureSpec(factionId, id);
    if (spec) {
      registerStructureTextures(this, key, (frame, damage, seed) => drawStructure(spec, look, frame, damage, seed));
      return;
    }
    const art = fallback();
    registerCanvas(this, key, art.canvas).customData = { anchor: art.anchor };
  }

  /** Bandera ondeando de 2 frames por dueño (facción o neutral). */
  private makeFlag(owner: string, color: number): void {
    const frames = [drawPointFlag(color, 0), drawPointFlag(color, 1)];
    const strip = new PixelCanvas(frames[0].width * 2, frames[0].height);
    frames.forEach((frame, i) => strip.stamp(frame, i * frame.width, 0));
    const key = textureKeys.flag(owner);
    registerStrip(this, key, strip, frames[0].width, ['f0', 'f1']);
    if (!this.anims.exists(key)) this.anims.create({ key, frames: [{ key, frame: 'f0' }, { key, frame: 'f1' }], frameRate: 3, repeat: -1 });
  }
}

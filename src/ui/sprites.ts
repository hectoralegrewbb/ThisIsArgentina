import { getFaction, type FactionId } from '../factions';
import { hexToNumber } from '../factions/types';
import { isMount, type MissionArt } from '../units/customUnits';
import { kindRole, type TroopKind } from '../units/troops';
import { isCommandCenter } from '../units/buildingInfo';
import { drawHeroStrip } from '../world/pixel/heroArt';
import type { HeroId } from '../world/pixel/heroLooks';
import { drawLeaderPortrait } from '../world/pixel/leaderArt';
import { drawMountStrip, mountFrame } from '../world/pixel/mountArt';
import { bodyTypes, drawTroopStrip } from '../world/pixel/personArt';
import type { PixelCanvas } from '../world/pixel/pixelCanvas';
import { drawStructure, structureSpec } from '../world/pixel/structures';
import { resolveLook } from '../world/pixel/troopLooks';
import { drawVehicleStrip, personFrame, vehicleFrame } from '../world/pixel/unitArt';
import { cropCanvas, pixelCanvasToSvg, svgNode } from './pixelSvg';

/**
 * Los dibujos del mapa tal cual, para usarlos en el HUD: misma tropa, mismo edificio, mismo pixel.
 * Cada uno sale recortado al ras y con su tamaño en pixeles de arte (`--w` y `--h`), así el CSS
 * solo elige una escala entera con `--spritePx` y nunca queda deforme.
 */
const cache = new Map<string, string>();

const paletteOf = (factionId: FactionId): { primary: number; secondary: number; accent: number } => {
  const { palette } = getFaction(factionId);
  return { primary: hexToNumber(palette.primary), secondary: hexToNumber(palette.secondary), accent: hexToNumber(palette.accent) };
};

/** Recorta el aire de alrededor. */
export function trimCanvas(source: PixelCanvas): PixelCanvas {
  let [left, top, right, bottom] = [source.width, source.height, -1, -1];
  for (let y = 0; y < source.height; y += 1)
    for (let x = 0; x < source.width; x += 1)
      if (source.alphaAt(x, y)) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
  return right < 0 ? source : cropCanvas(source, left, top, right - left + 1, bottom - top + 1);
}

function sprite(key: string, className: string, draw: () => PixelCanvas): Element {
  let markup = cache.get(key);
  if (!markup) {
    const art = trimCanvas(draw());
    markup = pixelCanvasToSvg(art, `sprite ${className}`).replace('<svg ', `<svg style="--w:${art.width};--h:${art.height}" `);
    cache.set(key, markup);
  }
  return svgNode(markup);
}

/** Una tropa parada, como se la ve en el mapa (con su dibujo de misión o de protagonista, si tiene). */
export function troopSprite(factionId: FactionId, kind: TroopKind, art?: MissionArt, hero?: HeroId): Element {
  return sprite(`troop:${factionId}:${kind}:${art ?? ''}:${hero ?? ''}`, 'sprite--troop', () => {
    if (hero) return cropCanvas(drawHeroStrip(hero), 0, 0, personFrame.width, personFrame.height);
    const palette = paletteOf(factionId);
    const role = kindRole(kind);
    const { look, prop, swapShirt, bodies } = resolveLook(getFaction(factionId), kind, role);
    if (isMount(art)) return cropCanvas(drawMountStrip(factionId, palette), 0, 0, mountFrame.width, mountFrame.height);
    if (role === 'tank') return cropCanvas(drawVehicleStrip(factionId, palette, art ?? look.vehicle), 0, 0, vehicleFrame.width, vehicleFrame.height);
    const shirt = swapShirt ? { ...palette, primary: palette.secondary, secondary: palette.primary } : palette;
    return cropCanvas(drawTroopStrip(look, prop, shirt, bodyTypes[bodies?.[0] ?? 0]), 0, 0, personFrame.width, personFrame.height);
  });
}

/** El edificio de la facción (o su Centro de Mando), igual que en la plaza. Null si no tiene diseño propio. */
export function buildingSprite(factionId: FactionId, defId: string): Element | null {
  const id = isCommandCenter(defId) ? 'base' : defId;
  const spec = structureSpec(factionId, id);
  if (!spec) return null;
  return sprite(`building:${factionId}:${id}`, 'sprite--building', () => drawStructure(spec, paletteOf(factionId), 0).canvas);
}

/** Caricatura de un líder del modo libre (GDD §6.10). */
export const leaderSprite = (factionId: FactionId, leaderId: string): Element =>
  sprite(`leader:${factionId}:${leaderId}`, 'sprite--leader', () => drawLeaderPortrait(factionId, leaderId));

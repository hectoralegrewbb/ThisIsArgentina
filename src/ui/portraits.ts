import { getFaction, type FactionId } from '../factions';
import { hexToNumber } from '../factions/types';
import { kindRole, type TroopKind } from '../units/troops';
import { bodyTypes, drawTroopStrip } from '../world/pixel/personArt';
import { resolveLook } from '../world/pixel/troopLooks';
import { drawVehicleStrip, personFrame, vehicleFrame } from '../world/pixel/unitArt';
import { cropCanvas, pixelCanvasToSvg, svgNode } from './pixelSvg';

const cache = new Map<string, string>();

/** Retrato pixel (primer frame idle) de una tropa (o del Centro de Mando con 'structure'), como SVG reutilizable. */
export function unitPortrait(factionId: FactionId, kind: TroopKind | 'structure'): Element {
  const key = `${factionId}:${kind}`;
  let markup = cache.get(key);
  if (!markup) {
    const faction = getFaction(factionId);
    const palette = {
      primary: hexToNumber(faction.palette.primary),
      secondary: hexToNumber(faction.palette.secondary),
      accent: hexToNumber(faction.palette.accent),
    };
    const role = kind === 'structure' ? 'tank' : kindRole(kind);
    const { look, prop, swapShirt, bodies } = resolveLook(faction, kind === 'structure' ? 'tank' : kind, role);
    const shirt = swapShirt ? { ...palette, primary: palette.secondary, secondary: palette.primary } : palette;
    const art =
      role === 'tank'
        ? cropCanvas(drawVehicleStrip(factionId, palette, look.vehicle), 1, 2, vehicleFrame.width - 2, vehicleFrame.height - 3)
        : cropCanvas(drawTroopStrip(look, prop, shirt, bodyTypes[bodies?.[0] ?? 0]), 3, 2, personFrame.width - 4, personFrame.height - 2);
    markup = pixelCanvasToSvg(art, `portrait portrait--${role === 'tank' ? 'wide' : 'tall'}`);
    cache.set(key, markup);
  }
  return svgNode(markup);
}

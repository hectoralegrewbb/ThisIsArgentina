import { getFaction, type FactionId } from '../factions';
import { hexToNumber } from '../factions/types';
import type { UnitRole } from '../units/types';
import { drawPersonStrip } from '../world/pixel/personArt';
import { drawVehicleStrip, personFrame, vehicleFrame } from '../world/pixel/unitArt';
import { cropCanvas, pixelCanvasToSvg, svgNode } from './pixelSvg';

const cache = new Map<string, string>();

/** Retrato pixel (primer frame idle) de una unidad, como SVG reutilizable. */
export function unitPortrait(factionId: FactionId, role: UnitRole): Element {
  const key = `${factionId}:${role}`;
  let markup = cache.get(key);
  if (!markup) {
    const faction = getFaction(factionId);
    const palette = {
      primary: hexToNumber(faction.palette.primary),
      secondary: hexToNumber(faction.palette.secondary),
      accent: hexToNumber(faction.palette.accent),
    };
    const art =
      role === 'tank' || role === 'structure'
        ? cropCanvas(drawVehicleStrip(factionId, palette), 1, 2, vehicleFrame.width - 2, vehicleFrame.height - 3)
        : cropCanvas(drawPersonStrip(factionId, role, palette), 3, 2, personFrame.width - 4, personFrame.height - 2);
    markup = pixelCanvasToSvg(art, `portrait portrait--${role === 'tank' || role === 'structure' ? 'wide' : 'tall'}`);
    cache.set(key, markup);
  }
  return svgNode(markup);
}

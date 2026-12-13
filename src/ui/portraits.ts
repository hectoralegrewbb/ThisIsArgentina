import { getFaction, type FactionId } from '../factions';
import { hexToNumber } from '../factions/types';
import { kindRole, type TroopKind } from '../units/troops';
import { bodyTypes, drawTroopStrip } from '../world/pixel/personArt';
import { drawHeroStrip } from '../world/pixel/heroArt';
import { drawLeaderPortrait } from '../world/pixel/leaderArt';
import type { HeroId } from '../world/pixel/heroLooks';
import { resolveLook } from '../world/pixel/troopLooks';
import type { Vehicle } from '../world/pixel/factionLooks';
import { drawVehicleStrip, personFrame, vehicleFrame } from '../world/pixel/unitArt';
import { cropCanvas, pixelCanvasToSvg, svgNode } from './pixelSvg';

const cache = new Map<string, string>();

/**
 * Retrato pixel (primer frame idle) de una tropa (o del Centro de Mando con 'structure'), como SVG
 * reutilizable. `vehicle` cambia el dibujo por uno de misión (el tractor) y `hero` por el del
 * protagonista del modo historia.
 */
export function unitPortrait(factionId: FactionId, kind: TroopKind | 'structure', vehicle?: Vehicle, hero?: HeroId): Element {
  const key = `${factionId}:${kind}:${vehicle ?? ''}:${hero ?? ''}`;
  let markup = cache.get(key);
  if (!markup && hero) {
    markup = pixelCanvasToSvg(cropCanvas(drawHeroStrip(hero), 3, 1, personFrame.width - 4, personFrame.height - 1), 'portrait portrait--tall');
    cache.set(key, markup);
  }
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
        ? cropCanvas(drawVehicleStrip(factionId, palette, vehicle ?? look.vehicle), 1, 2, vehicleFrame.width - 2, vehicleFrame.height - 3)
        : cropCanvas(drawTroopStrip(look, prop, shirt, bodyTypes[bodies?.[0] ?? 0]), 3, 2, personFrame.width - 4, personFrame.height - 2);
    markup = pixelCanvasToSvg(art, `portrait portrait--${role === 'tank' ? 'wide' : 'tall'}`);
    cache.set(key, markup);
  }
  return svgNode(markup);
}

/** Caricatura pixel de un líder del modo libre (GDD §6.10), cacheada como SVG. */
export function leaderPortrait(factionId: FactionId, leaderId: string): Element {
  const key = `leader:${factionId}:${leaderId}`;
  let markup = cache.get(key);
  if (!markup) {
    markup = pixelCanvasToSvg(drawLeaderPortrait(factionId, leaderId), 'portrait portrait--leader');
    cache.set(key, markup);
  }
  return svgNode(markup);
}

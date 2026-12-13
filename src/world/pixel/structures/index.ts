import type { FactionId } from '../../../factions/types';
import { ink } from '../factionLooks';
import { createIsoArt, type IsoArt } from '../mapArt';
import { damageArt, type DamageLevel } from './damageArt';
import { derechaArt } from './derechaArt';
import { kArt } from './kArt';
import { liberalesArt } from './liberalesArt';
import { peronismoArt } from './peronismoArt';
import { zurdosArt } from './zurdosArt';
import type { StructureLook, StructureSpec } from './structureKit';

export type { StructureLook } from './structureKit';
export type { DamageLevel } from './damageArt';

const byFaction: Partial<Record<FactionId, Record<string, StructureSpec>>> = {
  peronismo: peronismoArt,
  zurdos: zurdosArt,
  liberales: liberalesArt,
  derecha: derechaArt,
  k: kArt,
};

/** Diseño propio de un edificio ('base' es el Centro de Mando) o null si todavía no tiene. */
export function structureSpec(factionId: FactionId, id: string): StructureSpec | null {
  return byFaction[factionId]?.[id] ?? null;
}

/** Pinta un cuadro del edificio, con su contorno y el daño que tenga. */
export function drawStructure(spec: StructureSpec, look: StructureLook, frame: number, damage: DamageLevel = 'ok', seed = 1): IsoArt {
  const { pc, north } = createIsoArt(spec.w, spec.d, spec.h, spec.extraTop);
  spec.draw(pc, north, look, frame);
  if (damage !== 'ok') damageArt(pc, damage, seed);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

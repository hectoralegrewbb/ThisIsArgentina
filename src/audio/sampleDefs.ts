import type { SfxId } from './sfxRecipes';

/**
 * Efectos grabados (SunoBoard, estilo 8-bit). Los archivos vienen recortados y con el mismo
 * volumen medio (-16 dBFS); acá se ajusta cuánto pesa cada uno en la mezcla, con la misma regla
 * de juice que las recetas: lo que suena todo el tiempo va bajito, lo raro suena grande.
 * Si un archivo falta o no se puede decodificar, suena la receta por código.
 */
export const sampleGains: Partial<Record<SfxId, number>> = {
  uiTap: 0.35,
  uiSelect: 0.4,
  uiOrder: 0.4,
  uiAttackOrder: 0.4,
  uiDenied: 0.45,
  uiAbility: 0.6,
  hit: 0.4,
  swing: 0.3,
  shot: 0.3,
  structureHit: 0.45,
  splash: 0.35,
  death: 0.45,
  coin: 0.35,
  heal: 0.3,
  relicPickup: 0.7,
  capture: 0.7,
  levelUp: 0.8,
  explosion: 0.8,
  vehicleDeath: 1.2,
  collapse: 1.4,
};

export const sampledIds = Object.keys(sampleGains) as SfxId[];

export const sampleUrl = (id: SfxId, base: string = import.meta.env.BASE_URL): string => `${base}sfx/${id}.mp3`;

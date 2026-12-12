import type { FactionId } from '../../factions';

export type Headgear = 'hair' | 'bandana' | 'cap' | 'helmet' | 'beret' | 'galera' | 'headphones';
export type MeleeProp = 'fist' | 'sign' | 'baton' | 'shield';
export type RangedProp = 'flag' | 'megaphone' | 'briefcase' | 'rifle' | 'mic';
export type Vehicle = 'bus' | 'truck' | 'tank' | 'van' | 'ambulance' | 'bulldozer' | 'suv' | 'apc' | 'screen' | 'tractor' | 'cosecha';

/** Silueta de cada facción: lo que la distingue a simple vista además del color. */
export interface FactionLook {
  headgear: Headgear;
  hair: number;
  pants: number;
  meleeProp: MeleeProp;
  rangedProp: RangedProp;
  vehicle: Vehicle;
}

export const factionLooks: Record<FactionId, FactionLook> = {
  peronismo: { headgear: 'hair', hair: 0x3b2a20, pants: 0x34457a, meleeProp: 'fist', rangedProp: 'flag', vehicle: 'bus' },
  zurdos: { headgear: 'bandana', hair: 0x1f1714, pants: 0x3d3d46, meleeProp: 'sign', rangedProp: 'megaphone', vehicle: 'truck' },
  liberales: { headgear: 'cap', hair: 0x7a5534, pants: 0x262b3a, meleeProp: 'baton', rangedProp: 'briefcase', vehicle: 'tank' },
  derecha: { headgear: 'helmet', hair: 0x2b2018, pants: 0x2e3a2c, meleeProp: 'shield', rangedProp: 'rifle', vehicle: 'tank' },
  k: { headgear: 'beret', hair: 0x2a1d18, pants: 0x3a4766, meleeProp: 'fist', rangedProp: 'mic', vehicle: 'van' },
};

/** Paleta base del mundo (inspirada en paletas de 32 colores clásicas). */
export const ink = 0x1a1c2c;
export const skinTones = [0xf2c9a0, 0xd9a066, 0xb07850, 0xffdcc0, 0x8a5a3c];

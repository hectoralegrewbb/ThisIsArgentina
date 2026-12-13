import type { PixelIcon } from './pixelIcons';

/** Ícono pixel de cada habilidad (los datos de facción traen emoji, que no entran en el arte del juego). */
const byAbility: Record<string, PixelIcon> = {
  movilizacion: 'fist',
  lealtad: 'shield',
  veinteDeJunio: 'sun',
  sabotaje: 'gear',
  barricada: 'barricade',
  huelgaGeneral: 'hand',
  ajuste: 'scissors',
  privatizacion: 'tag',
  milagroEconomico: 'chartUp',
  ordenCerrado: 'defend',
  fuegoDeSupresion: 'burst',
  operativo: 'siren',
  cadenaNacional: 'antenna',
  relato: 'speech',
  movilizacionTotal: 'megaphone',
};

export const abilityIcon = (abilityId: string): PixelIcon => byAbility[abilityId] ?? 'star';

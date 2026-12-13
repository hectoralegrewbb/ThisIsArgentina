/**
 * Caricaturas de los líderes del modo libre (GDD §6.10). Cada uno se reconoce por sus rasgos
 * marca exagerados (peinado, bigote, anteojos, banda), un objeto típico y un gesto. Nunca se copia
 * una cara real: cabeza grande, cuerpo chico y la ropa en la paleta de su facción.
 */
export type LeaderHair =
  | 'slick'
  | 'bun'
  | 'bald'
  | 'long'
  | 'longVolume'
  | 'ponytail'
  | 'short'
  | 'receding'
  | 'curly'
  | 'bob'
  | 'crew'
  | 'mane';

export type LeaderHat = 'beret' | 'bandana' | 'kepi';
export type LeaderFacial = 'mustache' | 'beard' | 'sideburns';
export type LeaderGlasses = 'round' | 'square' | 'shades';
export type LeaderMouth = 'grin' | 'smile' | 'lips' | 'shout' | 'flat';
export type LeaderBrows = 'soft' | 'stern' | 'angry';
export type LeaderOutfit = 'uniform' | 'dress' | 'jacket' | 'shirt' | 'suit' | 'vest';
/** Gesto: dónde van las manos. */
export type LeaderPose = 'bothUp' | 'wave' | 'fist' | 'point' | 'raise' | 'hold' | 'side';
export type LeaderProp =
  | 'wheel'
  | 'megaphone'
  | 'ballot'
  | 'mic'
  | 'pen'
  | 'chart'
  | 'baton'
  | 'flashlight'
  | 'radio'
  | 'chainsaw'
  | 'balloon'
  | 'tablet'
  | 'cigar';

export interface LeaderLook {
  skin: number;
  hair: LeaderHair;
  hairColor: number;
  hat?: LeaderHat;
  facial?: LeaderFacial;
  glasses?: LeaderGlasses;
  mouth: LeaderMouth;
  brows?: LeaderBrows;
  /** Nariz grande (rasgo marca de algunos). */
  bigNose?: boolean;
  /** Ojos delineados. */
  lashes?: boolean;
  outfit: LeaderOutfit;
  /** Color propio de la ropa (uniforme, traje); si no, el principal de la facción. */
  outfitColor?: number;
  /** Banda presidencial con los colores de la facción. */
  sash?: boolean;
  /** Espalda ancha. */
  wide?: boolean;
  pose: LeaderPose;
  prop?: LeaderProp;
}

const skinLight = 0xffdcc0;
const skinFair = 0xf2c9a0;
const skinTan = 0xd9a066;
const skinBrown = 0xb07850;

export const leaderLooks: Record<string, LeaderLook> = {
  // Peronismo
  elGeneral: { skin: skinFair, hair: 'slick', hairColor: 0x1a1410, mouth: 'grin', outfit: 'uniform', outfitColor: 0xbfa774, sash: true, pose: 'bothUp' },
  laAbanderada: { skin: skinLight, hair: 'bun', hairColor: 0xf0c860, mouth: 'lips', lashes: true, outfit: 'dress', outfitColor: 0xf4f1ea, pose: 'wave' },
  elGremialista: { skin: skinTan, hair: 'bald', hairColor: 0x8a8580, facial: 'mustache', mouth: 'flat', brows: 'stern', outfit: 'jacket', wide: true, pose: 'hold', prop: 'wheel' },
  // Zurdos
  elComandante: { skin: skinFair, hair: 'long', hairColor: 0x3a2418, hat: 'beret', facial: 'beard', mouth: 'flat', brows: 'stern', outfit: 'jacket', outfitColor: 0x56653a, pose: 'fist', prop: 'cigar' },
  laDelegada: { skin: skinBrown, hair: 'ponytail', hairColor: 0x2a1a12, hat: 'bandana', mouth: 'shout', outfit: 'vest', pose: 'hold', prop: 'megaphone' },
  elCandidato: { skin: skinLight, hair: 'short', hairColor: 0x4a3020, glasses: 'square', mouth: 'smile', outfit: 'shirt', pose: 'raise', prop: 'ballot' },
  // K
  laPresidenta: { skin: skinLight, hair: 'longVolume', hairColor: 0x3a2216, lashes: true, mouth: 'lips', outfit: 'dress', outfitColor: 0x1f1f26, sash: true, pose: 'point', prop: 'mic' },
  elPinguino: { skin: skinFair, hair: 'receding', hairColor: 0x8a6a50, glasses: 'round', bigNose: true, mouth: 'grin', outfit: 'suit', outfitColor: 0x4a5266, pose: 'raise', prop: 'pen' },
  elDePatillas: { skin: skinLight, hair: 'curly', hairColor: 0x2a1a12, facial: 'sideburns', mouth: 'smile', outfit: 'shirt', outfitColor: 0xe8ecf2, pose: 'hold', prop: 'chart' },
  // Liberales
  elEconomista: { skin: skinFair, hair: 'mane', hairColor: 0x5a3a22, facial: 'sideburns', mouth: 'shout', brows: 'angry', outfit: 'jacket', outfitColor: 0x231c1c, pose: 'hold', prop: 'chainsaw' },
  elIngeniero: { skin: skinLight, hair: 'receding', hairColor: 0xb89a70, mouth: 'grin', outfit: 'shirt', outfitColor: 0xf0f2f6, pose: 'wave', prop: 'balloon' },
  laJefaDeCampana: { skin: skinLight, hair: 'bun', hairColor: 0x3a2418, glasses: 'square', mouth: 'smile', outfit: 'suit', pose: 'hold', prop: 'tablet' },
  // Derecha
  laMinistra: { skin: skinLight, hair: 'bob', hairColor: 0xd8c08a, mouth: 'flat', brows: 'stern', outfit: 'vest', outfitColor: 0x2a2f3a, pose: 'point', prop: 'baton' },
  elComisario: { skin: skinTan, hair: 'short', hairColor: 0x2b2018, hat: 'kepi', facial: 'mustache', mouth: 'flat', outfit: 'uniform', pose: 'side', prop: 'flashlight' },
  elIntendente: { skin: skinFair, hair: 'crew', hairColor: 0x3a2a20, glasses: 'shades', mouth: 'flat', outfit: 'jacket', wide: true, pose: 'side', prop: 'radio' },
};

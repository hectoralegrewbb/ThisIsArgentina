import type { FactionId } from '../factions';
import type { CombatRole } from '../units/battleSim';
import type { WeaponTexture } from './pixel/weaponArt';

/** Cómo viaja el disparo: en arco, recto, como haz (señal o chorro) o como ondas de sonido. */
export type ShotPath = 'lob' | 'straight' | 'stream' | 'beam' | 'wave';

/** Qué pasa al llegar. */
export type ShotImpact = 'hit' | 'boom' | 'splash' | 'coins' | 'paper' | 'signal' | 'fire';

/** Gesto de cuerpo a cuerpo: puño, cartelazo, bastonazo o empujón con escudo. */
export type MeleeSwing = 'punch' | 'whack' | 'swing' | 'bash';

export interface ShotStyle {
  path: ShotPath;
  texture: WeaponTexture;
  /** Tinte del disparo (solo en texturas blancas, como ondas y notas). */
  tint?: number;
  /** Cuántos proyectiles salen en ráfaga. */
  burst: number;
  /** Gira en el aire (gomas, billetes, volantes). */
  spin: boolean;
  /** Fogonazo en la boca. */
  muzzle: boolean;
  /** Estela de humo. */
  trail: boolean;
  impact: ShotImpact;
  /** Retroceso del que dispara, en píxeles de arte. */
  recoil: number;
}

export interface WeaponKit {
  melee: MeleeSwing;
  ranged: ShotStyle;
  tank: ShotStyle;
}

const shot = (style: Partial<ShotStyle> & Pick<ShotStyle, 'path' | 'texture' | 'impact'>): ShotStyle => ({
  burst: 1,
  spin: false,
  muzzle: false,
  trail: false,
  recoil: 1,
  ...style,
});

/**
 * Armas por facción, contadas desde su lore:
 * - Peronismo: volantes al aire y el colectivo que moja con la manguera.
 * - Zurdos: megáfono que retumba y gomas encendidas desde el camión.
 * - Liberales: lluvia de billetes y el cañón que escupe monedas.
 * - Derecha: tiro preciso y obús de verdad.
 * - K: micrófono en cadena y la antena que manda señal.
 */
export const weaponKits: Record<FactionId, WeaponKit> = {
  peronismo: {
    melee: 'punch',
    ranged: shot({ path: 'lob', texture: 'ammoFlyer', spin: true, burst: 2, impact: 'paper' }),
    tank: shot({ path: 'stream', texture: 'ammoDrop', burst: 6, impact: 'splash', recoil: 2 }),
  },
  zurdos: {
    melee: 'whack',
    ranged: shot({ path: 'wave', texture: 'ammoWave', tint: 0xc59bff, burst: 3, impact: 'hit' }),
    tank: shot({ path: 'lob', texture: 'ammoTire', spin: true, trail: true, impact: 'fire', recoil: 2 }),
  },
  liberales: {
    melee: 'swing',
    ranged: shot({ path: 'lob', texture: 'ammoBill', spin: true, burst: 2, impact: 'coins' }),
    tank: shot({ path: 'straight', texture: 'ammoCoin', spin: true, burst: 3, muzzle: true, impact: 'coins', recoil: 2 }),
  },
  derecha: {
    melee: 'bash',
    ranged: shot({ path: 'straight', texture: 'ammoTracer', muzzle: true, impact: 'hit', recoil: 1 }),
    tank: shot({ path: 'straight', texture: 'ammoShell', muzzle: true, trail: true, impact: 'boom', recoil: 3 }),
  },
  k: {
    melee: 'punch',
    ranged: shot({ path: 'wave', texture: 'ammoNote', tint: 0x9fd4ff, burst: 2, impact: 'hit' }),
    tank: shot({ path: 'beam', texture: 'ammoWave', tint: 0x9fd4ff, impact: 'signal', recoil: 1 }),
  },
};

/**
 * Armas propias de las tropas de M3 (GDD §6.4): lo que no dicen, lo toman del kit de su facción.
 * Bombo con notas, gomera con piedras, informes con gráficos, mortero, celular con burbujas,
 * sirena, escombro de la topadora, ráfagas de la 4x4 y del blindado, y la señal de la pantalla.
 */
export const troopWeapons: Record<string, { melee?: MeleeSwing; shot?: ShotStyle }> = {
  camioneroDelGremio: { melee: 'swing' },
  murgueroDelBombo: { shot: shot({ path: 'wave', texture: 'ammoNote', tint: 0xf6c445, burst: 3, impact: 'hit' }) },
  ambulanciaDeLaObraSocial: { shot: shot({ path: 'beam', texture: 'ammoWave', tint: 0x7dff8a, impact: 'signal', recoil: 1 }) },
  estudianteDeLaToma: { melee: 'punch' },
  honderoDelBarrio: { shot: shot({ path: 'lob', texture: 'ammoStone', spin: true, impact: 'hit' }) },
  topadoraDeLaFabrica: { shot: shot({ path: 'straight', texture: 'ammoStone', burst: 3, impact: 'boom', recoil: 3 }) },
  repartidorDeApp: { melee: 'punch' },
  consultorExterno: { shot: shot({ path: 'lob', texture: 'ammoChart', spin: true, impact: 'paper' }) },
  cuatroPorCuatroBlindada: { shot: shot({ path: 'straight', texture: 'ammoTracer', burst: 2, muzzle: true, impact: 'hit', recoil: 2 }) },
  grupoAntidisturbios: { melee: 'bash' },
  artilleroDeMortero: { shot: shot({ path: 'lob', texture: 'ammoShell', trail: true, muzzle: true, impact: 'boom', recoil: 2 }) },
  blindadoDeEscolta: { shot: shot({ path: 'straight', texture: 'ammoTracer', burst: 3, muzzle: true, impact: 'hit', recoil: 2 }) },
  jovenDeLaAgrupacion: { melee: 'punch' },
  tuiteroDeGuardia: { shot: shot({ path: 'straight', texture: 'ammoBubble', burst: 2, impact: 'hit' }) },
  pantallaGiganteMovil: { shot: shot({ path: 'beam', texture: 'ammoWave', tint: 0xf6c445, impact: 'signal', recoil: 1 }) },
};

/** Gesto de cuerpo a cuerpo de una tropa. */
export const swingFor = (factionId: FactionId, defId: string): MeleeSwing => troopWeapons[defId]?.melee ?? weaponKits[factionId].melee;

/** Disparo de un rol a distancia; null para cuerpo a cuerpo y edificios. */
export function shotFor(factionId: FactionId, role: CombatRole, defId?: string): ShotStyle | null {
  if (role === 'melee') return null;
  const own = defId ? troopWeapons[defId]?.shot : undefined;
  if (own) return own;
  if (role === 'ranged') return weaponKits[factionId].ranged;
  if (role === 'tank') return weaponKits[factionId].tank;
  return null;
}

/** Edificios que pegan: torreta genérica, del color del bando. */
export const structureShot: ShotStyle = shot({ path: 'lob', texture: 'ammoFlyer', impact: 'hit' });

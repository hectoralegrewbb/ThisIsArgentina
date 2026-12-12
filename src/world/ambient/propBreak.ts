import type { PropKind } from '../../maps/types';

/**
 * Qué le pasa a cada prop cuando le cae una explosión:
 * - fall: se cae para el otro lado y deja un tocón (árboles) o nada.
 * - shatter: vuela en pedazos y deja escombros.
 * - burn: explota y queda el casco quemado (sigue frenando el paso).
 * - none: monumentos y obras de arte, que aguantan todo.
 */
export type PropBreak = 'fall' | 'shatter' | 'burn' | 'none';

export const propBreak: Record<PropKind, PropBreak> = {
  tree: 'fall',
  palm: 'fall',
  lamp: 'fall',
  flagpole: 'fall',
  bench: 'shatter',
  plant: 'shatter',
  bombo: 'shatter',
  kiosk: 'shatter',
  desk: 'shatter',
  bus: 'burn',
  taxi: 'burn',
  monument: 'none',
  piramide: 'none',
  statue: 'none',
  fountain: 'none',
  column: 'none',
  gold: 'none',
  // De las misiones: la olla y el camión de etiquetas los maneja el guion.
  olla: 'none',
  etiquetas: 'none',
  // Del campo: el fardo vuela en paja; el silo aguanta.
  fardo: 'shatter',
  silo: 'none',
  hospital: 'none',
};

/** Lo roto deja libre la casilla, salvo los cascos de los vehículos. */
export const freesCell = (kind: PropKind): boolean => propBreak[kind] === 'fall' || propBreak[kind] === 'shatter';

/** Radio en casillas de una explosión según su tamaño relativo (1 = explosión grande). */
export const blastRadius = (power: number): number => Math.max(0.5, 1.6 * power);

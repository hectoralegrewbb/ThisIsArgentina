import type { Team } from '../core/gameState';
import type { GridPoint } from '../maps/types';

/** Stats que una habilidad o pasiva puede multiplicar por un rato. */
export type BuffStat = 'dmg' | 'taken' | 'speed';

/** Modificador con vencimiento (en segundos de simulación). `source` evita que se apile consigo mismo. */
export interface TimedMod {
  stat: BuffStat;
  mult: number;
  until: number;
  source: string;
}

/**
 * Pasivas de cada unidad (GDD §3). Todas son opcionales: una unidad sin entrada pelea normal.
 * Los números son de M2 y se ajustan en el balance de M3.
 */
export interface UnitTraits {
  /** Más daño por cada aliado cerca (Militante de Base, Piquetero). */
  group?: { radius: number; perAlly: number; max: number };
  /** Parte del golpe salpica a los rivales alrededor del blanco (cócteles). */
  splash?: { radius: number; ratio: number };
  /** Debuff al pegar: al blanco (radius 0) o a todos los rivales alrededor. */
  onHit?: { stat: BuffStat; mult: number; seconds: number; radius: number };
  /** Cura al aliado más golpeado cerca cada vez que ataca (Vocero). */
  healOnAttack?: { amount: number; radius: number };
  /** Buff permanente a aliados cerca (Móvil de Comunicaciones, edificios de apoyo). */
  aura?: { stat: BuffStat; mult: number; radius: number };
  /** Más daño cerca de un edificio propio (Militante de Red). */
  nearStructure?: { radius: number; mult: number };
  /** Multiplica el daño que recibe (menos de 1 = blindado). */
  armor?: number;
}

export const unitTraits: Record<string, UnitTraits> = {
  militanteDeBase: { group: { radius: 2.5, perAlly: 0.06, max: 0.36 } },
  agitadorDeTribuna: { onHit: { stat: 'dmg', mult: 0.8, seconds: 3, radius: 1.6 } },
  colectivoBlindado: { onHit: { stat: 'speed', mult: 0.55, seconds: 2.5, radius: 1.2 } },
  piquetero: { group: { radius: 2.5, perAlly: 0.08, max: 0.4 } },
  militanteDeOrganizacion: { splash: { radius: 1.4, ratio: 0.6 } },
  analistaDeMercado: { onHit: { stat: 'taken', mult: 1.25, seconds: 4, radius: 0 } },
  militanteDeRed: { nearStructure: { radius: 4, mult: 1.35 } },
  vocero: { healOnAttack: { amount: 9, radius: 3 }, onHit: { stat: 'dmg', mult: 0.85, seconds: 3, radius: 0 } },
  movilDeComunicaciones: { aura: { stat: 'dmg', mult: 1.18, radius: 3 } },
  centroDeComunicacion: { aura: { stat: 'dmg', mult: 1.12, radius: 5 } },
  infanteriaDeLinea: { armor: 0.8 },
  tanqueDeAsalto: { armor: 0.85 },
  seguridadPrivada: { armor: 0.9 },
  camionDeLogistica: { armor: 1.15 },
  // M3 (GDD §6.4)
  camioneroDelGremio: { armor: 0.8, onHit: { stat: 'speed', mult: 0.7, seconds: 2, radius: 0 } },
  murgueroDelBombo: { aura: { stat: 'dmg', mult: 1.15, radius: 3 } },
  ambulanciaDeLaObraSocial: { healOnAttack: { amount: 20, radius: 3.5 } },
  estudianteDeLaToma: { onHit: { stat: 'speed', mult: 0.65, seconds: 2, radius: 0 } },
  topadoraDeLaFabrica: { splash: { radius: 1.3, ratio: 0.5 }, armor: 0.85 },
  consultorExterno: { onHit: { stat: 'speed', mult: 0.7, seconds: 3, radius: 1.2 } },
  cuatroPorCuatroBlindada: { armor: 0.85 },
  grupoAntidisturbios: { armor: 0.65 },
  artilleroDeMortero: { splash: { radius: 1.5, ratio: 0.6 } },
  blindadoDeEscolta: { armor: 0.85, aura: { stat: 'taken', mult: 0.88, radius: 3 } },
  jovenDeLaAgrupacion: { group: { radius: 2.5, perAlly: 0.07, max: 0.35 } },
  tuiteroDeGuardia: { onHit: { stat: 'taken', mult: 1.15, seconds: 4, radius: 1.5 } },
  pantallaGiganteMovil: { aura: { stat: 'speed', mult: 1.2, radius: 3.5 } },
};

export const traitsOf = (defId: string): UnitTraits => unitTraits[defId] ?? {};

/** Producto de los modificadores vigentes de un stat. */
export function modProduct(mods: TimedMod[], stat: BuffStat, now: number): number {
  let product = 1;
  for (const mod of mods) if (mod.stat === stat && mod.until > now) product *= mod.mult;
  return product;
}

/** Agrega o renueva un modificador (misma fuente: se queda con el más largo, no se apila). */
export function pushMod(mods: TimedMod[], mod: TimedMod, now: number): TimedMod[] {
  const alive = mods.filter((existing) => existing.until > now && existing.source !== mod.source);
  const previous = mods.find((existing) => existing.source === mod.source && existing.until > now);
  return [...alive, previous && previous.until > mod.until ? previous : mod];
}

/** Lo mínimo que las pasivas necesitan saber de cada unidad. */
export interface TraitUnit {
  id: string;
  team: Team;
  defId: string;
  pos: GridPoint;
  hp: number;
  isStatic: boolean;
  /** Edificio en obra o saboteado: no irradia auras. */
  dormant: boolean;
}

const near = (a: GridPoint, b: GridPoint, radius: number): boolean => Math.hypot(a.col - b.col, a.row - b.row) <= radius;

/**
 * Multiplicador pasivo de un stat según el entorno: bonus de grupo, cercanía a edificios
 * y auras aliadas (de cada aura cuenta la más fuerte, no se apilan).
 */
export function passiveMult(unit: TraitUnit, stat: BuffStat, others: Iterable<TraitUnit>): number {
  const own = traitsOf(unit.defId);
  let allies = 0;
  let nearOwnStructure = false;
  let best = 1;
  for (const other of others) {
    if (other.id === unit.id || other.team !== unit.team || other.hp <= 0) continue;
    if (own.group && !other.isStatic && near(unit.pos, other.pos, own.group.radius)) allies += 1;
    if (own.nearStructure && other.isStatic && !other.dormant && near(unit.pos, other.pos, own.nearStructure.radius)) nearOwnStructure = true;
    const aura = traitsOf(other.defId).aura;
    if (!aura || aura.stat !== stat || other.dormant || !near(unit.pos, other.pos, aura.radius)) continue;
    best = stat === 'taken' ? Math.min(best, aura.mult) : Math.max(best, aura.mult);
  }
  let mult = best;
  if (stat === 'taken' && own.armor) mult *= own.armor;
  if (stat === 'dmg' && own.group) mult *= 1 + Math.min(own.group.max, allies * own.group.perAlly);
  if (stat === 'dmg' && own.nearStructure && nearOwnStructure) mult *= own.nearStructure.mult;
  return mult;
}

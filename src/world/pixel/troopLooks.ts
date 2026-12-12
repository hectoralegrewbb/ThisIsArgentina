import type { FactionDef } from '../../factions/types';
import { troopDef, type TroopKind } from '../../units/troops';
import { factionLooks, type FactionLook, type Headgear, type MeleeProp, type RangedProp, type Vehicle } from './factionLooks';

/** Props nuevos de M3 (GDD §6.4) más los de siempre. */
export type TroopProp = MeleeProp | RangedProp | 'wrench' | 'backpack' | 'delivery' | 'bigShield' | 'bombo' | 'sling' | 'laptop' | 'mortar' | 'phone';

/** Lo que cambia una tropa nueva respecto del look de su facción. */
export interface TroopLook {
  headgear?: Headgear;
  prop?: TroopProp;
  vehicle?: Vehicle;
  /** Camiseta del color secundario (con la franja del primario): overol, guardapolvo. */
  swapShirt?: boolean;
  /** Cuerpos posibles (índices de bodyTypes): el camionero siempre es grandote. */
  bodies?: number[];
}

export const troopLooks: Record<string, TroopLook> = {
  camioneroDelGremio: { headgear: 'cap', prop: 'wrench', swapShirt: true, bodies: [2, 5] },
  murgueroDelBombo: { headgear: 'galera', prop: 'bombo' },
  ambulanciaDeLaObraSocial: { vehicle: 'ambulance' },
  estudianteDeLaToma: { headgear: 'hair', prop: 'backpack', bodies: [1, 4, 7, 0] },
  honderoDelBarrio: { prop: 'sling' },
  topadoraDeLaFabrica: { vehicle: 'bulldozer' },
  repartidorDeApp: { headgear: 'cap', prop: 'delivery', swapShirt: true },
  consultorExterno: { headgear: 'hair', prop: 'laptop', swapShirt: true },
  cuatroPorCuatroBlindada: { vehicle: 'suv' },
  grupoAntidisturbios: { prop: 'bigShield', bodies: [0, 6, 3] },
  artilleroDeMortero: { prop: 'mortar' },
  blindadoDeEscolta: { vehicle: 'apc' },
  jovenDeLaAgrupacion: { headgear: 'bandana', prop: 'fist' },
  tuiteroDeGuardia: { headgear: 'headphones', prop: 'phone' },
  pantallaGiganteMovil: { vehicle: 'screen' },
};

export interface ResolvedLook {
  look: FactionLook;
  prop: TroopProp;
  swapShirt: boolean;
  bodies: number[] | null;
}

/** Look final de una tropa: el de su facción con lo que cambia la tropa encima. */
export function resolveLook(faction: FactionDef, kind: TroopKind, role: 'melee' | 'ranged' | 'tank'): ResolvedLook {
  const base = factionLooks[faction.id];
  const own = troopLooks[troopDef(faction, kind).id] ?? {};
  const look: FactionLook = { ...base, headgear: own.headgear ?? base.headgear, vehicle: own.vehicle ?? base.vehicle };
  const prop = own.prop ?? (role === 'melee' ? base.meleeProp : base.rangedProp);
  return { look, prop, swapShirt: own.swapShirt ?? false, bodies: own.bodies ?? null };
}

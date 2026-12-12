/**
 * Tienda de mejoras: se compran con Influencia durante la partida y duran hasta el final.
 * Cada mejora tiene niveles; los más altos piden el nivel de facción (N1/N2).
 * Datos puros: la partida y la IA leen `shopBonuses` para aplicar el efecto.
 */
export type UpgradeId = 'ataque' | 'blindaje' | 'marcha' | 'reclutamiento' | 'recaudacion' | 'convocatoria';

export type UpgradeIcon = 'attack' | 'defend' | 'move' | 'produce' | 'influence' | 'population';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: UpgradeIcon;
  /** Qué da cada nivel, en una frase corta. */
  perTier: string;
  /** Precio de cada nivel (el largo marca cuántos niveles hay). */
  costs: number[];
  /** Nivel de facción que pide cada nivel de la mejora. */
  minLevel: number[];
}

export const upgrades: UpgradeDef[] = [
  { id: 'ataque', name: 'Ataque', icon: 'attack', perTier: '+10% de daño a todo tu ejército', costs: [120, 240, 400], minLevel: [0, 1, 2] },
  { id: 'blindaje', name: 'Blindaje', icon: 'defend', perTier: '−8% de daño recibido', costs: [120, 240, 400], minLevel: [0, 1, 2] },
  { id: 'recaudacion', name: 'Recaudación', icon: 'influence', perTier: '+2 de Influencia por segundo', costs: [150, 300, 450], minLevel: [0, 1, 2] },
  { id: 'reclutamiento', name: 'Reclutamiento', icon: 'produce', perTier: '+20% de velocidad de producción', costs: [150, 300], minLevel: [0, 1] },
  { id: 'marcha', name: 'Marcha', icon: 'move', perTier: '+10% de velocidad de tus tropas', costs: [100, 220], minLevel: [0, 1] },
  { id: 'convocatoria', name: 'Convocatoria', icon: 'population', perTier: '+5 de población máxima', costs: [100, 200], minLevel: [0, 1] },
];

export const upgradeById = Object.fromEntries(upgrades.map((upgrade) => [upgrade.id, upgrade])) as Record<UpgradeId, UpgradeDef>;

export type OwnedUpgrades = Record<UpgradeId, number>;

export const noUpgrades = (): OwnedUpgrades => ({ ataque: 0, blindaje: 0, marcha: 0, reclutamiento: 0, recaudacion: 0, convocatoria: 0 });

export const basePopulationCap = 20;

export interface ShopBonuses {
  dmg: number;
  taken: number;
  speed: number;
  production: number;
  income: number;
  populationCap: number;
}

export function shopBonuses(owned: OwnedUpgrades): ShopBonuses {
  return {
    dmg: 1 + 0.1 * owned.ataque,
    taken: 1 - 0.08 * owned.blindaje,
    speed: 1 + 0.1 * owned.marcha,
    production: 1 + 0.2 * owned.reclutamiento,
    income: 2 * owned.recaudacion,
    populationCap: basePopulationCap + 5 * owned.convocatoria,
  };
}

export type OfferStatus = 'available' | 'poor' | 'locked' | 'maxed';

export interface Offer {
  upgrade: UpgradeDef;
  /** Nivel que se compraría (1..n) o el último si ya está al máximo. */
  tier: number;
  cost: number;
  status: OfferStatus;
  /** Nivel de facción que falta, si está bloqueada. */
  needsLevel: number;
}

/** Qué ofrece la tienda hoy para una mejora, según lo comprado, el nivel y la Influencia. */
export function offerFor(upgrade: UpgradeDef, owned: OwnedUpgrades, level: number, influence: number): Offer {
  const bought = owned[upgrade.id];
  if (bought >= upgrade.costs.length) return { upgrade, tier: bought, cost: 0, status: 'maxed', needsLevel: 0 };
  const cost = upgrade.costs[bought];
  const needsLevel = upgrade.minLevel[bought];
  const status: OfferStatus = level < needsLevel ? 'locked' : influence < cost ? 'poor' : 'available';
  return { upgrade, tier: bought + 1, cost, status, needsLevel };
}

export const roman = (n: number): string => ['', 'I', 'II', 'III'][n] ?? String(n);

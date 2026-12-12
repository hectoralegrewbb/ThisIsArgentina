import type { AbilityHost } from './abilityHost';

export type AbilityEffect = (host: AbilityHost) => void;

/**
 * Las 15 habilidades del GDD (§3), por id. Cada una es una función chica sobre el host:
 * agregar una facción es sumar entradas acá, sin tocar la escena ni la IA.
 */
export const abilityEffects: Record<string, AbilityEffect> = {
  // Peronismo
  movilizacion: (host) => {
    host.visual('rally');
    host.spawnTemporary('melee', 5, 20);
  },
  lealtad: (host) => {
    host.visual('shield');
    host.buffTeam('own', 'taken', 0.5, 8, 'lealtad');
  },
  veinteDeJunio: (host) => {
    host.visual('reinforce');
    host.spawnTemporary('melee', 6, 25);
    host.spawnTemporary('tank', 1, 25);
    host.buffTeam('own', 'dmg', 1.3, 12, 'veinteDeJunio');
  },

  // Zurdos
  sabotaje: (host) => {
    const target = host.nearestFoeStructure(host.focus(), true);
    if (!target) return host.announce('No hay edificios rivales para sabotear', 'bad');
    host.disableStructure(target.id, 10);
    if (target.isBase) host.pauseProduction('foe', 10);
    host.visual('sabotage');
  },
  barricada: (host) => {
    if (!host.barricade(20)) host.announce('No hay lugar para la barricada', 'bad');
  },
  huelgaGeneral: (host) => {
    host.visual('debuff');
    host.pauseProduction('foe', 15);
    host.buffTeam('foe', 'speed', 0.7, 8, 'huelgaGeneral');
  },

  // Liberales
  ajuste: (host) => {
    host.visual('economy');
    host.discount(0.6, 10);
  },
  privatizacion: (host) => {
    const target = host.nearestFoeStructure(host.focus(), false);
    if (target) {
      host.convertStructure(target.id, 5);
      host.visual('convert');
      return;
    }
    host.visual('economy');
    host.stealInfluence(120);
  },
  milagroEconomico: (host) => {
    host.visual('economy');
    host.grantInfluence(400);
    host.boostIncome(2, 20);
  },

  // Derecha
  ordenCerrado: (host) => {
    host.visual('shield');
    host.buffTeam('own', 'taken', 0.6, 10, 'ordenCerrado');
  },
  fuegoDeSupresion: (host) => {
    const center = host.densestFoes(host.focus(), 10);
    if (!center) return host.announce('No hay rivales a tiro', 'bad');
    for (let volley = 0; volley < 3; volley += 1) {
      const spread = volley === 0 ? 0 : 0.9;
      const angle = volley * 2.1;
      host.strike({ col: center.col + Math.cos(angle) * spread, row: center.row + Math.sin(angle) * spread }, 1.8, 45, 350 + volley * 420);
    }
    host.buffTeam('foe', 'speed', 0.6, 4, 'fuegoDeSupresion');
  },
  operativo: (host) => {
    host.visual('reinforce');
    host.spawnTemporary('melee', 3, 30, 1.3);
    host.spawnTemporary('ranged', 2, 30, 1.3);
  },

  // K
  cadenaNacional: (host) => {
    host.visual('debuff');
    host.buffTeam('foe', 'taken', 1.25, 10, 'cadenaNacional');
    host.buffTeam('foe', 'speed', 0.85, 10, 'cadenaNacional');
  },
  relato: (host) => {
    host.visual('buff');
    host.buffTeam('own', 'dmg', 1.35, 10, 'relato');
  },
  movilizacionTotal: (host) => {
    host.visual('reinforce');
    host.spawnTemporary('melee', 6, 25);
    host.buffTeam('own', 'dmg', 1.25, 12, 'movilizacionTotal');
    host.buffTeam('own', 'speed', 1.2, 12, 'movilizacionTotal');
  },
};

/** Lanza una habilidad por id; las desconocidas no hacen nada (y lo avisan en desarrollo). */
export function castAbility(id: string, host: AbilityHost): boolean {
  const effect = abilityEffects[id];
  if (!effect) return false;
  effect(host);
  return true;
}

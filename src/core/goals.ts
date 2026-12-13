import { getMap } from '../maps';
import type { GameState } from './gameState';
import { requiredStrategicPoints } from './progression';

/** Objetivo guía: le dice al jugador qué conviene hacer ahora, en orden de partida. */
export interface Goal {
  id: string;
  title: string;
  hint: string;
  /** 0..1 */
  progress: number;
}

interface GoalDef {
  id: string;
  title: string;
  hint: (state: GameState) => string;
  progress: (state: GameState) => number;
}

const ratio = (value: number, target: number): number => Math.max(0, Math.min(1, value / target));

/** La cadena de objetivos: cada uno se cumple antes de mostrar el siguiente. */
export const goalChain: GoalDef[] = [
  {
    id: 'produce',
    title: 'Sumá militancia',
    hint: (s) => `Producí 2 unidades (${Math.min(2, s.match.stats.produced)}/2)`,
    progress: (s) => ratio(s.match.stats.produced, 2),
  },
  {
    id: 'points',
    title: 'Tomá la calle',
    hint: (s) => `Pará tropas en ${requiredStrategicPoints} puntos de bandera (${Math.min(requiredStrategicPoints, s.controlledPoints)}/${requiredStrategicPoints})`,
    progress: (s) => ratio(s.controlledPoints, requiredStrategicPoints),
  },
  {
    id: 'level',
    title: 'Subí a Nivel 1',
    hint: (s) => `Juntá Influencia: ${Math.min(500, s.influenceTotal)}/500`,
    progress: (s) => (s.level >= 1 ? 1 : ratio(s.influenceTotal, 500) * 0.99),
  },
  {
    id: 'build',
    title: 'Levantá un edificio',
    hint: () => 'Producir, después edificio, y elegí dónde ponerlo',
    progress: (s) => ratio(s.match.stats.built, 1),
  },
  {
    id: 'win',
    title: 'Ganá la plaza',
    hint: (s) => `Aguantá 30 s en ${getMap(s.mapId).objective.name} o derribá su Centro de Mando`,
    progress: (s) => (s.match.objective.holder === 'player' ? s.match.objective.ratio : 0),
  },
];

/**
 * Primer objetivo sin cumplir desde `from` (los ya cumplidos no vuelven aunque se pierda
 * un punto). El último nunca se da por cumplido: la partida termina antes.
 */
export function nextGoal(state: GameState, from = 0): Goal & { index: number } {
  let index = Math.min(from, goalChain.length - 1);
  while (index < goalChain.length - 1 && goalChain[index].progress(state) >= 1) index += 1;
  const def = goalChain[index];
  return { index, id: def.id, title: def.title, hint: def.hint(state), progress: def.progress(state) };
}

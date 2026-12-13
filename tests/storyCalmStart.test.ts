import { describe, expect, it } from 'vitest';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { campaignMissions } from '../src/story/campaign';
import { formationSlots, resolveAnchor } from '../src/story/missionAnchors';
import type { MissionSquad } from '../src/story/missionScript';
import type { GridPoint } from '../src/maps/types';

/** Radio en el que una tropa propia quieta sale a pelear sola (orden idle de battleSim). */
const playerAggro = 3.5;
/** Margen para que al arrancar haya un momento de leer el objetivo y mover la tropa. */
const margin = 1.5;

/** Hasta dónde sale a buscarte cada escuadra rival según cómo está parada. */
function rivalReach(squad: MissionSquad): number {
  if (squad.stance === 'advance') return 10;
  if (squad.stance === 'guard') return 5.5;
  if (squad.stance === 'patrol') return 4.5;
  if (squad.stance === 'hold') return 4.5;
  return 3.5;
}

const unitsOf = (squad: MissionSquad, at: GridPoint, nav: Parameters<typeof formationSlots>[0]): GridPoint[] =>
  formationSlots(nav, at, squad.troops.reduce((sum, troop) => sum + troop.count, 0));

/**
 * Mira tropa por tropa (como las pone el director), no solo el centro de cada escuadra: una
 * escuadra grande se abre en anillos y la punta puede quedar a tiro aunque el centro esté lejos.
 * También cuenta las vallas y obras rivales, porque la tropa propia quieta las ataca sola.
 */
describe('ninguna misión empieza peleando', () => {
  for (const mission of campaignMissions()) {
    it(`${mission.id}: la policía y las vallas arrancan lejos`, () => {
      const script = mission.mission!.script!;
      const map = getMap(mission.mapId);
      const layout = buildLayout(map, false);
      const mine = script.player.flatMap((squad) => unitsOf(squad, resolveAnchor(squad.at, map, layout), layout.nav));
      const nearest = (point: GridPoint) => Math.min(...mine.map((p) => Math.hypot(p.col - point.col, p.row - point.row)));
      const rivals = [...script.enemy, ...(script.steps[0]?.onStart?.squads ?? []).filter((s) => s.team === 'enemy')];
      const squadsTooClose = rivals.flatMap((squad) => {
        const near = Math.min(...unitsOf(squad, resolveAnchor(squad.at, map, layout), layout.nav).map(nearest));
        const need = Math.max(playerAggro, rivalReach(squad)) + margin;
        return near < need ? [`escuadra ${JSON.stringify(squad.at)} ${squad.stance ?? 'idle'} a ${near.toFixed(1)} (pide ${need})`] : [];
      });
      const structures = [...(script.structures ?? []), ...(script.steps[0]?.onStart?.structures ?? [])].filter((s) => s.team === 'enemy');
      const structuresTooClose = structures.flatMap((structure) => {
        const near = nearest(resolveAnchor(structure.at, map, layout));
        return near < playerAggro + margin ? [`${structure.name} ${JSON.stringify(structure.at)} a ${near.toFixed(1)}`] : [];
      });
      expect([...squadsTooClose, ...structuresTooClose]).toEqual([]);
    });
  }
});

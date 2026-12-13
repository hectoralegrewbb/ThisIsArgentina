import { describe, expect, it } from 'vitest';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { campaignMissions } from '../src/story/campaign';
import { resolveAnchor } from '../src/story/missionAnchors';
import type { MissionSquad } from '../src/story/missionScript';

/** Distancia mínima para que una escuadra rival no te salte encima al empezar (alcance de aviso + margen). */
function calmDistance(squad: MissionSquad): number {
  if (squad.stance === 'hold') return 6;
  if (squad.stance === 'advance') return 12;
  return 9;
}

describe('ninguna misión empieza peleando', () => {
  for (const mission of campaignMissions()) {
    it(`${mission.id}: la policía arranca lejos`, () => {
      const script = mission.mission!.script!;
      const map = getMap(mission.mapId);
      const layout = buildLayout(map, false);
      const mine = script.player.map((s) => resolveAnchor(s.at, map, layout));
      const rivals = [...script.enemy, ...(script.steps[0]?.onStart?.squads ?? []).filter((s) => s.team === 'enemy')];
      const tooClose = rivals.flatMap((squad) => {
        const at = resolveAnchor(squad.at, map, layout);
        const near = Math.min(...mine.map((p) => Math.hypot(p.col - at.col, p.row - at.row)));
        return near < calmDistance(squad) ? [`${JSON.stringify(squad.at)} ${squad.stance ?? 'idle'} a ${near.toFixed(1)}`] : [];
      });
      expect(tooClose).toEqual([]);
    });
  }
});

import { describe, expect, it } from 'vitest';
import { isWalkable, setBlocked, type NavGrid } from '../src/core/pathfinding';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import type { GridPoint } from '../src/maps/types';
import { campaignMissions } from '../src/story/campaign';
import { resolveAnchor } from '../src/story/missionAnchors';
import type { MissionAnchor, MissionHazard } from '../src/story/missionScript';

type Mission = ReturnType<typeof campaignMissions>[number];

const allHazards = (mission: Mission): MissionHazard[] => {
  const script = mission.mission!.script!;
  const fromSteps = script.steps.flatMap((step) => [...(step.onStart?.hazards ?? []), ...(step.onDone?.hazards ?? [])]);
  return [...(script.hazards ?? []), ...fromSteps];
};

const stepPlaces = (mission: Mission): MissionAnchor[] =>
  mission.mission!.script!.steps.flatMap(({ objective: o }) =>
    o.kind === 'reach' || o.kind === 'hold' ? [o.at] : o.kind === 'holdAll' || o.kind === 'collect' ? o.at : o.kind === 'escort' ? [o.at] : [],
  );

/** Reglas del modo historia (GDD §7.2.1) que se pueden chequear sobre los guiones. */
describe('reglas del modo historia', () => {
  it('cada misión tiene dónde curarse', () => {
    campaignMissions().forEach((mission) => {
      const cures = allHazards(mission).filter((hazard) => hazard.kind === 'cure' || hazard.kind === 'heal');
      expect(cures.length, mission.id).toBeGreaterThan(0);
    });
  });

  it('cada misión tiene al menos tres pasos y oleadas en la mayoría', () => {
    campaignMissions().forEach((mission) => {
      const steps = mission.mission!.script!.steps;
      expect(steps.length, mission.id).toBeGreaterThanOrEqual(3);
      const withWaves = steps.filter((step) => (step.waves?.length ?? 0) > 0).length;
      expect(withWaves * 2, mission.id).toBeGreaterThanOrEqual(steps.length);
    });
  });

  it('el hospital y el kiosco no cortan el camino a ningún objetivo', () => {
    campaignMissions().forEach((mission) => {
      const map = getMap(mission.mapId);
      const layout = buildLayout(map, false);
      allHazards(mission).forEach((hazard) => {
        if (hazard.kind !== 'cure' || (hazard.cure !== 'hospital' && hazard.cure !== 'kiosk')) return;
        const at = resolveAnchor(hazard.at, map, layout);
        setBlocked(layout.nav, Math.floor(at.col), Math.floor(at.row), true);
      });
      const from = resolveAnchor(mission.mission!.script!.player[0].at, map, layout);
      mission.mission!.script!.player.forEach((squad) => {
        expect(reachable(layout.nav, from, resolveAnchor(squad.at, map, layout)), `${mission.id} tropa en ${JSON.stringify(squad.at)}`).toBe(true);
      });
      stepPlaces(mission).forEach((place) => {
        const to = resolveAnchor(place, map, layout);
        expect(reachable(layout.nav, from, to), `${mission.id} → ${JSON.stringify(place)}`).toBe(true);
      });
    });
  });

  it('la primera misión es más larga que una pantalla y tiene al menos cinco pasos', () => {
    const first = campaignMissions()[0];
    expect(getMap(first.mapId).cols).toBeGreaterThanOrEqual(36);
    expect(first.mission!.script!.steps.length).toBeGreaterThanOrEqual(5);
  });
});

function reachable(nav: NavGrid, from: GridPoint, to: GridPoint): boolean {
  const key = (c: number, r: number): number => r * nav.cols + c;
  const start = { col: Math.floor(from.col), row: Math.floor(from.row) };
  const goal = key(Math.floor(to.col), Math.floor(to.row));
  const seen = new Set([key(start.col, start.row)]);
  const queue = [start];
  while (queue.length) {
    const { col, row } = queue.shift()!;
    if (key(col, row) === goal) return true;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc;
      const r = row + dr;
      if (!isWalkable(nav, c, r) || seen.has(key(c, r))) continue;
      seen.add(key(c, r));
      queue.push({ col: c, row: r });
    }
  }
  return false;
}

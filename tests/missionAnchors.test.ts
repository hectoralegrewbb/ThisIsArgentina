import { describe, expect, it } from 'vitest';
import { isWalkable } from '../src/core/pathfinding';
import { allMaps } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { formationSlots, resolveAnchor } from '../src/story/missionAnchors';
import type { MissionAnchor } from '../src/story/missionScript';

const anchors: MissionAnchor[] = [{ u: 0, v: 0 }, { u: 0.5, v: 0.5 }, { u: 1, v: 1 }, { point: 'no existe' }, { objective: true }, { rally: 'player' }, { rally: 'enemy' }];

describe('anclas de misión', () => {
  it('siempre caen en una casilla caminable de cada mapa', () => {
    for (const map of allMaps) {
      const layout = buildLayout(map);
      const named = map.strategicPoints.map((p): MissionAnchor => ({ point: p.name }));
      for (const anchor of [...anchors, ...named]) {
        const at = resolveAnchor(anchor, map, layout);
        expect(isWalkable(layout.nav, Math.floor(at.col), Math.floor(at.row)), `${map.id} ${JSON.stringify(anchor)}`).toBe(true);
      }
    }
  });

  it('la formación no repite casillas mientras haya lugar', () => {
    const map = allMaps[0];
    const layout = buildLayout(map);
    const slots = formationSlots(layout.nav, resolveAnchor({ u: 0.3, v: 0.7 }, map, layout), 9);
    const keys = new Set(slots.map((s) => `${s.col},${s.row}`));
    expect(keys.size).toBe(9);
    for (const s of slots) expect(isWalkable(layout.nav, Math.floor(s.col), Math.floor(s.row))).toBe(true);
  });
});

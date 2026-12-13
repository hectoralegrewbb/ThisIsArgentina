import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { drawLeaderPortrait, leaderCanvas } from '../src/world/pixel/leaderArt';
import { leaderLooks } from '../src/world/pixel/leaderLooks';

const allLeaders = Object.values(factions).flatMap((faction) => faction.leaders.map((leader) => ({ faction: faction.id, leader })));

const opaque = (data: Uint8ClampedArray): number => {
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]) count += 1;
  return count;
};

describe('caricaturas de los líderes', () => {
  it('cada líder del modo libre tiene su caricatura', () => {
    allLeaders.forEach(({ leader }) => expect(leaderLooks[leader.id], leader.id).toBeDefined());
    expect(Object.keys(leaderLooks).sort()).toEqual(allLeaders.map(({ leader }) => leader.id).sort());
  });

  it('cada retrato se dibuja con cuerpo y es distinto de los demás', () => {
    const seen = new Set<string>();
    allLeaders.forEach(({ faction, leader }) => {
      const pc = drawLeaderPortrait(faction, leader.id);
      expect(pc.width).toBe(leaderCanvas.width);
      expect(opaque(pc.data), leader.id).toBeGreaterThan(400);
      const key = Array.from(pc.data).join(',');
      expect(seen.has(key), leader.id).toBe(false);
      seen.add(key);
    });
  });

  it('cada uno lleva un rasgo marca y un gesto o un objeto', () => {
    Object.entries(leaderLooks).forEach(([id, look]) => {
      const marks = [look.hat, look.facial, look.glasses, look.sash, look.bigNose, look.lashes, look.hair !== 'short'].filter(Boolean);
      expect(marks.length, id).toBeGreaterThan(0);
      expect(Boolean(look.prop) || look.pose !== 'side', id).toBe(true);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { campaignMissions } from '../src/story/campaign';
import { clippingFor, papers } from '../src/story/clippings';

describe('recortes de diario', () => {
  it('cada misión de la campaña tiene su tapa, de un diario de mentira y con título corto', () => {
    for (const mission of campaignMissions()) {
      const clipping = clippingFor(mission.id);
      expect(clipping, mission.id).toBeDefined();
      expect(papers as readonly string[]).toContain(clipping!.paper);
      expect(clipping!.headline.length, mission.id).toBeLessThanOrEqual(48);
      expect(clipping!.deck.length, mission.id).toBeLessThanOrEqual(200);
    }
    expect(clippingFor(null)).toBeUndefined();
    expect(clippingFor('cap1')).toBeUndefined();
  });
});

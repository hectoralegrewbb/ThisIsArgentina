import { describe, expect, it } from 'vitest';
import { campaignMissions } from '../src/story/campaign';
import type { MissionHazard } from '../src/story/missionScript';

/** Reglas del modo historia (GDD §7.2.1) que se pueden chequear sobre los guiones. */
describe('reglas del modo historia', () => {
  const allHazards = (mission: ReturnType<typeof campaignMissions>[number]): MissionHazard[] => {
    const script = mission.mission!.script!;
    const fromSteps = script.steps.flatMap((step) => [...(step.onStart?.hazards ?? []), ...(step.onDone?.hazards ?? [])]);
    return [...(script.hazards ?? []), ...fromSteps];
  };

  it('cada misión tiene dónde curarse', () => {
    campaignMissions().forEach((mission) => {
      const cures = allHazards(mission).filter((hazard) => hazard.kind === 'cure' || hazard.kind === 'heal');
      expect(cures.length, mission.id).toBeGreaterThan(0);
    });
  });
});

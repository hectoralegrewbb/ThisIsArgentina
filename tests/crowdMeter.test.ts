import { describe, expect, it } from 'vitest';
import { campaign } from '../src/story/campaign';
import { CrowdMeter, crowdTire, tiredFloor, tireAmount } from '../src/story/crowdMeter';
import { MissionRunner, type MissionWorld } from '../src/story/missionRunner';
import type { MissionScript } from '../src/story/missionScript';
import { heroLooks } from '../src/world/pixel/heroLooks';

describe('CrowdMeter', () => {
  it('se abre cantando adentro y más voces cantan más rápido', () => {
    const one = new CrowdMeter(6);
    expect(one.step(5, 1)).toBe(false);
    expect(one.step(1, 1)).toBe(true);
    expect(one.open).toBe(true);
    expect(one.step(1, 1)).toBe(false);
    const many = new CrowdMeter(6);
    expect(many.step(3, 10)).toBe(true);
  });

  it('sin nadie adentro el canto se apaga despacio', () => {
    const meter = new CrowdMeter(6);
    meter.step(4, 1);
    meter.step(2, 0);
    expect(meter.ratio).toBeCloseTo(3 / 6);
  });

  it('el cansancio nunca deja a nadie tirado', () => {
    expect(tireAmount(100, 100, 1)).toBeCloseTo(100 * crowdTire);
    expect(tireAmount(36, 100, 10)).toBeCloseTo(36 - 100 * tiredFloor);
    expect(tireAmount(100 * tiredFloor, 100, 10)).toBe(0);
  });
});

describe('abrir paso en el guion', () => {
  let cheered = 0;
  const world: MissionWorld = { playerAlive: 3, presence: () => ({ player: 0, enemy: 0 }), tagAlive: () => 0, tagSpawned: () => 0, tagArrived: () => 0, joined: () => 0, get cheered() { return cheered; } };
  const script: MissionScript = { level: 1, player: [], enemy: [], steps: [{ title: 'Abrí paso', hint: 'Faltan {n}', objective: { kind: 'cheer', count: 2 } }] };

  it('cuenta los amontonamientos abiertos desde que empezó el paso', () => {
    cheered = 3;
    const runner = new MissionRunner(script);
    runner.start();
    expect(runner.step(1, world)).toEqual([]);
    cheered = 4;
    expect(runner.snapshot(world)?.hint).toBe('Faltan 1');
    cheered = 5;
    expect(runner.step(1, world)).toEqual([{ type: 'stepDone', index: 0 }, { type: 'won' }]);
  });
});

describe('capítulo 7, La Scaloneta', () => {
  const chapter = campaign.find((item) => item.id === 'scaloneta')!;

  it('tiene tres misiones sin rival y con amontonamientos', () => {
    expect(chapter.missions.map((mission) => mission.id)).toEqual(['sca1', 'sca2', 'sca3']);
    chapter.missions.forEach((mission) => {
      const script = mission.mission!.script!;
      expect(script.enemy, mission.id).toEqual([]);
      const crowds = [...(script.hazards ?? []), ...script.steps.flatMap((step) => [...(step.onStart?.hazards ?? []), ...(step.waves ?? []).flatMap((wave) => wave.event.hazards ?? [])])].filter((hazard) => hazard.kind === 'crowd');
      const needed = script.steps.reduce((sum, step) => sum + (step.objective.kind === 'cheer' ? step.objective.count : 0), 0);
      expect(crowds.length, mission.id).toBeGreaterThan(needed);
    });
  });

  it('cierra con la vuelta olímpica de toda la campaña, de todas las facciones', () => {
    const last = chapter.missions[chapter.missions.length - 1].mission!.script!;
    expect(last.finale).toBe('party');
    const factions = new Set((last.finaleHeroes ?? []).map((hero) => heroLooks[hero].faction));
    expect(factions.size).toBe(5);
  });
});

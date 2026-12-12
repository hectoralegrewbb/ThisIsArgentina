import { describe, expect, it } from 'vitest';
import { getMap } from '../src/maps';
import { campaign } from '../src/story/campaign';
import type { MissionSquad } from '../src/story/missionScript';
import { missionVehicles } from '../src/units/customUnits';
import { drawVehicleStrip, vehicleFrame } from '../src/world/pixel/unitArt';

const palette = { primary: 0x2fb67c, secondary: 0xffffff, accent: 0x3b82f6 };
const campo = campaign.find((chapter) => chapter.id === 'campo');

/** Todas las escuadras que pone un guion, al empezar o durante los pasos. */
const squadsOf = (id: string): MissionSquad[] => {
  const script = campo?.missions.find((mission) => mission.id === id)?.mission?.script;
  if (!script) return [];
  const events = script.steps.flatMap((step) => [step.onStart, step.onDone, ...(step.waves ?? []).map((wave) => wave.event)]);
  return [...script.player, ...script.enemy, ...events.flatMap((event) => event?.squads ?? [])];
};

describe('capítulo 3 · El campo', () => {
  it('tiene tres misiones en orden y la ruta es un mapa solo de historia', () => {
    expect(campo?.missions.map((mission) => mission.id)).toEqual(['cam1', 'cam2', 'cam3']);
    expect(getMap('rutaPampa').id).toBe('rutaPampa');
  });

  it('cada misión trae tractores con su dibujo y su equipo de barricada', () => {
    for (const id of ['cam1', 'cam2', 'cam3']) {
      const tractors = squadsOf(id).filter((squad) => squad.gear === 'tractor');
      expect(tractors.length, id).toBeGreaterThan(0);
      tractors.forEach((squad) => {
        expect(['tractor', 'cosecha']).toContain(squad.unit?.art);
        expect(squad.troops.every((troop) => troop.kind === 'tank')).toBe(true);
      });
    }
  });

  it('el Ministro de la Retención aparece con la retención', () => {
    const ministers = [...squadsOf('cam2'), ...squadsOf('cam3')].filter((squad) => squad.tag === 'ministro');
    expect(ministers).toHaveLength(2);
    ministers.forEach((squad) => expect(squad.gear).toBe('retainer'));
  });

  it('las misiones de la ruta tienen barro en el camino de tierra', () => {
    for (const id of ['cam1', 'cam2']) {
      const hazards = campo?.missions.find((mission) => mission.id === id)?.mission?.script?.hazards ?? [];
      expect(hazards.some((hazard) => hazard.kind === 'mud'), id).toBe(true);
    }
  });

  it('el tractor tiene dibujo propio, distinto del tanque', () => {
    expect(missionVehicles).toContain('tractor');
    const tractor = drawVehicleStrip('liberales', palette, 'tractor');
    const tank = drawVehicleStrip('liberales', palette, 'tank');
    let different = 0;
    for (let x = 0; x < vehicleFrame.width; x += 1) {
      for (let y = 0; y < vehicleFrame.height; y += 1) if (tractor.alphaAt(x, y) !== tank.alphaAt(x, y)) different += 1;
    }
    expect(different).toBeGreaterThan(40);
    // La rueda grande de atrás llega casi al piso del cuadro.
    expect(tractor.alphaAt(11, vehicleFrame.height - 3)).toBeGreaterThan(0);
  });
});

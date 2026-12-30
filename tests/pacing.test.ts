import { describe, expect, it } from 'vitest';
import { campaignMissions } from '../src/story/campaign';
import { routesOf } from '../src/story/campaign/routes';
import { buildMissionScript } from '../src/story/missionSetup';
import { playSkirmish } from './pacing/headlessSkirmish';
import { playMission, type MissionPace } from './pacing/pacingProbe';
import { strandedSquads } from './pacing/squadReach';

/**
 * Ritmo de las misiones: un jugador simulado juega cada misión con el mismo motor que el juego
 * y medimos cuánto tiempo pasa sin que pase nada. Que una misión sea difícil está bien si obliga
 * a pensar; que sea difícil "por esperar", no (pedido de Hector). Ver GDD §7.10.
 *
 * `PACING_REPORT=1 npx vitest run tests/pacing.test.ts` imprime la tabla completa.
 */

/** Tramo más largo sin pelea ni novedad (llegar, sumar gente, oleada, paso cumplido...). */
const maxCalm = 35;
/** Lo mismo dentro de los pasos de esperar (sostené, aguantá): ahí aburre más rápido. */
const maxWaitCalm = 20;
/** Al ganar con tiempo límite, que sobre al menos esta fracción (si no, se gana de casualidad). */
const minTimeMargin = 0.1;
/** Primer choque en el modo libre (s). */
const maxFreeFirstContact = 60;
const maxFreeCalm = 60;

/**
 * Misiones que el jugador simulado no gana a lo bruto: piden sigilo (vacunatorio), curarse y
 * usar habilidades (motosierra, la pelea final de las 14 toneladas). Para esas se mide el ritmo
 * pero no se exige ganar: la dificultad ahí es de estrategia, que es la que queremos.
 */
const needsTactics = new Set(['ton3', 'vac2', 'vac3', 'mot1', 'mot2', 'mot3']);

const seeds = [1, 2];
const missions = campaignMissions();
const results = new Map<string, MissionPace[]>();
const runsOf = (id: string): MissionPace[] => {
  if (!results.has(id)) results.set(id, seeds.map((seed) => playMission(missions.find((m) => m.id === id)!, seed)));
  return results.get(id)!;
};

describe('ritmo del modo historia', () => {
  it('ningún grupo aparece encerrado lejos de donde lo mandan', () => {
    expect(missions.flatMap((mission) => strandedSquads(mission))).toEqual([]);
  });

  for (const mission of missions) {
    it(`${mission.id}: sin tiempos muertos ni misiones trabadas`, () => {
      const runs = runsOf(mission.id);
      for (const run of runs) {
        const label = `${mission.id} semilla ${run.seed}`;
        expect(run.outcome, `${label}: la partida no terminó (trabada)`).not.toBe('timeout');
        expect(run.longestCalm, `${label}: ${run.longestCalm} s sin que pase nada en el paso ${run.calmStep + 1}`).toBeLessThanOrEqual(maxCalm);
        expect(run.waitCalm, `${label}: ${run.waitCalm} s esperando sin pelea`).toBeLessThanOrEqual(maxWaitCalm);
        if (run.outcome === 'won' && run.timeMargin !== null) expect(run.timeMargin, `${label}: ganó con el reloj encima`).toBeGreaterThanOrEqual(minTimeMargin);
      }
      if (!needsTactics.has(mission.id)) expect(runs.some((run) => run.outcome === 'won'), `${mission.id}: el jugador simulado no la gana nunca`).toBe(true);
    }, 60_000);
  }

  it('reporte', () => {
    if (!process.env.PACING_REPORT) return;
    const rows = missions.flatMap((mission) => runsOf(mission.id));
    console.table(rows.map((r) => ({ id: r.id, seed: r.seed, outcome: r.outcome, s: Math.round(r.duration), calm: r.longestCalm, wait: r.waitCalm, first: r.firstContact, losses: `${r.losses}/${r.fielded}` })));
  }, 120_000);
});

/**
 * Las variantes (dificultad y entrada) no se afinan una por una: alcanza con que ninguna se trabe
 * y con que en Fácil la mayoría se gane sin tácticas.
 */
describe('variantes de cada misión', () => {
  const play = (id: string, level: 'easy' | 'hard', routeId?: string): MissionPace => {
    const mission = missions.find((m) => m.id === id)!;
    return playMission(mission, 1, buildMissionScript(id, mission.mission!.script!, { level, routeId }));
  };

  it('ninguna se traba en Fácil ni en Difícil, por ninguna entrada', () => {
    const stuck = missions.flatMap((mission) =>
      [undefined, ...routesOf(mission.id).slice(1).map((route) => route.id)].flatMap((routeId) =>
        (['easy', 'hard'] as const).filter((level) => play(mission.id, level, routeId).outcome === 'timeout').map((level) => `${mission.id} ${routeId ?? ''} ${level}`),
      ),
    );
    expect(stuck).toEqual([]);
  }, 120_000);

  it('en Fácil el jugador simulado gana casi todas', () => {
    const won = missions.filter((mission) => play(mission.id, 'easy').outcome === 'won');
    expect(won.length).toBeGreaterThanOrEqual(missions.length - 2);
  }, 60_000);
});

describe('ritmo del modo libre', () => {
  for (const mode of ['duel', 'twoVsTwo'] as const) {
    it(`${mode} normal: el primer choque llega pronto y no hay esperas largas`, () => {
      const run = playSkirmish(mode, 'normal', 1);
      expect(run.firstContact, `${mode}: primer choque`).not.toBeNull();
      expect(run.firstContact!).toBeLessThanOrEqual(maxFreeFirstContact);
      expect(run.longestCalm).toBeLessThanOrEqual(maxFreeCalm);
    }, 60_000);
  }
});

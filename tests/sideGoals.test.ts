import { describe, expect, it } from 'vitest';
import { findPath } from '../src/core/pathfinding';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { campaign, campaignMissions } from '../src/story/campaign';
import { sideGoalsOf } from '../src/story/campaign/changas';
import { routesOf } from '../src/story/campaign/routes';
import { formationSlots, resolveAnchor } from '../src/story/missionAnchors';
import { buildMissionScript, favorsFor, withLevel } from '../src/story/missionSetup';
import { squadSize, type MissionScript } from '../src/story/missionScript';
import { SideGoalBook, sideGoalPlace, type SideGoal } from '../src/story/sideGoals';

const missions = campaignMissions();
const scriptOf = (id: string): MissionScript => missions.find((mission) => mission.id === id)!.mission!.script!;
const at = { u: 0.5, v: 0.5 };
const goal = (task: SideGoal['task'], extra: Partial<SideGoal> = {}): SideGoal => ({ id: 'g', title: 'Changa', hint: 'Algo', rewardText: 'Premio', task, ...extra });
const world = (player: number, enemy = 0, alive = 1) => ({ presence: () => ({ player, enemy }), tagAlive: () => alive, tagSpawned: () => 1, joined: () => 0 });

describe('changas (reglas)', () => {
  it('pasar por un lugar vale recién cuando no quedan rivales', () => {
    const book = new SideGoalBook([goal({ kind: 'visit', at })]);
    expect(book.step(0.1, 0, world(0), 0).map((o) => o.type)).toEqual(['staged']);
    expect(book.step(0.1, 0, world(2, 1), 0)).toEqual([]);
    expect(book.step(0.1, 0, world(2, 0), 0).map((o) => o.type)).toEqual(['done']);
    expect(book.step(0.1, 0, world(2, 0), 0)).toEqual([]);
    expect(book.doneIds).toEqual(['g']);
  });

  it('la escondida aparece al acercarse', () => {
    const book = new SideGoalBook([goal({ kind: 'hold', at, seconds: 1 }, { hidden: true })]);
    book.step(0.1, 0, world(0), 0);
    book.step(0.1, 0, world(0), 0);
    expect(book.snapshot()[0].status).toBe('hidden');
    expect(book.openPlaces).toEqual([]);
    expect(book.step(0.5, 0, world(1), 0).map((o) => o.type)).toEqual(['shown']);
    expect(book.step(0.6, 0, world(1), 0).map((o) => o.type)).toEqual(['done']);
  });

  it('la de pocas bajas se pierde al pasarse y se cobra solo al ganar', () => {
    const lost = new SideGoalBook([goal({ kind: 'losses', max: 2 })]);
    lost.step(0.1, 0, world(1), 0);
    expect(lost.step(0.1, 0, world(1), 3).map((o) => o.type)).toEqual(['failed']);
    expect(lost.finish(3)).toEqual([]);
    const kept = new SideGoalBook([goal({ kind: 'losses', max: 2 })]);
    kept.step(0.1, 0, world(1), 0);
    expect(kept.finish(2).map((o) => o.type)).toEqual(['done']);
  });

  it('espera su paso', () => {
    const book = new SideGoalBook([goal({ kind: 'visit', at }, { fromStep: 2 })]);
    expect(book.step(0.1, 1, world(1), 0)).toEqual([]);
    expect(book.snapshot()).toEqual([]);
    expect(book.step(0.1, 2, world(1), 0).map((o) => o.type)).toEqual(['staged']);
  });
});

describe('changas (campaña)', () => {
  it('cada misión tiene al menos una y los ids no se repiten', () => {
    missions.forEach((mission) => {
      const ids = sideGoalsOf(mission.id).map((item) => item.id);
      expect(ids.length, mission.id).toBeGreaterThan(0);
      expect(new Set(ids).size, mission.id).toBe(ids.length);
    });
  });

  it('dejan favor las que tienen misión siguiente en su capítulo, y solo esas', () => {
    campaign.forEach((chapter) =>
      chapter.missions.forEach((mission, i) => {
        const last = i === chapter.missions.length - 1;
        sideGoalsOf(mission.id).forEach((item) => expect(Boolean(item.favor), `${mission.id} ${item.id}`).toBe(!last));
      }),
    );
  });

  it('se puede llegar caminando a todas, desde cada entrada', () => {
    missions.forEach((mission) => {
      const layout = buildLayout(getMap(mission.mapId), false);
      const place = (anchor: Parameters<typeof resolveAnchor>[0]) => resolveAnchor(anchor, getMap(mission.mapId), layout);
      const entries = [undefined, ...routesOf(mission.id).map((route) => route.id)];
      entries.forEach((routeId) => {
        const script = buildMissionScript(mission.id, scriptOf(mission.id), { level: 'normal', routeId });
        const from = place(script.player[0].at);
        const goals = sideGoalsOf(mission.id).flatMap((item) => {
          const spot = sideGoalPlace(item);
          const prizes = [...(item.reward?.hazards ?? []), ...(item.reward?.squads ?? [])].map((prize) => prize.at);
          return [...(spot ? [spot] : []), ...prizes];
        });
        const steps = script.steps.flatMap(({ objective }) => ('at' in objective ? [objective.at].flat() : []));
        [...goals, ...steps].forEach((target) => expect(findPath(layout.nav, from, place(target)).length, `${mission.id} ${routeId ?? ''} → ${JSON.stringify(target)}`).toBeGreaterThan(0));
      });
    });
  });

  it('están fuera del camino: ninguna arranca al lado de la columna', () => {
    missions.forEach((mission) => {
      const map = getMap(mission.mapId);
      const layout = buildLayout(map, false);
      const from = resolveAnchor(scriptOf(mission.id).player[0].at, map, layout);
      sideGoalsOf(mission.id).forEach((item) => {
        const spot = sideGoalPlace(item);
        if (!spot) return;
        const to = resolveAnchor(spot, map, layout);
        expect(Math.hypot(to.col - from.col, to.row - from.row), `${mission.id} ${item.id}`).toBeGreaterThan(8);
      });
    });
  });
});

describe('cómo se arma una misión', () => {
  const rivals = (script: MissionScript): number => script.enemy.reduce((sum, squad) => sum + squadSize(squad), 0);

  it('la dificultad mueve cantidad, dureza y tiempo, y normal es el guion escrito', () => {
    const base = scriptOf('ton3');
    expect(withLevel(base, 'normal')).toBe(base);
    const easy = withLevel(base, 'easy');
    const hard = withLevel(base, 'hard');
    expect(rivals(easy)).toBeLessThan(rivals(base));
    expect(rivals(hard)).toBeGreaterThan(rivals(base));
    expect(easy.timeLimit!).toBeGreaterThan(base.timeLimit!);
    expect(hard.timeLimit!).toBeLessThan(base.timeLimit!);
    expect(easy.enemy.every((squad) => squadSize(squad) > 0)).toBe(true);
  });

  it('un favor llega a la misión siguiente y a ninguna otra', () => {
    const done = { dic1: ['bombo'] };
    expect(favorsFor('dic2', done)).toHaveLength(1);
    expect(favorsFor('dic3', done)).toEqual([]);
    expect(favorsFor('hip1', done)).toEqual([]);
    const size = (script: MissionScript): number => script.player.reduce((sum, squad) => sum + squadSize(squad), 0);
    expect(size(buildMissionScript('dic2', scriptOf('dic2'), { level: 'normal', done }))).toBe(size(scriptOf('dic2')) + 2);
  });

  it('"menos rivales" saca de las escuadras comunes sin vaciar ninguna', () => {
    const lighter = buildMissionScript('dic4', scriptOf('dic4'), { level: 'normal', done: { dic3: ['campanas'] } });
    expect(rivals(lighter)).toBe(rivals(scriptOf('dic4')) - 2);
    expect(lighter.enemy.every((squad) => squadSize(squad) > 0)).toBe(true);
  });

  it('entrar por el otro lado también arranca tranquilo', () => {
    missions.forEach((mission) =>
      routesOf(mission.id).slice(1).forEach((route) => {
        const map = getMap(mission.mapId);
        const layout = buildLayout(map, false);
        const script = buildMissionScript(mission.id, scriptOf(mission.id), { level: 'hard', routeId: route.id });
        const spots = (squad: MissionScript['player'][number]) => formationSlots(layout.nav, resolveAnchor(squad.at, map, layout), squadSize(squad));
        const mine = script.player.flatMap(spots);
        script.enemy.forEach((squad) => {
          const near = Math.min(...spots(squad).flatMap((foe) => mine.map((own) => Math.hypot(foe.col - own.col, foe.row - own.row))));
          expect(near, `${mission.id} ${route.id} ${JSON.stringify(squad.at)}`).toBeGreaterThanOrEqual(7);
        });
      }),
    );
  });
});

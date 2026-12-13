import { findPath, nearestWalkable } from '../../src/core/pathfinding';
import { getMap } from '../../src/maps';
import { buildLayout } from '../../src/maps/layout';
import type { GridPoint } from '../../src/maps/types';
import type { ChapterDef } from '../../src/story/chapters';
import { formationSlots, resolveAnchor } from '../../src/story/missionAnchors';
import type { MissionAnchor, MissionEvent, MissionSquad } from '../../src/story/missionScript';

/** Un grupo que no puede llegar a donde lo mandan: se queda quieto y la misión se vacía. */
export interface StrandedSquad {
  mission: string;
  where: string;
  from: GridPoint;
  to: GridPoint;
}

/**
 * Revisa que cada grupo que avanza (o tiene un `to`) pueda caminar desde donde aparece hasta su
 * destino, en el mapa limpio de la misión (sin barricadas: se pueden romper).
 */
export function strandedSquads(chapter: ChapterDef): StrandedSquad[] {
  const script = chapter.mission?.script;
  if (!script) return [];
  const map = getMap(chapter.mapId);
  const layout = buildLayout(map, false);
  const anchor = (at: MissionAnchor): GridPoint => resolveAnchor(at, map, layout);
  const playerStart = anchor(script.player[0]?.at ?? { u: 0.5, v: 0.5 });
  const out: StrandedSquad[] = [];
  const check = (squad: MissionSquad & { team?: string }, where: string, fallback: GridPoint | null): void => {
    const advancing = squad.stance === 'advance' || squad.to !== undefined;
    if (!advancing) return;
    const target = squad.to ? anchor(squad.to) : fallback;
    if (!target) return;
    const [slot] = formationSlots(layout.nav, anchor(squad.at), 1);
    const from = slot ?? nearestWalkable(layout.nav, anchor(squad.at));
    if (!from) return;
    const goal = nearestWalkable(layout.nav, target) ?? target;
    if (Math.hypot(goal.col - from.col, goal.row - from.row) < 1.5) return;
    if (findPath(layout.nav, from, goal).length === 0) out.push({ mission: chapter.id, where, from, to: goal });
  };
  const event = (ev: MissionEvent | undefined, where: string): void =>
    ev?.squads?.forEach((squad, i) => check(squad, `${where} grupo ${i + 1}`, squad.team === 'enemy' ? playerStart : null));
  script.enemy.forEach((squad, i) => check(squad, `rival inicial ${i + 1}`, playerStart));
  script.steps.forEach((step, s) => {
    event(step.onStart, `paso ${s + 1} al empezar`);
    event(step.onDone, `paso ${s + 1} al terminar`);
    step.waves?.forEach((wave, w) => event(wave.event, `paso ${s + 1} oleada ${w + 1}`));
    event(step.reinforce?.event, `paso ${s + 1} refuerzo`);
  });
  event(script.alarm?.onTrip, 'alarma');
  return out;
}

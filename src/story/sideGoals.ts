import type { MissionWorld } from './missionRunner';
import type { MissionAnchor, MissionEvent, MissionHazard, MissionSquad, StoryLine } from './missionScript';

/**
 * Changas: objetivos secundarios de una misión, al estilo de Age of Empires II y Tiberian Sun.
 * No hacen falta para ganar. Están fuera del camino, pagan en el acto (`reward`) y algunas dejan
 * un favor para la misión siguiente (`favor`). Todo es dato; las reglas son puras y testeables.
 */

export type SideGoalTask =
  /** Llegar a un lugar y que no quede ningún rival adentro. */
  | { kind: 'visit'; at: MissionAnchor; radius?: number }
  /** Tenerlo unos segundos sin rivales. */
  | { kind: 'hold'; at: MissionAnchor; seconds: number; radius?: number }
  | { kind: 'destroy'; tag: string; at: MissionAnchor }
  | { kind: 'recruit'; tag: string; at: MissionAnchor }
  /** Ganar la misión perdiendo como mucho `max` tropas. */
  | { kind: 'losses'; max: number };

/** Lo que una changa deja para la misión siguiente del capítulo. */
export interface MissionFavor {
  /** En una línea, para la charla previa y el aviso de arranque. */
  text: string;
  /** Tropa que se suma al arrancar (aparece donde arranca la tuya). */
  squads?: Array<Pick<MissionSquad, 'troops' | 'unit'>>;
  hazards?: MissionHazard[];
  /** Segundos de más si la misión tiene límite. */
  seconds?: number;
  /** Rivales que no se presentan (salen de las escuadras del arranque). */
  thin?: number;
}

export interface SideGoal {
  id: string;
  title: string;
  hint: string;
  task: SideGoalTask;
  /** No figura en el panel hasta que alguien propio pasa cerca. */
  hidden?: boolean;
  /** Desde qué paso está disponible (por defecto, el primero). */
  fromStep?: number;
  /** Lo que pone en el mapa: custodia, una valla, gente esperando. */
  stage?: MissionEvent;
  /** Lo que paga en el acto. */
  reward?: MissionEvent;
  /** El premio en palabras. */
  rewardText: string;
  say?: StoryLine[];
  favor?: MissionFavor;
}

export type SideGoalStatus = 'waiting' | 'hidden' | 'open' | 'done' | 'failed';

export type SideGoalOutput = { type: 'staged' | 'shown' | 'done' | 'failed'; goal: SideGoal };

/** Una fila del panel. */
export interface SideGoalSnapshot {
  id: string;
  title: string;
  hint: string;
  status: Exclude<SideGoalStatus, 'waiting'>;
  progress: number;
}

type SideWorld = Pick<MissionWorld, 'presence' | 'tagAlive' | 'tagSpawned' | 'joined'>;

export const defaultVisitRadius = 2;
/** Casillas a las que se descubre una changa escondida. */
export const discoverRadius = 6;

/** Lugar de una changa en el mapa (null si no tiene: "perdé pocas tropas"). */
export const sideGoalPlace = (goal: SideGoal): MissionAnchor | null => ('at' in goal.task ? goal.task.at : null);

interface Entry {
  goal: SideGoal;
  status: SideGoalStatus;
  held: number;
}

export class SideGoalBook {
  private readonly entries: Entry[];

  constructor(goals: readonly SideGoal[]) {
    this.entries = goals.map((goal) => ({ goal, status: 'waiting', held: 0 }));
  }

  step(dt: number, stepIndex: number, world: SideWorld, losses: number): SideGoalOutput[] {
    const out: SideGoalOutput[] = [];
    for (const entry of this.entries) {
      const { goal } = entry;
      if (entry.status === 'waiting') {
        if (stepIndex < (goal.fromStep ?? 0)) continue;
        entry.status = goal.hidden ? 'hidden' : 'open';
        out.push({ type: 'staged', goal });
        continue;
      }
      if (entry.status === 'done' || entry.status === 'failed') continue;
      if (entry.status === 'hidden') {
        const place = sideGoalPlace(goal);
        if (place && world.presence(place, discoverRadius).player === 0) continue;
        entry.status = 'open';
        out.push({ type: 'shown', goal });
      }
      if (goal.task.kind === 'losses') {
        if (losses <= goal.task.max) continue;
        entry.status = 'failed';
        out.push({ type: 'failed', goal });
      } else if (this.advance(entry, dt, world) >= 1) {
        entry.status = 'done';
        out.push({ type: 'done', goal });
      }
    }
    return out;
  }

  /** Al ganar: las que se miden al final ("perdé pocas tropas") se cobran ahora. */
  finish(losses: number): SideGoalOutput[] {
    return this.entries.flatMap((entry) => {
      const { task } = entry.goal;
      if (entry.status !== 'open' || task.kind !== 'losses' || losses > task.max) return [];
      entry.status = 'done';
      return [{ type: 'done' as const, goal: entry.goal }];
    });
  }

  get doneIds(): string[] {
    return this.entries.filter((entry) => entry.status === 'done').map((entry) => entry.goal.id);
  }

  /** Changas abiertas con lugar en el mapa, para marcarlas. */
  get openPlaces(): Array<{ id: string; at: MissionAnchor }> {
    return this.entries.flatMap(({ goal, status }) => {
      const at = sideGoalPlace(goal);
      return status === 'open' && at ? [{ id: goal.id, at }] : [];
    });
  }

  snapshot(): SideGoalSnapshot[] {
    return this.entries.flatMap(({ goal, status, held }) => {
      if (status === 'waiting') return [];
      const progress = status === 'done' ? 1 : goal.task.kind === 'hold' ? Math.min(1, held / goal.task.seconds) : 0;
      return [{ id: goal.id, title: goal.title, hint: goal.hint, status, progress }];
    });
  }

  /** Avance 0..1 de la changa. */
  private advance(entry: Entry, dt: number, world: SideWorld): number {
    const { task } = entry.goal;
    switch (task.kind) {
      case 'visit': {
        const near = world.presence(task.at, task.radius ?? defaultVisitRadius);
        return near.player > 0 && near.enemy === 0 ? 1 : 0;
      }
      case 'hold': {
        const near = world.presence(task.at, task.radius ?? defaultVisitRadius);
        if (near.player > 0 && near.enemy === 0) entry.held += dt;
        return entry.held / task.seconds;
      }
      case 'destroy':
        return world.tagSpawned(task.tag) > 0 && world.tagAlive(task.tag) === 0 ? 1 : 0;
      case 'recruit':
        return world.joined(task.tag) > 0 ? 1 : 0;
      case 'losses':
        return 0;
    }
  }
}

import type { Team } from '../core/gameState';
import type { Alliances } from '../core/teams';
import type { GridPoint } from '../maps/types';

/** Cuánto dura la bronca con quien te pegó: ese rato es tu blanco aunque haya otro más cerca. */
export const grudgeSeconds = 30;

const gap = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/**
 * A quién apunta cada bando: primero al que le pegó hace poco, si no sigue con el de antes y,
 * si ese ya cayó, va por la base rival más cercana. Con un solo rival en pie, siempre él.
 * Así en todos contra todos los bots se pelean entre ellos y no solo con el jugador.
 */
export class Rivalry {
  private readonly targets = new Map<Team, Team>();
  private readonly grudges = new Map<Team, { by: Team; at: number }>();

  constructor(
    private readonly alliances: Alliances,
    private readonly homes: Record<Team, GridPoint>,
  ) {}

  /** Alguien de `by` le bajó una tropa o un edificio a `victim`. */
  hit(victim: Team, by: Team, now: number): void {
    if (this.alliances.hostile(victim, by)) this.grudges.set(victim, { by, at: now });
  }

  targetOf(team: Team, alive: (team: Team) => boolean, now: number): Team {
    const foes = this.alliances.foesOf(team).filter(alive);
    if (!foes.length) return this.alliances.foesOf(team)[0] ?? team;
    const grudge = this.grudges.get(team);
    if (grudge && now - grudge.at <= grudgeSeconds && foes.includes(grudge.by)) {
      this.targets.set(team, grudge.by);
      return grudge.by;
    }
    const current = this.targets.get(team);
    if (current && foes.includes(current)) return current;
    const nearest = [...foes].sort((a, b) => gap(this.homes[a], this.homes[team]) - gap(this.homes[b], this.homes[team]))[0];
    this.targets.set(team, nearest);
    return nearest;
  }
}

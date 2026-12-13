/**
 * Asientos de una partida y quién es amigo de quién.
 * 'player' es siempre la persona; 'enemy' es el primer rival (el único en el 1 contra 1 y en el
 * modo historia); 'third' y 'fourth' aparecen en los modos de varios bandos.
 */
export type Team = 'player' | 'enemy' | 'third' | 'fourth';

export const allTeams: readonly Team[] = ['player', 'enemy', 'third', 'fourth'];

/** Rivales que maneja la IA, en el orden en que se reparten facciones y bases. */
export const aiTeams: readonly Team[] = ['enemy', 'third', 'fourth'];

export type MatchMode = 'duel' | 'oneVsTwo' | 'oneVsThree' | 'twoVsTwo' | 'freeForAll';

export const matchModes: readonly MatchMode[] = ['duel', 'oneVsTwo', 'oneVsThree', 'twoVsTwo', 'freeForAll'];

export interface ModeDef {
  id: MatchMode;
  /** Chip corto del selector ("1 vs 2"). */
  label: string;
  /** Una línea de qué pasa en este modo. */
  hint: string;
  /** Asientos en juego. */
  seats: readonly Team[];
  /** Bando de cada asiento: mismo número, mismos aliados. */
  sides: Partial<Record<Team, number>>;
}

export const modes: Record<MatchMode, ModeDef> = {
  duel: { id: 'duel', label: '1 vs 1', hint: 'Mano a mano por la Rosada', seats: ['player', 'enemy'], sides: { player: 0, enemy: 1 } },
  oneVsTwo: { id: 'oneVsTwo', label: '1 vs 2', hint: 'Dos bandos se juntan contra vos', seats: ['player', 'enemy', 'third'], sides: { player: 0, enemy: 1, third: 1 } },
  oneVsThree: { id: 'oneVsThree', label: '1 vs 3', hint: 'Todo el arco político contra vos', seats: ['player', 'enemy', 'third', 'fourth'], sides: { player: 0, enemy: 1, third: 1, fourth: 1 } },
  twoVsTwo: { id: 'twoVsTwo', label: '2 vs 2', hint: 'Un aliado a tu lado que se defiende y te defiende', seats: ['player', 'third', 'enemy', 'fourth'], sides: { player: 0, third: 0, enemy: 1, fourth: 1 } },
  freeForAll: { id: 'freeForAll', label: 'Todos contra todos', hint: 'Cuatro bandos y cada uno por su lado', seats: ['player', 'enemy', 'third', 'fourth'], sides: { player: 0, enemy: 1, third: 2, fourth: 3 } },
};

export const getMode = (id: string | null | undefined): ModeDef => modes[(id ?? 'duel') as MatchMode] ?? modes.duel;

/** Más de dos asientos: mapa grande, cuatro bases posibles y más banderas. */
export const isCrowded = (mode: MatchMode): boolean => modes[mode].seats.length > 2;

/** Bandos de una partida: quién juega y con quién. Sin Phaser, para usar en la simulación. */
export class Alliances {
  constructor(private readonly mode: ModeDef = modes.duel) {}

  get seats(): readonly Team[] {
    return this.mode.seats;
  }

  get rivals(): Team[] {
    return this.mode.seats.filter((team) => team !== 'player');
  }

  has(team: Team): boolean {
    return this.mode.seats.includes(team);
  }

  side(team: Team): number {
    return this.mode.sides[team] ?? -1;
  }

  hostile(a: Team, b: Team): boolean {
    return this.side(a) !== this.side(b);
  }

  friendly(a: Team, b: Team): boolean {
    return !this.hostile(a, b);
  }

  /** Los que pelean de su lado, sin contarlo a él. */
  alliesOf(team: Team): Team[] {
    return this.mode.seats.filter((other) => other !== team && this.friendly(team, other));
  }

  foesOf(team: Team): Team[] {
    return this.mode.seats.filter((other) => this.hostile(team, other));
  }
}

/** Un registro con un valor por cada asiento (los que no juegan también tienen lugar). */
export function perTeam<T>(make: (team: Team) => T): Record<Team, T> {
  return { player: make('player'), enemy: make('enemy'), third: make('third'), fourth: make('fourth') };
}

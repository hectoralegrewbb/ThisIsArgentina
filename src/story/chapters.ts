import type { FactionId } from '../factions/types';
import type { Difficulty } from '../match/rules';

/** Una línea de diálogo: quién habla (personaje parodia, nunca un nombre real) y qué dice. */
export interface StoryLine {
  speaker: string;
  icon: string;
  text: string;
}

/** Momentos de la partida en los que el capítulo comenta lo que pasa. */
export type StoryTrigger = 'start' | 'firstCapture' | 'levelUp' | 'firstBuild';

export interface StoryMission {
  leaderId: string;
  enemyFactionId: FactionId;
  enemyLeaderId: string;
  difficulty: Difficulty;
  /** Qué hay que hacer, en una línea. */
  goal: string;
  briefing: StoryLine[];
  beats: Partial<Record<StoryTrigger, StoryLine>>;
  victory: StoryLine[];
  defeat: StoryLine[];
}

export interface ChapterDef {
  id: string;
  number: number;
  title: string;
  teaser: string;
  factionId: FactionId;
  mapId: string;
  /** Sin misión: el capítulo se muestra como "Próximamente". */
  mission?: StoryMission;
}

const cronista = { speaker: 'El Cronista', icon: '📻' };
const abanderada = { speaker: 'La Abanderada', icon: '🌹' };
const ingeniero = { speaker: 'El Ingeniero', icon: '🏗' };

/** "Camino a la Rosada": un capítulo por plaza, cada uno con otra facción. */
export const chapters: ChapterDef[] = [
  {
    id: 'cap1',
    number: 1,
    title: 'La Plaza es de todos',
    teaser: 'Primer día de militancia: el Fondo de Inversión quiere la Plaza para hacer un estacionamiento.',
    factionId: 'peronismo',
    mapId: 'plazaDeMayo',
    mission: {
      leaderId: 'laAbanderada',
      enemyFactionId: 'liberales',
      enemyLeaderId: 'elIngeniero',
      difficulty: 'easy',
      goal: 'Tomá la Plaza y aguantala 30 segundos, o derribá el Centro de Mando rival.',
      briefing: [
        { ...cronista, text: 'Buenas noches, Argentina. Le habla El Cronista, en vivo desde la Plaza de Mayo.' },
        { ...abanderada, text: 'Compañero, llegó tu primer día. Los del Fondo quieren hacer un estacionamiento acá mismo.' },
        { ...ingeniero, text: 'Doscientas cocheras, cero bancos. Es progreso, muchachos.' },
        { ...abanderada, text: 'Juntá Influencia, tomá los puntos y bancá la Plaza 30 segundos. Con eso alcanza.' },
        { ...cronista, text: 'Se viene un día largo. Traigan termo.' },
      ],
      beats: {
        start: { ...cronista, text: 'Arrancó la jornada. Producí tropas y salí a buscar los puntos.' },
        firstCapture: { ...abanderada, text: '¡Primer punto! Cada punto suma Influencia por segundo.' },
        levelUp: { ...cronista, text: 'La militancia sube de nivel. Probá la habilidad nueva.' },
        firstBuild: { ...abanderada, text: 'Una obra más para el barrio. Ponela donde la puedas cuidar.' },
      },
      victory: [
        { ...abanderada, text: '¡La Plaza es del pueblo! Y los bancos se quedan.' },
        { ...cronista, text: 'Mañana la cosa sigue en la 9 de Julio. No cambie de dial.' },
      ],
      defeat: [
        { ...ingeniero, text: 'Primer piso, cocheras. Segundo piso, más cocheras.' },
        { ...cronista, text: 'Hoy ganó el estacionamiento, pero la Plaza siempre da revancha.' },
      ],
    },
  },
  { id: 'cap2', number: 2, title: 'Corte en la 9 de Julio', teaser: 'La avenida más ancha del mundo, cortada de punta a punta.', factionId: 'zurdos', mapId: 'nueveDeJulio' },
  { id: 'cap3', number: 3, title: 'La Docta no se entrega', teaser: 'Córdoba elige su propio camino, como siempre.', factionId: 'liberales', mapId: 'cordoba' },
  { id: 'cap4', number: 4, title: 'Bandera en alto', teaser: 'En Rosario, el Monumento se defiende con todo.', factionId: 'derecha', mapId: 'monumentoBandera' },
  { id: 'cap5', number: 5, title: 'Adentro de la Rosada', teaser: 'El último pasillo hacia el sillón.', factionId: 'k', mapId: 'casaRosadaAdentro' },
];

export type ChapterStatus = 'cleared' | 'open' | 'locked' | 'soon';

export const getChapter = (id: string | null | undefined): ChapterDef | undefined => chapters.find((chapter) => chapter.id === id);

/** Jugado, abierto, bloqueado por el anterior o todavía sin escribir. */
export function chapterStatus(chapter: ChapterDef, cleared: readonly string[]): ChapterStatus {
  if (!chapter.mission) return 'soon';
  if (cleared.includes(chapter.id)) return 'cleared';
  const previous = chapters.find((candidate) => candidate.number === chapter.number - 1);
  return !previous || cleared.includes(previous.id) ? 'open' : 'locked';
}

/** El capítulo que sigue a uno jugado, si ya está escrito. */
export const nextChapter = (id: string): ChapterDef | undefined => {
  const current = getChapter(id);
  return current ? chapters.find((chapter) => chapter.number === current.number + 1 && chapter.mission) : undefined;
};

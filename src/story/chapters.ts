import type { FactionId } from '../factions/types';
import type { Difficulty } from '../match/rules';
import { campaignMissions } from './campaign';
import type { MissionScript, StoryLine } from './missionScript';

export type { StoryLine } from './missionScript';

/** Momentos de la partida en los que el capítulo comenta lo que pasa. */
export type StoryTrigger = 'start' | 'firstCapture' | 'levelUp' | 'firstBuild';

export interface StoryMission {
  leaderId: string;
  enemyFactionId: FactionId;
  enemyLeaderId: string;
  difficulty: Difficulty;
  /** Qué hay que hacer, en una línea. */
  goal: string;
  /** Con qué se juega y contra qué, en una línea (para las misiones, que no tienen líder ni facción a elegir). */
  cast?: string;
  briefing: StoryLine[];
  beats: Partial<Record<StoryTrigger, StoryLine>>;
  victory: StoryLine[];
  defeat: StoryLine[];
  /**
   * Misión por objetivos (GDD §7): tropas fijas, pasos y eventos en vez de bases y producción.
   * Sin guion, el capítulo se juega como escaramuza contra la IA.
   */
  script?: MissionScript;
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

const cronista = { speaker: 'El Cronista', icon: 'hero:cronista' } as const;
const abanderada = { speaker: 'La Abanderada', icon: 'leader:peronismo:laAbanderada' } as const;
const ingeniero = { speaker: 'El Ingeniero', icon: 'leader:liberales:elIngeniero' } as const;
const delegada = { speaker: 'La Delegada', icon: 'leader:zurdos:laDelegada' } as const;
const comisario = { speaker: 'El Comisario', icon: 'hero:comisario' } as const;
const jefaDeCampana = { speaker: 'La Jefa de Campaña', icon: 'leader:liberales:laJefaDeCampana' } as const;
const dePatillas = { speaker: 'El Economista de Patillas', icon: 'leader:k:elDePatillas' } as const;
const cordobes = { speaker: 'El Vecino del Cabildo', icon: 'hero:cordobes' } as const;
const ministra = { speaker: 'La Ministra del Orden', icon: 'leader:derecha:laMinistra' } as const;
const comandante = { speaker: 'El Comandante', icon: 'leader:zurdos:elComandante' } as const;
const presidenta = { speaker: 'La Presidenta', icon: 'leader:k:laPresidenta' } as const;
const general = { speaker: 'El General', icon: 'leader:peronismo:elGeneral' } as const;
const mayordomo = { speaker: 'El Mayordomo de la Rosada', icon: 'hero:mayordomo' } as const;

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
  {
    id: 'cap2',
    number: 2,
    title: 'Corte en la 9 de Julio',
    teaser: 'La avenida más ancha del mundo, cortada de punta a punta.',
    factionId: 'zurdos',
    mapId: 'nueveDeJulio',
    mission: {
      leaderId: 'laDelegada',
      enemyFactionId: 'derecha',
      enemyLeaderId: 'elComisario',
      difficulty: 'easy',
      goal: 'Cortá la avenida: tomá el Obelisco y aguantalo 30 segundos, o derribá el Centro de Mando rival.',
      briefing: [
        { ...cronista, text: 'Buenas tardes. El Cronista desde la 9 de Julio, donde el tránsito hoy viene... quieto.' },
        { ...delegada, text: 'Compañera, la asamblea votó: cortamos hasta que nos escuchen. Fue por unanimidad, menos tres.' },
        { ...comisario, text: 'Circulen, que acá no pasó nada. Bueno, todavía.' },
        { ...delegada, text: 'Tomá Corrientes y Retiro, y plantate en el Obelisco. Si se ponen pesados, Barricada.' },
        { ...cronista, text: 'Colectivos desviados y ollas en el fuego. Arranca el corte.' },
      ],
      beats: {
        start: { ...delegada, text: 'Primero, más compañeros. Producí antes de salir a la avenida.' },
        firstCapture: { ...cronista, text: 'Cayó el primer punto. Los automovilistas ya tocan bocina en do mayor.' },
        levelUp: { ...delegada, text: 'Subimos de nivel. La Barricada aguanta mientras juntamos fuerza.' },
        firstBuild: { ...delegada, text: 'Centro nuevo en pie. Ponelo detrás de la línea, que la avenida es ancha.' },
      },
      victory: [
        { ...delegada, text: 'Nos escucharon. Ahora se vota cuándo levantamos, y eso lleva su tiempo.' },
        { ...cronista, text: 'La 9 de Julio vuelve a circular. Próxima parada: Córdoba.' },
      ],
      defeat: [
        { ...comisario, text: 'Liberado el carril. Circulen, circulen.' },
        { ...cronista, text: 'Se levantó el corte, pero la asamblea ya convocó a otra. Reintentá.' },
      ],
    },
  },
  {
    id: 'cap3',
    number: 3,
    title: 'La Docta no se entrega',
    teaser: 'Córdoba elige su propio camino, como siempre.',
    factionId: 'liberales',
    mapId: 'cordoba',
    mission: {
      leaderId: 'laJefaDeCampana',
      enemyFactionId: 'k',
      enemyLeaderId: 'elDePatillas',
      difficulty: 'normal',
      goal: 'Ganá Córdoba: tomá el Cabildo y aguantalo 30 segundos, o derribá el Centro de Mando rival.',
      briefing: [
        { ...cronista, text: 'Desde Córdoba Capital, donde todos opinan y nadie se apura.' },
        { ...jefaDeCampana, text: 'Según el Excel, Córdoba se define en los puentes de La Cañada. Lo tengo en tres colores.' },
        { ...dePatillas, text: 'Con un buen plan de obras, el Cabildo es nuestro. El Estado presente cruza cualquier puente.' },
        { ...cordobes, text: 'Vengan todos, loco, que acá se discute con fernet de por medio.' },
        { ...jefaDeCampana, text: 'Usá el Ajuste para producir barato y cruzá antes que ellos. El que llega primero, gana la encuesta.' },
      ],
      beats: {
        start: { ...jefaDeCampana, text: 'Los puentes son embudos. No cruces de a uno: juntá un grupo y avanzá.' },
        firstCapture: { ...cordobes, text: 'Bien ahí. Pero acá el vecino se da vuelta rápido, eh.' },
        levelUp: { ...jefaDeCampana, text: 'Nivel nuevo. Privatización te presta el edificio rival un ratito.' },
        firstBuild: { ...jefaDeCampana, text: 'Fondo nuevo. Ponelo lejos del río, que los puentes son de todos.' },
      },
      victory: [
        { ...cordobes, text: 'Ganaron, pero que quede claro: Córdoba no es de nadie. Es de Córdoba.' },
        { ...cronista, text: 'La campaña sigue por la ruta 9. Destino: Rosario.' },
      ],
      defeat: [
        { ...dePatillas, text: 'El modelo cerró. Bueno, cerró de nuevo.' },
        { ...jefaDeCampana, text: 'Hay que rehacer el Excel. Probá cruzar por el otro puente.' },
      ],
    },
  },
  {
    id: 'cap4',
    number: 4,
    title: 'Bandera en alto',
    teaser: 'En Rosario, el Monumento se defiende con todo.',
    factionId: 'derecha',
    mapId: 'monumentoBandera',
    mission: {
      leaderId: 'laMinistra',
      enemyFactionId: 'zurdos',
      enemyLeaderId: 'elComandante',
      difficulty: 'normal',
      goal: 'Defendé Rosario: tomá el Monumento y aguantalo 30 segundos, o derribá el Centro de Mando rival.',
      briefing: [
        { ...cronista, text: 'El Cronista desde Rosario, a la sombra del Monumento y con el Paraná de testigo.' },
        { ...ministra, text: 'Acá se viene a trabajar en orden. Formación cerrada y nadie se despeina.' },
        { ...comandante, text: 'El Monumento es del pueblo, Ministra. Y el pueblo trajo bombos.' },
        { ...ministra, text: 'Tanques al frente, tiradores atrás y la costanera bien cubierta. Sin improvisar.' },
        { ...cronista, text: 'Viento del río, banderas al tope. Que empiece el operativo.' },
      ],
      beats: {
        start: { ...ministra, text: 'Primero el Bunker y la tropa. Después se avanza, de a pasos firmes.' },
        firstCapture: { ...cronista, text: 'Primer punto asegurado. El parque ya tiene vallas nuevas.' },
        levelUp: { ...ministra, text: 'Subimos de nivel. Fuego de Supresión ablanda a los grupos grandes.' },
        firstBuild: { ...ministra, text: 'Obra en pie. Ponela donde la cubran los francotiradores.' },
      },
      victory: [
        { ...ministra, text: 'Monumento asegurado. Se informa que no pasó nada, pero en orden.' },
        { ...cronista, text: 'Queda una sola puerta: la de la Casa Rosada. Mañana, la final.' },
      ],
      defeat: [
        { ...comandante, text: 'Hasta la victoria, Ministra. La de hoy, al menos.' },
        { ...cronista, text: 'Se desarmó la formación. Probá cubrir mejor la costanera.' },
      ],
    },
  },
  {
    id: 'cap5',
    number: 5,
    title: 'Adentro de la Rosada',
    teaser: 'El último pasillo hacia el sillón.',
    factionId: 'k',
    mapId: 'casaRosadaAdentro',
    mission: {
      leaderId: 'laPresidenta',
      enemyFactionId: 'peronismo',
      enemyLeaderId: 'elGeneral',
      difficulty: 'hard',
      goal: 'Llegá al Sillón y quedate 30 segundos, o derribá el Centro de Mando rival. Es la final.',
      briefing: [
        { ...mayordomo, text: 'Bienvenidos a la Casa Rosada. Por favor, no se suban a los bustos.' },
        { ...presidenta, text: 'Llegamos hasta acá. Ahora vamos por todo: el Salón Blanco, los patios y el Sillón.' },
        { ...general, text: 'Compañera, el Sillón se gana con organización. Y la organización, modestia aparte, la inventamos nosotros.' },
        { ...cronista, text: 'Señoras y señores: la interna más famosa del país, en cadena nacional.' },
        { ...mayordomo, text: 'El Sillón está recién lustrado. Quien se siente, que se quede tranquilo un ratito.' },
      ],
      beats: {
        start: { ...presidenta, text: 'Los pasillos son angostos. Usá Cadena Nacional antes de cada choque.' },
        firstCapture: { ...mayordomo, text: 'Tomaron un salón. Les recuerdo que las cortinas son patrimonio.' },
        levelUp: { ...presidenta, text: 'Subimos de nivel. Con el Relato, cada pelea pega más fuerte.' },
        firstBuild: { ...mayordomo, text: 'Una obra en plena Casa de Gobierno. Muy original, la verdad.' },
      },
      victory: [
        { ...presidenta, text: 'El Sillón es nuestro. Bueno, hasta las próximas elecciones.' },
        { ...mayordomo, text: 'Felicitaciones. Las llaves están en la mesa, y el Wi-Fi se pide en la entrada.' },
        { ...cronista, text: 'Terminó el Camino a la Rosada. Y como siempre en este país, mañana empieza otro.' },
      ],
      defeat: [
        { ...general, text: 'Mejor que decir es hacer, compañera. Y hoy hicimos nosotros.' },
        { ...cronista, text: 'El Sillón sigue esperando. Reintentá y entrá por los patios.' },
      ],
    },
  },
];

export type ChapterStatus = 'cleared' | 'open' | 'locked' | 'soon';

/** Los capítulos del Camino y las misiones de la campaña, para buscar por id. */
const allChapters = (): ChapterDef[] => [...chapters, ...campaignMissions()];

export const getChapter = (id: string | null | undefined): ChapterDef | undefined => allChapters().find((chapter) => chapter.id === id);

/** ¿El capítulo se juega como misión por objetivos? */
export const isScripted = (id: string | null | undefined): boolean => Boolean(getChapter(id)?.mission?.script);

/** La lista en la que se juega en orden (el Camino o la campaña). */
const sequenceOf = (id: string): ChapterDef[] => (chapters.some((chapter) => chapter.id === id) ? chapters : campaignMissions());

/** Jugado, abierto, bloqueado por el anterior o todavía sin escribir. */
export function chapterStatus(chapter: ChapterDef, cleared: readonly string[]): ChapterStatus {
  if (!chapter.mission) return 'soon';
  if (cleared.includes(chapter.id)) return 'cleared';
  const sequence = sequenceOf(chapter.id);
  const previous = sequence[sequence.findIndex((candidate) => candidate.id === chapter.id) - 1];
  return !previous || cleared.includes(previous.id) ? 'open' : 'locked';
}

/** El que sigue a uno jugado, si ya está escrito (el siguiente capítulo o la siguiente misión). */
export const nextChapter = (id: string): ChapterDef | undefined => {
  const sequence = sequenceOf(id);
  const index = sequence.findIndex((chapter) => chapter.id === id);
  const next = index >= 0 ? sequence[index + 1] : undefined;
  return next?.mission ? next : undefined;
};

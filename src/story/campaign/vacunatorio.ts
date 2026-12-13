import type { ChapterDef } from '../chapters';
import type { MissionAnchor, MissionEvent, MissionSquad, MissionStructure, SquadUnit } from '../missionScript';
import { enfermera, ministroAmigable, padrino, rulo } from './cast';

/**
 * Capítulo 5 · Vacunatorio VIP (2021). Rulo hace la fila de la vacuna y se entera de que hay otra
 * fila, más corta, que entra por el costado. Mecánica: infiltración (GDD §7.7): los guardias
 * miran en un cono y, si te ven, sube la alarma; la credencial de "amigo" te deja pasar un rato.
 * La Enfermera Firme se suma y abre puertas. Al final, la lista va al móvil de la tele.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 280, dmg: 15, speed: 1.15, passive: 'Barbijo, bombo y turno para dentro de tres meses', hero: 'ruloCanas' };
const enfermeraUnit: SquadUnit = { name: 'La Enfermera Firme', hp: 210, speed: 1.05, support: 'heal', passive: 'No pelea: cura a los de al lado y tiene la llave de todas las puertas', hero: 'enfermera' };
const vecino: SquadUnit = { name: 'Vecino de la fila', hp: 95, dmg: 9, passive: 'Hace cuatro horas que está en la fila. No se va a ir ahora' };
const periodista: SquadUnit = { name: 'Periodista', hp: 80, dmg: 7, speed: 1.1, passive: 'Grabador en mano: si lo ve, lo cuenta' };
const guardia: SquadUnit = { name: 'Guardia del Ministerio', passive: 'Mira para todos lados. Si te ve, avisa' };
const seguridad: SquadUnit = { name: 'Seguridad', passive: 'Vienen cuando suena la alarma' };
const ministroUnit: SquadUnit = { name: 'El Ministro Amigable', hp: 420, dmg: 9, speed: 0.85, passive: 'Saluda a todos con las dos manos. A los amigos, con turno', hero: 'ministroAmigable' };
const padrinoUnit: SquadUnit = { name: 'El Padrino de la Lista', hp: 560, dmg: 14, speed: 0.95, passive: 'Quiere la lista de vuelta. Sabe dónde vive cada uno', hero: 'padrino' };

const rulos = (at: MissionAnchor): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' });
const enfermeras = (at: MissionAnchor): MissionSquad => ({ at, troops: [{ kind: 'ranged', count: 1 }], unit: enfermeraUnit, tag: 'enfermera' });

/** Guardia que mira en un cono: quieto barre a los costados; en patrulla mira hacia donde camina. */
const watcher = (at: MissionAnchor, stance: MissionSquad['stance'], to?: MissionAnchor, count = 1): MissionSquad & { team: 'enemy' } => ({
  team: 'enemy',
  at,
  troops: [{ kind: 'melee', count }],
  unit: guardia,
  stance,
  to,
  watch: true,
});

/** Las dos puertas del ministerio, una estructura por casilla del hueco que deja el muro (mapa agrandado 38×38). */
const cell = (col: number, row: number): MissionAnchor => ({ u: (col + 0.5) / 38, v: (row + 0.5) / 38 });
export const frontDoorCells = [cell(17, 14), cell(17, 15), cell(17, 16)];
export const backDoorCells = [cell(4, 17)];
const door = (cells: MissionAnchor[], tag: string): MissionStructure[] =>
  cells.map((at) => ({ team: 'enemy', at, name: 'Puerta con llave', hp: 900, tag, art: 'barricade' }));

/** Cuando suena la alarma: aviso y seguridad que sale a buscarte. */
const alarmFrom = (at: MissionAnchor, to: MissionAnchor, count: number): MissionEvent => ({
  alert: '¡Seguridad en camino!',
  squads: [{ team: 'enemy', at, troops: [{ kind: 'melee', count }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to }],
});

const shared = { leaderId: 'laDelegada', enemyFactionId: 'k', enemyLeaderId: 'elDePatillas', difficulty: 'normal', beats: {} } as const;

export const vacunatorio: ChapterDef[] = [
  {
    id: 'vac1',
    number: 1,
    title: 'La fila',
    teaser: 'Cuatro horas de fila y una puerta al costado por la que entran los de siempre.',
    factionId: 'zurdos',
    mapId: 'ministerio',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá gente de la fila y a la Enfermera Firme, cruzá el jardín sin que te vean y llegá a la puerta del ministerio.',
      cast: 'Tu grupo: Rulo y 3 vecinos. Enfrente: guardias que miran en un cono; si te ven, sube la alarma.',
      briefing: [
        { ...rulo, text: 'Febrero de 2021. Cuatro horas de fila para la vacuna. La pandemia era igual para todos, decían. La fila, no.' },
        { ...rulo, text: 'Por la puerta del costado entran señores de traje sin hacer fila. Hay una sola cosa más vieja que la grieta: el acomodo. Vamos a ver.' },
        { ...rulo, text: 'Los guardias miran en un cono amarillo. Si te ve, se pone rojo y sube la alarma. Andá por detrás de los muros.' },
      ],
      victory: [
        { ...enfermera, text: 'Pasen por acá, que yo tengo la llave de la guardia. Y pónganse bien el barbijo, que a ustedes nadie los vacuna por amigos.' },
        { ...rulo, text: 'Adentro. Ahora a buscar esa otra fila. La que no tiene sillas de plástico ni sol en la nuca.' },
      ],
      defeat: [{ ...rulo, text: 'Nos sacaron a todos. Esperá a que el cono mire para otro lado y cruzá por detrás de los muros bajos.' }],
      script: {
        level: 1,
        timeLimit: 720,
        alarm: { rise: 0.45, onTrip: alarmFrom({ point: 'Puerta' }, { point: 'Jardín' }, 2) },
        player: [rulos({ point: 'Esquina' }), { at: { point: 'Esquina' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: vecino }],
        enemy: [
          watcher({ point: 'Portón' }, 'guard'),
          watcher({ point: 'Jardín' }, 'patrol', { point: 'Fuente' }),
          watcher({ point: 'Puerta' }, 'hold', undefined, 2),
        ],
        structures: [...door(frontDoorCells, 'puerta'), ...door(backDoorCells, 'atras')],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { u: 0.9, v: 0.42 } },
          { kind: 'cure', cure: 'kiosk', at: { point: 'Fin de la fila' } },
          { kind: 'pass', at: { u: 0.78, v: 0.66 }, seconds: 18, tag: 'credencial' },
        ],
        recruits: [
          { at: { point: 'La fila' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: vecino, tag: 'fila', say: [{ ...rulo, text: 'Los de la fila se suman. Colectiveros, cajeras, albañiles: los esenciales. Esenciales para trabajar, no para vacunarse.' }] },
          { at: { point: 'Fin de la fila' }, troops: [{ kind: 'melee', count: 2 }], unit: vecino, tag: 'fila', say: [{ ...rulo, text: 'Los del final también. Tenían número 412. El amigo del ministro tenía número cero.' }] },
          {
            at: { u: 0.88, v: 0.5 },
            troops: [{ kind: 'ranged', count: 1 }],
            unit: enfermeraUnit,
            tag: 'enfermera',
            radius: 3,
            say: [
              { ...enfermera, text: 'Doce horas de guardia, sueldo de residente y ahora me piden turnos para amigos. Ni loca. ¿Ustedes van para adentro? Voy.' },
              { ...rulo, text: 'Con usted adelante, hasta las puertas se abren. La salud pública la sostienen ustedes, no los que posan en la foto.' },
            ],
          },
        ],
        steps: [
          {
            title: 'Hacé la fila',
            hint: 'Sumá a la gente de la fila de la vereda. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'fila' },
            onStart: { say: [{ ...rulo, text: 'Primero la fila: solos no vamos a ningún lado. El privilegio se organiza en secreto; nosotros, a la vista.' }] },
            waves: [{ after: 35, event: { alert: '¡Un guardia sale a mirar!', squads: [watcher({ point: 'Portón' }, 'patrol', { point: 'La fila' })] } }],
          },
          {
            title: 'Sumá a la Enfermera',
            hint: 'La Enfermera Firme sale del hospital por la calle de al lado.',
            objective: { kind: 'recruit', count: 1, tag: 'enfermera' },
            onStart: { say: [{ ...rulo, text: 'En el hospital de la esquina hay una enfermera que sabe todo. Y tiene llaves. Las enfermeras siempre tienen las llaves y nunca el aumento.' }] },
            waves: [{ after: 25, event: { alert: '¡Otro guardia en la calle!', squads: [watcher({ u: 0.8, v: 0.2 }, 'patrol', { u: 0.82, v: 0.62 })] } }],
          },
          {
            title: 'Cruzá el jardín',
            hint: 'Llegá a la fuente sin que te vean. La credencial de amigo te hace invisible un rato.',
            objective: { kind: 'reach', at: { point: 'Fuente' }, radius: 2.4 },
            onStart: { say: [{ ...enfermera, text: 'Hay una credencial de "amigo" tirada cerca del portón. Con eso puesto, nadie te mira dos veces.' }] },
            waves: [{ after: 30, event: { squads: [watcher({ point: 'Puerta' }, 'patrol', { point: 'Jardín' })] } }],
          },
          {
            title: 'A la puerta',
            hint: 'Llegá a la puerta del ministerio: la Enfermera la abre.',
            objective: { kind: 'reach', at: { point: 'Puerta' }, radius: 2.4 },
            onDone: { open: ['puerta'], alert: '¡La Enfermera abrió la puerta!' },
            waves: [{ after: 25, event: { alert: '¡Cambio de guardia!', squads: [watcher({ point: 'Pasillo' }, 'patrol', { point: 'Puerta' })] } }],
          },
        ],
      },
    },
  },
  {
    id: 'vac2',
    number: 2,
    title: 'La lista',
    teaser: 'En algún cajón del ministerio está la lista de los que no hicieron fila.',
    factionId: 'zurdos',
    mapId: 'ministerio',
    mission: {
      ...shared,
      goal: 'Recorré los pasillos sin que te vean, sacá la lista del archivo y del despacho y escapá por la puerta de atrás.',
      cast: 'Tu grupo: Rulo, la Enfermera Firme y 4 vecinos. Enfrente: guardias adentro y El Ministro Amigable en su despacho.',
      briefing: [
        { ...rulo, text: 'Adentro huele a lavandina y a café importado. Los pasillos están llenos de guardias cuidando la heladera de las vacunas de los amigos.' },
        { ...enfermera, text: 'La lista tiene dos partes: una en el archivo y otra en el despacho. Si suena la alarma tres veces, nos echan.' },
      ],
      victory: [
        { ...rulo, text: '¡La tenemos! Nombres, apellidos y "amigo de" al lado de cada uno. Ni un colectivero. Qué casualidad.' },
        { ...enfermera, text: 'Y yo que vacunaba por orden de llegada. Qué ingenua. Para algunos, el orden de llegada es el orden de apellido.' },
      ],
      defeat: [{ ...enfermera, text: 'Nos vieron demasiadas veces. Mirá hacia dónde apunta cada cono y pasá cuando barre para el otro lado.' }],
      script: {
        level: 2,
        timeLimit: 780,
        alarm: { rise: 0.55, tripsToLose: 3, onTrip: alarmFrom({ point: 'Puerta' }, { point: 'Pasillo' }, 2) },
        player: [
          rulos({ u: 0.4, v: 0.4 }),
          enfermeras({ u: 0.4, v: 0.4 }),
          { at: { u: 0.4, v: 0.4 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: vecino },
        ],
        enemy: [
          watcher({ u: 0.1, v: 0.3 }, 'patrol', { point: 'Pasillo' }),
          watcher({ u: 0.28, v: 0.14 }, 'guard'),
          watcher({ u: 0.12, v: 0.26 }, 'hold'),
        ],
        structures: door(backDoorCells, 'atras'),
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.3, v: 0.36 } },
          { kind: 'pass', at: { u: 0.24, v: 0.32 }, seconds: 16, tag: 'credencial' },
          { kind: 'pass', at: { u: 0.08, v: 0.36 }, seconds: 14, tag: 'credencial' },
        ],
        steps: [
          {
            title: 'Buscá la oficina',
            hint: 'Recorré el pasillo sin que te vean.',
            objective: { kind: 'reach', at: { point: 'Pasillo' }, radius: 2.4 },
            onStart: { say: [{ ...enfermera, text: 'Por la alfombra roja se llega a todos lados. Por eso la cuidan tanto: es lo único en este ministerio que no tiene fila.' }] },
            waves: [{ after: 25, event: { alert: '¡Un guardia viene por el pasillo!', squads: [watcher({ u: 0.3, v: 0.12 }, 'patrol', { point: 'Pasillo' })] } }],
          },
          {
            title: 'Robá la lista',
            hint: 'Pasá por el archivo y por el despacho. Faltan {n}.',
            objective: { kind: 'collect', at: [{ point: 'Archivo' }, { point: 'Despacho' }], radius: 1.8 },
            onStart: {
              say: [
                { ...ministroAmigable, text: '¡Hola, hola! ¿Tienen turno? ¿Son amigos de alguien? Todos somos amigos de alguien. Unos más amigos que otros.' },
                { ...rulo, text: 'Somos de la fila de afuera, ministro. La larga. La que vota y después espera.' },
              ],
              squads: [{ team: 'enemy', at: { point: 'Despacho' }, troops: [{ kind: 'melee', count: 1 }], unit: ministroUnit, stance: 'guard', watch: true, tag: 'ministro' }],
            },
            waves: [
              { after: 40, event: { alert: '¡Cambio de guardia!', squads: [watcher({ point: 'Archivo' }, 'patrol', { point: 'Pasillo' })] } },
              { after: 80, event: { squads: [watcher({ point: 'Pasillo' }, 'patrol', { point: 'Despacho' })] } },
            ],
          },
          {
            title: '¡A correr!',
            hint: 'Escapá por la puerta de atrás: la Enfermera la abre.',
            objective: { kind: 'reach', at: { point: 'Salida de atrás' }, radius: 2.4 },
            onStart: {
              open: ['atras'],
              alert: '¡Se dieron cuenta!',
              say: [
                { ...ministroAmigable, text: '¿Y la lista? ¿Alguien vio una carpeta que decía "AMIGOS"? Era para... vacunar amigos. Los amigos también son pueblo, ¿no?' },
                { ...enfermera, text: 'Abrí la de atrás. ¡Corran!' },
              ],
              squads: [{ team: 'enemy', at: { point: 'Puerta' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to: { point: 'Pasillo' } }],
            },
            waves: [{ after: 15, event: { alert: '¡Más seguridad!', squads: [{ team: 'enemy', at: { u: 0.3, v: 0.12 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to: { point: 'Salida de atrás' } }] } }],
          },
        ],
      },
    },
  },
  {
    id: 'vac3',
    number: 3,
    title: 'Escándalo',
    teaser: 'La lista va en un sobre y el móvil de la tele espera del otro lado. La misma tele que nunca filmó la fila.',
    factionId: 'zurdos',
    mapId: 'ministerio',
    mission: {
      ...shared,
      difficulty: 'hard',
      goal: 'Juntá a los periodistas, bancá en la fila mientras te buscan y llevá a Rulo con la lista hasta el móvil de la tele.',
      cast: 'Tu grupo: Rulo con la lista, la Enfermera Firme y 5 vecinos. Enfrente: todo el ministerio y El Padrino de la Lista.',
      briefing: [
        { ...padrino, text: 'Esa lista es mía. Tiene a mis amigos, a los amigos de mis amigos y a la tía de un amigo. Ningún pobre: no conozco ninguno.' },
        { ...rulo, text: 'Ahora es de todos. El móvil de la tele está del otro lado de la calle. Por una vez, que filmen hacia arriba.' },
      ],
      victory: [
        { ...rulo, text: 'En vivo y en directo: la lista entera, con los "amigos de" y todo. La otra fila se terminó. La de los privilegios, digo; esa no se termina nunca.' },
        { ...padrino, text: 'Yo no tengo nada que ver. Yo solamente tenía la lista. En la mano. Con mi letra. Y mi firma. Pero es una operación de prensa.' },
        { ...enfermera, text: 'Mañana sigo vacunando por orden de llegada. Como tiene que ser. Al que traiga una tarjeta, le doy turno para el año que viene.' },
      ],
      defeat: [{ ...enfermera, text: 'Agarraron a Rulo con la lista. Que vaya en el medio del grupo, y curalo al lado mío.' }],
      script: {
        level: 3,
        timeLimit: 840,
        alarm: { rise: 0.6, calm: 8, onTrip: alarmFrom({ point: 'Vereda de enfrente' }, { point: 'Esquina' }, 3) },
        player: [
          rulos({ point: 'Salida de atrás' }),
          enfermeras({ point: 'Salida de atrás' }),
          { at: { point: 'Salida de atrás' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: vecino },
        ],
        enemy: [
          watcher({ point: 'Fin de la fila' }, 'guard'),
          watcher({ point: 'Portón' }, 'patrol', { point: 'Esquina' }),
          watcher({ u: 0.82, v: 0.3 }, 'patrol', { point: 'Móvil' }),
          { at: { point: 'Vereda de enfrente' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'guard' },
        ],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { u: 0.9, v: 0.42 } },
          { kind: 'cure', cure: 'milanesa', at: { point: 'La fila' } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.88, v: 0.86 } },
          { kind: 'pass', at: { u: 0.62, v: 0.8 }, seconds: 15, tag: 'credencial' },
        ],
        recruits: [
          { at: { point: 'Fin de la fila' }, troops: [{ kind: 'ranged', count: 2 }], unit: periodista, tag: 'prensa', say: [{ ...rulo, text: 'Dos periodistas precarizados que hacían la nota de la fila. Cobran por nota; hoy cobran doble.' }] },
          { at: { u: 0.9, v: 0.7 }, troops: [{ kind: 'ranged', count: 2 }, { kind: 'melee', count: 1 }], unit: periodista, tag: 'prensa', say: [{ ...rulo, text: 'El camarógrafo y su asistente. "¿Esto sale en vivo?" Sale. Por primera vez el noticiero muestra a los de arriba colándose.' }] },
        ],
        steps: [
          {
            title: 'Juntá a la prensa',
            hint: 'Sumá a los periodistas de la cuadra. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'prensa' },
            onStart: {
              say: [{ ...padrino, text: 'Busquen al del bombo. El que tiene la carpeta. Los del bombo siempre terminan sabiendo demasiado.' }],
              squads: [{ team: 'enemy', at: { point: 'Puerta' }, troops: [{ kind: 'melee', count: 1 }], unit: padrinoUnit, stance: 'advance', to: { point: 'Fin de la fila' }, tag: 'padrino' }],
            },
            waves: [
              { after: 30, event: { alert: '¡Seguridad por la calle!', squads: [{ team: 'enemy', at: { u: 0.3, v: 0.95 }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: { point: 'Fin de la fila' } }] } },
            ],
          },
          {
            title: 'Bancá en la fila',
            hint: 'Metete en la fila: los vecinos te cubren mientras pasan los que te buscan.',
            objective: { kind: 'hold', at: { point: 'La fila' }, seconds: 45, radius: 3 },
            onStart: { say: [{ ...rulo, text: 'En la fila nadie te encuentra: somos cuatrocientos con barbijo. Para ellos todos los pobres somos iguales; hoy nos sirve.' }] },
            waves: [
              { after: 10, event: { alert: '¡Revisan la fila!', squads: [{ team: 'enemy', at: { point: 'Portón' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to: { point: 'La fila' } }] } },
              { after: 32, event: { squads: [{ team: 'enemy', at: { point: 'Esquina' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: seguridad, stance: 'advance', to: { point: 'La fila' } }] } },
            ],
          },
          {
            title: 'Al móvil de la tele',
            hint: 'Llevá a Rulo con la lista hasta el móvil de la tele.',
            objective: { kind: 'escort', tag: 'rulo', at: { point: 'Móvil' }, radius: 2.6 },
            onStart: {
              alert: '¡Vamos al móvil!',
              say: [{ ...padrino, text: '¡Cierren la calle! ¡Que no llegue a la tele! ¡Llamen a algún amigo del canal!' }],
            },
            waves: [
              { after: 20, event: { alert: '¡Cortan la calle!', squads: [{ team: 'enemy', at: { point: 'Vereda de enfrente' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: seguridad, stance: 'advance', to: { u: 0.85, v: 0.4 } }] } },
              { after: 50, event: { squads: [{ team: 'enemy', at: { point: 'Móvil' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'tank', count: 1 }], unit: seguridad, stance: 'advance', to: { u: 0.85, v: 0.5 } }] } },
            ],
          },
        ],
      },
    },
  },
];

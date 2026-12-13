import type { ChapterDef } from '../chapters';
import type { MissionAnchor, MissionHazard, MissionRecruit, SquadUnit } from '../missionScript';
import type { HeroId } from '../../world/pixel/heroLooks';
import { comisario, donaChela, hinchada, nieta, relator, rulo, tiaPocha, vendedora, patronaSilo, ministroRetencion, ajustador } from './cast';

/**
 * Capítulo 7 · La Scaloneta (2022), epílogo. Rulo con su nieta en los hombros.
 * Mecánica: festejo (GDD §7.9). No hay pelea: todas las facciones salen mezcladas a la calle y
 * el rival es el amontonamiento. La gente frena y cansa; quedarse cantando la hace correrse.
 * El cierre es la vuelta olímpica con todos los personajes de la campaña saludando.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 260, dmg: 0, speed: 1, passive: 'Abuelo, con el bombo de siempre y la nieta en los hombros', hero: 'ruloCanas' };
const nietaUnit: SquadUnit = { name: 'La Nieta', hp: 140, dmg: 0, speed: 1.1, passive: 'Primera Copa que ve. No se va a acordar de nada y se va a acordar de todo', hero: 'nieta' };
const vecino: SquadUnit = { name: 'Vecino', hp: 100, dmg: 0, passive: 'Camiseta de 2014, cábala que por fin funcionó' };
const hincha: SquadUnit = { name: 'Hincha', hp: 110, dmg: 0, speed: 1.05, passive: 'Sin voz desde la semifinal. Canta igual' };

/** Personajes de otras facciones que hoy festejan del mismo lado. */
const guest = (name: string, hero: HeroId, passive: string, hp = 180): SquadUnit => ({ name, hero, passive, hp, dmg: 0 });
const chelaUnit = guest('Doña Chela', 'donaChela', 'Golpea la cacerola, pero esta vez de alegría');
const pochaUnit = guest('La Tía Pocha', 'tiaPocha', 'Trajo la olla: hoy hay guiso para toda la avenida');
const vendedoraUnit = guest('La Vendedora de Choripán', 'vendedora', 'La parrilla nunca vendió tanto. Igual regala la mitad');
const comisarioUnit = guest('El Comisario', 'comisario', 'De franco y con la camiseta. Hoy no da órdenes: abraza');
const patronaUnit = guest('La Patrona del Silo', 'patrona', 'Vino del campo en camioneta, con el mate y la bandera');
const ministroUnit = guest('El Ministro de la Retención', 'ministro', 'Por una vez no retiene nada: reparte banderitas');
const ajustadorUnit = guest('El Ajustador', 'ajustador', 'Dejó la motosierra en casa. Llora como todos');

const crowd = (at: MissionAnchor, radius = 2.2, seconds = 7, tag?: string): MissionHazard => ({ kind: 'crowd', at, radius, seconds, tag });
/** Un personaje que se suma con un par de los suyos. */
const recruit = (at: MissionAnchor, unit: SquadUnit, tag: string, say: MissionRecruit['say']): MissionRecruit => ({ at, troops: [{ kind: 'melee', count: 1 }], unit, tag, say, radius: 2.8 });
const fans = (at: MissionAnchor, tag: string, say?: MissionRecruit['say']): MissionRecruit => ({ at, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: vecino, tag, say });

const shared = { leaderId: 'laDelegada', enemyFactionId: 'k', enemyLeaderId: 'elDePatillas', difficulty: 'normal', beats: {} } as const;

/** Los que salen a saludar en la vuelta olímpica: toda la campaña, de todas las facciones. */
const everyone: HeroId[] = ['ruloCanas', 'nieta', 'donaChela', 'tiaPocha', 'vendedora', 'enfermera', 'comisario', 'patrona', 'remarcador', 'ministro', 'dormilon', 'ministroAmigable', 'padrino', 'contadora', 'ajustador'];

export const scaloneta: ChapterDef[] = [
  {
    id: 'sca1',
    number: 1,
    title: 'El último penal',
    teaser: 'Faltan minutos para los penales y la tele está en el club. Hay que llegar con todo el barrio.',
    factionId: 'zurdos',
    mapId: 'puentePueyrredon',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Buscá a tu nieta, juntá a los vecinos y llegá al club antes de los penales. No hay rival: el problema es la gente.',
      cast: 'Rulo, abuelo, con el bombo. El barrio entero en la calle, con la camiseta.',
      briefing: [
        { ...rulo, text: 'Diciembre de 2022. Vi caer gobiernos, precios y piedras. Hoy lo único que se cae es mi presión. Y el sueldo, pero eso ya es costumbre.' },
        { ...nieta, text: '¡Abuelo! ¡Van a penales! ¿Llegamos al club?' },
        { ...rulo, text: 'Hoy no hay a quién pelearle: la calle es del pueblo. Si nos quedamos cantando con la gente, se corren.' },
      ],
      victory: [
        { ...relator, text: '¡Es campeón! ¡Es campeón el pueblo que esperó treinta y seis años! Con pibes que salieron de un potrero, no de una academia.' },
        { ...rulo, text: 'Lloré en 2001 de bronca. Hoy lloro de otra cosa. Vamos al Obelisco: esta copa no la cotiza ningún banco.' },
      ],
      defeat: [{ ...nieta, text: 'Abuelo, lo vimos por la radio del colectivo... la próxima salimos antes y abrimos paso cantando.' }],
      script: {
        level: 1,
        timeLimit: 420,
        player: [
          { at: { point: 'Barrio' }, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' },
          { at: { u: 0.82, v: 0.9 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: vecino },
        ],
        enemy: [],
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.74, v: 0.88 } },
          { kind: 'cure', cure: 'choripan', at: { u: 0.5, v: 0.62 } },
          { kind: 'heal', at: { u: 0.66, v: 0.4 }, radius: 2.2, perSecond: 0.03, tag: 'olla' },
          crowd({ u: 0.66, v: 0.88 }, 2),
        ],
        recruits: [
          {
            at: { point: 'Mercado' },
            troops: [{ kind: 'ranged', count: 1 }],
            unit: nietaUnit,
            tag: 'nieta',
            say: [
              { ...nieta, text: '¡Abuelo! Me hice las trenzas celestes y blancas. ¿Me subís a los hombros?' },
              { ...rulo, text: 'Subí. Pero agarrate del bombo, que esto se mueve.' },
            ],
          },
          fans({ point: 'Cabecera' }, 'vecinos', [{ ...hinchada, text: '¡Vamos al club, que el televisor de la cantina es el más grande del barrio! Lo compramos con rifas. El club es de los socios.' }]),
          fans({ point: 'Estación' }, 'vecinos', [{ ...hinchada, text: '¡Paren el tren! ¡Nos bajamos todos!' }]),
          fans({ point: 'Galpones' }, 'vecinos', [{ ...hinchada, text: 'Estábamos mirando en el celular con un cable. El cable lo pagamos en doce cuotas. ¡Vamos con ustedes!' }]),
        ],
        steps: [
          {
            title: 'Buscá a tu nieta',
            hint: 'Tu nieta espera en el mercado, con la camiseta puesta.',
            objective: { kind: 'recruit', count: 1, tag: 'nieta' },
            onStart: { say: [{ ...rulo, text: 'Primero la nena. Está en el mercado. Si ves gente amontonada, quedate cantando y se corren.' }] },
            waves: [{ after: 20, event: { alert: '¡Se amontonó gente en la esquina!', hazards: [crowd({ u: 0.58, v: 0.9 }, 2.2, 6)] } }],
          },
          {
            title: 'Juntá a los vecinos',
            hint: 'El barrio está desparramado: sumá a {n} grupos más.',
            objective: { kind: 'recruit', count: 3, tag: 'vecinos' },
            onStart: { say: [{ ...nieta, text: 'Abuelo, la tía, los del almacén y los del tren: ¡que no se pierdan los penales!' }] },
            waves: [
              { after: 15, event: { alert: '¡Amontonamiento en la cabecera!', hazards: [crowd({ u: 0.62, v: 0.62 }, 2.4)] } },
              { after: 45, event: { hazards: [crowd({ u: 0.86, v: 0.45 }, 2.2), crowd({ u: 0.36, v: 0.88 }, 2.2)] } },
            ],
          },
          {
            title: 'Abrí paso al club',
            hint: 'La puerta del club está tapada. Cantá con {n} amontonamientos más para pasar.',
            objective: { kind: 'cheer', count: 3 },
            onStart: {
              say: [{ ...relator, text: 'Final del alargue. Vamos a los penales. ¡Que nadie se mueva de su casa! Ni el patrón, que hoy los dejó salir temprano.' }],
              alert: 'Se llenó la puerta del club',
              hazards: [crowd({ u: 0.86, v: 0.66 }, 2.4, 8), crowd({ u: 0.92, v: 0.58 }, 2.2, 8)],
            },
            waves: [{ after: 25, event: { alert: '¡Llega más gente al club!', hazards: [crowd({ u: 0.82, v: 0.56 }, 2.2, 8)] } }],
          },
          {
            title: 'Mirá los penales',
            hint: 'Quedate en el club con la nieta hasta el último penal.',
            objective: { kind: 'hold', at: { point: 'Club' }, seconds: 40, radius: 3.2 },
            onStart: { say: [{ ...relator, text: 'Patea el primero... ¡adentro! El arquero se agranda, se agranda...' }] },
            waves: [
              { after: 12, event: { say: [{ ...relator, text: '¡Atajó! ¡Atajó el arquero! ¡Lo festeja con el baile más feo de la historia!' }] } },
              { after: 26, event: { say: [{ ...relator, text: 'Último penal. Si entra, somos campeones. Toma carrera...' }], hazards: [crowd({ point: 'Club' }, 2.6, 30)] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'sca2',
    number: 2,
    title: 'Al Obelisco',
    teaser: 'La 9 de Julio está llena de punta a punta. Todas las facciones, la misma camiseta.',
    factionId: 'zurdos',
    mapId: 'nueveDeJulio',
    mission: {
      ...shared,
      goal: 'Sumá a la hinchada de todas las facciones, abrí paso por la avenida y llevá a la nieta al Obelisco.',
      cast: 'Rulo y la nieta. En la calle, gente de todos los capítulos con la misma camiseta.',
      briefing: [
        { ...rulo, text: 'Cinco millones de personas en la calle y ninguna quiere pelear. Imaginate si un día se juntan por el salario.' },
        { ...comisario, text: 'Hoy estoy de franco. Si me ve un superior, decile que estoy en un operativo de abrazos. Al final yo también cobro en pesos.' },
        { ...nieta, text: '¡Al Obelisco, abuelo! ¡Quiero ver la bandera gigante!' },
      ],
      victory: [
        { ...nieta, text: '¡Llegamos! Abuelo, ¿siempre es así la Argentina?' },
        { ...rulo, text: 'Casi nunca. Por eso hay que acordarse de este día: cuando estamos todos juntos, no hay quien nos pare.' },
      ],
      defeat: [{ ...rulo, text: 'Nos tragó la marea. Juntá gente de todos lados primero: cuantos más cantan, más rápido se corren.' }],
      script: {
        level: 1,
        timeLimit: 600,
        player: [
          { at: { point: 'Constitución' }, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' },
          { at: { u: 0.8, v: 0.82 }, troops: [{ kind: 'ranged', count: 1 }], unit: nietaUnit, tag: 'nieta' },
          { at: { u: 0.84, v: 0.78 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: hincha },
        ],
        enemy: [],
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.9, v: 0.66 } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.25, v: 0.66 } },
          { kind: 'heal', at: { u: 0.66, v: 0.36 }, radius: 2.2, perSecond: 0.035, tag: 'olla' },
          crowd({ u: 0.62, v: 0.78 }, 2.4, 8),
          crowd({ u: 0.78, v: 0.6 }, 2.4, 8),
        ],
        recruits: [
          recruit({ point: 'Corrientes' }, vendedoraUnit, 'hinchada', [{ ...vendedora, text: '¡Choripán gratis para el que cante más fuerte! Bueno, a mitad de precio. La carne no la regala ni el campeón del mundo.' }]),
          recruit({ point: 'Retiro' }, patronaUnit, 'hinchada', [{ ...patronaSilo, text: 'Vine del campo en la camioneta. Hoy el mate se comparte con cualquiera. Hasta con el peón, mirá.' }]),
          recruit({ u: 0.36, v: 0.86 }, comisarioUnit, 'hinchada', [{ ...comisario, text: '¡Acá estoy! Sin el kepi no me reconoce nadie. Qué lindo.' }]),
          recruit({ u: 0.88, v: 0.36 }, chelaUnit, 'hinchada', [{ ...donaChela, text: 'La misma cacerola de 2001, Rulo. Hoy suena distinto. Esta vez no la golpeamos de hambre.' }]),
        ],
        steps: [
          {
            title: 'Juntá a la hinchada',
            hint: 'Gente de todas las facciones está desparramada: sumá a {n} más.',
            objective: { kind: 'recruit', count: 3, tag: 'hinchada' },
            onStart: { say: [{ ...rulo, text: 'Sumemos a todos, sean del cuadro que sean. Cuantos más cantan, más rápido se corre la gente.' }] },
            waves: [
              { after: 20, event: { alert: '¡Llegan más colectivos del conurbano!', hazards: [crowd({ u: 0.5, v: 0.82 }, 2.4, 8)] } },
              { after: 55, event: { hazards: [crowd({ u: 0.28, v: 0.6 }, 2.2, 7), crowd({ u: 0.82, v: 0.28 }, 2.2, 7)] } },
            ],
          },
          {
            title: 'Abrí paso por la avenida',
            hint: 'La avenida está tapada. Cantá con {n} amontonamientos más hasta abrir camino.',
            objective: { kind: 'cheer', count: 4 },
            onStart: {
              say: [{ ...hinchada, text: '¡Muchachos, ahora nos volvimos a ilusionar!' }],
              hazards: [crowd({ u: 0.6, v: 0.6 }, 2.6, 9), crowd({ u: 0.5, v: 0.66 }, 2.4, 9), crowd({ u: 0.66, v: 0.5 }, 2.4, 9)],
            },
            waves: [
              { after: 30, event: { alert: '¡Se suben al semáforo!', hazards: [crowd({ u: 0.4, v: 0.6 }, 2.4, 9)] } },
              { after: 70, event: { hazards: [crowd({ u: 0.6, v: 0.4 }, 2.4, 9)] } },
            ],
          },
          {
            title: 'La nieta al Obelisco',
            hint: 'Llevá a la nieta hasta el pie del Obelisco.',
            objective: { kind: 'escort', tag: 'nieta', at: { u: 0.5, v: 0.5 }, radius: 3 },
            onStart: {
              say: [{ ...nieta, text: '¡Abuelo, la bandera! ¡Es más grande que la avenida!' }],
              hazards: [crowd({ u: 0.56, v: 0.44 }, 2.2, 9), crowd({ u: 0.44, v: 0.56 }, 2.2, 9)],
            },
            waves: [{ after: 20, event: { alert: 'Hay gente colgada del Obelisco', hazards: [crowd({ u: 0.56, v: 0.56 }, 2.4, 9)] } }],
          },
        ],
      },
    },
  },
  {
    id: 'sca3',
    number: 3,
    title: 'La vuelta',
    teaser: 'Vuelta olímpica en la Plaza de siempre. Esta vez, todos del mismo lado.',
    factionId: 'zurdos',
    mapId: 'plazaDeMayo',
    mission: {
      ...shared,
      difficulty: 'hard',
      goal: 'Reuní a los personajes de toda la historia, abrí paso en la Plaza y tené los tres rincones del festejo a la vez.',
      cast: 'Rulo y la nieta. Y todos los que se cruzaron en el camino, de todas las facciones.',
      briefing: [
        { ...rulo, text: 'La misma Plaza donde empezó todo, en 2001. Ahí nos reprimieron; hoy la llenamos de alegría. La Plaza siempre fue nuestra.' },
        { ...ajustador, text: 'Vine a recortar... la distancia. Bueno, a abrazar. No le digan a nadie, que me echan del directorio.' },
        { ...nieta, text: 'Abuelo, ¿la vuelta olímpica se da caminando o corriendo?' },
      ],
      victory: [
        { ...rulo, text: 'Treinta y seis años, cinco crisis, tres ajustes y un bombo. Nos sacaron todo menos esto. Valió la pena cada golpe.' },
        { ...nieta, text: 'Abuelo, ¿me prestás el bombo? La próxima historia la cuento yo. Y la ganamos sin que nadie se quede afuera.' },
      ],
      defeat: [{ ...rulo, text: 'Nos cansamos antes de la vuelta. Repartite en los tres rincones y pasá por el kiosco y la olla.' }],
      script: {
        level: 1,
        timeLimit: 540,
        finale: 'party',
        finaleHeroes: everyone,
        finaleAt: { u: 0.5, v: 0.5 },
        finaleLines: {
          parade: [{ ...rulo, text: 'Miren quién vino. Los de todas las historias.' }],
          cheer: [{ ...nieta, text: '¡Dale campeón, dale campeón!' }],
        },
        player: [
          { at: { u: 0.2, v: 0.86 }, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' },
          { at: { u: 0.24, v: 0.88 }, troops: [{ kind: 'ranged', count: 1 }], unit: nietaUnit, tag: 'nieta' },
          { at: { u: 0.18, v: 0.82 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: hincha },
        ],
        enemy: [],
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.12, v: 0.7 } },
          { kind: 'cure', cure: 'hospital', at: { u: 0.62, v: 0.92 } },
          { kind: 'cure', cure: 'choripan', at: { u: 0.88, v: 0.3 } },
          { kind: 'heal', at: { u: 0.5, v: 0.86 }, radius: 2.2, perSecond: 0.035, tag: 'olla' },
          crowd({ u: 0.36, v: 0.8 }, 2.4, 9),
        ],
        recruits: [
          recruit({ point: 'Catedral' }, pochaUnit, 'todos', [{ ...tiaPocha, text: 'Traje la olla grande. Hoy no se le niega guiso a nadie, ni al Ajustador. Así somos: el que tiene hambre come.' }]),
          recruit({ point: 'Banco Nación' }, ministroUnit, 'todos', [{ ...ministroRetencion, text: 'Hoy no retengo nada. Tomá, una banderita. Gratis, por esta vez. Mañana vuelvo a cobrarle al que más tiene.' }]),
          recruit({ point: 'Cabildo' }, ajustadorUnit, 'todos', [{ ...ajustador, text: 'Dejé la motosierra en casa. ¿Ustedes también lloran? Yo no. Bueno, un poco. La alegría no se puede privatizar, qué bronca.' }]),
          recruit({ point: 'Parque Colón' }, vendedoraUnit, 'todos', [{ ...vendedora, text: '¡Choripán de campeón! Este lo pago yo. Con lo que me ahorré en el blanqueo, aclaro.' }]),
        ],
        steps: [
          {
            title: 'Reuní a todos',
            hint: 'Los de todas las historias están en la Plaza: buscá a {n} más.',
            objective: { kind: 'recruit', count: 4, tag: 'todos' },
            onStart: { say: [{ ...rulo, text: 'Están todos en algún rincón de la Plaza. Hoy no queda nadie afuera. Ojalá fuera así todos los días.' }] },
            waves: [
              { after: 25, event: { alert: '¡Llegan columnas de todos los barrios!', hazards: [crowd({ u: 0.36, v: 0.36 }, 2.4, 9), crowd({ u: 0.66, v: 0.66 }, 2.4, 9)] } },
              { after: 70, event: { hazards: [crowd({ u: 0.2, v: 0.5 }, 2.4, 9), crowd({ u: 0.5, v: 0.2 }, 2.4, 9)] } },
            ],
          },
          {
            title: 'Abrí la Plaza',
            hint: 'La Plaza está desbordada. Cantá con {n} amontonamientos más.',
            objective: { kind: 'cheer', count: 5 },
            onStart: {
              say: [{ ...hinchada, text: '¡El que no salta no festeja! A ver, que salte la Plaza entera.' }],
              hazards: [crowd({ u: 0.5, v: 0.5 }, 2.8, 11), crowd({ u: 0.42, v: 0.62 }, 2.4, 10), crowd({ u: 0.62, v: 0.42 }, 2.4, 10)],
            },
            waves: [
              { after: 30, event: { alert: '¡Se armó una ronda gigante!', hazards: [crowd({ u: 0.3, v: 0.66 }, 2.4, 10)] } },
              { after: 65, event: { hazards: [crowd({ u: 0.66, v: 0.3 }, 2.4, 10)] } },
            ],
          },
          {
            title: 'La vuelta olímpica',
            hint: 'Tené los tres rincones del festejo a la vez: faltan {n}.',
            objective: { kind: 'holdAll', at: [{ point: 'Catedral' }, { point: 'Cabildo' }, { u: 0.5, v: 0.5 }], seconds: 45, radius: 2.8 },
            onStart: { say: [{ ...rulo, text: 'Repartite en los tres rincones. Cuando suenen los tres a la vez, damos la vuelta.' }] },
            waves: [
              { after: 15, event: { alert: '¡Se amontonan en la Catedral!', hazards: [crowd({ point: 'Catedral' }, 2.4, 40)] } },
              { after: 30, event: { alert: '¡Y en el Cabildo!', hazards: [crowd({ point: 'Cabildo' }, 2.4, 40)] } },
            ],
          },
        ],
      },
    },
  },
];

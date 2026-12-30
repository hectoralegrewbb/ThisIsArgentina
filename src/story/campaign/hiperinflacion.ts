import type { ChapterDef } from '../chapters';
import type { MissionSquad, SquadUnit } from '../missionScript';
import { remarcador, rulito, rulo, tiaPocha } from './cast';
import { neighborsJoin } from './reinforce';

/**
 * Capítulo 2 · Hiperinflación (1989). Rulito estrena su primer bombo mientras los precios suben
 * solos: el cartel remarca cada tanto y cada suba hace más fuertes a los de la Seguridad Privada.
 * Tomar almacenes y súper congela el cartel; la olla de la Tía Pocha cura a la columna.
 */

const rulitoUnit: SquadUnit = { name: 'Rulito', hp: 220, dmg: 14, speed: 1.4, passive: 'Primer bombo, primera marcha: corre más que nadie', hero: 'rulito' };
const tiaPochaUnit: SquadUnit = { name: 'La Tía Pocha', hp: 160, speed: 0.95, support: 'heal', passive: 'No pelea: cura de a poco a los de al lado con guiso de la olla', hero: 'tiaPocha' };
const seguridad: SquadUnit = { name: 'Seguridad Privada', passive: 'Cuida la mercadería. La de ellos' };
const analista: SquadUnit = { name: 'Analista de Mercado', passive: 'Te tira proyecciones desde lejos' };
const remarcadorUnit: SquadUnit = { name: 'El Remarcador', hp: 1100, dmg: 16, speed: 0.75, passive: 'Pistola de etiquetas: les cambia los números a tus tropas un rato', hero: 'remarcador' };

const rulitos = (at: MissionSquad['at']): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: rulitoUnit, tag: 'rulito' });
const pocha = (at: MissionSquad['at']): MissionSquad => ({ at, troops: [{ kind: 'ranged', count: 1 }], unit: tiaPochaUnit, tag: 'pocha' });

const shared = { leaderId: 'laDelegada', enemyFactionId: 'liberales', enemyLeaderId: 'laJefaDeCampana', difficulty: 'normal', beats: {} } as const;

const almacenes = [{ point: 'Pasaje Juramento' }, { point: 'Parque a la Bandera' }, { point: 'Plaza 25 de Mayo' }];
const ollaAt = { u: 0.66, v: 0.66 };
const supers = [{ point: 'Plaza Vélez Sarsfield' }, { point: 'Plaza España' }, { u: 0.3, v: 0.3 }];

export const hiperinflacion: ChapterDef[] = [
  {
    id: 'hip1',
    number: 1,
    title: 'La olla',
    teaser: 'Tres almacenes, una olla y un precio que sube mientras los sueldos miran.',
    factionId: 'zurdos',
    mapId: 'monumentoBandera',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá a la cuadra, juntá los ingredientes en los 3 almacenes, llevalos a la olla y aguantá hasta que esté el guiso.',
      cast: 'Tu columna: Rulito y 8 compañeros. Enfrente: la Seguridad Privada de los súper.',
      briefing: [
        { ...rulo, text: 'Antes de las cacerolas hubo ollas. 1989, Rosario. Yo era Rulito, tenía un bombo nuevo y cero australes. Los grandes, en cambio, tenían dólares.' },
        { ...tiaPocha, text: 'Nene, el pan sale una cosa a la mañana y otra a la tarde. El sueldo, en cambio, sale lo mismo todo el mes. Traeme lo que haya.' },
        { ...rulito, text: 'Cada vez que sube el cartel, los de seguridad se ponen más bravos. Si pasa la raya roja, no alcanza para nada.' },
      ],
      victory: [
        { ...tiaPocha, text: '¡Guiso para todo el barrio! Esto es la economía de verdad: lo que hay, se reparte. El que quiera repetir, a la fila.' },
        { ...rulito, text: 'La olla no baja los precios, pero llena la panza. Mañana vamos por los súper, que esconden la mercadería para remarcarla.' },
      ],
      defeat: [{ ...tiaPocha, text: 'Se nos fueron los precios a las nubes, y los formadores de precios a Punta del Este. Probá de nuevo, sin dar vueltas.' }],
      script: {
        level: 1,
        prices: { item: 'Kilo de pan', start: 1200, rise: 1.3, every: 40, limit: 12000, freezeOnCollect: 12 },
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.7, v: 0.6 } },
        ],
        player: [
          rulitos({ u: 0.86, v: 0.86 }),
          { at: { u: 0.82, v: 0.88 }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 3 }] },
        ],
        enemy: [
          { at: { point: 'Pasaje Juramento' }, troops: [{ kind: 'melee', count: 2 }], unit: seguridad, stance: 'guard' },
          { at: { point: 'Parque a la Bandera' }, troops: [{ kind: 'melee', count: 2 }], unit: seguridad, stance: 'guard' },
          { at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'guard' },
        ],
        recruits: [
          { at: { u: 0.5, v: 0.8 }, troops: [{ kind: 'melee', count: 2 }], tag: 'vecinos', say: [{ ...rulito, text: 'Los de la cuadra se suman. Traen platos hondos: con la inflación, el plato playo es un lujo.' }] },
          { at: { u: 0.84, v: 0.5 }, troops: [{ kind: 'ranged', count: 2 }], tag: 'vecinos', say: [{ ...tiaPocha, text: 'Las chicas del centro vecinal traen ollas y gomeras. La olla es para los nuestros, la gomera para los que esconden el aceite.' }] },
        ],
        steps: [
          {
            title: 'Sumá a la cuadra',
            hint: 'Pasá por la esquina y por el centro vecinal. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'vecinos' },
            onStart: { say: [{ ...rulito, text: 'Para una olla grande hace falta gente. Busquemos a los de la cuadra antes de salir.' }] },
            waves: [
              { after: 30, event: { alert: '¡Una patrulla por la Costanera!', squads: [{ team: 'enemy', at: { point: 'Costanera' }, troops: [{ kind: 'melee', count: 2 }], unit: seguridad, stance: 'advance', to: { u: 0.7, v: 0.6 } }] } },
            ],
          },
          {
            title: 'Juntá los ingredientes',
            hint: 'Pasá por los almacenes antes de que remarquen. Faltan {n}.',
            objective: { kind: 'collect', at: almacenes },
            onStart: { say: [{ ...rulito, text: 'Pasar por cada almacén congela el cartel un ratito. ¡Rápido!' }] },
            waves: [
              { after: 40, event: { alert: '¡Seguridad cuidando la mercadería!', squads: [{ team: 'enemy', at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: analista, stance: 'advance', to: { point: 'Pasaje Juramento' } }] } },
            ],
          },
          {
            title: 'Llevalo a la olla',
            hint: 'Llevá la columna hasta la olla de la Tía Pocha.',
            objective: { kind: 'reach', at: ollaAt, radius: 2.2 },
            onDone: {
              say: [{ ...tiaPocha, text: '¡Al fuego! El que está cerca de la olla se cura solo. Lo que el mercado no da, lo da el barrio.' }],
              hazards: [{ kind: 'heal', at: ollaAt, radius: 2.6, perSecond: 0.04, tag: 'olla' }],
              squads: [{ team: 'player', ...pocha({ u: 0.7, v: 0.7 }) }],
              freezePrices: 20,
            },
          },
          {
            title: 'Cuidá la olla',
            hint: 'Que nadie se acerque mientras se cocina.',
            objective: { kind: 'hold', at: ollaAt, seconds: 70, radius: 2.6 },
            reinforce: neighborsJoin({ every: 14, max: 4, at: { u: 0.84, v: 0.84 }, to: ollaAt, alert: '¡El olor del guiso trae más vecinos!' }),
            waves: [
              { after: 8, event: { alert: '¡Vienen por la olla!', squads: [{ team: 'enemy', at: { point: 'Parque a la Bandera' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: ollaAt }] } },
              { after: 18, event: { alert: '¡Un analista mira la olla!', squads: [{ team: 'enemy', at: { point: 'Pasaje Juramento' }, troops: [{ kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: ollaAt }] } },
              {
                after: 42,
                event: {
                  alert: '¡Seguridad por el Parque!',
                  say: [{ ...rulito, text: 'Vienen a cuidar que el guiso no baje la inflación. Para ellos, comer es una distorsión del mercado.' }],
                  squads: [{ team: 'enemy', at: { point: 'Parque a la Bandera' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to: ollaAt }],
                },
              },
              {
                after: 30,
                event: {
                  alert: '¡Más seguridad desde la plaza!',
                  say: [{ ...tiaPocha, text: 'Que vengan, que el cucharón también sirve para esto. Cuidan el depósito como si fuera de ellos. Y no es ni de ellos.' }],
                  squads: [{ team: 'enemy', at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: ollaAt }],
                },
              },
              { after: 55, event: { alert: '¡Los dos lados a la vez!', squads: [{ team: 'enemy', at: { point: 'Pasaje Juramento' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: ollaAt }, { team: 'enemy', at: { point: 'Parque a la Bandera' }, troops: [{ kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: ollaAt }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'hip2',
    number: 2,
    title: 'Remarcadas',
    teaser: 'Tres súper en Córdoba. Mientras los tengas, el cartel va más lento.',
    factionId: 'zurdos',
    mapId: 'cordoba',
    mission: {
      ...shared,
      goal: 'Abrí la calle, tomá los 3 supermercados y aguantalos juntos 75 segundos antes de que el precio pase la raya.',
      cast: 'Tu columna: Rulito, la Tía Pocha y 12 compañeros. Enfrente: Seguridad Privada y analistas.',
      briefing: [
        { ...rulito, text: 'Córdoba. Acá los precios suben tan rápido que el cartel tiene ruedita. Los salarios vienen a pie.' },
        { ...tiaPocha, text: 'Cada súper que tengamos frena al cartel. Si tenemos los tres, no se mueve ni un austral.' },
        { ...remarcador, text: '(desde lejos) ¡Remarcando! Uno ochenta, dos cuarenta, tres mil... No es angurria, es el mercado. El mercado soy yo.' },
      ],
      victory: [
        { ...rulito, text: '¡El cartel quedó clavado! Es la primera vez en el año que algo no sube y no es el sueldo.' },
        { ...tiaPocha, text: 'Y ese de las etiquetas se fue para la City. Siempre se van para el mismo lado. Vamos a buscarlo.' },
      ],
      defeat: [{ ...rulito, text: 'Remarcaron todo, hasta la paciencia. Repartí la gente: un grupo por súper y la Tía cerca del que más aprieta.' }],
      script: {
        level: 2,
        prices: { item: 'Leche', start: 800, rise: 1.32, every: 34, limit: 9000, freezeOnCollect: 8, stores: supers, storeRadius: 2.6 },
        player: [
          rulitos({ u: 0.84, v: 0.84 }),
          pocha({ u: 0.88, v: 0.86 }),
          { at: { u: 0.86, v: 0.8 }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 3 }] },
          { at: { u: 0.8, v: 0.86 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'ranged', count: 2 }] },
        ],
        enemy: [
          { at: { point: 'Plaza Vélez Sarsfield' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'guard' },
          { at: { point: 'Plaza España' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'guard' },
          { at: { u: 0.3, v: 0.3 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'guard' },
        ],
        hazards: [
          { kind: 'heal', at: { u: 0.8, v: 0.8 }, radius: 2.2, perSecond: 0.03, tag: 'ollaBase' },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.5, v: 0.52 } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.32, v: 0.7 } },
        ],
        steps: [
          {
            title: 'Abrí la calle',
            hint: 'Sacá a la seguridad que corta la salida. Faltan {n}.',
            objective: { kind: 'defeat', count: 5 },
            onStart: { say: [{ ...tiaPocha, text: 'Primero despejemos la salida. La seguridad privada cuida al súper del hambre. Del hambre de los que lo llenaron.' }] },
            waves: [
              { after: 20, event: { alert: '¡Salen de La Cañada!', squads: [{ team: 'enemy', at: { point: 'La Cañada' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: { u: 0.72, v: 0.72 } }] } },
            ],
          },
          {
            title: 'Tomá los supermercados',
            hint: 'Pasá por cada súper para tomarlo. Faltan {n}.',
            objective: { kind: 'collect', at: supers, radius: 2.4 },
            onStart: { say: [{ ...rulito, text: 'Vos fijate el cartel: si va más lento, es porque tenemos súper. Resulta que los precios no los pone Dios.' }] },
            waves: [
              { after: 35, event: { alert: '¡Analistas por La Cañada!', squads: [{ team: 'enemy', at: { point: 'La Cañada' }, troops: [{ kind: 'ranged', count: 3 }], unit: analista, stance: 'advance', to: { point: 'Plaza Vélez Sarsfield' } }] } },
            ],
          },
          {
            title: 'Aguantá los tres',
            hint: 'Los tres súper a la vez, sin seguridad adentro. Quedan {n}.',
            objective: { kind: 'holdAll', at: supers, seconds: 75, radius: 2.6 },
            reinforce: neighborsJoin({ every: 16, max: 4, at: { u: 0.84, v: 0.84 }, to: { point: 'Plaza España' }, alert: '¡La cuadra manda refuerzos!' }),
            onStart: { say: [{ ...tiaPocha, text: 'Ahora no los suelten. Si uno se cae, el cartel arranca de nuevo.' }] },
            waves: [
              { after: 10, event: { alert: '¡Van a Plaza España!', squads: [{ team: 'enemy', at: { point: 'Paseo Sobremonte' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: { point: 'Plaza España' } }] } },
              { after: 28, event: { alert: '¡Van a Vélez Sarsfield!', squads: [{ team: 'enemy', at: { point: 'Paseo Sobremonte' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: { point: 'Plaza Vélez Sarsfield' } }] } },
              {
                after: 44,
                event: {
                  alert: '¡Un tanque de inversión!',
                  say: [{ ...remarcador, text: 'Les mando un tanque. Viene con precio sugerido y ganancia extraordinaria.' }],
                  squads: [{ team: 'enemy', at: { u: 0.12, v: 0.12 }, troops: [{ kind: 'tank', count: 1 }], stance: 'advance', to: { u: 0.3, v: 0.3 } }],
                },
              },
              { after: 60, event: { alert: '¡Última tanda por las dos plazas!', squads: [{ team: 'enemy', at: { point: 'Paseo Sobremonte' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: seguridad, stance: 'advance', to: { point: 'Plaza España' } }, { team: 'enemy', at: { point: 'Paseo Sobremonte' }, troops: [{ kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: { point: 'Plaza Vélez Sarsfield' } }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'hip3',
    number: 3,
    title: 'El Remarcador',
    teaser: 'Su camión de etiquetas está en la City. Él también.',
    factionId: 'zurdos',
    mapId: 'bancoCentral',
    mission: {
      ...shared,
      goal: 'Pará la imprenta, rompé el camión de etiquetas y ganale al Remarcador antes de que el precio pase la raya.',
      cast: 'Tu columna: Rulito, la Tía Pocha y 14 compañeros. Enfrente: El Remarcador y su custodia.',
      briefing: [
        { ...rulito, text: 'La City porteña. Acá unos señores que nunca amasaron un pan deciden cuánto vale en Rosario, en Córdoba y en la luna.' },
        { ...remarcador, text: '¡Bienvenidos! Pasen, pasen. La entrada costaba 500 cuando llegaron; ahora sale 900. Es la ley de la oferta y de mi demanda.' },
        { ...tiaPocha, text: 'Primero el camión de las etiquetas, que sin etiquetas no remarca. Después, a él. Yo los curo atrás.' },
      ],
      victory: [
        { ...remarcador, text: 'Me quedé sin etiquetas... ¿Alguien tiene una birome? ¿No? Bueno, me voy. Con la ganancia, eso sí: esa no se remarca para abajo.' },
        { ...rulo, text: 'Los precios no bajaron, eh. Pero esa noche aprendí que la inflación no es mala suerte: alguien la cobra. Doce años después lo iba a necesitar.' },
      ],
      defeat: [{ ...tiaPocha, text: 'Nos remarcó hasta los cordones de las zapatillas. Cuidá a los tuyos de la pistola: separalos un poco cuando dispara.' }],
      script: {
        level: 3,
        prices: { item: 'Docena de huevos', start: 1500, rise: 1.3, every: 38, limit: 18000 },
        player: [
          rulitos({ u: 0.84, v: 0.84 }),
          pocha({ u: 0.9, v: 0.88 }),
          { at: { u: 0.86, v: 0.78 }, troops: [{ kind: 'melee', count: 6 }, { kind: 'ranged', count: 4 }] },
          { at: { u: 0.78, v: 0.86 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'rangedAlt', count: 1 }, { kind: 'tank', count: 1 }] },
        ],
        enemy: [
          { at: { u: 0.36, v: 0.4 }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'guard', tag: 'custodia' },
          { at: { u: 0.4, v: 0.36 }, troops: [{ kind: 'ranged', count: 3 }], unit: analista, stance: 'guard' },
          { at: { u: 0.3, v: 0.3 }, troops: [{ kind: 'ranged', count: 1 }], unit: remarcadorUnit, gear: 'labeler', stance: 'hold', tag: 'remarcador' },
        ],
        structures: [
          { team: 'enemy', at: { u: 0.62, v: 0.6 }, name: 'Imprenta de precios', hp: 380, tag: 'imprenta', art: { prop: 'etiquetas' } },
          { team: 'enemy', at: { u: 0.42, v: 0.42 }, name: 'Camión de etiquetas', hp: 520, tag: 'camion', art: { prop: 'etiquetas' } },
        ],
        hazards: [
          { kind: 'heal', at: { u: 0.82, v: 0.82 }, radius: 2.4, perSecond: 0.035, tag: 'olla' },
          { kind: 'cure', cure: 'hospital', at: { u: 0.62, v: 0.78 } },
          { kind: 'cure', cure: 'choripan', at: { u: 0.45, v: 0.52 } },
        ],
        steps: [
          {
            title: 'Pará la imprenta',
            hint: 'Las etiquetas nuevas salen de una imprenta en plena city. Rompela.',
            objective: { kind: 'destroy', tag: 'imprenta' },
            onStart: { say: [{ ...rulito, text: 'Si no hay etiquetas nuevas, el camión sale vacío. Empecemos por la imprenta.' }] },
            waves: [
              { after: 25, event: { alert: '¡Custodia de la imprenta!', squads: [{ team: 'enemy', at: { point: 'San Martín' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: seguridad, stance: 'advance', to: { point: 'Casa de Moneda' } }] } },
            ],
            onDone: { say: [{ ...remarcador, text: '¿Quién rompió la imprenta? Bueno, remarco a mano. Tengo buena letra y nada de vergüenza.' }], freezePrices: 10 },
          },
          {
            title: 'Aguantá la City',
            hint: 'Vienen a rescatar las máquinas. Bancá la esquina de la imprenta. Quedan {n}.',
            objective: { kind: 'hold', at: { u: 0.62, v: 0.6 }, seconds: 40, radius: 3 },
            reinforce: neighborsJoin({ every: 18, max: 2, at: { u: 0.84, v: 0.84 }, to: { u: 0.62, v: 0.6 }, alert: '¡Bajan los de la cuadra!' }),
            onStart: { say: [{ ...tiaPocha, text: 'Quieren llevarse los rodillos. Acá no se mueve nada hasta que se enfríe la tinta.' }] },
            waves: [
              { after: 5, event: { alert: '¡Vienen por San Martín!', squads: [{ team: 'enemy', at: { point: 'San Martín' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: { u: 0.62, v: 0.6 } }] } },
              { after: 18, event: { alert: '¡Vienen por Reconquista!', squads: [{ team: 'enemy', at: { point: 'Reconquista' }, troops: [{ kind: 'ranged', count: 3 }], unit: analista, stance: 'advance', to: { u: 0.62, v: 0.6 } }] } },
              { after: 30, event: { alert: '¡Por las dos esquinas!', squads: [
                { team: 'enemy', at: { point: 'San Martín' }, troops: [{ kind: 'melee', count: 2 }], unit: seguridad, stance: 'advance', to: { u: 0.62, v: 0.6 } },
                { team: 'enemy', at: { point: 'Reconquista' }, troops: [{ kind: 'melee', count: 2 }], unit: seguridad, stance: 'advance', to: { u: 0.62, v: 0.6 } },
              ] } },
            ],
            onDone: { say: [{ ...rulito, text: 'Se cansaron. Ahora, el camión.' }], freezePrices: 8 },
          },
          {
            title: 'Rompé el camión de etiquetas',
            hint: 'Sin etiquetas no remarca. Tiralo abajo.',
            objective: { kind: 'destroy', tag: 'camion' },
            onStart: { say: [{ ...rulito, text: 'La olla quedó en la esquina: el que está golpeado, que vuelva a tomar un plato.' }] },
            waves: [
              { after: 25, event: { alert: '¡Refuerzos por San Martín!', squads: [{ team: 'enemy', at: { point: 'San Martín' }, troops: [{ kind: 'melee', count: 3 }], unit: seguridad, stance: 'advance', to: { u: 0.42, v: 0.42 } }] } },
            ],
            onDone: {
              say: [{ ...remarcador, text: '¡Mi camión! ¿Saben cuánto sale un camión hoy? Yo tampoco, cambió mientras hablaba. Lo pago con lo que les saqué a ustedes.' }],
              freezePrices: 15,
            },
          },
          {
            title: 'Ganale al Remarcador',
            hint: 'Su pistola le cambia los números a tus tropas: separalas un poco.',
            objective: { kind: 'destroy', tag: 'remarcador' },
            reinforce: neighborsJoin({ every: 22, max: 3, at: { u: 0.84, v: 0.84 }, to: { u: 0.6, v: 0.6 }, alert: '¡Llegan los de la cuadra!', troops: [{ kind: 'melee', count: 1 }, { kind: 'ranged', count: 1 }] }),
            onStart: { say: [{ ...tiaPocha, text: 'Ahora sí, a él. Todos juntos, pero no tan juntos, que la pistola agarra a tres de una.' }] },
            waves: [
              { after: 20, event: { alert: '¡Custodia por Reconquista!', squads: [{ team: 'enemy', at: { point: 'Reconquista' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: analista, stance: 'advance', to: { u: 0.3, v: 0.3 } }] } },
              {
                after: 45,
                event: {
                  alert: '¡Más custodia desde la Basílica!',
                  say: [{ ...remarcador, text: 'Seguridad, al doble de precio. Digo, ¡al doble de rápido! Total, la seguridad también la pagan ellos en el precio del fideo.' }],
                  squads: [{ team: 'enemy', at: { point: 'Basílica' }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: seguridad, stance: 'advance', to: { u: 0.3, v: 0.3 } }],
                },
              },
              { after: 70, event: { alert: '¡Un tanque de inversión en la Basílica!', squads: [{ team: 'enemy', at: { point: 'Basílica' }, troops: [{ kind: 'tank', count: 1 }, { kind: 'ranged', count: 2 }], stance: 'advance', to: { u: 0.3, v: 0.3 } }] } },
            ],
          },
        ],
      },
    },
  },
];

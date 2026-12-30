import type { ChapterDef } from '../chapters';
import type { MissionSquad, SquadUnit } from '../missionScript';
import { comisario, donaChela, donLentisimo, rulo } from './cast';
import { neighborsJoin } from './reinforce';

/**
 * Capítulo 1 · Diciembre negro (2001). Rulo y su columna cruzan el Puente Pueyrredón, llevan a
 * las caceroleras hasta el Obelisco, toman la Plaza y llegan a la puerta de la Rosada mientras
 * Don Lentísimo se va en helicóptero. Sin producción: la columna crece sumando gente.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 260, dmg: 15, speed: 1.35, passive: 'Marca el paso con el bombo: el que más aguanta de la columna', hero: 'rulo' };
const cacerolera: SquadUnit = { name: 'Cacerolera', hp: 95, speed: 1.1, support: true, passive: 'No pelea: con la cacerola los de al lado corren y pegan con más ganas' };
const agente: SquadUnit = { name: 'Agente', passive: 'Cumple órdenes, aunque nadie sepa bien cuáles' };
const cordon: SquadUnit = { name: 'Policía de Cordón', passive: 'Escudo en alto: recibe 35% menos de daño' };
const hidrante: SquadUnit = { name: 'Camión Hidrante', hp: 720, dmg: 4, speed: 0.6, passive: 'Moja y empuja a los que tiene cerca. Pegarle de costado' };
const comisarioUnit: SquadUnit = { name: 'El Comisario', hp: 520, dmg: 14, speed: 0.9, passive: 'Da las órdenes desde atrás del cordón', hero: 'comisario' };
const chelaUnit: SquadUnit = { name: 'Doña Chela', hp: 170, speed: 1.05, support: true, passive: 'No pelea: su cacerola se escucha a tres cuadras y contagia', hero: 'donaChela' };
const montada: SquadUnit = { name: 'La Montada', hp: 240, dmg: 13, speed: 1.7, passive: 'Llega rápido y empuja; de a uno no se la para', art: 'montada' };

const rulos = (at: MissionSquad['at']): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' });

const shared = { leaderId: 'laDelegada', enemyFactionId: 'derecha', enemyLeaderId: 'elComisario', difficulty: 'normal', beats: {} } as const;

export const diciembreNegro: ChapterDef[] = [
  {
    id: 'dic1',
    number: 1,
    title: 'El puente',
    teaser: 'Siete con un bombo y la heladera vacía. Del otro lado del Riachuelo, la Capital y los bancos.',
    factionId: 'zurdos',
    mapId: 'puentePueyrredon',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá las 4 columnas del barrio, aguantá en la cabecera y rompé el cordón del puente.',
      cast: 'Tu columna: Rulo y 6 compañeros. Enfrente: patrullas en el barrio y El Comisario con su cordón en el puente.',
      briefing: [
        { ...rulo, text: 'Diciembre de 2001. Los bancos tienen la plata de todos, el barrio no tiene ni para el boleto y el bombo está más afinado que la economía.' },
        { ...donLentisimo, text: 'Queridos compatriotas... (pausa)... los ahorros están a salvo... en el banco... que no les va a devolver nada... ¿ya estamos al aire?' },
        { ...rulo, text: 'Somos siete. Juntemos a las columnas y crucemos el puente. Si alguno cae, el hospital público nos lo devuelve: lo único que no cerraron.' },
      ],
      victory: [
        { ...rulo, text: '¡Cruzamos! Del otro lado nos esperan la 9 de Julio y un montón de vecinos con hambre. De cacerola y de la otra.' },
        { ...donLentisimo, text: 'Me informan... que hay pobres... cruzando un puente. Que alguien les explique... que la crisis... es de los otros.' },
      ],
      defeat: [{ ...rulo, text: 'Nos desparramaron, pero el barrio no se rinde: rendirse es para los que tienen ahorros en dólares. Juntá a todos y pasá por el hospital.' }],
      script: {
        level: 1,
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { point: 'Hospital' } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.5, v: 0.74 } },
          { kind: 'cure', cure: 'choripan', at: { point: 'Parrilla' } },
        ],
        player: [
          rulos({ point: 'Barrio' }),
          { at: { u: 0.82, v: 0.9 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }] },
        ],
        enemy: [
          { at: { u: 0.47, v: 0.46 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: cordon, stance: 'hold', tag: 'cordon' },
          { at: { u: 0.43, v: 0.43 }, troops: [{ kind: 'melee', count: 1 }], unit: comisarioUnit, stance: 'hold', tag: 'cordon' },
          { at: { point: 'Estación' }, troops: [{ kind: 'melee', count: 2 }], unit: agente, stance: 'patrol', to: { point: 'Club' } },
          { at: { u: 0.3, v: 0.86 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
          { at: { point: 'Avenida' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
        ],
        structures: [
          { team: 'enemy', at: { u: 0.4605, v: 0.5132 }, name: 'Valla del cordón', hp: 260, tag: 'cordon' },
          { team: 'enemy', at: { u: 0.4868, v: 0.4868 }, name: 'Valla del cordón', hp: 260, tag: 'cordon' },
          { team: 'enemy', at: { u: 0.5132, v: 0.4605 }, name: 'Valla del cordón', hp: 260, tag: 'cordon' },
        ],
        recruits: [
          { at: { point: 'Galpones' }, troops: [{ kind: 'melee', count: 2 }], tag: 'columna', say: [{ ...rulo, text: '¡Los de los galpones! Los echaron con la fábrica cerrada y el patrón en Miami. Traigan el termo, que esto va para largo.' }] },
          { at: { point: 'Estación' }, troops: [{ kind: 'melee', count: 1 }, { kind: 'ranged', count: 1 }], tag: 'columna', say: [{ ...rulo, text: 'Los de la estación se suman. Llegaron tarde porque el tren también: lo privatizaron y ahora anda cuando quiere.' }] },
          { at: { point: 'Mercado' }, troops: [{ kind: 'meleeAlt', count: 2 }], tag: 'columna', say: [{ ...rulo, text: '¡Los pibes del mercado! Rápidos como un vuelto que no te dan. Cobran en patacones, pero pegan en pesos.' }] },
          { at: { point: 'Club' }, troops: [{ kind: 'ranged', count: 2 }], tag: 'columna', say: [{ ...rulo, text: '¡El club de barrio! Vienen con la camiseta puesta y las hondas de la colonia de vacaciones.' }] },
        ],
        steps: [
          {
            title: 'Juntá las columnas',
            hint: 'Recorré el barrio y pasá cerca de cada columna para sumarla. Faltan {n}.',
            objective: { kind: 'recruit', count: 4, tag: 'columna' },
            onStart: { say: [{ ...rulo, text: 'Primero la gente. Hay columnas en los galpones, en la estación, en el mercado y en el club. Ojo con las patrullas.' }] },
            waves: [
              {
                after: 70,
                event: {
                  alert: '¡Patrulla en el barrio!',
                  say: [{ ...comisario, text: 'Hay pobres en Avellaneda. Sí, siempre hubo. Pero ahora se mueven. Manden un patrullero, uno que arranque.' }],
                  squads: [{ team: 'enemy', at: { point: 'Cabecera' }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { point: 'Hospital' } }],
                },
              },
            ],
            onDone: { say: [{ ...rulo, text: '¡Ahora sí somos un montón! Solos somos desocupados; juntos somos un problema para el Fondo. Hospital y al puente.' }] },
          },
          {
            title: 'Llegá al puente',
            hint: 'Llevá la columna hasta la cabecera del puente.',
            objective: { kind: 'reach', at: { point: 'Cabecera' }, radius: 2.8 },
            onDone: { say: [{ ...comisario, text: 'Señores, esto es un cordón. Por acá no pasa nadie. Salvo los camiones de caudales, que tienen prioridad.' }] },
          },
          {
            title: 'Aguantá en la cabecera',
            hint: 'Quedate en la cabecera mientras llega más gente. Faltan {n} s.',
            objective: { kind: 'hold', at: { point: 'Cabecera' }, seconds: 40, radius: 3.2 },
            reinforce: neighborsJoin({ every: 12, max: 3, at: { point: 'Hospital' }, to: { point: 'Cabecera' }, alert: '¡Bajan vecinos a dar una mano!' }),
            onStart: { say: [{ ...rulo, text: 'Esperemos a los que vienen de atrás. Si nos movemos ahora, nos cortan en dos.' }] },
            waves: [
              {
                after: 6,
                event: {
                  alert: '¡Avanza el cordón!',
                  say: [{ ...comisario, text: 'Un pasito adelante. Despacio. Que se note que cuidamos la propiedad. La de ellos, no la de ustedes.' }],
                  squads: [{ team: 'enemy', at: { u: 0.4, v: 0.4 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'melee', count: 1 }], unit: agente, stance: 'advance', to: { point: 'Cabecera' } }],
                },
              },
              {
                after: 26,
                event: {
                  alert: '¡Vienen por el costado!',
                  squads: [{ team: 'enemy', at: { point: 'Estación' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'advance', to: { point: 'Cabecera' } }],
                },
              },
              {
                after: 16,
                event: {
                  alert: '¡Una patrulla suelta!',
                  squads: [{ team: 'enemy', at: { u: 0.4, v: 0.4 }, troops: [{ kind: 'melee', count: 2 }], unit: agente, stance: 'advance', to: { point: 'Cabecera' } }],
                },
              },
              {
                after: 34,
                event: {
                  alert: '¡El cordón empuja otra vez!',
                  say: [{ ...comisario, text: 'Otro pasito. Si no retroceden, es porque no entienden. Si entienden, es porque son subversivos.' }],
                  squads: [{ team: 'enemy', at: { u: 0.4, v: 0.4 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'ranged', count: 1 }], unit: cordon, stance: 'advance', to: { point: 'Cabecera' } }],
                },
              },
            ],
            onDone: {
              say: [{ ...rulo, text: '¡Llegaron los de atrás! Ahora sí, al cordón.' }],
              squads: [{ team: 'player', at: { point: 'Hospital' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }] }],
            },
          },
          {
            title: 'Rompé el cordón',
            hint: 'Tirá las vallas y pasá al cordón y a El Comisario. Quedan {n}.',
            objective: { kind: 'destroy', tag: 'cordon' },
            waves: [
              {
                after: 25,
                event: {
                  alert: '¡Refuerzos del otro lado!',
                  say: [{ ...comisario, text: 'Manden a dos más. No, a tres. Bueno, a los que no estén custodiando un banco, o sea, a ninguno.' }],
                  squads: [{ team: 'enemy', at: { point: 'Avenida' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'advance', to: { point: 'Cabecera' } }],
                },
              },
            ],
            onDone: { say: [{ ...rulo, text: '¡Se abrió el puente! Que suene el bombo, que se vayan todos y que no vuelva ninguno.' }] },
          },
          {
            title: 'Cruzá a la Capital',
            hint: 'Subí por la avenida hasta el cartel de la Capital.',
            objective: { kind: 'reach', at: { point: 'Capital' }, radius: 2.5 },
            onStart: {
              alert: '¡La Montada en la avenida!',
              say: [{ ...rulo, text: 'Del otro lado está la Montada. Pegados, que de a uno nos llevan puestos. Hay una parrilla en la avenida, si hace falta.' }],
              squads: [{ team: 'enemy', at: { point: 'Capital' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: montada, stance: 'advance', to: { point: 'Avenida' } }],
            },
          },
        ],
      },
    },
  },
  {
    id: 'dic2',
    number: 2,
    title: 'La 9 de Julio',
    teaser: 'Las caceroleras marchan al Obelisco. Hay gases, hidrante y colectivos cruzados.',
    factionId: 'zurdos',
    mapId: 'nueveDeJulio',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá a los vecinos, pará al hidrante, llevá a las caceroleras al Obelisco y aguantá ahí.',
      cast: 'Tu columna: Rulo, 8 compañeros y 6 caceroleras. Enfrente: gases, el hidrante y la Policía.',
      briefing: [
        { ...rulo, text: 'La 9 de Julio, la avenida más ancha del mundo. Igual de ancha que la grieta entre el que tiene y el que no.' },
        { ...donaChela, text: 'Nosotras ponemos la cacerola, ustedes ponen el cuerpo. La cacerola está vacía, por eso suena tan fuerte.' },
        { ...rulo, text: 'Las caceroleras no pelean, pero al lado de ellas corremos más y pegamos con ganas. Cuidalas: el gas frena y el hidrante empuja.' },
        { ...donLentisimo, text: 'Ante el ruido de cacerolas... he decidido... decretar el estado de sitio... que es como un corralito... pero para la gente.' },
      ],
      victory: [
        { ...donaChela, text: '¡Llegamos al Obelisco! Lo único en este país que sigue para arriba.' },
        { ...rulo, text: 'Mañana, la Plaza de Mayo. Hoy, un mate cocido y a dormir con el ruido de fondo. Del Fondo, no: de las cacerolas.' },
      ],
      defeat: [{ ...donaChela, text: 'Nos mojaron hasta los ruleros. El agua la tienen, lo que no tienen es vergüenza. Volvamos por detrás de los colectivos.' }],
      script: {
        level: 2,
        player: [
          rulos({ u: 0.82, v: 0.82 }),
          { at: { u: 0.86, v: 0.78 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }, { kind: 'meleeAlt', count: 2 }] },
          { at: { u: 0.88, v: 0.88 }, troops: [{ kind: 'ranged', count: 6 }], unit: cacerolera, tag: 'caceroleras' },
          { at: { u: 0.9, v: 0.84 }, troops: [{ kind: 'ranged', count: 1 }], unit: chelaUnit, tag: 'caceroleras' },
        ],
        enemy: [
          { at: { u: 0.54, v: 0.58 }, troops: [{ kind: 'tankAlt', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'guard', tag: 'hidrante' },
          { at: { u: 0.64, v: 0.56 }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'guard' },
          { at: { u: 0.5, v: 0.68 }, troops: [{ kind: 'melee', count: 2 }], unit: agente, stance: 'guard' },
        ],
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.74, v: 0.7 } },
          { kind: 'cure', cure: 'choripan', at: { u: 0.46, v: 0.4 } },
          { kind: 'gas', at: { u: 0.72, v: 0.72 }, radius: 1.8, on: 4, off: 3, tag: 'gas' },
          { kind: 'gas', at: { u: 0.62, v: 0.68 }, radius: 1.6, on: 3.5, off: 3.5, tag: 'gas' },
          { kind: 'cover', at: { u: 0.68, v: 0.76 } },
          { kind: 'cover', at: { u: 0.76, v: 0.64 } },
          { kind: 'cover', at: { u: 0.58, v: 0.74 } },
        ],
        recruits: [
          { at: { point: 'Corrientes' }, troops: [{ kind: 'melee', count: 2 }], tag: 'vecinos', say: [{ ...rulo, text: 'Los de Corrientes se suman. Clase media con el sueldo atrapado en el banco: descubrieron que también son pueblo.' }] },
          { at: { point: 'Retiro' }, troops: [{ kind: 'ranged', count: 2 }], tag: 'vecinos', say: [{ ...rulo, text: '¡Llegaron los de Retiro! Con hondas y con hambre. Lo segundo no lo eligieron.' }] },
        ],
        steps: [
          {
            title: 'Sumá a los vecinos',
            hint: 'Pasá por Corrientes y por Retiro: los vecinos esperan. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'vecinos' },
            onStart: { say: [{ ...donaChela, text: 'Antes de ir al Obelisco, busquemos a los de Corrientes y a los de Retiro. Somos pocas para tanta avenida.' }] },
            waves: [
              {
                after: 40,
                event: {
                  alert: '¡Patrulla en la avenida!',
                  squads: [{ team: 'enemy', at: { point: 'Teatro Colón' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { point: 'Constitución' } }],
                },
              },
            ],
            onDone: { say: [{ ...rulo, text: 'Con los vecinos somos una marea. Primero hay que sacar del medio al hidrante.' }] },
          },
          {
            title: 'Pará al hidrante',
            hint: 'Pegale de costado, que de frente moja y empuja.',
            objective: { kind: 'destroy', tag: 'hidrante' },
            waves: [
              {
                after: 18,
                event: {
                  alert: '¡Lo cuidan desde Retiro!',
                  squads: [{ team: 'enemy', at: { point: 'Retiro' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'advance', to: { u: 0.6, v: 0.62 } }],
                },
              },
            ],
            onDone: { say: [{ ...donaChela, text: '¡Se quedó sin agua! Como el país, que se quedó sin nada después de pagarle al Fondo. Al Obelisco.' }] },
          },
          {
            title: 'Escoltá a las caceroleras',
            hint: 'Que lleguen al Obelisco. Faltan {n}.',
            objective: { kind: 'escort', tag: 'caceroleras', at: { objective: true }, radius: 2.5, share: 0.5 },
            onStart: { say: [{ ...donaChela, text: '¡A la carga, chicas! Cucharón en alto y paso de procesión.' }] },
            waves: [
              {
                after: 15,
                event: {
                  alert: '¡Avanzan desde Retiro!',
                  squads: [{ team: 'enemy', at: { point: 'Retiro' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'advance', to: { objective: true } }],
                },
              },
              {
                after: 38,
                event: {
                  alert: '¡Más policía por Corrientes!',
                  say: [{ ...comisario, text: 'Atención: despejen la avenida. Los bancos de la cuadra piden silencio para contar.' }],
                  squads: [{ team: 'enemy', at: { point: 'Teatro Colón' }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { objective: true } }],
                },
              },
              { after: 60, event: { clear: ['gas'], say: [{ ...rulo, text: 'Se fue el humo. ¡Ahora o nunca!' }] } },
            ],
            onDone: { say: [{ ...donaChela, text: '¡Llegamos! Ahora que no nos saquen del Obelisco.' }] },
          },
          {
            title: 'Aguantá en el Obelisco',
            hint: 'Quedate al pie del Obelisco. Faltan {n} s.',
            objective: { kind: 'hold', at: { objective: true }, seconds: 50, radius: 3 },
            reinforce: neighborsJoin({ every: 14, max: 3, at: { u: 0.86, v: 0.78 }, to: { objective: true }, alert: '¡Llegan más vecinos al Obelisco!' }),
            waves: [
              {
                after: 8,
                event: {
                  alert: '¡Vienen de los dos lados!',
                  squads: [
                    { team: 'enemy', at: { point: 'Retiro' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { objective: true } },
                    { team: 'enemy', at: { point: 'Corrientes' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'advance', to: { objective: true } },
                  ],
                },
              },
              {
                after: 30,
                event: {
                  alert: '¡La Montada por el Colón!',
                  say: [{ ...comisario, text: 'Que salga la Montada. Los caballos comen mejor que la mitad del país, que se ganen el pasto.' }],
                  squads: [{ team: 'enemy', at: { point: 'Teatro Colón' }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: montada, stance: 'advance', to: { objective: true } }],
                },
              },
              {
                after: 20,
                event: {
                  alert: '¡Agentes por Corrientes!',
                  squads: [{ team: 'enemy', at: { point: 'Corrientes' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { objective: true } }],
                },
              },
              {
                after: 40,
                event: {
                  alert: '¡Último empujón desde Retiro!',
                  squads: [{ team: 'enemy', at: { point: 'Retiro' }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'ranged', count: 1 }], unit: cordon, stance: 'advance', to: { objective: true } }],
                },
              },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'dic3',
    number: 3,
    title: 'La Plaza',
    teaser: 'Pirámide, Catedral y Cabildo. Hay que tenerlos los tres a la vez.',
    factionId: 'zurdos',
    mapId: 'plazaDeMayo',
    mission: {
      ...shared,
      goal: 'Sumá a los vecinos, despejá la Plaza y aguantá la Pirámide, la Catedral y el Cabildo juntos 90 segundos.',
      cast: 'Tu columna: Rulo, 12 compañeros y 3 caceroleras. Enfrente: oleadas de la Policía y, al final, la Montada.',
      briefing: [
        { ...rulo, text: 'La Plaza de Mayo. Acá está medio país. La otra mitad lo mira por la tele, que todavía no les embargaron.' },
        { ...donLentisimo, text: 'Desde el balcón veo... muchísima gente... ¿es un acto mío? Ah. No. Son los que pagan el ajuste.' },
        { ...rulo, text: 'Tomamos los tres lugares y los aguantamos juntos. Si uno queda vacío, el reloj se enfría. La Barricada ayuda.' },
      ],
      victory: [
        { ...rulo, text: 'La Plaza es del pueblo, como siempre debió ser. Desde acá la Rosada se ve tan cerca que da miedo. A ellos.' },
        { ...donLentisimo, text: 'Que alguien... prepare... el plan B. El que tiene hélices. El plan A era que pague el pueblo, y ya lo usamos.' },
      ],
      defeat: [{ ...rulo, text: 'Nos sacaron de la Plaza. Repartí mejor la gente: un grupo por lugar y la Barricada donde más aprieta.' }],
      script: {
        level: 2,
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { u: 0.84, v: 0.7 } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.45, v: 0.75 } },
        ],
        player: [
          rulos({ u: 0.86, v: 0.86 }),
          { at: { u: 0.9, v: 0.82 }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 3 }] },
          { at: { u: 0.82, v: 0.9 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'ranged', count: 2 }] },
          { at: { u: 0.9, v: 0.9 }, troops: [{ kind: 'ranged', count: 3 }], unit: cacerolera, tag: 'caceroleras' },
        ],
        enemy: [
          { at: { u: 0.6, v: 0.6 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
          { at: { u: 0.3, v: 0.55 }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: cordon, stance: 'guard' },
          { at: { u: 0.56, v: 0.7 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
        ],
        recruits: [
          { at: { u: 0.5, v: 0.86 }, troops: [{ kind: 'melee', count: 2 }], tag: 'vecinos', say: [{ ...donaChela, text: 'Los del edificio de la esquina bajaron en pantuflas. Ayer decían que los piqueteros eran vagos. Hoy les tocaron el plazo fijo.' }] },
          { at: { u: 0.86, v: 0.5 }, troops: [{ kind: 'meleeAlt', count: 2 }], tag: 'vecinos', say: [{ ...rulo, text: '¡Los estudiantes de la pública! Dejaron el parcial para marzo. La universidad gratuita también se defiende en la calle.' }] },
        ],
        steps: [
          {
            title: 'Sumá a los vecinos',
            hint: 'Hay vecinos en la esquina y estudiantes en la diagonal. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'vecinos' },
            onStart: { say: [{ ...rulo, text: 'Antes de entrar, juntemos gente. Para tres lugares no alcanza con los que somos.' }] },
            waves: [
              {
                after: 35,
                event: { alert: '¡Patrulla por la diagonal!', squads: [{ team: 'enemy', at: { u: 0.35, v: 0.35 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { u: 0.8, v: 0.8 } }] },
              },
            ],
          },
          {
            title: 'Entrá a la Plaza',
            hint: 'Llevá la columna hasta la Pirámide.',
            objective: { kind: 'reach', at: { u: 0.6, v: 0.6 }, radius: 2.5 },
            onDone: { say: [{ ...comisario, text: 'Atención: se va a despejar la Plaza. Despéjense solos, así no hacemos fuerza. La fuerza la guardamos para los pobres.' }] },
          },
          {
            title: 'Despejá la Plaza',
            hint: 'Sacá a los que cuidan la Catedral y el Cabildo. Quedan {n}.',
            objective: { kind: 'defeat', count: 6 },
            onStart: { say: [{ ...rulo, text: 'Hay policía en la Catedral y en el Cabildo. Cuidan las piedras, que valen más que nosotros. Sin despejar, no se toma nada.' }] },
          },
          {
            title: 'Tomá los tres lugares',
            hint: 'Pirámide, Catedral y Cabildo a la vez, sin policías adentro. Quedan {n}.',
            objective: { kind: 'holdAll', at: [{ u: 0.6, v: 0.6 }, { u: 0.3, v: 0.55 }, { u: 0.62, v: 0.88 }], seconds: 80 },
            reinforce: neighborsJoin({ every: 18, max: 4, at: { u: 0.86, v: 0.86 }, to: { u: 0.6, v: 0.6 }, alert: '¡Bajan más vecinos a la Plaza!' }),
            onStart: { say: [{ ...rulo, text: 'Un grupo por lugar. Si aprietan uno, mandá ayuda, pero no lo dejes vacío.' }] },
            waves: [
              {
                after: 12,
                event: { alert: '¡Vienen a la Catedral!', squads: [{ team: 'enemy', at: { u: 0.15, v: 0.3 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: cordon, stance: 'advance', to: { u: 0.3, v: 0.55 } }] },
              },
              {
                after: 32,
                event: {
                  alert: '¡El hidrante va a la Pirámide!',
                  squads: [{ team: 'enemy', at: { u: 0.35, v: 0.35 }, troops: [{ kind: 'tankAlt', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'advance', to: { u: 0.6, v: 0.6 } }],
                  hazards: [{ kind: 'gas', at: { u: 0.52, v: 0.66 }, radius: 1.5, on: 4, off: 4, tag: 'gasPlaza' }],
                },
              },
              {
                after: 52,
                event: { alert: '¡Vienen al Cabildo!', squads: [{ team: 'enemy', at: { u: 0.95, v: 0.6 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'meleeAlt', count: 2 }], unit: agente, stance: 'advance', to: { u: 0.62, v: 0.88 } }] },
              },
              {
                after: 70,
                event: {
                  alert: '¡Viene la Montada!',
                  say: [{ ...rulo, text: '¡La Montada! Todos juntos, que los caballos no muerden. Creo.' }],
                  squads: [{ team: 'enemy', at: { u: 0.3, v: 0.2 }, troops: [{ kind: 'meleeAlt', count: 4 }], unit: montada, stance: 'advance', to: { u: 0.6, v: 0.6 } }],
                },
              },
            ],
            onDone: { clear: ['gasPlaza'] },
          },
        ],
      },
    },
  },
  {
    id: 'dic4',
    number: 4,
    title: 'La Rosada',
    teaser: 'Vallas, cordón y la puerta. Don Lentísimo busca las llaves del helicóptero.',
    factionId: 'zurdos',
    mapId: 'plazaDeMayo',
    mission: {
      ...shared,
      goal: 'Pará al hidrante, rompé las vallas y el último cordón, y llegá a la puerta de la Rosada.',
      cast: 'Tu columna: Rulo, 14 compañeros, el camión y 4 caceroleras. Enfrente: el vallado y el último cordón.',
      briefing: [
        { ...rulo, text: 'Es ahora. Vallas, cordón y la puerta de la Rosada. Que suene el bombo como nunca.' },
        { ...donLentisimo, text: 'Estoy evaluando... la situación... con la serenidad que me caracteriza... ¿Alguien vio las llaves del helicóptero? Y los dólares, ¿ya salieron?' },
        { ...donaChela, text: 'Rulo, traje la cacerola grande. La de los ñoquis del 29. Hoy no hay ñoquis, pero el ruido es gratis.' },
      ],
      victory: [
        { ...rulo, text: 'Esa noche nadie durmió. Las cacerolas sonaron hasta que salió el sol. Ese día aprendimos quién manda cuando el pueblo se junta.' },
        { ...donaChela, text: 'Diciembre negro, final feliz. Bueno, feliz por un rato: los bancos ya estaban pensando el próximo corralito.' },
      ],
      defeat: [{ ...rulo, text: 'La puerta sigue cerrada. Respirá, juntá a la gente y probá por el costado de las vallas.' }],
      script: {
        level: 3,
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.66, v: 0.8 } },
          { kind: 'cure', cure: 'choripan', at: { u: 0.52, v: 0.62 } },
        ],
        player: [
          rulos({ u: 0.84, v: 0.84 }),
          { at: { u: 0.88, v: 0.76 }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 3 }] },
          { at: { u: 0.76, v: 0.88 }, troops: [{ kind: 'meleeAlt', count: 3 }, { kind: 'ranged', count: 3 }] },
          { at: { u: 0.88, v: 0.88 }, troops: [{ kind: 'tank', count: 1 }] },
          { at: { u: 0.92, v: 0.84 }, troops: [{ kind: 'ranged', count: 4 }], unit: cacerolera, tag: 'caceroleras' },
        ],
        enemy: [
          { at: { u: 0.47, v: 0.52 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: cordon, stance: 'hold', tag: 'ultimoCordon' },
          { at: { u: 0.52, v: 0.47 }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'melee', count: 1 }], unit: cordon, stance: 'hold', tag: 'ultimoCordon' },
          { at: { u: 0.46, v: 0.46 }, troops: [{ kind: 'melee', count: 1 }], unit: comisarioUnit, stance: 'hold', tag: 'ultimoCordon' },
          { at: { u: 0.34, v: 0.52 }, troops: [{ kind: 'tankAlt', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'guard', tag: 'hidrante' },
          { at: { u: 0.58, v: 0.3 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'guard' },
        ],
        structures: [
          { team: 'enemy', at: { u: 0.5, v: 0.58 }, name: 'Valla de la Rosada', hp: 280, tag: 'vallas' },
          { team: 'enemy', at: { u: 0.54, v: 0.56 }, name: 'Valla de la Rosada', hp: 280, tag: 'vallas' },
          { team: 'enemy', at: { u: 0.56, v: 0.54 }, name: 'Valla de la Rosada', hp: 280, tag: 'vallas' },
          { team: 'enemy', at: { u: 0.58, v: 0.5 }, name: 'Valla de la Rosada', hp: 280, tag: 'vallas' },
        ],
        steps: [
          {
            title: 'Pará al hidrante',
            hint: 'El hidrante cuida el vallado. Pegale de costado.',
            objective: { kind: 'destroy', tag: 'hidrante' },
            onStart: { say: [{ ...rulo, text: 'Primero el hidrante, que si no nos manda de vuelta a Avellaneda nadando. En el barrio no hay agua, pero para esto siempre hay.' }] },
            waves: [
              { after: 25, event: { alert: '¡Salen del Cabildo!', squads: [{ team: 'enemy', at: { u: 0.62, v: 0.88 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { u: 0.7, v: 0.7 } }] } },
            ],
            onDone: { say: [{ ...donaChela, text: '¡Seco! Ahora las vallas, que la cacerola grande ya está caliente.' }] },
          },
          {
            title: 'Rompé las vallas',
            hint: 'Tirá abajo el vallado. Quedan {n}.',
            objective: { kind: 'destroy', tag: 'vallas' },
            reinforce: neighborsJoin({ every: 25, max: 2, at: { u: 0.88, v: 0.88 }, to: { u: 0.62, v: 0.62 }, alert: '¡Los de Avenida de Mayo se suman!' }),
            onStart: { say: [{ ...rulo, text: 'El camión rompe vallas como si fueran de cartón. Bueno, son de cartón.' }] },
            waves: [
              { after: 20, event: { alert: '¡Refuerzos por la Catedral!', squads: [{ team: 'enemy', at: { u: 0.12, v: 0.45 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: cordon, stance: 'advance', to: { u: 0.6, v: 0.6 } }] } },
              { after: 42, event: { alert: '¡Refuerzos por el Banco!', squads: [{ team: 'enemy', at: { u: 0.45, v: 0.12 }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { u: 0.6, v: 0.6 } }] } },
            ],
            onDone: { say: [{ ...rulo, text: '¡Cayó el vallado! Ahora van a querer cerrarlo de nuevo.' }] },
          },
          {
            title: 'Bancá la brecha',
            hint: 'Plantate donde estaban las vallas y no dejes que las repongan. Quedan {n}.',
            objective: { kind: 'hold', at: { u: 0.6, v: 0.6 }, seconds: 45, radius: 3 },
            reinforce: neighborsJoin({ every: 18, max: 2, at: { u: 0.88, v: 0.88 }, to: { u: 0.62, v: 0.62 }, alert: '¡Siguen llegando por la avenida!' }),
            onStart: { say: [{ ...donaChela, text: 'Nadie se mueve de acá. Si vienen con vallas nuevas, las usamos para el asado.' }] },
            waves: [
              { after: 5, event: { alert: '¡Vienen por el Banco!', squads: [{ team: 'enemy', at: { u: 0.45, v: 0.12 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { u: 0.6, v: 0.6 } }] } },
              { after: 20, event: { alert: '¡Vienen por la Catedral!', squads: [{ team: 'enemy', at: { u: 0.12, v: 0.45 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: cordon, stance: 'advance', to: { u: 0.6, v: 0.6 } }] } },
              { after: 34, event: { alert: '¡Por los dos lados!', squads: [
                { team: 'enemy', at: { u: 0.45, v: 0.12 }, troops: [{ kind: 'melee', count: 2 }], unit: agente, stance: 'advance', to: { u: 0.6, v: 0.6 } },
                { team: 'enemy', at: { u: 0.12, v: 0.45 }, troops: [{ kind: 'ranged', count: 2 }], unit: agente, stance: 'advance', to: { u: 0.6, v: 0.6 } },
              ] } },
            ],
            onDone: { say: [{ ...rulo, text: 'No las repusieron. Queda el último cordón, con El Comisario al frente.' }] },
          },
          {
            title: 'Rompé el último cordón',
            hint: 'El Comisario y su cordón tapan la puerta. Quedan {n}.',
            objective: { kind: 'destroy', tag: 'ultimoCordon' },
            onStart: { say: [{ ...comisario, text: 'Este es el último cordón. Lo dije en los otros también, pero este es en serio. Atrás hay gente importante: los que se llevaron la plata.' }] },
            waves: [
              {
                after: 22,
                event: {
                  alert: '¡Viene la Montada!',
                  squads: [{ team: 'enemy', at: { u: 0.3, v: 0.2 }, troops: [{ kind: 'meleeAlt', count: 3 }], unit: montada, stance: 'advance', to: { u: 0.55, v: 0.55 } }],
                },
              },
            ],
            onDone: { say: [{ ...rulo, text: '¡No queda nadie! Derecho a la puerta.' }] },
          },
          {
            title: 'Llegá a la puerta',
            hint: 'Llevá a la columna hasta la puerta de la Rosada.',
            objective: { kind: 'reach', at: { objective: true }, radius: 2 },
            onStart: { say: [{ ...comisario, text: 'Me ordenan resistir hasta nuevo aviso. El aviso tarda: lo tiene que firmar Don Lentísimo, y está ocupado buscando la terraza.' }] },
            waves: [{ after: 6, event: { alert: '¡Salen de la Casa Rosada!', squads: [{ team: 'enemy', at: { objective: true }, troops: [{ kind: 'meleeAlt', count: 2 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'guard' }] } }],
          },
        ],
        finale: 'helicopter',
        finaleLines: {
          rotor: [{ ...donLentisimo, text: 'Bueno... creo que... ya es hora... de irme. Despacito. El país... se lo dejo... a los bancos... que igual ya era de ellos.' }],
          liftoff: [{ ...rulo, text: '¡Se va! ¡Se va por arriba!' }],
          gone: [
            { ...donaChela, text: '¡Y se llevó la birome del decreto! Lo único que no nos habían sacado todavía.' },
            { ...rulo, text: 'Ganó la Plaza. Ganó la gente. Ahora falta lo difícil: que el país sea de los que lo trabajan.' },
          ],
        },
      },
    },
  },
];

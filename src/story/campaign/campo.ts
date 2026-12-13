import type { ChapterDef } from '../chapters';
import type { MissionAnchor, MissionSquad, SquadUnit } from '../missionScript';
import { desempatador, donCosecha, ministroRetencion, patronaSilo, rulo } from './cast';
import { neighborsJoin } from './reinforce';

/**
 * Capítulo 3 · El campo (2008). Rulo maneja un camión y queda varado en un corte de ruta: esta vez
 * le toca ver la otra cara. Mecánica propia: el tractorazo. Los tractores son barricadas que se
 * manejan (los de al lado reciben menos daño) y el barro del camino de tierra frena a todos menos
 * a ellos. Enfrente, los contrapiquetes y El Ministro de la Retención, que se queda con el 35%.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 260, dmg: 15, speed: 1.15, passive: 'Camionero varado: no pensaba quedarse, pero ya que está, ayuda', hero: 'rulo' };
const cosechaUnit: SquadUnit = { name: 'Don Cosecha', hp: 980, dmg: 10, speed: 0.55, art: 'cosecha', passive: 'Chacarero de pocas palabras. Donde para el tractor, ahí se corta' };
const tractorUnit: SquadUnit = { name: 'Tractor', hp: 820, dmg: 8, speed: 0.55, art: 'tractor', passive: 'Barricada que se maneja: los de al lado reciben menos daño y el barro no lo frena' };
const patronaUnit: SquadUnit = { name: 'La Patrona del Silo', hp: 280, dmg: 18, passive: 'Manda desde arriba del silo: tira lejos y no da un paso atrás', hero: 'patrona' };
const chacarero: SquadUnit = { name: 'Chacarero', passive: 'Gorra, botas y mate. Aguanta lo que venga' };
const productora: SquadUnit = { name: 'Productora', passive: 'Hace las cuentas en voz alta, desde lejos' };
const contrapiquete: SquadUnit = { name: 'Contrapiquete', passive: 'Lo mandaron a desarmar el corte. Vino por el choripán' };
const vocero: SquadUnit = { name: 'Vocero Oficial', passive: 'Te explica por qué estás equivocado, desde lejos y en cadena' };
const ministroUnit: SquadUnit = { name: 'El Ministro de la Retención', hp: 1050, dmg: 14, speed: 0.7, passive: 'Se queda con el 35% del daño de los que tiene cerca', hero: 'ministro' };

const tractores = (at: MissionAnchor, count: number, withCosecha = true): MissionSquad[] => [
  ...(withCosecha ? [{ at, troops: [{ kind: 'tank' as const, count: 1 }], unit: cosechaUnit, gear: 'tractor' as const, tag: 'tractores' }] : []),
  ...(count > 0 ? [{ at, troops: [{ kind: 'tank' as const, count }], unit: tractorUnit, gear: 'tractor' as const, tag: 'tractores' }] : []),
];
const ministro = (at: MissionAnchor, to: MissionAnchor): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: ministroUnit, gear: 'retainer', stance: 'advance', to, tag: 'ministro' });

const shared = { leaderId: 'elIngeniero', enemyFactionId: 'k', enemyLeaderId: 'elDePatillas', difficulty: 'normal', beats: {} } as const;

const cortes: MissionAnchor[] = [{ point: 'Puente' }, { point: 'Cruce' }, { point: 'Ruta sur' }];
const fromNorth: MissionAnchor = { point: 'Peaje' };
const fromSouth: MissionAnchor = { u: 0.5, v: 0.98 };

export const campo: ChapterDef[] = [
  {
    id: 'cam1',
    number: 1,
    title: 'La ruta',
    teaser: 'Un camión varado, tres cortes y un tractor en cada uno. Los tractores son de los grandes; el frío, de todos.',
    factionId: 'liberales',
    mapId: 'rutaPampa',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá a Rulo y a los del parador, y cortá la ruta en el puente, el cruce y la ruta sur a la vez.',
      cast: 'Tu gente: Don Cosecha, un tractor más y 7 chacareros. Enfrente: contrapiquetes y voceros.',
      briefing: [
        { ...rulo, text: '2008. Yo manejaba un camión de fideos y quedé clavado en una ruta del medio de la nada. Tres días sin cobrar el viaje, obvio.' },
        { ...donCosecha, text: '...' },
        { ...donCosecha, text: 'Mate. Y después cortamos.' },
        { ...rulo, text: 'Así conocí a Don Cosecha. Chacarero chico, de los que alquilan diez hectáreas. Habla poco, pero cuando arranca el tractor, se entiende todo.' },
      ],
      victory: [
        { ...donCosecha, text: 'Cortado.' },
        { ...rulo, text: 'Tres cortes, tres tractores, cero fideos entregados. Mi patrón no estaba contento. Yo, un poco sí. Es lindo ver a un patrón esperando.' },
      ],
      defeat: [{ ...donCosecha, text: 'Un tractor en cada corte. La gente, al lado del tractor. Otra vez. Así trabajamos los chicos: siempre al lado de la máquina de otro.' }],
      script: {
        level: 1,
        player: [
          ...tractores({ point: 'Chacra' }, 1),
          { at: { point: 'Chacra' }, troops: [{ kind: 'melee', count: 5 }], unit: chacarero },
          { at: { point: 'Chacra' }, troops: [{ kind: 'ranged', count: 2 }], unit: productora },
        ],
        enemy: [
          { at: { point: 'Puente' }, troops: [{ kind: 'melee', count: 2 }], unit: contrapiquete, stance: 'guard' },
          { at: { point: 'Ruta sur' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'guard' },
          { at: { point: 'Cruce' }, troops: [{ kind: 'melee', count: 2 }], unit: contrapiquete, stance: 'guard' },
        ],
        hazards: [
          { kind: 'cure', cure: 'choripan', at: { u: 0.5, v: 0.6 } },
          { kind: 'cure', cure: 'kiosk', at: { point: 'Pueblo' } },
          { kind: 'mud', at: { point: 'Tranquera' }, radius: 2, tag: 'barro' },
          { kind: 'mud', at: { u: 0.62, v: 0.66 }, radius: 1.6, tag: 'barro' },
        ],
        recruits: [
          {
            at: { u: 0.38, v: 0.6 },
            troops: [{ kind: 'melee', count: 1 }],
            unit: ruloUnit,
            tag: 'rulo',
            radius: 3,
            say: [
              { ...rulo, text: '¿Ustedes son los del corte? Tengo un camión de fideos, nada que hacer y un patrón que no me paga la espera. Cuenten conmigo.' },
              { ...donCosecha, text: 'Bienvenido.' },
            ],
          },
          { at: { point: 'Parador' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: chacarero, tag: 'parador', say: [{ ...rulo, text: 'Los del parador se suman. Peones golondrina: cosechan la soja de otros y comen fideos. Los míos, justamente.' }] },
        ],
        steps: [
          {
            title: 'Bajá a la ruta',
            hint: 'Llevá a tu gente por el camino de tierra hasta el camión de Rulo, en el cruce.',
            objective: { kind: 'recruit', count: 1, tag: 'rulo' },
            onStart: {
              say: [
                { ...donCosecha, text: 'Llovió. A pie te hundís en el barro. El tractor pasa igual.' },
                { ...rulo, text: 'Pegate a los tractores: el que va al lado recibe menos golpes. El que va arriba, menos todavía. Así es el campo.' },
              ],
            },
            waves: [
              { after: 35, event: { alert: '¡Contrapiquetes en el camino de tierra!', squads: [{ team: 'enemy', at: { point: 'Cruce' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Tranquera' } }] } },
            ],
          },
          {
            title: 'Sumá a los del parador',
            hint: 'En el parador de la ruta hay chacareros esperando. Pasá a buscarlos.',
            objective: { kind: 'recruit', count: 1, tag: 'parador' },
            onStart: { say: [{ ...rulo, text: 'Para tres cortes somos pocos. En el parador hay gente con termo y ganas. Los dueños de los campos grandes mandaron saludos.' }] },
            waves: [
              { after: 20, event: { alert: '¡Vienen por la ruta sur!', squads: [{ team: 'enemy', at: fromSouth, troops: [{ kind: 'melee', count: 2 }], unit: contrapiquete, stance: 'advance', to: { point: 'Parador' } }] } },
            ],
          },
          {
            title: 'Cortá la ruta',
            hint: 'El puente, el cruce y la ruta sur, los tres a la vez. Quedan {n}.',
            objective: { kind: 'holdAll', at: cortes, seconds: 85, radius: 2.4 },
            reinforce: neighborsJoin({ every: 22, max: 3, at: { point: 'Chacra' }, to: { point: 'Cruce' }, alert: '¡Llegan chacareros de la colonia!' }),
            onStart: { say: [{ ...donCosecha, text: 'Un tractor en cada corte. Donde para el tractor, no pasa nadie.' }] },
            waves: [
              { after: 12, event: { alert: '¡Contrapiquetes por el peaje!', squads: [{ team: 'enemy', at: fromNorth, troops: [{ kind: 'melee', count: 3 }], unit: contrapiquete, stance: 'advance', to: { point: 'Puente' } }] } },
              {
                after: 32,
                event: {
                  alert: '¡Vienen por la ruta sur!',
                  say: [{ ...rulo, text: 'Del sur viene otro grupo. Y traen bombo. Eso me duele un poco: el bombo era nuestro antes de que lo usaran los de la camioneta 4x4.' }],
                  squads: [{ team: 'enemy', at: fromSouth, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Ruta sur' } }],
                },
              },
              { after: 50, event: { alert: '¡Un móvil va al cruce!', squads: [{ team: 'enemy', at: fromNorth, troops: [{ kind: 'ranged', count: 2 }, { kind: 'tank', count: 1 }], unit: vocero, stance: 'advance', to: { point: 'Cruce' } }] } },
              { after: 68, event: { alert: '¡Por el norte y por el sur!', squads: [{ team: 'enemy', at: fromNorth, troops: [{ kind: 'melee', count: 3 }], unit: contrapiquete, stance: 'advance', to: { point: 'Puente' } }, { team: 'enemy', at: fromSouth, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Ruta sur' } }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'cam2',
    number: 2,
    title: 'Caravana',
    teaser: 'Tres tractores, un camino embarrado y un ministro que quiere el 35%. La pelea es por la torta; las migas no se discuten.',
    factionId: 'liberales',
    mapId: 'rutaPampa',
    mission: {
      ...shared,
      goal: 'Llevá la caravana de tractores hasta la plaza del pueblo (alcanza con que lleguen dos) y aguantá la plaza.',
      cast: 'Tu caravana: Don Cosecha, dos tractores, Rulo, la Patrona del Silo y 9 más. Enfrente: el Ministro de la Retención.',
      briefing: [
        { ...patronaSilo, text: 'Del corte hablan en todas las radios, pero en el pueblo no nos ven. Vamos a la plaza. Con los tractores, que los peones caminan.' },
        { ...rulo, text: 'Por el camino de tierra. Que llovió de nuevo. Que es todo barro. Los caminos rurales los pagan los impuestos que nadie quiere pagar. Perfecto.' },
        { ...ministroRetencion, text: '(por radio) Pueden pasar, señores. Eso sí: de cada tres pasos que den, uno es del Estado. Ustedes lo llaman robo; yo, escuela pública.' },
      ],
      victory: [
        { ...patronaSilo, text: 'Tractores en la plaza. Ahora nos ven hasta desde la capital. Y desde Chicago, donde se pone el precio de la soja.' },
        { ...donCosecha, text: 'Llegamos.' },
        { ...rulo, text: 'La discusión ya no era de la ruta. Se iba a votar en el Congreso. Y yo seguía sin cobrar el viaje de fideos, pero eso no salía en la tele.' },
      ],
      defeat: [{ ...patronaSilo, text: 'Se nos quedaron los tractores. Llevá a la gente al lado de ellos, que solos no aguantan. Los tractores, digo. La gente aguanta todo.' }],
      script: {
        level: 2,
        player: [
          ...tractores({ point: 'Chacra' }, 2),
          { at: { u: 0.18, v: 0.8 }, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' },
          { at: { u: 0.1, v: 0.76 }, troops: [{ kind: 'ranged', count: 1 }], unit: patronaUnit, tag: 'patrona' },
          { at: { u: 0.16, v: 0.74 }, troops: [{ kind: 'melee', count: 5 }], unit: chacarero },
          { at: { u: 0.2, v: 0.7 }, troops: [{ kind: 'ranged', count: 3 }], unit: productora },
        ],
        enemy: [
          { at: { point: 'Cruce' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'hold' },
          { at: { point: 'Pueblo' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: vocero, stance: 'guard' },
        ],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { point: 'Pueblo' } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.35, v: 0.62 } },
          { kind: 'mud', at: { point: 'Tranquera' }, radius: 2.2, tag: 'barro' },
          { kind: 'mud', at: { u: 0.62, v: 0.66 }, radius: 1.8, tag: 'barro' },
          { kind: 'mud', at: { u: 0.8, v: 0.66 }, radius: 1.6, tag: 'barro' },
        ],
        steps: [
          {
            title: 'Llegá al cruce',
            hint: 'Llevá los tractores hasta el cruce con la ruta. La gente, al lado de ellos.',
            objective: { kind: 'escort', tag: 'tractores', at: { point: 'Cruce' }, radius: 2.8, share: 0.6 },
            onStart: { say: [{ ...patronaSilo, text: 'Los tractores van adelante: el barro no los frena y cubren a los de a pie. Por primera vez en la historia, el que tiene cuida al que no.' }] },
            waves: [
              { after: 22, event: { alert: '¡Contrapiquetes por el peaje!', squads: [{ team: 'enemy', at: fromNorth, troops: [{ kind: 'melee', count: 3 }], unit: contrapiquete, stance: 'advance', to: { point: 'Cruce' } }] } },
              { after: 48, event: { alert: '¡Un móvil cierra el cruce!', squads: [{ team: 'enemy', at: { point: 'Puente' }, troops: [{ kind: 'ranged', count: 2 }, { kind: 'tank', count: 1 }], unit: vocero, stance: 'advance', to: { point: 'Cruce' } }] } },
            ],
          },
          {
            title: 'Al pueblo',
            hint: 'Seguí el camino hasta la plaza del pueblo con los tractores.',
            objective: { kind: 'escort', tag: 'tractores', at: { point: 'Pueblo' }, radius: 2.8, share: 0.6 },
            onStart: {
              alert: '¡El Ministro de la Retención!',
              say: [
                { ...ministroRetencion, text: 'Buenas tardes. Vengo a retener. Nada personal: el 35% de la renta extraordinaria. Al de diez hectáreas no le iba a tocar, pero nadie lee la letra chica.' },
                { ...rulo, text: 'Cuando él está cerca, pegás más flojo. Sacalo del medio o pasale lejos.' },
              ],
              squads: [{ team: 'enemy', ...ministro({ point: 'Puente' }, { u: 0.7, v: 0.66 }) }],
            },
            waves: [
              { after: 20, event: { alert: '¡Vienen por la ruta sur!', squads: [{ team: 'enemy', at: fromSouth, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Parador' } }] } },
              {
                after: 42,
                event: {
                  alert: '¡Voceros desde el pueblo!',
                  say: [{ ...ministroRetencion, text: 'Mandé a explicarles. Con diapositivas. Nadie las vio: estaban mirando la tele de los grandes.' }],
                  squads: [{ team: 'enemy', at: { u: 0.95, v: 0.5 }, troops: [{ kind: 'ranged', count: 3 }], unit: vocero, stance: 'advance', to: { u: 0.8, v: 0.66 } }],
                },
              },
            ],
          },
          {
            title: 'Bancá la plaza',
            hint: 'Ya llegaron los tractores. Que la gente aguante la plaza del pueblo.',
            objective: { kind: 'hold', at: { point: 'Pueblo' }, seconds: 50, radius: 3 },
            onStart: { say: [{ ...patronaSilo, text: 'Ahora que nos vean. Que nadie se vaya de la plaza hasta que lleguen las cámaras. Los de las cámaras son amigos del pool de siembra.' }] },
            waves: [
              { after: 8, event: { alert: '¡Vienen a desarmar la plaza!', squads: [{ team: 'enemy', at: { u: 0.62, v: 0.03 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Pueblo' } }] } },
              { after: 28, event: { alert: '¡Más voceros por la ruta!', squads: [{ team: 'enemy', at: fromNorth, troops: [{ kind: 'ranged', count: 2 }, { kind: 'melee', count: 2 }], unit: vocero, stance: 'advance', to: { point: 'Pueblo' } }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'cam3',
    number: 3,
    title: 'El desempate',
    teaser: 'El acto en Rosario, un Senado empatado y un voto de madrugada. Ganan los de siempre; aplauden los de siempre también.',
    factionId: 'liberales',
    mapId: 'monumentoBandera',
    mission: {
      ...shared,
      goal: 'Sumá a los rosarinos, llegá al Monumento y aguantá la plaza (Pasaje Juramento, Parque a la Bandera y el Monumento) mientras se vota.',
      cast: 'Tu gente: Don Cosecha, dos tractores, Rulo, la Patrona y 12 más. Enfrente: el Ministro y todos sus voceros.',
      briefing: [
        { ...rulo, text: 'Rosario, frente al Monumento. Mientras en el Senado votaban, acá no entraba un alfiler. Ni un peón con recibo de sueldo, tampoco.' },
        { ...patronaSilo, text: 'Hay que tener la plaza hasta que voten. Si nos sacan, la foto es de ellos. Y si ganamos, la plata es nuestra. La mía, más que nada.' },
        { ...ministroRetencion, text: 'Tranquilos. La votación ya está ganada. Casi. Más o menos. Contamos de nuevo. Qué difícil es cobrarle al que más tiene.' },
      ],
      victory: [
        { ...desempatador, text: 'Son las cuatro de la mañana. Que la historia me juzgue... Mi voto... no es afirmativo.' },
        { ...ministroRetencion, text: '¿No es afirmativo? ¿Eso es sí o es no? ¡Que alguien me explique!' },
        { ...donCosecha, text: 'Es no.' },
        { ...rulo, text: 'Esa madrugada aprendí que una votación se gana por uno. Que Don Cosecha, cuando quiere, habla. Y que el silo siguió lleno y el peón siguió en negro.' },
      ],
      defeat: [{ ...patronaSilo, text: 'Nos sacaron de la plaza. Tené un tractor en cada lugar y la gente pegada a ellos. Mis tractores, mi gente, mi soja.' }],
      script: {
        level: 3,
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { u: 0.76, v: 0.66 } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.55, v: 0.42 } },
        ],
        player: [
          ...tractores({ point: 'Costanera' }, 2),
          { at: { u: 0.86, v: 0.8 }, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' },
          { at: { u: 0.8, v: 0.86 }, troops: [{ kind: 'ranged', count: 1 }], unit: patronaUnit, tag: 'patrona' },
          { at: { u: 0.88, v: 0.86 }, troops: [{ kind: 'melee', count: 6 }], unit: chacarero },
          { at: { u: 0.9, v: 0.8 }, troops: [{ kind: 'ranged', count: 4 }], unit: productora },
          { at: { u: 0.84, v: 0.9 }, troops: [{ kind: 'meleeAlt', count: 2 }], unit: { name: 'Hijo del chacarero', passive: 'Llegó en moto: el más rápido de la plaza' } },
        ],
        enemy: [
          { at: { point: 'Pasaje Juramento' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'guard' },
          { at: { point: 'Parque a la Bandera' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'guard' },
          { at: { u: 0.45, v: 0.45 }, troops: [{ kind: 'ranged', count: 2 }], unit: vocero, stance: 'guard' },
        ],
        recruits: [
          { at: { u: 0.62, v: 0.86 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: { name: 'Vecino rosarino', passive: 'Bajó con la bandera y el termo' }, tag: 'rosarinos', say: [{ ...rulo, text: 'Los rosarinos bajan con banderas. Hay más gente que en un clásico.' }] },
        ],
        steps: [
          {
            title: 'Sumá a los rosarinos',
            hint: 'Por la costanera bajan vecinos con banderas. Pasá a buscarlos.',
            objective: { kind: 'recruit', count: 1, tag: 'rosarinos' },
            onStart: { say: [{ ...rulo, text: 'Antes de subir, juntemos a los de la costanera. La plaza es grande y los que cosechan, pocos. Los que cobran, menos todavía.' }] },
            waves: [
              { after: 25, event: { alert: '¡Contrapiquetes por la costanera!', squads: [{ team: 'enemy', at: { point: 'Pasaje Juramento' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: contrapiquete, stance: 'advance', to: { u: 0.62, v: 0.86 } }] } },
            ],
          },
          {
            title: 'Llegá al Monumento',
            hint: 'Abrite paso hasta el Monumento con los tractores adelante.',
            objective: { kind: 'reach', at: { objective: true }, radius: 2.8 },
            onStart: { say: [{ ...donCosecha, text: 'Tractores adelante.' }] },
            waves: [
              { after: 20, event: { alert: '¡Voceros cierran el paso!', squads: [{ team: 'enemy', at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'ranged', count: 3 }], unit: vocero, stance: 'advance', to: { objective: true } }] } },
            ],
          },
          {
            title: 'Aguantá la plaza',
            hint: 'Los tres lugares a la vez, sin rivales adentro, mientras se vota. Quedan {n}.',
            objective: { kind: 'holdAll', at: [{ point: 'Pasaje Juramento' }, { point: 'Parque a la Bandera' }, { objective: true }], seconds: 100, radius: 2.6 },
            reinforce: neighborsJoin({ every: 24, max: 3, at: { point: 'Costanera' }, to: { objective: true }, alert: '¡Bajan rosarinos de la Costanera!' }),
            onStart: {
              alert: 'Empieza la votación en el Senado',
              say: [{ ...patronaSilo, text: 'Ya están votando. Un tractor en cada lugar, y que nadie se mueva hasta que terminen. Los peones tampoco: hoy no se paga el día.' }],
            },
            waves: [
              { after: 14, event: { alert: 'Senado: 33 a favor, 35 en contra', squads: [{ team: 'enemy', at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'melee', count: 3 }], unit: contrapiquete, stance: 'advance', to: { point: 'Pasaje Juramento' } }] } },
              {
                after: 32,
                event: {
                  alert: 'Senado: 36 a 35. ¡Se dio vuelta!',
                  say: [{ ...ministroRetencion, text: '¡Recuento! Y ya que estoy, retengo un poco acá. Con esto hacíamos tres hospitales, pero bueno.' }],
                  squads: [{ team: 'enemy', ...ministro({ point: 'Plaza 25 de Mayo' }, { point: 'Parque a la Bandera' }) }],
                },
              },
              { after: 50, event: { alert: 'Senado: 36 a 36. ¡Empate!', squads: [{ team: 'enemy', at: { u: 0.1, v: 0.5 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: vocero, stance: 'advance', to: { objective: true } }] } },
              {
                after: 68,
                event: {
                  alert: 'Desempata El Desempatador',
                  say: [
                    { ...desempatador, text: 'Eh... necesito un ratito. Es una decisión difícil. ¿Alguien tiene un café?' },
                    { ...rulo, text: 'Aguanten. Ya casi.' },
                  ],
                  squads: [{ team: 'enemy', at: { u: 0.5, v: 0.08 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'tank', count: 1 }], unit: contrapiquete, stance: 'advance', to: { point: 'Parque a la Bandera' } }],
                },
              },
              { after: 84, event: { alert: 'El Desempatador pidió otro café', squads: [{ team: 'enemy', at: { point: 'Plaza 25 de Mayo' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: contrapiquete, stance: 'advance', to: { point: 'Pasaje Juramento' } }] } },
            ],
          },
        ],
      },
    },
  },
];

import type { ChapterDef } from '../chapters';
import type { MissionAnchor, MissionHazard, MissionSquad, SquadUnit } from '../missionScript';
import { comisario, diputadoDormilon, rulo, vendedora } from './cast';

/**
 * Capítulo 4 · Las 14 toneladas (2017). Rulo, ya con canas, baja con los jubilados por la Avenida
 * de Mayo hasta el Congreso. Mecánica: el suelo cambia (GDD §7.6): las pedradas dejan montones de
 * adoquines que frenan y cubren, y la plaza se rearma mientras se juega. Al final hay que juntar
 * los 14 montones para la barricada antes de que El Diputado Dormilón se despierte y vote.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 280, dmg: 15, speed: 1.15, passive: 'Más canas que en 2001, el mismo bombo: el que más aguanta de la columna', hero: 'ruloCanas' };
const vendedoraUnit: SquadUnit = { name: 'La Vendedora de Choripán', hp: 190, speed: 1, support: 'heal', passive: 'No pelea: el que está al lado de su parrilla se cura de a poco', hero: 'vendedora' };
const jubilado: SquadUnit = { name: 'Jubilado', hp: 85, dmg: 8, speed: 0.8, passive: 'Viene todos los miércoles. Lento, pero no falta nunca' };
const militante: SquadUnit = { name: 'Militante', passive: 'Bandera, bombo y una mochila con mate' };
const agente: SquadUnit = { name: 'Agente', passive: 'Cumple órdenes, aunque nadie sepa bien cuáles' };
const cordon: SquadUnit = { name: 'Policía de Cordón', passive: 'Escudo en alto: aguanta bien de frente' };
const hidrante: SquadUnit = { name: 'Camión Hidrante', hp: 760, dmg: 4, speed: 0.6, passive: 'Moja y empuja a los que tiene cerca. Pegarle de costado' };
const comisarioUnit: SquadUnit = { name: 'El Comisario', hp: 620, dmg: 15, speed: 0.9, passive: 'Volvió. Más canoso, más gritón, el mismo cordón', hero: 'comisario' };
const dormilonUnit: SquadUnit = { name: 'El Diputado Dormilón', hp: 300, speed: 0.6, support: true, passive: 'No pelea: dormía en su banca y vota lo que diga la mayoría (de la plaza)', hero: 'dormilon' };

const rulos = (at: MissionAnchor): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' });

/** Pedrada: un montón de adoquines que cae durante la misión. */
const pedrada = (at: MissionAnchor, radius = 1.6, tag = 'escombro'): MissionHazard => ({ kind: 'rubble', at, radius, tag });

/** Las 14 toneladas: siete montones de este lado de la plaza y siete del lado del Congreso. */
const toneladasSur: MissionAnchor[] = [
  { u: 0.55, v: 0.75 }, { u: 0.42, v: 0.8 }, { u: 0.3, v: 0.72 }, { u: 0.62, v: 0.6 }, { u: 0.46, v: 0.63 }, { u: 0.72, v: 0.5 }, { u: 0.8, v: 0.64 },
];
const toneladasNorte: MissionAnchor[] = [
  { u: 0.52, v: 0.42 }, { u: 0.38, v: 0.5 }, { u: 0.24, v: 0.56 }, { u: 0.45, v: 0.32 }, { u: 0.3, v: 0.38 }, { u: 0.62, v: 0.36 }, { u: 0.2, v: 0.3 },
];

const shared = { leaderId: 'elGremialista', enemyFactionId: 'derecha', enemyLeaderId: 'elComisario', difficulty: 'normal', beats: {} } as const;

export const toneladas: ChapterDef[] = [
  {
    id: 'ton1',
    number: 1,
    title: 'Sesión especial',
    teaser: 'Votan recortarles a los jubilados. La sesión empieza en un rato y la avenida se está cerrando.',
    factionId: 'peronismo',
    mapId: 'plazaCongreso',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá a los jubilados y a la Vendedora de Choripán, y llegá a la escalinata del Congreso antes de que empiece la sesión.',
      cast: 'Tu columna: Rulo y 7 militantes. Enfrente: agentes que van cerrando las calles y El Comisario en la plaza.',
      briefing: [
        { ...rulo, text: 'Diciembre de 2017. Dieciséis años después, el bombo pesa lo mismo. Las rodillas, no. Y ahora quieren recortarle a los que ya no tienen rodillas.' },
        { ...diputadoDormilon, text: 'Zzz... ¿sesión especial? ¿Para recortar jubilaciones? Despiértenme cuando haya que levantar la mano... la mía no se toca, eh... zzz' },
        { ...rulo, text: 'Los jubilados nos esperan en la confitería. Hay que llegar antes de que empiece la sesión.' },
      ],
      victory: [
        { ...rulo, text: '¡Llegamos a la escalinata! Y adentro todavía estaban buscando el micrófono. Y la vergüenza, que no aparece desde hace años.' },
        { ...vendedora, text: 'Choripán para todos los que llegaron caminando. Y uno doble para los de ochenta, que con la mínima no les alcanza ni para el pan.' },
      ],
      defeat: [{ ...rulo, text: 'Empezó la sesión sin nosotros. Siempre empiezan sin nosotros. Juntá a los jubilados rápido y no te quedes peleando en cada esquina.' }],
      script: {
        level: 1,
        timeLimit: 600,
        player: [
          rulos({ point: 'Avenida de Mayo' }),
          { at: { point: 'Avenida de Mayo' }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 2 }], unit: militante },
        ],
        enemy: [
          { at: { point: 'Esquina' }, troops: [{ kind: 'melee', count: 2 }], unit: agente, stance: 'guard' },
          { at: { point: 'Yrigoyen' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
          { at: { point: 'Plaza' }, troops: [{ kind: 'melee', count: 3 }], unit: cordon, stance: 'hold' },
        ],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { point: 'Sanatorio' } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.62, v: 0.9 } },
          { kind: 'cure', cure: 'choripan', at: { point: 'Fuente' } },
        ],
        recruits: [
          { at: { point: 'Confitería' }, troops: [{ kind: 'melee', count: 3 }], unit: jubilado, tag: 'jubilados', say: [{ ...rulo, text: 'Los de la confitería se suman. Dejaron el café con leche por la mitad: con la reforma, la otra mitad la iban a pagar en cuotas.' }] },
          { at: { u: 0.88, v: 0.56 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: jubilado, tag: 'jubilados', say: [{ ...rulo, text: '¡Los del sanatorio! Con la pulsera de internación puesta. Aportaron cuarenta años; no se van a perder esta.' }] },
          {
            at: { point: 'Rivadavia' },
            troops: [{ kind: 'ranged', count: 1 }],
            unit: vendedoraUnit,
            tag: 'vendedora',
            say: [
              { ...vendedora, text: 'Si van al Congreso, voy con la parrilla. El que está cerca mío se cura. Yo no tengo aguinaldo, pero tengo brasas.' },
              { ...rulo, text: 'Bienvenida. Dicen que los planes no sirven; este huele a chorizo y alimenta a cuarenta.' },
            ],
          },
        ],
        steps: [
          {
            title: 'Juntá a los jubilados',
            hint: 'Pasá por la confitería y por el sanatorio. Faltan {n}.',
            objective: { kind: 'recruit', count: 2, tag: 'jubilados' },
            onStart: { say: [{ ...rulo, text: 'Primero los jubilados: la marcha es por ellos. Si alguno cae, el sanatorio nos lo devuelve. El sanatorio que les quieren recortar.' }] },
            waves: [
              { after: 30, event: { alert: '¡Agentes por Yrigoyen!', squads: [{ team: 'enemy', at: { point: 'Yrigoyen' }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { point: 'Esquina' } }] } },
            ],
          },
          {
            title: 'Sumá a la Vendedora',
            hint: 'La Vendedora de Choripán espera en Rivadavia con la parrilla.',
            objective: { kind: 'recruit', count: 1, tag: 'vendedora' },
            onStart: { say: [{ ...rulo, text: 'En Rivadavia hay humo de parrilla. Donde hay humo, hay compañera.' }] },
            waves: [
              { after: 20, event: { alert: '¡Patrulla por Rivadavia!', squads: [{ team: 'enemy', at: { u: 0.05, v: 0.86 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { point: 'Rivadavia' } }] } },
            ],
          },
          {
            title: 'Llegá a la fuente',
            hint: 'Están cerrando la avenida con vallas: buscá otro camino hasta la fuente.',
            objective: { kind: 'reach', at: { point: 'Fuente' }, radius: 2.6 },
            onStart: {
              alert: '¡Cierran la avenida!',
              say: [{ ...comisario, text: 'Vallas en la esquina. Que den la vuelta, que caminar es salud. Y la salud, con la reforma, pasa a ser optativa.' }],
              structures: [
                { team: 'enemy', at: { u: 0.62, v: 0.66 }, name: 'Valla', hp: 220, tag: 'vallas' },
                { team: 'enemy', at: { u: 0.66, v: 0.62 }, name: 'Valla', hp: 220, tag: 'vallas' },
                { team: 'enemy', at: { u: 0.7, v: 0.58 }, name: 'Valla', hp: 220, tag: 'vallas' },
              ],
            },
            waves: [
              { after: 15, event: { alert: '¡Un cordón en la fuente!', squads: [{ team: 'enemy', at: { point: 'Monumento' }, troops: [{ kind: 'melee', count: 3 }], unit: cordon, stance: 'advance', to: { point: 'Fuente' } }] } },
            ],
          },
          {
            title: 'A la escalinata',
            hint: 'Cruzá la plaza hasta la escalinata del Congreso antes de que empiece la sesión.',
            objective: { kind: 'reach', at: { point: 'Escalinata' }, radius: 2.8 },
            onStart: {
              alert: '¡El Comisario en la plaza!',
              say: [
                { ...comisario, text: '¿Otra vez ustedes? Yo los conozco del puente. Circulen, que adentro están decidiendo cuánto valen.' },
                { ...rulo, text: 'Y yo lo conozco a usted. Tenía menos panza y el mismo cordón. Usted también se va a jubilar, Comisario. Piénselo.' },
              ],
              squads: [{ team: 'enemy', at: { point: 'Plaza' }, troops: [{ kind: 'melee', count: 1 }], unit: comisarioUnit, stance: 'guard', tag: 'comisario' }],
            },
            waves: [
              { after: 20, event: { alert: '¡Agentes desde el Congreso!', squads: [{ team: 'enemy', at: { point: 'Escalinata' }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'advance', to: { point: 'Plaza' } }] } },
              { after: 45, event: { alert: '¡Llegan por Yrigoyen!', squads: [{ team: 'enemy', at: { point: 'Yrigoyen' }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { point: 'Monumento' } }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'ton2',
    number: 2,
    title: 'Escombros',
    teaser: 'Llueven piedras, balas de goma y excusas. Los jubilados tienen que llegar igual.',
    factionId: 'peronismo',
    mapId: 'plazaCongreso',
    mission: {
      ...shared,
      goal: 'Cruzá a la esquina, bancá la fuente y llevá a los jubilados hasta la escalinata mientras la plaza se llena de escombros.',
      cast: 'Tu columna: Rulo, la Vendedora de Choripán, 6 jubilados y 7 militantes. Enfrente: El Comisario y un camión hidrante.',
      briefing: [
        { ...rulo, text: 'Arrancó la sesión y arrancaron las piedras. La tele va a mostrar las piedras. Lo que se votaba adentro, no.' },
        { ...vendedora, text: 'Los montones de adoquines frenan, pero el que se mete atrás recibe menos golpes. Usalos.' },
        { ...diputadoDormilon, text: '(roncando)... catorce... toneladas... de... ajuste... zzz' },
      ],
      victory: [
        { ...rulo, text: 'Los jubilados en la escalinata. Despacio, pero llegaron todos. Ellos construyeron este país; lo mínimo es que los dejen subir la escalera.' },
        { ...vendedora, text: 'Y se terminó el pan. Mañana traigo el doble. A los diputados les sobra; acá se comparte.' },
      ],
      defeat: [{ ...vendedora, text: 'Se nos quedaron los jubilados. Pegalos a mí, que la parrilla los cura, y esquivá el agua del hidrante. Agua para reprimir siempre hay.' }],
      script: {
        level: 2,
        player: [
          rulos({ point: 'Avenida de Mayo' }),
          { at: { u: 0.86, v: 0.9 }, troops: [{ kind: 'ranged', count: 1 }], unit: vendedoraUnit, tag: 'vendedora' },
          { at: { u: 0.8, v: 0.88 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }], unit: jubilado, tag: 'jubilados' },
          { at: { u: 0.88, v: 0.82 }, troops: [{ kind: 'melee', count: 5 }, { kind: 'ranged', count: 2 }], unit: militante },
        ],
        enemy: [
          { at: { point: 'Esquina' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'guard' },
          { at: { point: 'Fuente' }, troops: [{ kind: 'melee', count: 3 }], unit: cordon, stance: 'guard' },
          { at: { point: 'Monumento' }, troops: [{ kind: 'ranged', count: 3 }], unit: agente, stance: 'guard' },
        ],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { point: 'Sanatorio' } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.36, v: 0.7 } },
          pedrada({ u: 0.7, v: 0.72 }, 1.4, 'inicio'),
        ],
        steps: [
          {
            title: 'Cruzá a la esquina',
            hint: 'Llevá a toda la columna hasta la esquina de la plaza.',
            objective: { kind: 'reach', at: { point: 'Esquina' }, radius: 2.6 },
            onStart: { say: [{ ...rulo, text: 'Los jubilados van al medio, la Vendedora pegada a ellos y los militantes adelante.' }] },
            waves: [
              { after: 15, event: { alert: '¡Pedrada!', hazards: [pedrada({ u: 0.68, v: 0.62 }), pedrada({ u: 0.6, v: 0.7 }, 1.2)] } },
              { after: 35, event: { alert: '¡Agentes por Yrigoyen!', squads: [{ team: 'enemy', at: { point: 'Yrigoyen' }, troops: [{ kind: 'melee', count: 3 }], unit: agente, stance: 'advance', to: { point: 'Esquina' } }] } },
            ],
          },
          {
            title: 'Bancá la fuente',
            hint: 'Tené la fuente mientras los jubilados recuperan el aire.',
            objective: { kind: 'hold', at: { point: 'Fuente' }, seconds: 50, radius: 3 },
            onStart: { say: [{ ...vendedora, text: 'Paremos en la fuente. Los montones de piedra sirven de pared: pónganse atrás.' }] },
            waves: [
              { after: 6, event: { alert: '¡Pedrada en la plaza!', hazards: [pedrada({ point: 'Fuente' }, 1.3), pedrada({ u: 0.52, v: 0.58 })] } },
              { after: 14, event: { alert: '¡El cordón avanza!', squads: [{ team: 'enemy', at: { point: 'Monumento' }, troops: [{ kind: 'melee', count: 4 }], unit: cordon, stance: 'advance', to: { point: 'Fuente' } }] } },
              {
                after: 32,
                event: {
                  alert: '¡Camión hidrante!',
                  say: [{ ...comisario, text: 'Mójenlos. Que se vayan a la casa. Con la jubilación nueva, mejor que se acostumbren a vivir con poco.' }],
                  squads: [{ team: 'enemy', at: { u: 0.2, v: 0.9 }, troops: [{ kind: 'tank', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'advance', to: { point: 'Fuente' }, tag: 'hidrante' }],
                },
              },
            ],
          },
          {
            title: 'Los jubilados al Congreso',
            hint: 'Llevá a los jubilados hasta la escalinata; alcanza con que lleguen la mitad.',
            objective: { kind: 'escort', tag: 'jubilados', at: { point: 'Escalinata' }, radius: 2.8, share: 0.5 },
            onStart: {
              alert: '¡El Comisario cierra la plaza!',
              say: [
                { ...comisario, text: 'Hasta acá llegaron. Detrás de esta valla no pasa nadie mayor de setenta. Ni nadie que cobre la mínima.' },
                { ...rulo, text: 'Entonces pasamos los de sesenta y nueve. A empujar, compañeros: el que se jubila mañana somos nosotros.' },
              ],
              squads: [{ team: 'enemy', at: { point: 'Plaza' }, troops: [{ kind: 'melee', count: 1 }], unit: comisarioUnit, stance: 'guard', tag: 'comisario' }],
              hazards: [pedrada({ u: 0.4, v: 0.42 }, 1.8), pedrada({ point: 'Plaza' }, 1.3)],
            },
            waves: [
              { after: 18, event: { alert: '¡Pedrada!', hazards: [pedrada({ u: 0.46, v: 0.5 }), pedrada({ u: 0.3, v: 0.36 }, 1.3)] } },
              { after: 28, event: { alert: '¡Agentes desde el Congreso!', squads: [{ team: 'enemy', at: { point: 'Escalinata' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'advance', to: { point: 'Plaza' } }] } },
              { after: 55, event: { alert: '¡Cordón por Rivadavia!', squads: [{ team: 'enemy', at: { u: 0.05, v: 0.6 }, troops: [{ kind: 'melee', count: 4 }], unit: cordon, stance: 'advance', to: { point: 'Plaza' } }] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'ton3',
    number: 3,
    title: 'Catorce',
    teaser: 'Catorce montones, una barricada y un diputado que duerme con dieta completa.',
    factionId: 'peronismo',
    mapId: 'plazaCongreso',
    mission: {
      ...shared,
      difficulty: 'hard',
      goal: 'Juntá las 14 toneladas de escombro, sacá al Comisario del medio y despertá al Diputado Dormilón antes de que vote dormido.',
      cast: 'Tu columna: Rulo, la Vendedora, 5 jubilados y 9 militantes. Enfrente: El Comisario, dos hidrantes y la guardia del Congreso.',
      briefing: [
        { ...rulo, text: 'Dicen que en la plaza quedaron catorce toneladas de piedra. Nadie contó cuántos millones les sacaron a los jubilados. Nosotros contamos todo.' },
        { ...vendedora, text: 'Con cada montón armamos la barricada. Y cuando esté, que el Dormilón se asome y vea la plaza.' },
        { ...diputadoDormilon, text: 'Zzz... cuando suene el timbre voto que sí... lo que diga el Fondo... lo que esté más cerca del botón... zzz' },
      ],
      victory: [
        { ...diputadoDormilon, text: '¿Eh? ¿Qué pasó? ¿Toda esta gente vino por mí? ...Pido un cuarto intermedio. Y un choripán. Lo pago con la dieta, que no la recortó nadie.' },
        { ...rulo, text: 'Catorce toneladas contadas, un diputado despierto y los jubilados en la escalinata. La ley salió igual, pero ahora saben que los miramos.' },
      ],
      defeat: [{ ...rulo, text: 'Votó dormido, como votan contra los pobres: sin mirar. Separá a la gente: unos juntan montones, otros cuidan a la Vendedora.' }],
      script: {
        level: 3,
        timeLimit: 840,
        player: [
          rulos({ point: 'Avenida de Mayo' }),
          { at: { u: 0.86, v: 0.9 }, troops: [{ kind: 'ranged', count: 1 }], unit: vendedoraUnit, tag: 'vendedora' },
          { at: { u: 0.8, v: 0.88 }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: jubilado },
          { at: { u: 0.88, v: 0.82 }, troops: [{ kind: 'melee', count: 6 }, { kind: 'ranged', count: 3 }], unit: militante },
        ],
        enemy: [
          { at: { point: 'Esquina' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'guard' },
          { at: { point: 'Fuente' }, troops: [{ kind: 'melee', count: 4 }], unit: cordon, stance: 'guard' },
          { at: { point: 'Monumento' }, troops: [{ kind: 'ranged', count: 3 }, { kind: 'melee', count: 2 }], unit: agente, stance: 'guard' },
          { at: { point: 'Escalinata' }, troops: [{ kind: 'melee', count: 4 }], unit: cordon, stance: 'hold', elite: 1.2 },
        ],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { point: 'Sanatorio' } },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.62, v: 0.9 } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.3, v: 0.5 } },
          ...toneladasSur.map((at) => pedrada(at, 0.9, 'tonelada')),
          ...toneladasNorte.map((at) => pedrada(at, 0.9, 'tonelada')),
        ],
        recruits: [
          {
            at: { u: 0.16, v: 0.16 },
            troops: [{ kind: 'ranged', count: 1 }],
            unit: dormilonUnit,
            tag: 'dormilon',
            radius: 3,
            say: [{ ...diputadoDormilon, text: '¿Ya es la hora? ¡Ah, cuánta gente! Si la plaza está llena, por algo será. Me quedo con ustedes. Mi mamá cobra la mínima, ahora que lo pienso.' }],
          },
        ],
        steps: [
          {
            title: 'Las primeras siete',
            hint: 'Pasá por cada montón de este lado de la plaza. Faltan {n}.',
            objective: { kind: 'collect', at: toneladasSur, radius: 1.8 },
            onStart: { say: [{ ...rulo, text: 'Siete montones de este lado. Repartí la gente: de a uno se junta más rápido, pero se pelea peor.' }] },
            waves: [
              { after: 25, event: { alert: '¡Agentes por Yrigoyen!', squads: [{ team: 'enemy', at: { point: 'Yrigoyen' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 1 }], unit: agente, stance: 'advance', to: { point: 'Esquina' } }] } },
              { after: 50, event: { alert: '¡Pedrada!', hazards: [pedrada({ u: 0.56, v: 0.68 }), pedrada({ u: 0.38, v: 0.76 }, 1.2)] } },
              { after: 70, event: { alert: '¡Cordón por Rivadavia!', squads: [{ team: 'enemy', at: { u: 0.05, v: 0.86 }, troops: [{ kind: 'melee', count: 4 }], unit: cordon, stance: 'advance', to: { point: 'Fuente' } }] } },
            ],
          },
          {
            title: 'Sacá al Comisario',
            hint: 'El Comisario y su hidrante cuidan la mitad de los montones. Sacalo del medio.',
            objective: { kind: 'destroy', tag: 'comisario' },
            onStart: {
              alert: '¡El Comisario y su hidrante!',
              say: [
                { ...comisario, text: 'Estos montones son prueba. Nadie toca nada hasta que llegue el perito. Las jubilaciones sí se pueden tocar, esas no son prueba de nada.' },
                { ...vendedora, text: 'El agua del hidrante empuja: entren por el costado y pegados a la parrilla.' },
              ],
              squads: [
                { team: 'enemy', at: { point: 'Plaza' }, troops: [{ kind: 'melee', count: 1 }], unit: comisarioUnit, stance: 'guard', tag: 'comisario' },
                { team: 'enemy', at: { point: 'Plaza' }, troops: [{ kind: 'melee', count: 3 }], unit: cordon, stance: 'guard' },
                { team: 'enemy', at: { u: 0.36, v: 0.28 }, troops: [{ kind: 'tank', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'guard' },
              ],
            },
            waves: [
              { after: 20, event: { alert: '¡Pedrada en la plaza!', hazards: [pedrada({ point: 'Plaza' }, 1.4), pedrada({ u: 0.4, v: 0.26 })] } },
              { after: 35, event: { alert: '¡Refuerzos desde el Congreso!', squads: [{ team: 'enemy', at: { point: 'Escalinata' }, troops: [{ kind: 'melee', count: 3 }, { kind: 'ranged', count: 2 }], unit: agente, stance: 'advance', to: { point: 'Plaza' } }] } },
            ],
          },
          {
            title: 'Las otras siete',
            hint: 'Ahora los montones del lado del Congreso. Faltan {n}.',
            objective: { kind: 'collect', at: toneladasNorte, radius: 1.8 },
            onStart: { say: [{ ...diputadoDormilon, text: '(se da vuelta en la banca)... mmm... ¿ya votamos? ...cinco minutitos más... zzz' }] },
            waves: [
              { after: 15, event: { alert: '¡Pedrada!', hazards: [pedrada({ u: 0.34, v: 0.44 }), pedrada({ u: 0.56, v: 0.3 }, 1.3)] } },
              { after: 30, event: { alert: '¡Otro hidrante por Yrigoyen!', squads: [{ team: 'enemy', at: { point: 'Yrigoyen' }, troops: [{ kind: 'tank', count: 1 }], unit: hidrante, gear: 'hydrant', stance: 'advance', to: { point: 'Monumento' } }] } },
              { after: 55, event: { alert: '¡La guardia baja la escalinata!', squads: [{ team: 'enemy', at: { point: 'Escalinata' }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }], unit: cordon, stance: 'advance', to: { point: 'Plaza' } }] } },
            ],
          },
          {
            title: 'Despertá al Dormilón',
            hint: 'Llegá hasta la banca del Diputado Dormilón, al lado de la escalinata.',
            objective: { kind: 'recruit', count: 1, tag: 'dormilon' },
            onStart: {
              alert: '¡La barricada está lista!',
              say: [
                { ...rulo, text: 'Catorce toneladas, contadas. Ahora que nos vea alguien de adentro. Las piedras se juntan; lo que se votó hoy cuesta más levantarlo.' },
                { ...diputadoDormilon, text: 'Zzz... ¿quién hace tanto ruido con ese bombo?... ¿los jubilados?... ¿todavía viven?... zzz' },
              ],
            },
            waves: [
              { after: 12, event: { alert: '¡La última guardia!', squads: [{ team: 'enemy', at: { u: 0.08, v: 0.24 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }], unit: cordon, stance: 'advance', to: { point: 'Escalinata' } }] } },
              { after: 35, event: { alert: '¡Pedrada en la escalinata!', hazards: [pedrada({ point: 'Escalinata' }, 1.4)] } },
            ],
          },
        ],
      },
    },
  },
];

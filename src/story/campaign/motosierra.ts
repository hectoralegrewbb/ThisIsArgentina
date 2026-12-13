import type { ChapterDef } from '../chapters';
import type { MissionAnchor, MissionSquad, SquadUnit } from '../missionScript';
import { ajustador, contadora, donaChela, rulo } from './cast';

/**
 * Capítulo 6 · La motosierra (2023). Rulo, ya jubilado, sale con el bombo más gastado que nunca.
 * Mecánica: recortes (GDD §7.8). El Ajustador corta algo de tu tropa cada tanto (el boleto, el
 * presupuesto, la salita) y lo recuperás tomando ministerios. La Contadora licúa todo; al final,
 * el jefe en tres fases corta lo que tenés y hay que adaptarse.
 */

const ruloUnit: SquadUnit = { name: 'Rulo', hp: 260, dmg: 15, speed: 1.05, passive: 'Jubilado, con el bombo más gastado que nunca. Toca igual', hero: 'ruloCanas' };
const chelaUnit: SquadUnit = { name: 'Doña Chela', hp: 220, dmg: 12, passive: 'Con los ruleros de siempre y la cacerola abollada de tantos años', hero: 'donaChela' };
const jubilado: SquadUnit = { name: 'Jubilado', hp: 100, dmg: 10, speed: 0.95, passive: 'Todos los miércoles en la plaza. Llueva o truene' };
const vecino: SquadUnit = { name: 'Vecino', hp: 95, dmg: 9, passive: 'Se suma porque a él también le cortaron algo' };
const ajustadorUnit: SquadUnit = { name: 'El Ajustador', hp: 1600, dmg: 26, speed: 0.9, passive: 'Corta todo lo que ve. La motosierra anda a nafta', hero: 'ajustador' };
const contadoraUnit: SquadUnit = { name: 'La Contadora', hp: 520, dmg: 10, speed: 0.95, passive: 'Licúa todo en el Excel: en su planilla, siempre da menos', hero: 'contadora' };
const custodio: SquadUnit = { name: 'Custodia', passive: 'Cuida que no se recupere nada' };
const recortador: SquadUnit = { name: 'Recortador', passive: 'Tijera en mano: viene a cerrar el ministerio' };

const rulos = (at: MissionAnchor): MissionSquad => ({ at, troops: [{ kind: 'melee', count: 1 }], unit: ruloUnit, tag: 'rulo' });
const guards = (at: MissionAnchor, count = 2): MissionSquad & { team: 'enemy' } => ({ team: 'enemy', at, troops: [{ kind: 'melee', count }, { kind: 'ranged', count: 1 }], unit: custodio, stance: 'guard' });
const cutters = (from: MissionAnchor, to: MissionAnchor, count = 3): MissionSquad & { team: 'enemy' } => ({
  team: 'enemy',
  at: from,
  troops: [{ kind: 'melee', count }, { kind: 'ranged', count: 1 }],
  unit: recortador,
  stance: 'advance',
  to,
});

const shared = { leaderId: 'elPinguino', enemyFactionId: 'liberales', enemyLeaderId: 'elEconomista', difficulty: 'normal', beats: {} } as const;

const ministeriosJulio: MissionAnchor[] = [{ point: 'Corrientes' }, { point: 'Teatro Colón' }, { point: 'Retiro' }, { point: 'Constitución' }];

export const motosierra: ChapterDef[] = [
  {
    id: 'mot1',
    number: 1,
    title: 'Ministerios',
    teaser: 'Prometieron que el ajuste lo pagaba la casta. Adiviná quién está en la fila del recorte.',
    factionId: 'k',
    mapId: 'nueveDeJulio',
    mission: {
      ...shared,
      difficulty: 'easy',
      goal: 'Sumá a Doña Chela, recuperá ministerios antes de que te recorten todo y bancá el Obelisco.',
      cast: 'Tu columna: Rulo y los jubilados de los miércoles. Enfrente: los recortadores de El Ajustador.',
      briefing: [
        { ...rulo, text: 'Diciembre de 2023. Me jubilé y me dieron un bono para una pizza. Chica. Sin muzzarella. Resulta que la casta era yo.' },
        { ...ajustador, text: '¡No hay plata! Para ustedes. Vamos a recortar el boleto, el presupuesto y la salita. A los de arriba les bajo los impuestos, que sufren mucho.' },
        { ...rulo, text: 'Cada tanto nos corta algo: mirá las fichas del objetivo. Si tomamos un ministerio celeste, lo recuperamos.' },
      ],
      victory: [
        { ...donaChela, text: 'El Obelisco es nuestro. La cacerola ya no suena igual, pero suena. Con la heladera vacía siempre suena mejor.' },
        { ...ajustador, text: 'Esto es un recorte temporal de mi recorte. Ya vuelvo con algo más grande. El mercado me quiere; ustedes no son el mercado.' },
      ],
      defeat: [{ ...rulo, text: 'Nos recortaron hasta las ganas. Esta vez, a los ministerios primero: lo que es público se defiende ocupándolo.' }],
      script: {
        level: 1,
        timeLimit: 780,
        cuts: { every: 55, order: ['speed', 'damage', 'armor'], offices: ministeriosJulio, officeSeconds: 5 },
        player: [
          rulos({ u: 0.86, v: 0.86 }),
          { at: { u: 0.84, v: 0.88 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 2 }], unit: jubilado },
        ],
        enemy: [guards({ point: 'Corrientes' }), guards({ point: 'Retiro' }), guards({ point: 'Teatro Colón' }, 3)],
        hazards: [
          { kind: 'cure', cure: 'kiosk', at: { u: 0.72, v: 0.86 } },
          { kind: 'heal', at: { u: 0.55, v: 0.78 }, radius: 2.2, perSecond: 0.03, tag: 'olla' },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.3, v: 0.5 } },
        ],
        recruits: [
          {
            at: { u: 0.62, v: 0.86 },
            troops: [{ kind: 'ranged', count: 1 }],
            unit: chelaUnit,
            tag: 'chela',
            say: [
              { ...donaChela, text: '¿Qué hacés, Rulo? ¿Vos también estás de vuelta? En 2001 golpeábamos la cacerola porque estaba vacía. Ahora también. Dale.' },
              { ...rulo, text: 'Y me traje a los del miércoles. Todas las semanas los muelen a palos frente al Congreso y todas las semanas vuelven. Eso es casta.' },
            ],
          },
          { at: { u: 0.6, v: 0.92 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'ranged', count: 1 }], unit: vecino, tag: 'vecinos' },
        ],
        steps: [
          {
            title: 'Sumá a Doña Chela',
            hint: 'Doña Chela espera con la cacerola cerca de la olla.',
            objective: { kind: 'recruit', count: 1, tag: 'chela' },
            onStart: { say: [{ ...rulo, text: 'Primero, Doña Chela. Sin ella no hay ruido.' }] },
            waves: [{ after: 30, event: { alert: '¡Recortadores en la avenida!', squads: [cutters({ point: 'Constitución' }, { u: 0.7, v: 0.86 })] } }],
          },
          {
            title: 'Recuperá ministerios',
            hint: 'Quedate en un ministerio celeste hasta llenar la barra. Faltan {n}.',
            objective: { kind: 'offices', count: 2 },
            onStart: { say: [{ ...donaChela, text: 'Los ministerios celestes: si nos quedamos un rato en cada uno, nos devuelven lo que nos sacaron. El Estado somos nosotros, no la planilla.' }] },
            waves: [
              { after: 25, event: { alert: '¡Vienen a cerrar Corrientes!', squads: [cutters({ point: 'Teatro Colón' }, { point: 'Corrientes' })] } },
              { after: 70, event: { squads: [cutters({ point: 'Retiro' }, { u: 0.5, v: 0.5 }, 4)] } },
            ],
          },
          {
            title: 'Bancá el Obelisco',
            hint: 'Quedate en el Obelisco sin recortadores cerca.',
            objective: { kind: 'hold', at: { u: 0.5, v: 0.5 }, seconds: 45, radius: 3 },
            onStart: {
              say: [{ ...ajustador, text: '¿Al Obelisco? El Obelisco es gasto. Lo vamos a privatizar y alquilar para publicidad. Del banco de un amigo, de paso.' }],
              squads: [guards({ u: 0.5, v: 0.42 }, 3)],
            },
            waves: [
              { after: 12, event: { alert: '¡Más recortadores!', squads: [cutters({ point: 'Retiro' }, { u: 0.5, v: 0.5 }, 4)] } },
              { after: 30, event: { squads: [cutters({ point: 'Teatro Colón' }, { u: 0.5, v: 0.5 }, 3), cutters({ point: 'Constitución' }, { u: 0.5, v: 0.5 }, 2)] } },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'mot2',
    number: 2,
    title: 'Licuadora',
    teaser: 'La Contadora licúa sueldos y jubilaciones. Los dólares de los grandes, no: esos se fugan solos.',
    factionId: 'k',
    mapId: 'bancoCentral',
    mission: {
      ...shared,
      goal: 'Bancá en tres esquinas del Banco Central, una tras otra, mientras La Contadora recorta cada vez más rápido.',
      cast: 'Tu columna: Rulo, Doña Chela y los jubilados. Enfrente: La Contadora, su custodia y los recortadores.',
      briefing: [
        { ...contadora, text: 'Buenas. Hice una planilla: si te quedás donde estás, te licúo. Si te movés, también. Los de arriba no están en la planilla: están en el blanqueo.' },
        { ...rulo, text: 'Esta corta más seguido que el otro. Hay que ir de esquina en esquina y recuperar ministerios en el camino.' },
      ],
      victory: [
        { ...contadora, text: 'No me cierra el Excel. Ustedes no estaban en ninguna celda. Los pobres eran un número negativo y daba lindo.' },
        { ...donaChela, text: 'Nosotros somos la celda de abajo, mi amor. La que sostiene todo. Sin nosotros tu superávit es un dibujo.' },
      ],
      defeat: [{ ...donaChela, text: 'Nos licuaron. El déficit cero lo pusimos nosotros. Recuperá los ministerios entre esquina y esquina: cada recorte cuenta.' }],
      script: {
        level: 2,
        timeLimit: 840,
        cuts: { every: 40, order: ['damage', 'armor', 'speed'], offices: [{ point: 'Basílica' }, { point: 'Casa de Moneda' }, { u: 0.5, v: 0.85 }], officeSeconds: 5 },
        player: [
          rulos({ u: 0.86, v: 0.6 }),
          { at: { u: 0.88, v: 0.62 }, troops: [{ kind: 'ranged', count: 1 }], unit: chelaUnit, tag: 'chela' },
          { at: { u: 0.88, v: 0.58 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 3 }], unit: jubilado },
        ],
        enemy: [guards({ point: 'Reconquista' }), guards({ point: 'Basílica' }), guards({ point: 'Casa de Moneda' }, 3)],
        hazards: [
          { kind: 'cure', cure: 'hospital', at: { u: 0.9, v: 0.42 } },
          { kind: 'heal', at: { u: 0.7, v: 0.82 }, radius: 2.2, perSecond: 0.03, tag: 'olla' },
          { kind: 'cure', cure: 'kiosk', at: { u: 0.3, v: 0.3 } },
        ],
        steps: [
          {
            title: 'Bancá San Martín',
            hint: 'Quedate en la esquina de San Martín.',
            objective: { kind: 'hold', at: { point: 'San Martín' }, seconds: 30, radius: 2.6 },
            onStart: { say: [{ ...rulo, text: 'Primera esquina: San Martín. Cuando se llene, a la siguiente.' }] },
            waves: [{ after: 10, event: { alert: '¡La custodia sale a buscarte!', squads: [cutters({ point: 'Casa de Moneda' }, { point: 'San Martín' })] } }],
          },
          {
            title: 'Bancá Reconquista',
            hint: 'Cambiá de esquina: Reconquista.',
            objective: { kind: 'hold', at: { point: 'Reconquista' }, seconds: 35, radius: 2.6 },
            onStart: {
              cut: ['damage'],
              say: [
                { ...contadora, text: 'Se movieron. Lo anoto como gasto de transporte. Y les recorto el presupuesto, por las dudas. A las grandes empresas les mando un régimen de incentivo.' },
              ],
              squads: [{ team: 'enemy', at: { point: 'Basílica' }, troops: [{ kind: 'ranged', count: 1 }], unit: contadoraUnit, stance: 'guard', tag: 'contadora' }],
            },
            waves: [
              { after: 12, event: { alert: '¡Recortadores!', squads: [cutters({ point: 'San Martín' }, { point: 'Reconquista' }, 4)] } },
              { after: 28, event: { squads: [cutters({ point: 'Casa de Moneda' }, { point: 'Reconquista' })] } },
            ],
          },
          {
            title: 'Sacá a La Contadora',
            hint: 'Ganale a La Contadora antes de que licúe todo.',
            objective: { kind: 'destroy', tag: 'contadora' },
            onStart: {
              alert: '¡La Contadora se planta!',
              say: [{ ...contadora, text: 'Último cierre del mes. Si me ganan, me tengo que ir a mi casa a rehacer la planilla. Mi casa en Miami, aclaro.' }],
              squads: [guards({ point: 'Basílica' }, 3)],
            },
            waves: [{ after: 20, event: { alert: '¡Más custodia!', squads: [cutters({ point: 'Casa de Moneda' }, { point: 'Basílica' }, 4)] } }],
          },
        ],
      },
    },
  },
  {
    id: 'mot3',
    number: 3,
    title: 'La motosierra',
    teaser: 'El Ajustador en persona, con la motosierra en marcha. Tres cortes, tres fases y ni un rasguño a los que más tienen.',
    factionId: 'k',
    mapId: 'casaRosadaAdentro',
    mission: {
      ...shared,
      difficulty: 'hard',
      goal: 'Aguantá los tres cortes de El Ajustador: recuperá los salones y ganale antes de que corte todo.',
      cast: 'Tu columna: Rulo, Doña Chela, jubilados y vecinos. Enfrente: El Ajustador y su motosierra.',
      briefing: [
        { ...ajustador, text: 'Bienvenidos a la casa. Les aviso: acá adentro todo es gasto. Ustedes también. Los fondos de inversión, en cambio, son visitas.' },
        { ...rulo, text: 'Cada fase nos corta algo distinto. Los salones celestes devuelven lo último que perdimos.' },
        { ...donaChela, text: 'Y la motosierra anda a nafta. Nafta liberada, a precio de Nueva York con sueldo de acá. A alguno se le va a terminar primero.' },
      ],
      victory: [
        { ...ajustador, text: '¿Cómo que se terminó la nafta? ¡Si la nafta la liberé yo! ¡Mercado, ayudame! ...¿Mercado?' },
        { ...rulo, text: 'Se quedó sin nafta, sin recortes y sin mercado que lo salve. Nosotros seguimos: todos los miércoles. La organización no se licúa.' },
        { ...donaChela, text: 'Ahora sí, Rulo. Falta una sola cosa en esta historia: que algo nos salga bien a todos juntos. Sin patrón, sin Fondo y sin planilla.' },
      ],
      defeat: [{ ...rulo, text: 'Nos cortó todo menos la dignidad. Recuperá un salón después de cada corte, y peleá cerca de la olla.' }],
      script: {
        level: 3,
        timeLimit: 900,
        cuts: { every: 70, order: ['armor', 'speed', 'damage'], offices: [{ point: 'Salón de los Bustos' }, { point: 'Salón Blanco' }, { point: 'Patio de las Palmeras' }], officeSeconds: 6 },
        player: [
          rulos({ u: 0.85, v: 0.85 }),
          { at: { u: 0.86, v: 0.82 }, troops: [{ kind: 'ranged', count: 1 }], unit: chelaUnit, tag: 'chela' },
          { at: { u: 0.82, v: 0.86 }, troops: [{ kind: 'melee', count: 4 }, { kind: 'ranged', count: 3 }], unit: jubilado },
          { at: { u: 0.88, v: 0.88 }, troops: [{ kind: 'melee', count: 2 }, { kind: 'tank', count: 1 }], unit: vecino },
        ],
        enemy: [guards({ point: 'Salón de los Bustos' }), guards({ point: 'Salón Blanco' }), guards({ u: 0.5, v: 0.5 }, 3)],
        hazards: [
          { kind: 'heal', at: { point: 'Patio de Honor' }, radius: 2.4, perSecond: 0.035, tag: 'olla' },
          { kind: 'cure', cure: 'hospital', at: { u: 0.9, v: 0.62 } },
          { kind: 'cure', cure: 'milanesa', at: { u: 0.62, v: 0.9 } },
        ],
        steps: [
          {
            title: 'Primer corte',
            hint: 'Llegá al Salón de los Bustos.',
            objective: { kind: 'reach', at: { point: 'Salón de los Bustos' }, radius: 2.6 },
            onStart: {
              cut: ['speed'],
              say: [{ ...ajustador, text: '¡Primer corte! El boleto. Caminen, que hace bien. Yo voy en helicóptero, que es más eficiente.' }],
            },
            waves: [{ after: 20, event: { alert: '¡Recortadores!', squads: [cutters({ point: 'Salón Blanco' }, { point: 'Salón de los Bustos' })] } }],
          },
          {
            title: 'Segundo corte',
            hint: 'Recuperá salones mientras El Ajustador corta. Faltan {n}.',
            objective: { kind: 'offices', count: 2 },
            onStart: {
              cut: ['armor'],
              alert: '¡Cerraron la salita!',
              say: [{ ...ajustador, text: 'Segundo corte: la salita. Si se lastiman, que se curen con el mercado. El que no puede pagar, es porque no se esforzó.' }],
            },
            waves: [
              { after: 15, event: { squads: [cutters({ point: 'Patio de las Palmeras' }, { point: 'Salón Blanco' }, 4)] } },
              { after: 50, event: { alert: '¡Más recortadores!', squads: [cutters({ u: 0.5, v: 0.5 }, { point: 'Salón de los Bustos' }, 4)] } },
            ],
          },
          {
            title: 'La motosierra',
            hint: 'Ganale a El Ajustador antes de que se le termine la paciencia (a vos).',
            objective: { kind: 'destroy', tag: 'ajustador' },
            onStart: {
              cut: ['damage'],
              alert: '¡El Ajustador arranca la motosierra!',
              say: [
                { ...ajustador, text: '¡Tercer corte! La universidad, la ciencia y los remedios. Y ahora vengo yo en persona. ¡RRRRRRRRRN!' },
                { ...rulo, text: 'El último salón nos devuelve algo. ¡Y la olla del patio cura! Lo que el ajuste rompe, el barrio lo cocina.' },
              ],
              squads: [
                { team: 'enemy', at: { u: 0.5, v: 0.5 }, troops: [{ kind: 'melee', count: 1 }], unit: ajustadorUnit, stance: 'advance', to: { point: 'Patio de Honor' }, tag: 'ajustador' },
                guards({ u: 0.46, v: 0.54 }, 3),
              ],
            },
            waves: [
              { after: 25, event: { alert: '¡Refuerzos del Ajustador!', squads: [cutters({ point: 'Salón Blanco' }, { point: 'Patio de Honor' }, 4)] } },
              { after: 55, event: { squads: [cutters({ point: 'Patio de las Palmeras' }, { point: 'Patio de Honor' }, 4)] } },
            ],
          },
        ],
      },
    },
  },
];

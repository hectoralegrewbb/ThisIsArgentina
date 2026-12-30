import type { MissionAnchor, MissionSquad, SquadUnit } from '../missionScript';
import type { SideGoal } from '../sideGoals';
import { contadora, donaChela, donCosecha, hinchada, rulito, rulo, tiaPocha, vendedora } from './cast';

/**
 * Changas de la campaña (GDD §7.12): una o dos por misión, fuera del camino principal. La de una
 * misión que no cierra el capítulo deja un favor para la siguiente.
 */

/** Casilla de un mapa de `size`×`size` en coordenadas normalizadas. */
const cell = (col: number, row: number, size: number): MissionAnchor => ({ u: (col + 0.5) / size, v: (row + 0.5) / size });
const big = (col: number, row: number): MissionAnchor => cell(col, row, 38);
const mid = (col: number, row: number): MissionAnchor => cell(col, row, 29);

type Team = 'player' | 'enemy';
const squad = (team: Team, at: MissionAnchor, melee: number, ranged = 0, unit?: SquadUnit): MissionSquad & { team: Team } => ({
  team,
  at,
  troops: [
    ...(melee > 0 ? [{ kind: 'melee' as const, count: melee }] : []),
    ...(ranged > 0 ? [{ kind: 'ranged' as const, count: ranged }] : []),
  ],
  unit,
  ...(team === 'enemy' ? { stance: 'guard' as const } : {}),
});

const camillero: SquadUnit = { name: 'Camillero', support: 'heal', passive: 'No pelea: cura de a poco a los de al lado' };

const changas: Record<string, SideGoal[]> = {
  // ── Capítulo 1 · Diciembre negro ──
  dic1: [
    {
      id: 'bombo',
      title: 'El bombo de repuesto',
      hint: 'Hay algo tirado al costado de las vías.',
      hidden: true,
      task: { kind: 'visit', at: big(14, 30) },
      reward: { squads: [squad('player', big(14, 30), 2)] },
      rewardText: 'Se suman 2 compañeros',
      say: [{ ...rulo, text: '¡Mi bombo viejo! Lo di por perdido en el 89. Suena peor que nunca: perfecto.' }],
      favor: { text: 'El bombo de repuesto: 2 compañeros más desde el arranque.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
    {
      id: 'nadieSeQueda',
      title: 'Que no falte nadie',
      hint: 'Ganá con 6 bajas o menos.',
      task: { kind: 'losses', max: 6 },
      rewardText: 'Llegan enteros a la 9 de Julio',
      favor: { text: 'Nadie quedó atrás: 2 más se quedan en la columna.', squads: [{ troops: [{ kind: 'ranged', count: 2 }] }] },
    },
  ],
  dic2: [
    {
      id: 'libros',
      title: 'El puesto de libros',
      hint: 'Sacá la valla que le tapa el puesto al librero.',
      task: { kind: 'destroy', tag: 'vallaLibros', at: mid(3, 23) },
      stage: { structures: [{ team: 'enemy', at: mid(3, 23), name: 'Valla del puesto', hp: 160, tag: 'vallaLibros' }], squads: [squad('enemy', mid(4, 21), 2)] },
      reward: { hazards: [{ kind: 'cure', cure: 'milanesa', at: mid(5, 24) }] },
      rewardText: 'El librero convida una milanesa',
      say: [{ ...donaChela, text: 'Los libros no se tocan. Los usados, menos: ya sufrieron bastante.' }],
      favor: { text: 'El librero corre la voz: hay un kiosco abierto cerca de la largada.', hazards: [{ kind: 'cure', cure: 'kiosk', at: mid(22, 23) }] },
    },
  ],
  dic3: [
    {
      id: 'campanas',
      title: 'Las campanas',
      hint: 'Aguantá 8 segundos al lado de la Catedral.',
      task: { kind: 'hold', at: mid(4, 21), seconds: 8 },
      stage: { squads: [squad('enemy', mid(4, 21), 2)] },
      reward: { squads: [squad('player', mid(4, 22), 3)] },
      rewardText: 'Bajan 3 vecinos al oír las campanas',
      say: [{ ...donaChela, text: '¿Escuchás? Cuando suenan a esta hora, sale todo el barrio. Los que duermen la siesta, también.' }],
      favor: { text: 'Con las campanas, dos agentes se fueron a su casa.', thin: 2 },
    },
  ],
  dic4: [
    {
      id: 'puertaServicio',
      title: 'La puerta de servicio',
      hint: 'Por el fondo entra el que trae el pan.',
      hidden: true,
      task: { kind: 'visit', at: mid(3, 6) },
      reward: { squads: [squad('player', mid(3, 6), 3)], hazards: [{ kind: 'cure', cure: 'choripan', at: mid(4, 8) }] },
      rewardText: 'Se suman 3 del personal y traen un choripán',
    },
  ],

  // ── Capítulo 2 · Hiperinflación ──
  hip1: [
    {
      id: 'fiado',
      title: 'El almacén que fía',
      hint: 'Queda uno solo en todo Rosario.',
      hidden: true,
      task: { kind: 'visit', at: mid(4, 22) },
      reward: { freezePrices: 20, hazards: [{ kind: 'cure', cure: 'choripan', at: mid(6, 23) }] },
      rewardText: 'Precios quietos 20 segundos y un choripán',
      say: [{ ...rulito, text: 'Anota todo en una libreta. El precio lo pone con lápiz, por las dudas.' }],
      favor: { text: 'La libreta del almacén: dos vecinos que deben favores.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  hip2: [
    {
      id: 'cajeras',
      title: 'Las cajeras del súper',
      hint: 'Quedaron encerradas con la remarcadora prendida.',
      task: { kind: 'recruit', tag: 'cajeras', at: mid(3, 26) },
      stage: { recruits: [{ at: mid(3, 26), troops: [{ kind: 'ranged', count: 3 }], tag: 'cajeras' }], squads: [squad('enemy', mid(5, 24), 2)] },
      rewardText: 'Se suman 3 cajeras',
      say: [{ ...tiaPocha, text: 'Ocho horas marcando y remarcando. Si alguien sabe dónde duele, son ellas.' }],
      favor: { text: 'Las cajeras saben los horarios: un guardia menos en la puerta.', thin: 1, squads: [{ troops: [{ kind: 'ranged', count: 1 }] }] },
    },
  ],
  hip3: [
    {
      id: 'etiquetasViejas',
      title: 'Las etiquetas viejas',
      hint: 'Rompé el depósito: sin etiquetas no se remarca.',
      task: { kind: 'destroy', tag: 'deposito', at: mid(26, 7) },
      stage: { structures: [{ team: 'enemy', at: mid(26, 7), name: 'Depósito de etiquetas', hp: 200, tag: 'deposito' }], squads: [squad('enemy', mid(24, 7), 2)] },
      reward: { freezePrices: 25 },
      rewardText: 'Precios quietos 25 segundos',
    },
  ],

  // ── Capítulo 3 · El campo ──
  cam1: [
    {
      id: 'fideos',
      title: 'Los fideos del camión',
      hint: 'Llevá gente al galpón del este: hay hambre y hay fideos.',
      task: { kind: 'visit', at: mid(26, 26) },
      reward: { hazards: [{ kind: 'cure', cure: 'milanesa', at: mid(24, 26) }] },
      rewardText: 'A cambio, una milanesa',
      say: [{ ...rulo, text: 'Entregados. No al que los pidió, pero entregados.' }],
      favor: { text: 'Los del galpón devuelven la gauchada: 2 chacareros más.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  cam2: [
    {
      id: 'tambo',
      title: 'La tranquera del tambo',
      hint: 'Rompé el candado: hay tamberos del otro lado.',
      task: { kind: 'destroy', tag: 'tranquera', at: mid(4, 11) },
      stage: { structures: [{ team: 'enemy', at: mid(4, 11), name: 'Tranquera con candado', hp: 180, tag: 'tranquera' }], squads: [squad('enemy', mid(6, 10), 2)] },
      reward: { squads: [squad('player', mid(4, 13), 3)] },
      rewardText: 'Se suman 3 tamberos',
      say: [{ ...donCosecha, text: 'Las vacas no esperan. Ellos tampoco.' }],
      favor: { text: 'Los tamberos avisan por radio: dos contrapiquetes no llegan a Rosario.', thin: 2 },
    },
  ],
  cam3: [
    {
      id: 'radio',
      title: 'La radio del pueblo',
      hint: 'Aguantá 8 segundos en la antena.',
      task: { kind: 'hold', at: mid(3, 23), seconds: 8 },
      stage: { squads: [squad('enemy', mid(3, 23), 2)] },
      reward: { squads: [squad('player', mid(4, 24), 2, 1)], hazards: [{ kind: 'cure', cure: 'choripan', at: mid(5, 22) }] },
      rewardText: 'Se suman 3 oyentes con un choripán',
    },
  ],

  // ── Capítulo 4 · Las 14 toneladas ──
  ton1: [
    {
      id: 'termo',
      title: 'El termo olvidado',
      hint: 'Alguien lo dejó en un banco, del lado de la confitería.',
      hidden: true,
      task: { kind: 'visit', at: big(6, 28) },
      reward: { hazards: [{ kind: 'cure', cure: 'choripan', at: big(8, 27) }] },
      rewardText: 'Un choripán a cambio del termo',
      say: [{ ...vendedora, text: '¡Mi termo! Cuarenta años juntos. Tomá, invita la casa.' }],
      favor: { text: 'La dueña del termo trae a dos conocidos.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  ton2: [
    {
      id: 'camilleros',
      title: 'Los camilleros',
      hint: 'Están trabados del otro lado de Yrigoyen.',
      task: { kind: 'recruit', tag: 'camilleros', at: big(31, 7) },
      stage: { recruits: [{ at: big(31, 7), troops: [{ kind: 'melee', count: 2 }], tag: 'camilleros', unit: camillero }], squads: [squad('enemy', big(30, 10), 3)] },
      rewardText: 'Se suman 2 camilleros que curan',
      favor: { text: 'Un camillero se queda con la columna y hay un minuto más.', squads: [{ troops: [{ kind: 'melee', count: 1 }], unit: camillero }], seconds: 60 },
    },
  ],
  ton3: [
    {
      id: 'despertador',
      title: 'El despertador del Diputado',
      hint: 'Suena hace una hora en alguna oficina.',
      hidden: true,
      task: { kind: 'visit', at: big(31, 5) },
      reward: { squads: [squad('player', big(31, 5), 3, 1)] },
      rewardText: 'Se suman 4 empleados que no podían trabajar',
    },
  ],

  // ── Capítulo 5 · Vacunatorio VIP ──
  vac1: [
    {
      id: 'planilla',
      title: 'La planilla de turnos',
      hint: 'La dejaron arriba de un banco, lejos de la fila.',
      task: { kind: 'visit', at: big(14, 36) },
      reward: { hazards: [{ kind: 'pass', at: big(16, 35), seconds: 14 }] },
      rewardText: 'Una credencial de amigo de 14 segundos',
      favor: { text: 'Con la planilla sabés quién falta: hay una credencial de más.', hazards: [{ kind: 'pass', at: big(14, 11), seconds: 12 }] },
    },
  ],
  vac2: [
    {
      id: 'cafe',
      title: 'La máquina de café',
      hint: 'La del pasillo del fondo es la única que anda.',
      hidden: true,
      task: { kind: 'visit', at: big(2, 15) },
      reward: { hazards: [{ kind: 'cure', cure: 'milanesa', at: big(3, 16) }] },
      rewardText: 'Café y una milanesa para todos',
      favor: { text: 'El del café era vecino: baja con uno más.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  vac3: [
    {
      id: 'camara',
      title: 'La cámara del noticiero',
      hint: 'El camarógrafo se perdió en la otra punta.',
      task: { kind: 'visit', at: big(3, 33) },
      reward: { squads: [squad('player', big(3, 33), 1, 2)] },
      rewardText: 'Se suman 3 del noticiero',
    },
  ],

  // ── Capítulo 6 · La motosierra ──
  mot1: [
    {
      id: 'biblioteca',
      title: 'La biblioteca del barrio',
      hint: 'Aguantá 8 segundos en la puerta.',
      task: { kind: 'hold', at: mid(3, 17), seconds: 8 },
      stage: { squads: [squad('enemy', mid(3, 17), 2)] },
      reward: { hazards: [{ kind: 'cure', cure: 'choripan', at: mid(4, 19) }] },
      rewardText: 'La cooperadora trae un choripán',
      say: [{ ...donaChela, text: 'Está abierta desde 1920. Si no la cerró la humedad, no la cierra nadie.' }],
      favor: { text: 'Dos lectores se suman a la próxima.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  mot2: [
    {
      id: 'calculadora',
      title: 'La calculadora de repuesto',
      hint: 'La Contadora la busca desde el lunes.',
      hidden: true,
      task: { kind: 'visit', at: mid(3, 26) },
      reward: { squads: [squad('player', mid(4, 26), 2)] },
      rewardText: 'Se suman 2 de mesa de entradas',
      say: [{ ...contadora, text: '(a lo lejos) ¿Quién dividió por cero? ¿Quién fue?' }],
      favor: { text: 'Las cuentas no cierran: dos custodios menos y 60 segundos más.', thin: 2, seconds: 60 },
    },
  ],
  mot3: [
    {
      id: 'patio',
      title: 'El personal del patio',
      hint: 'Aguantá 8 segundos en el patio del fondo.',
      task: { kind: 'hold', at: mid(3, 25), seconds: 8 },
      stage: { squads: [squad('enemy', mid(3, 25), 2)] },
      reward: { squads: [squad('player', mid(4, 26), 3)] },
      rewardText: 'Se suman 3 del personal',
    },
  ],

  // ── Capítulo 7 · La Scaloneta ──
  sca1: [
    {
      id: 'camiseta',
      title: 'La camiseta de la suerte',
      hint: 'Sin lavar desde el primer partido. No se discute.',
      hidden: true,
      task: { kind: 'visit', at: big(26, 27) },
      reward: { hazards: [{ kind: 'cure', cure: 'choripan', at: big(27, 29) }] },
      rewardText: 'Un choripán de cábala',
      favor: { text: 'La cábala funciona: 2 hinchas más.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  sca2: [
    {
      id: 'papelitos',
      title: 'Papelitos para todos',
      hint: 'Hay bolsas de papelitos al fondo de la avenida.',
      task: { kind: 'visit', at: mid(3, 26) },
      reward: { squads: [squad('player', mid(3, 26), 2)] },
      rewardText: 'Se suman 2 hinchas',
      say: [{ ...hinchada, text: '¡Papelitos! Mañana barremos. Bueno, pasado.' }],
      favor: { text: 'Quedaron papelitos y dos hinchas con ganas.', squads: [{ troops: [{ kind: 'melee', count: 2 }] }] },
    },
  ],
  sca3: [
    {
      id: 'foto',
      title: 'La foto grupal',
      hint: 'El fotógrafo espera en la otra esquina.',
      task: { kind: 'visit', at: mid(23, 4) },
      reward: { squads: [squad('player', mid(23, 4), 2)] },
      rewardText: 'Se suman 2 que salieron en la foto',
    },
  ],
};

export const sideGoalsOf = (missionId: string): SideGoal[] => changas[missionId] ?? [];

import { makeUnit } from '../units/types';
import { makeBuilding, type FactionDef } from './types';

const buildings: FactionDef['buildings'] = [
  makeBuilding(makeUnit('structure', 'bunker', 'Bunker', 'Defensa estática con torreta', { hp: 900, dmg: 15, range: 6, buildTime: 25 }), 'hall', {}),
  makeBuilding(makeUnit('structure', 'torreDeVigilancia', 'Torre de Vigilancia', 'Tira de lejísimos, pero aguanta poco', { hp: 450, cost: 110, dmg: 10, range: 7.5 }), 'tower', {}),
  makeBuilding(makeUnit('structure', 'comisaria', 'Comisaría', '+25% de producción y +1 de Influencia por segundo', { hp: 700, cost: 120 }), 'office', { production: 0.25, income: 1 }),
];

export const derecha: FactionDef = {
  id: 'derecha',
  name: 'Derecha',
  identity: 'Defensa, disciplina y fuego pesado.',
  palette: { primary: '#2f5fd0', secondary: '#ffffff', accent: '#d4a83a' },
  units: {
    melee: makeUnit('melee', 'infanteriaDeLinea', 'Infantería de Línea', 'Alta defensa', { hp: 120, dmg: 11, speed: 1, buildTime: 8 }),
    ranged: makeUnit('ranged', 'francotiradorDeElite', 'Francotirador de Elite', 'Daño alto, lento', { hp: 55, dmg: 18, range: 6, speed: 0.8, buildTime: 10 }),
    tank: makeUnit('tank', 'tanqueDeAsalto', 'Tanque de Asalto', 'Lento, mucha armadura', { hp: 450, dmg: 58, speed: 0.5, buildTime: 28 }),
    structure: buildings[0],
  },
  extras: {
    melee: makeUnit('melee', 'grupoAntidisturbios', 'Grupo Antidisturbios', 'Escudo de línea: recibe 35% menos de daño', { hp: 210, dmg: 9, speed: 0.9, cost: 75, buildTime: 11 }),
    ranged: makeUnit('ranged', 'artilleroDeMortero', 'Artillero de Mortero', 'Fuego indirecto con daño en área, el de más alcance del juego', { hp: 60, dmg: 20, range: 7, speed: 0.7, cost: 100, buildTime: 15 }),
    tank: makeUnit('tank', 'blindadoDeEscolta', 'Blindado de Escolta', 'Escolta: los aliados cerca reciben 12% menos de daño', { hp: 480, dmg: 29, range: 3, speed: 0.75, cost: 165, buildTime: 26 }),
  },
  motto: '"Primero, el orden." Lentos, blindados y de fuego pesado.',
  aiMix: { melee: 0.45, ranged: 0.3, tank: 0.25 },
  buildings,
  leaders: [
    { id: 'laMinistra', name: 'La Ministra del Orden', icon: '🚓', blurb: 'Ministra del protocolo antipiquete. Para ella una calle cortada es una guerra y un jubilado, un sospechoso.', perk: 'Infantería con +15% de vida y Tanques de Asalto con +25%', quote: 'El que las hace, las paga.', bonus: { hp: { melee: 1.15, tank: 1.25 } } },
    { id: 'elComisario', name: 'El Comisario', icon: '🔦', blurb: 'Comisario de la vieja escuela: vista gorda con los de arriba, mano dura con los de abajo.', perk: 'Francotiradores con +25% de daño', quote: 'Circulen, que acá no pasó nada.', bonus: { dmg: { ranged: 1.25 } } },
    { id: 'elIntendente', name: 'El Intendente de Mano Dura', icon: '🧱', blurb: 'Intendente de mano dura del conurbano. Una cámara en cada esquina y ninguna en la oficina de compras.', perk: '+150 de Influencia al empezar', quote: 'Acá se trabaja y se respeta.', bonus: { startInfluence: 150 } },
  ],
  abilities: [
    { id: 'ordenCerrado', name: 'Orden Cerrado', description: 'Tu ejército recibe 40% menos de daño 10 s.', level: 1, cooldownMs: 14000, icon: '⬢', aiUse: 'combat' },
    { id: 'fuegoDeSupresion', name: 'Fuego de Supresión', description: 'Tres andanadas de artillería sobre el grupo rival más denso.', level: 2, cooldownMs: 18000, icon: '✸', aiUse: 'combat' },
    { id: 'operativo', name: 'Operativo', description: 'Escuadra de élite (3 infantes y 2 tiradores) por 30 s.', level: 3, cooldownMs: 26000, icon: '★', aiUse: 'combat' },
  ],
};

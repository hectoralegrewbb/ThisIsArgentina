import { makeUnit } from '../units/types';
import { makeBuilding, type FactionDef } from './types';

const buildings: FactionDef['buildings'] = [
  makeBuilding(makeUnit('structure', 'unidadBasica', 'Unidad Básica', '+2 de Influencia por segundo y cura a la tropa cercana'), 'hall', { income: 2, heal: { perSecond: 4, radius: 3 } }),
  makeBuilding(makeUnit('structure', 'comedorPopular', 'Comedor Popular', 'Cura rápido a todos los que pasan cerca', { hp: 450, cost: 90 }), 'stall', { heal: { perSecond: 8, radius: 4 } }),
  makeBuilding(makeUnit('structure', 'sedeGremial', 'Sede Gremial', '+30% de producción y +1 de Influencia por segundo', { hp: 650, cost: 130 }), 'office', { production: 0.3, income: 1 }),
];

export const peronismo: FactionDef = {
  id: 'peronismo',
  name: 'Peronismo',
  identity: 'Movilización popular, resistencia y logística de base.',
  palette: { primary: '#e2453c', secondary: '#ffffff', accent: '#f6c445' },
  units: {
    melee: makeUnit('melee', 'militanteDeBase', 'Militante de Base', 'Se potencia en grupo', { hp: 120 }),
    ranged: makeUnit('ranged', 'agitadorDeTribuna', 'Agitador de Tribuna', 'Cánticos que debuffean en área', { hp: 80, dmg: 14 }),
    tank: makeUnit('tank', 'colectivoBlindado', 'Colectivo Blindado', 'Transporte con cañón de agua', { dmg: 51 }),
    structure: buildings[0],
  },
  extras: {
    melee: makeUnit('melee', 'camioneroDelGremio', 'Camionero del Gremio', 'Pecho grande: recibe 20% menos de daño y frena al que golpea', { hp: 200, dmg: 15, speed: 0.95, cost: 90, buildTime: 12 }),
    ranged: makeUnit('ranged', 'murgueroDelBombo', 'Murguero del Bombo', 'El bombo arenga: +15% de daño a los aliados cerca', { hp: 80, dmg: 10, range: 3.5, speed: 1, cost: 70, buildTime: 11 }),
    tank: makeUnit('tank', 'ambulanciaDeLaObraSocial', 'Ambulancia de la Obra Social', 'Cada vez que actúa cura 20 de vida al aliado más golpeado', { hp: 380, dmg: 15, range: 3, speed: 0.9, cost: 160, buildTime: 24 }),
  },
  motto: '"La organización vence al tiempo." Muchos, juntos y curándose en la Unidad Básica.',
  aiMix: { melee: 0.6, ranged: 0.25, tank: 0.15 },
  buildings,
  leaders: [
    { id: 'elGeneral', name: 'El General', icon: '🎖', blurb: 'Coronel que se hizo General y General que se hizo doctrina. Tres veces presidente, mil veces citado.', perk: 'Militantes de Base con +15% de vida y daño', quote: 'Mejor que decir es hacer.', bonus: { hp: { melee: 1.15 }, dmg: { melee: 1.15 } } },
    { id: 'laAbanderada', name: 'La Abanderada', icon: '🌹', blurb: 'La de los humildes: voto femenino, una fundación y un balcón que todavía le quita el sueño a la oligarquía.', perk: '+2 de Influencia por segundo', quote: 'Donde hay una necesidad, nace un derecho.', bonus: { income: 2 } },
    { id: 'elGremialista', name: 'El Gremialista', icon: '🚚', blurb: 'Jefe de la central obrera. Negocia con una mano y con la otra tiene lista la persiana para bajarla.', perk: '+12% de velocidad de producción', quote: 'Si no hay acuerdo, paramos todo.', bonus: { production: 1.12 } },
  ],
  abilities: [
    { id: 'movilizacion', name: 'Movilización', description: 'Invoca 3 militantes por 12 s.', level: 1, cooldownMs: 20000, icon: '✊', aiUse: 'combat' },
    { id: 'lealtad', name: 'Lealtad', description: 'Escudo: todo tu ejército recibe la mitad de daño 8 s.', level: 2, cooldownMs: 16000, icon: '🛡', aiUse: 'combat' },
    { id: 'veinteDeJunio', name: '20 de junio', description: 'Refuerzo masivo por 20 s y +30% de daño 12 s.', level: 3, cooldownMs: 30000, icon: '☀', aiUse: 'combat' },
  ],
};

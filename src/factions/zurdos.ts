import { makeUnit } from '../units/types';
import { makeBuilding, type FactionDef } from './types';

const buildings: FactionDef['buildings'] = [
  makeBuilding(makeUnit('structure', 'centroSocial', 'Centro Social', '+35% de producción y +1 de Influencia por segundo'), 'hall', { production: 0.35, income: 1 }),
  makeBuilding(makeUnit('structure', 'ollaPopular', 'Olla Popular', 'Cura a la tropa cercana y suma +1 de Influencia', { hp: 400, cost: 80 }), 'stall', { heal: { perSecond: 5, radius: 3 }, income: 1 }),
  makeBuilding(makeUnit('structure', 'piqueteFijo', 'Piquete Fijo', 'Torre que tira piedras a lo que se acerque', { hp: 700, cost: 110, dmg: 12, range: 4 }), 'tower', {}),
];

export const zurdos: FactionDef = {
  id: 'zurdos',
  name: 'Zurdos',
  identity: 'Sabotaje, guerrilla urbana y velocidad.',
  palette: { primary: '#8b5cf6', secondary: '#1b1626', accent: '#e2453c' },
  units: {
    melee: makeUnit('melee', 'piquetero', 'Piquetero', 'Rápido, bonus al atacar en grupo', { speed: 1.5 }),
    ranged: makeUnit('ranged', 'militanteDeOrganizacion', 'Militante de Organización', 'Daño en área'),
    tank: makeUnit('tank', 'camionDeLogistica', 'Camión de Logística Blindado', 'Rápido, poca armadura', { hp: 420, speed: 1 }),
    structure: buildings[0],
  },
  extras: {
    melee: makeUnit('melee', 'estudianteDeLaToma', 'Estudiante de la Toma', 'Barata y rápida; donde pega, frena al rival', { hp: 105, dmg: 10, speed: 1.45, cost: 45, buildTime: 7 }),
    ranged: makeUnit('ranged', 'honderoDelBarrio', 'Hondero del Barrio', 'La gomera que más lejos tira de la facción', { hp: 65, dmg: 15, range: 5.5, speed: 1.05, cost: 70, buildTime: 11 }),
    tank: makeUnit('tank', 'topadoraDeLaFabrica', 'Topadora de la Fábrica Recuperada', 'Embiste: daño en área alrededor del golpe y blindaje', { hp: 520, dmg: 46, range: 1.5, speed: 0.55, cost: 175, buildTime: 28 }),
  },
  motto: '"Si no hay pan, hay piquete." Rápidos, en grupo y cortando todo.',
  aiMix: { melee: 0.5, ranged: 0.35, tank: 0.15 },
  buildings,
  leaders: [
    { id: 'elComandante', name: 'El Comandante', icon: '⭐', blurb: 'Médico, motoquero y póster eterno. Llega a cualquier asamblea con boina y un plan continental.', perk: 'Militantes de Organización con +20% de daño', quote: 'Hasta la victoria, compañeros.', bonus: { dmg: { ranged: 1.2 } } },
    { id: 'laDelegada', name: 'La Delegada', icon: '📣', blurb: 'Delegada de base de la fábrica recuperada. Nada se decide sin asamblea, ni siquiera el menú del comedor.', perk: '+12% de velocidad de producción', quote: 'Asamblea ya, y se vota a mano alzada.', bonus: { production: 1.12 } },
    { id: 'elCandidato', name: 'El Candidato del Frente', icon: '🗳', blurb: 'Candidato del Frente elección tras elección. El cuatro por ciento más coherente del cuarto oscuro.', perk: '+100 de Influencia al empezar y +1 por segundo', quote: 'Cuatro por ciento y subiendo.', bonus: { startInfluence: 100, income: 1 } },
  ],
  abilities: [
    { id: 'sabotaje', name: 'Sabotaje', description: 'Apaga el edificio rival más cercano 10 s (al Centro de Mando le frena la producción 4 s).', level: 1, cooldownMs: 14000, icon: '⚙', aiUse: 'anytime' },
    { id: 'barricada', name: 'Barricada', description: 'Levanta una barricada de 3 tramos frente a tus tropas por 20 s.', level: 2, cooldownMs: 18000, icon: '▦', aiUse: 'combat' },
    { id: 'huelgaGeneral', name: 'Huelga General', description: 'Paraliza la producción rival 10 s y lo frena 8 s.', level: 3, cooldownMs: 26000, icon: '✋', aiUse: 'anytime' },
  ],
};

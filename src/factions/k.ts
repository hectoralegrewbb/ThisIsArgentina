import { makeUnit } from '../units/types';
import { makeBuilding, type FactionDef } from './types';

const buildings: FactionDef['buildings'] = [
  makeBuilding(makeUnit('structure', 'centroDeComunicacion', 'Centro de Comunicación', '+2 de Influencia por segundo y habilidades 10% más rápidas'), 'hall', { income: 2, cooldown: 0.1 }),
  makeBuilding(makeUnit('structure', 'antenaRepetidora', 'Antena Repetidora', 'Habilidades con 25% menos de recarga', { hp: 400, cost: 110 }), 'tower', { cooldown: 0.25 }),
  makeBuilding(makeUnit('structure', 'localDeLaJuventud', 'Local de la Juventud', 'Cura a la tropa cercana y +15% de producción', { hp: 500 }), 'stall', { heal: { perSecond: 4, radius: 3 }, production: 0.15 }),
];

export const k: FactionDef = {
  id: 'k',
  name: 'Facciones K',
  identity: 'Comunicación, redes y movilización digital.',
  palette: { primary: '#5fb4e8', secondary: '#ffffff', accent: '#f6c445' },
  units: {
    melee: makeUnit('melee', 'militanteDeRed', 'Militante de Red', 'Se fortalece cerca de estructuras', { hp: 130 }),
    ranged: makeUnit('ranged', 'vocero', 'Vocero', 'Cura aliados y debuffea enemigos', { dmg: 10 }),
    tank: makeUnit('tank', 'movilDeComunicaciones', 'Móvil de Comunicaciones', 'Buffea unidades cercanas', { dmg: 34 }),
    structure: buildings[0],
  },
  extras: {
    melee: makeUnit('melee', 'jovenDeLaAgrupacion', 'Joven de la Agrupación', 'En barra pega más: +7% de daño por aliado cerca', { hp: 115, dmg: 12, speed: 1.35, cost: 50, buildTime: 8 }),
    ranged: makeUnit('ranged', 'tuiteroDeGuardia', 'Tuitero de Guardia', 'Tendencia: los rivales alrededor del blanco reciben 15% más de daño 4 s', { hp: 65, dmg: 12, range: 5, speed: 1, cost: 65, buildTime: 10 }),
    tank: makeUnit('tank', 'pantallaGiganteMovil', 'Pantalla Gigante Móvil', 'La transmisión contagia: aliados cerca 20% más rápidos', { hp: 420, dmg: 29, range: 3, speed: 0.8, cost: 160, buildTime: 24 }),
  },
  motto: '"La patria es el otro (y el otro, también es nuestro)." Se agrandan cerca de sus edificios y del Móvil.',
  aiMix: { melee: 0.5, ranged: 0.3, tank: 0.2 },
  buildings,
  leaders: [
    { id: 'laPresidenta', name: 'La Presidenta', icon: '🎙', blurb: 'Abogada exitosa y oradora incansable. Da una clase magistral hasta cuando inaugura una plaza.', perk: 'Habilidades con 30% menos de recarga y +1 de Influencia por segundo', quote: 'Vamos por todo.', bonus: { cooldown: 0.7, income: 1 } },
    { id: 'elPinguino', name: 'El Pingüino', icon: '🐧', blurb: 'Llegó del sur con el veintidós por ciento y un mocasín. Desendeudó, bajó cuadros y nunca dejó de mirar la caja.', perk: '+2 de Influencia por segundo', quote: 'No vine a dejar mis convicciones en la puerta.', bonus: { income: 2 } },
    { id: 'elDePatillas', name: 'El Economista de Patillas', icon: '📈', blurb: 'Patillas de prócer y planillas de Keynes. Controla precios, el dólar y el humor del mercado, en ese orden.', perk: 'Tropas y edificios 15% más baratos', quote: 'Con el Estado presente, todo cierra.', bonus: { cost: 0.85 } },
  ],
  abilities: [
    { id: 'cadenaNacional', name: 'Cadena Nacional', description: 'Expone al rival 10 s: recibe 25% más de daño y va más lento.', level: 1, cooldownMs: 14000, icon: '📡', aiUse: 'combat' },
    { id: 'relato', name: 'Relato', description: '+35% de daño a todo tu ejército 10 s.', level: 2, cooldownMs: 18000, icon: '💬', aiUse: 'combat' },
    { id: 'movilizacionTotal', name: 'Movilización Total', description: 'Refuerzo de 6 militantes por 25 s, +25% de daño y velocidad 12 s.', level: 3, cooldownMs: 26000, icon: '📣', aiUse: 'combat' },
  ],
};

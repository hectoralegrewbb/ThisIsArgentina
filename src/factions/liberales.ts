import { makeUnit } from '../units/types';
import { makeBuilding, type FactionDef } from './types';

const buildings: FactionDef['buildings'] = [
  makeBuilding(makeUnit('structure', 'fondoDeInversion', 'Fondo de Inversión', '+4 de Influencia por segundo'), 'office', { income: 4 }),
  makeBuilding(makeUnit('structure', 'casaDeCambio', 'Casa de Cambio', '+6 de Influencia por segundo, pero se cae fácil', { hp: 300, cost: 140 }), 'stall', { income: 6 }),
  makeBuilding(makeUnit('structure', 'garitaDeSeguridad', 'Garita de Seguridad', 'Custodia la zona con su propia torreta', { hp: 650, cost: 120, dmg: 14, range: 4.5 }), 'tower', {}),
];

export const liberales: FactionDef = {
  id: 'liberales',
  name: 'Liberales',
  identity: 'Economía, eficiencia y tecnología.',
  palette: { primary: '#2fb67c', secondary: '#ffffff', accent: '#3b82f6' },
  units: {
    melee: makeUnit('melee', 'seguridadPrivada', 'Seguridad Privada', 'Tanque barato', { hp: 130 }),
    ranged: makeUnit('ranged', 'analistaDeMercado', 'Analista de Mercado', 'Debuffea la defensa enemiga'),
    tank: makeUnit('tank', 'tanqueDeInversion', 'Tanque de Inversión', 'Más caro, más daño', { cost: 180, dmg: 58 }),
    structure: buildings[0],
  },
  extras: {
    melee: makeUnit('melee', 'repartidorDeApp', 'Repartidor de App', 'La tropa más rápida del juego y la más barata', { hp: 85, dmg: 10, speed: 1.75, cost: 40, buildTime: 6 }),
    ranged: makeUnit('ranged', 'consultorExterno', 'Consultor Externo', 'Recorte de presupuesto: frena a los rivales alrededor del blanco', { hp: 60, dmg: 24, range: 5, speed: 0.9, cost: 95, buildTime: 13 }),
    tank: makeUnit('tank', 'cuatroPorCuatroBlindada', '4x4 Blindada de Country', 'Rápida y blindada: recibe 15% menos de daño', { hp: 340, dmg: 38, range: 3, speed: 1.25, cost: 150, buildTime: 20 }),
  },
  motto: '"El mercado se autorregula." Caros, eficientes y con plata extra.',
  aiMix: { melee: 0.35, ranged: 0.35, tank: 0.3 },
  buildings,
  leaders: [
    { id: 'elEconomista', name: 'El Economista Despeinado', icon: '🦁', blurb: 'Despeinado, a los gritos y con una motosierra imaginaria. Para él el Estado es el problema, salvo cuando paga su sueldo.', perk: 'Tropas y edificios 15% más baratos', quote: '¡Afuera el gasto!', bonus: { cost: 0.85 } },
    { id: 'elIngeniero', name: 'El Ingeniero', icon: '🏗', blurb: 'Ingeniero y heredero de la patria contratista. Prometió pobreza cero y repartió globos amarillos.', perk: '+2 de Influencia por segundo', quote: 'Sí, se puede.', bonus: { income: 2 } },
    { id: 'laJefaDeCampana', name: 'La Jefa de Campaña', icon: '📊', blurb: 'Vive en el Excel y habla en focus group. Lo que no está en la planilla no existe; lo que está, se recorta.', perk: 'Habilidades con 20% menos de recarga', quote: 'Todo está en el Excel.', bonus: { cooldown: 0.8 } },
  ],
  abilities: [
    { id: 'ajuste', name: 'Ajuste', description: 'Todo cuesta 40% menos durante 10 s.', level: 1, cooldownMs: 14000, icon: '✂', aiUse: 'anytime' },
    { id: 'privatizacion', name: 'Privatización', description: 'Te quedás 5 s con el edificio rival más cercano; si no hay, le sacás 120 de Influencia.', level: 2, cooldownMs: 20000, icon: '🏷', aiUse: 'combat' },
    { id: 'milagroEconomico', name: 'Milagro Económico', description: '+400 de Influencia y el doble de ingresos 20 s.', level: 3, cooldownMs: 28000, icon: '📈', aiUse: 'anytime' },
  ],
};

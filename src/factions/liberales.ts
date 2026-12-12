import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const liberales: FactionDef = {
  id: 'liberales',
  name: 'Liberales',
  identity: 'Economía, eficiencia y tecnología.',
  palette: { primary: '#2fb67c', secondary: '#ffffff', accent: '#3b82f6' },
  units: {
    melee: makeUnit('melee', 'seguridadPrivada', 'Seguridad Privada', 'Tanque barato', { hp: 150 }),
    ranged: makeUnit('ranged', 'analistaDeMercado', 'Analista de Mercado', 'Debuffea la defensa enemiga'),
    tank: makeUnit('tank', 'tanqueDeInversion', 'Tanque de Inversión', 'Más caro, más daño', { cost: 180, dmg: 40 }),
    structure: makeUnit('structure', 'fondoDeInversion', 'Fondo de Inversión', 'Oro extra por minuto'),
  },
  abilities: [
    { id: 'ajuste', name: 'Ajuste', description: 'Reduce costos de producción 10 s.', level: 1, cooldownMs: 14000, icon: '✂' },
    { id: 'privatizacion', name: 'Privatización', description: 'Convierte una estructura enemiga en tuya 5 s.', level: 2, cooldownMs: 20000, icon: '🏷' },
    { id: 'milagroEconomico', name: 'Milagro Económico', description: 'Refuerzo masivo de recursos.', level: 3, cooldownMs: 28000, icon: '📈' },
  ],
};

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
    structure: makeUnit('structure', 'fondoDeInversion', 'Fondo de Inversión', 'Influencia extra cada segundo'),
  },
  motto: '"El mercado se autorregula." Caros, eficientes y con plata extra.',
  aiMix: { melee: 0.35, ranged: 0.35, tank: 0.3 },
  abilities: [
    { id: 'ajuste', name: 'Ajuste', description: 'Todo cuesta 40% menos durante 10 s.', level: 1, cooldownMs: 14000, icon: '✂', aiUse: 'anytime' },
    { id: 'privatizacion', name: 'Privatización', description: 'Te quedás 5 s con el edificio rival más cercano; si no hay, le sacás 120 de Influencia.', level: 2, cooldownMs: 20000, icon: '🏷', aiUse: 'combat' },
    { id: 'milagroEconomico', name: 'Milagro Económico', description: '+400 de Influencia y el doble de ingresos 20 s.', level: 3, cooldownMs: 28000, icon: '📈', aiUse: 'anytime' },
  ],
};

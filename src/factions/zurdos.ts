import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const zurdos: FactionDef = {
  id: 'zurdos',
  name: 'Zurdos',
  identity: 'Sabotaje, guerrilla urbana y velocidad.',
  palette: { primary: '#8b5cf6', secondary: '#1b1626', accent: '#e2453c' },
  units: {
    melee: makeUnit('melee', 'piquetero', 'Piquetero', 'Rápido, bonus al atacar en grupo', { speed: 1.5 }),
    ranged: makeUnit('ranged', 'militanteDeOrganizacion', 'Militante de Organización', 'Daño en área'),
    tank: makeUnit('tank', 'camionDeLogistica', 'Camión de Logística Blindado', 'Rápido, poca armadura', { hp: 300, speed: 1 }),
    structure: makeUnit('structure', 'centroSocial', 'Centro Social', 'Produce unidades más rápido'),
  },
  motto: '"Si no hay pan, hay piquete." Rápidos, en grupo y cortando todo.',
  aiMix: { melee: 0.5, ranged: 0.35, tank: 0.15 },
  abilities: [
    { id: 'sabotaje', name: 'Sabotaje', description: 'Apaga el edificio rival más cercano 10 s (al Centro de Mando le frena la producción).', level: 1, cooldownMs: 14000, icon: '⚙', aiUse: 'anytime' },
    { id: 'barricada', name: 'Barricada', description: 'Levanta una barricada de 3 tramos frente a tus tropas por 20 s.', level: 2, cooldownMs: 18000, icon: '▦', aiUse: 'combat' },
    { id: 'huelgaGeneral', name: 'Huelga General', description: 'Paraliza la producción rival 15 s y lo frena 8 s.', level: 3, cooldownMs: 26000, icon: '✋', aiUse: 'anytime' },
  ],
};

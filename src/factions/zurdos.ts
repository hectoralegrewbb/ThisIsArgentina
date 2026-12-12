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
  abilities: [
    { id: 'sabotaje', name: 'Sabotaje', description: 'Desactiva una estructura enemiga 10 s.', level: 1, cooldownMs: 14000, icon: '⚙' },
    { id: 'barricada', name: 'Barricada', description: 'Bloquea un pasillo del mapa.', level: 2, cooldownMs: 18000, icon: '▦' },
    { id: 'huelgaGeneral', name: 'Huelga General', description: 'Paraliza la producción enemiga 15 s.', level: 3, cooldownMs: 26000, icon: '✋' },
  ],
};

import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const peronismo: FactionDef = {
  id: 'peronismo',
  name: 'Peronismo',
  identity: 'Movilización popular, resistencia y logística de base.',
  palette: { primary: '#e2453c', secondary: '#ffffff', accent: '#f6c445' },
  units: {
    melee: makeUnit('melee', 'militanteDeBase', 'Militante de Base', 'Se potencia en grupo'),
    ranged: makeUnit('ranged', 'agitadorDeTribuna', 'Agitador de Tribuna', 'Cánticos que debuffean en área', { hp: 70, dmg: 10 }),
    tank: makeUnit('tank', 'colectivoBlindado', 'Colectivo Blindado', 'Transporte con cañón de agua', { dmg: 35 }),
    structure: makeUnit('structure', 'unidadBasica', 'Unidad Básica', 'Genera recursos y cura aliados'),
  },
  abilities: [
    { id: 'movilizacion', name: 'Movilización', description: 'Invoca 5 militantes temporales.', level: 1, cooldownMs: 12000, icon: '✊' },
    { id: 'lealtad', name: 'Lealtad', description: 'Escudo temporal a todas las unidades.', level: 2, cooldownMs: 16000, icon: '🛡' },
    { id: 'veinteDeJunio', name: '20 de junio', description: 'Refuerzo masivo y aura de daño.', level: 3, cooldownMs: 24000, icon: '☀' },
  ],
};

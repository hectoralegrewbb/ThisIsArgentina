import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const k: FactionDef = {
  id: 'k',
  name: 'Facciones K',
  identity: 'Comunicación, redes y movilización digital.',
  palette: { primary: '#5fb4e8', secondary: '#ffffff', accent: '#f6c445' },
  units: {
    melee: makeUnit('melee', 'militanteDeRed', 'Militante de Red', 'Se fortalece cerca de estructuras'),
    ranged: makeUnit('ranged', 'vocero', 'Vocero', 'Cura aliados y debuffea enemigos', { dmg: 10 }),
    tank: makeUnit('tank', 'movilDeComunicaciones', 'Móvil de Comunicaciones', 'Buffea unidades cercanas', { dmg: 18 }),
    structure: makeUnit('structure', 'centroDeComunicacion', 'Centro de Comunicación', 'Revela mapa y buffea'),
  },
  motto: '"La patria es el otro (y el otro, también es nuestro)." Se agrandan cerca de sus edificios y del Móvil.',
  aiMix: { melee: 0.5, ranged: 0.3, tank: 0.2 },
  abilities: [
    { id: 'cadenaNacional', name: 'Cadena Nacional', description: 'Expone al rival 10 s: recibe 25% más de daño y va más lento.', level: 1, cooldownMs: 14000, icon: '📡', aiUse: 'combat' },
    { id: 'relato', name: 'Relato', description: '+35% de daño a todo tu ejército 10 s.', level: 2, cooldownMs: 18000, icon: '💬', aiUse: 'combat' },
    { id: 'movilizacionTotal', name: 'Movilización Total', description: 'Refuerzo de 6 militantes por 25 s, +25% de daño y velocidad 12 s.', level: 3, cooldownMs: 26000, icon: '📣', aiUse: 'combat' },
  ],
};

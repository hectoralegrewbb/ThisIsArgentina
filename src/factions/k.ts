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
  abilities: [
    { id: 'cadenaNacional', name: 'Cadena Nacional', description: 'Revela todo el mapa 10 s.', level: 1, cooldownMs: 14000, icon: '📡' },
    { id: 'relato', name: 'Relato', description: 'Buff de daño a todas las unidades 10 s.', level: 2, cooldownMs: 18000, icon: '💬' },
    { id: 'movilizacionTotal', name: 'Movilización Total', description: 'Refuerzo masivo y buff.', level: 3, cooldownMs: 26000, icon: '📣' },
  ],
};

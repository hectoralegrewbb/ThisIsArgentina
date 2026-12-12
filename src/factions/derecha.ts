import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const derecha: FactionDef = {
  id: 'derecha',
  name: 'Derecha',
  identity: 'Defensa, disciplina y fuego pesado.',
  palette: { primary: '#2f5fd0', secondary: '#ffffff', accent: '#d4a83a' },
  units: {
    melee: makeUnit('melee', 'infanteriaDeLinea', 'Infantería de Línea', 'Alta defensa', { hp: 140, speed: 1 }),
    ranged: makeUnit('ranged', 'francotiradorDeElite', 'Francotirador de Elite', 'Daño alto, lento', { dmg: 26, range: 6, speed: 0.8 }),
    tank: makeUnit('tank', 'tanqueDeAsalto', 'Tanque de Asalto', 'Lento, mucha armadura', { hp: 520, speed: 0.5 }),
    structure: makeUnit('structure', 'bunker', 'Bunker', 'Defensa estática con torretas', { dmg: 14, range: 4 }),
  },
  abilities: [
    { id: 'ordenCerrado', name: 'Orden Cerrado', description: '+Defensa a todas las unidades 10 s.', level: 1, cooldownMs: 14000, icon: '⬢' },
    { id: 'fuegoDeSupresion', name: 'Fuego de Supresión', description: 'Daño en área a distancia.', level: 2, cooldownMs: 18000, icon: '✸' },
    { id: 'operativo', name: 'Operativo', description: 'Refuerzo de unidades de élite.', level: 3, cooldownMs: 26000, icon: '★' },
  ],
};

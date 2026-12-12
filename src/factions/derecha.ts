import { makeUnit } from '../units/types';
import type { FactionDef } from './types';

export const derecha: FactionDef = {
  id: 'derecha',
  name: 'Derecha',
  identity: 'Defensa, disciplina y fuego pesado.',
  palette: { primary: '#2f5fd0', secondary: '#ffffff', accent: '#d4a83a' },
  units: {
    melee: makeUnit('melee', 'infanteriaDeLinea', 'Infantería de Línea', 'Alta defensa', { hp: 160, dmg: 11, speed: 1, buildTime: 10 }),
    ranged: makeUnit('ranged', 'francotiradorDeElite', 'Francotirador de Elite', 'Daño alto, lento', { hp: 55, dmg: 30, range: 6, speed: 0.8, buildTime: 12 }),
    tank: makeUnit('tank', 'tanqueDeAsalto', 'Tanque de Asalto', 'Lento, mucha armadura', { hp: 600, dmg: 40, speed: 0.5, buildTime: 32 }),
    structure: makeUnit('structure', 'bunker', 'Bunker', 'Defensa estática con torretas', { hp: 900, dmg: 15, range: 6, buildTime: 25 }),
  },
  motto: '"Primero, el orden." Lentos, blindados y de fuego pesado.',
  aiMix: { melee: 0.45, ranged: 0.3, tank: 0.25 },
  abilities: [
    { id: 'ordenCerrado', name: 'Orden Cerrado', description: 'Tu ejército recibe 40% menos de daño 10 s.', level: 1, cooldownMs: 14000, icon: '⬢', aiUse: 'combat' },
    { id: 'fuegoDeSupresion', name: 'Fuego de Supresión', description: 'Tres andanadas de artillería sobre el grupo rival más denso.', level: 2, cooldownMs: 18000, icon: '✸', aiUse: 'combat' },
    { id: 'operativo', name: 'Operativo', description: 'Escuadra de élite (3 infantes y 2 tiradores) por 30 s.', level: 3, cooldownMs: 26000, icon: '★', aiUse: 'combat' },
  ],
};

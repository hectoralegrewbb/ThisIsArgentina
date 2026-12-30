import type { MissionAnchor } from '../missionScript';
import type { MissionRoute } from '../missionSetup';

/**
 * Entradas para elegir en el cierre de cada capítulo, como el mapa de territorios de Command &
 * Conquer: la misma misión se juega distinta según de qué lado se llega. La primera es la del guion.
 */
const cell = (col: number, row: number, size: number): MissionAnchor => ({ u: (col + 0.5) / size, v: (row + 0.5) / size });
const mid = (col: number, row: number): MissionAnchor => cell(col, row, 29);
const big = (col: number, row: number): MissionAnchor => cell(col, row, 38);

const routes: Record<string, MissionRoute[]> = {
  dic4: [
    { id: 'plaza', title: 'Por la Plaza', text: 'De frente. Hay kiosco en el camino, y hidrante.' },
    {
      id: 'paseoColon',
      title: 'Por Paseo Colón',
      text: 'Por el costado, con 3 compañeros más. Lejos del kiosco.',
      at: mid(27, 2),
      extra: { squads: [{ team: 'player', at: mid(27, 1), troops: [{ kind: 'melee', count: 3 }] }] },
    },
  ],
  hip3: [
    { id: 'moneda', title: 'Por Casa de Moneda', text: 'La olla queda atrás tuyo: volvés a curarte cuando quieras.' },
    {
      id: 'sanMartin',
      title: 'Por San Martín',
      text: 'Más cerca del camión y con un kiosco. La olla queda lejos.',
      at: mid(26, 4),
      extra: { hazards: [{ kind: 'cure', cure: 'kiosk', at: mid(22, 2) }] },
    },
  ],
  cam3: [
    { id: 'costanera', title: 'Por la costanera', text: 'El camino corto. Pasás al lado de los rosarinos.' },
    {
      id: 'parque',
      title: 'Por el parque',
      text: 'Entrás del otro lado, con 2 productoras más. Los rosarinos quedan lejos.',
      at: mid(25, 3),
      extra: { squads: [{ team: 'player', at: mid(27, 4), troops: [{ kind: 'ranged', count: 2 }] }] },
    },
  ],
  ton3: [
    { id: 'avenida', title: 'Por Avenida de Mayo', text: 'El sanatorio queda cerca. La esquina está custodiada.' },
    {
      id: 'rivadavia',
      title: 'Por Rivadavia',
      text: 'Más cerca de la fuente, con una milanesa a mano. El sanatorio queda lejos.',
      at: big(9, 31),
      extra: { hazards: [{ kind: 'cure', cure: 'milanesa', at: big(12, 32) }] },
    },
  ],
  mot3: [
    { id: 'patioHonor', title: 'Por el Patio de Honor', text: 'La olla está en la entrada.' },
    {
      id: 'explanada',
      title: 'Por la explanada',
      text: 'Con 3 vecinos más, pero lejos de la olla y del hospital.',
      at: mid(2, 27),
      extra: { squads: [{ team: 'player', at: mid(4, 27), troops: [{ kind: 'melee', count: 3 }] }] },
    },
  ],
};

export const routesOf = (missionId: string): MissionRoute[] => routes[missionId] ?? [];

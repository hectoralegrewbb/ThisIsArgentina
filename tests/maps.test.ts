import { describe, expect, it } from 'vitest';
import { isWalkable, type NavGrid } from '../src/core/pathfinding';
import { allMaps, getMap } from '../src/maps';
import { buildLayout, footprintCells } from '../src/maps/layout';
import { matchRules } from '../src/match/rules';

/** Casillas alcanzables desde un punto, caminando en 4 direcciones. */
function reachable(nav: NavGrid, from: { col: number; row: number }): Set<string> {
  const seen = new Set<string>();
  const queue = [[Math.floor(from.col), Math.floor(from.row)]];
  while (queue.length) {
    const [col, row] = queue.pop()!;
    const key = `${col},${row}`;
    if (seen.has(key) || !isWalkable(nav, col, row)) continue;
    seen.add(key);
    queue.push([col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1]);
  }
  return seen;
}

describe('mapas', () => {
  it('tiene seis mapas con ids únicos y uno solo bonus', () => {
    expect(allMaps).toHaveLength(6);
    expect(new Set(allMaps.map((map) => map.id)).size).toBe(6);
    expect(allMaps.filter((map) => map.bonus)).toHaveLength(1);
    expect(getMap('noExiste').id).toBe('plazaDeMayo');
  });

  it('se juegan un 20% más grandes que su diseño de 24×24', () => {
    for (const map of allMaps) expect([map.id, map.cols, map.rows]).toEqual([map.id, 29, 29]);
  });

  it('las bases quedan en su lugar proporcional y en espejo', () => {
    const layout = buildLayout(allMaps[0]);
    expect(layout.bases.player).toEqual({ col: 4, row: 22, w: 2, d: 2 });
    expect(layout.bases.enemy).toEqual({ col: 22, row: 4, w: 2, d: 2 });
  });

  describe.each(allMaps.map((map) => [map.id, map] as const))('%s', (_id, map) => {
    const layout = buildLayout(map);
    const walk = reachable(layout.nav, layout.rally.player);
    const key = (col: number, row: number): string => `${Math.floor(col)},${Math.floor(row)}`;

    it('deja libres reunión, lotes y puntos estratégicos', () => {
      const cells = [layout.rally.player, layout.rally.enemy, ...layout.buildSlots.player, ...layout.buildSlots.enemy, ...map.strategicPoints];
      for (const cell of cells) expect(isWalkable(layout.nav, Math.floor(cell.col), Math.floor(cell.row)), `${cell.col},${cell.row}`).toBe(true);
    });

    it('conecta las dos bases, los puntos y el objetivo', () => {
      expect(walk.has(key(layout.rally.enemy.col, layout.rally.enemy.row))).toBe(true);
      for (const point of map.strategicPoints) expect(walk.has(key(point.col, point.row)), point.name).toBe(true);
      const center = { col: layout.casaRosada.col + layout.casaRosada.w / 2, row: layout.casaRosada.row + layout.casaRosada.d / 2 };
      const near = [...walk].filter((cell) => {
        const [col, row] = cell.split(',').map(Number);
        return Math.hypot(col + 0.5 - center.col, row + 0.5 - center.row) <= matchRules.objectiveRadius;
      });
      expect(near.length).toBeGreaterThanOrEqual(6);
    });

    it('es justo: la grilla es espejo sobre la diagonal (salvo el edificio del objetivo)', () => {
      const objective = new Set(footprintCells(layout.casaRosada).map((c) => key(c.col, c.row)));
      const asymmetric: string[] = [];
      for (let row = 0; row < map.rows; row += 1) {
        for (let col = 0; col < map.cols; col += 1) {
          if (objective.has(key(col, row)) || objective.has(key(row, col))) continue;
          if (isWalkable(layout.nav, col, row) !== isWalkable(layout.nav, row, col)) asymmetric.push(`${col},${row}`);
        }
      }
      expect(asymmetric).toEqual([]);
      const points = new Set(map.strategicPoints.map((p) => key(p.col, p.row)));
      for (const p of map.strategicPoints) expect(points.has(key(p.row, p.col)), p.name).toBe(true);
    });

    it('no pisa las bases con manzanas ni props', () => {
      const base = new Set([...footprintCells(layout.bases.player), ...footprintCells(layout.bases.enemy)].map((c) => key(c.col, c.row)));
      for (const prop of map.decorativeProps) expect(base.has(key(prop.col, prop.row)), prop.kind).toBe(false);
      for (const block of map.blocks) {
        expect(block.col + block.w <= map.cols && block.row + block.d <= map.rows).toBe(true);
      }
    });
  });
});

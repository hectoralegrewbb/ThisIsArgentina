import { describe, expect, it } from 'vitest';
import { isWalkable } from '../src/core/pathfinding';
import { buildLayout } from '../src/maps/layout';
import { allMaps } from '../src/maps';
import { trafficRoutes } from '../src/world/ambient/trafficRoutes';

describe('rutas de tránsito', () => {
  it('cada mapa de calle tiene autos y ningún tramo pisa obstáculos', () => {
    allMaps.forEach((map) => {
      const layout = buildLayout(map);
      const routes = trafficRoutes(map, layout.nav);
      if (map.indoor) {
        expect(routes).toHaveLength(0);
        return;
      }
      expect(routes.length, map.id).toBeGreaterThan(0);
      routes.forEach((route) => {
        expect(route.cells.length).toBeGreaterThanOrEqual(5);
        route.cells.forEach((cell) => expect(isWalkable(layout.nav, cell.col, cell.row)).toBe(true));
        // Celdas seguidas sobre un solo eje, en el sentido de la ruta.
        route.cells.slice(1).forEach((cell, i) => {
          const prev = route.cells[i];
          const step = route.axis === 'col' ? cell.col - prev.col : cell.row - prev.row;
          expect(step).toBe(route.dir);
        });
      });
    });
  });

  it('hay carriles de ida y de vuelta', () => {
    const map = allMaps.find((m) => m.id === 'nueveDeJulio')!;
    const routes = trafficRoutes(map, buildLayout(map).nav);
    expect(routes.some((r) => r.dir === 1)).toBe(true);
    expect(routes.some((r) => r.dir === -1)).toBe(true);
    expect(routes.some((r) => r.busOnly)).toBe(true);
  });
});

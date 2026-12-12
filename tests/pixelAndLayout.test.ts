// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { commandable, createInitialState, sameSelectionIds, type SelectedUnit } from '../src/core/gameState';
import { isWalkable } from '../src/core/pathfinding';
import { buildLayout, footprintCells } from '../src/maps/layout';
import { plazaDeMayo } from '../src/maps/plazaDeMayo';
import { pixelIconMarkup } from '../src/ui/pixelIcons';
import { cropCanvas, pixelCanvasToSvg } from '../src/ui/pixelSvg';
import { PixelCanvas } from '../src/world/pixel/pixelCanvas';

const unit = (id: string, team: SelectedUnit['team'], role: SelectedUnit['role'] = 'melee'): SelectedUnit => ({
  id,
  defId: 'militanteDeBase',
  team,
  role,
  hpRatio: 1,
  status: 'Quietos',
});

describe('layout del mapa', () => {
  const layout = buildLayout(plazaDeMayo);

  it('bloquea bases y Casa Rosada en la grilla de navegación', () => {
    for (const cell of [...footprintCells(layout.bases.player), ...footprintCells(layout.bases.enemy), ...footprintCells(layout.casaRosada)]) {
      expect(isWalkable(layout.nav, cell.col, cell.row), `${cell.col},${cell.row}`).toBe(false);
    }
  });

  it('deja los puntos de reunión caminables y dentro del mapa', () => {
    for (const rally of Object.values(layout.rally)) {
      expect(isWalkable(layout.nav, Math.floor(rally.col), Math.floor(rally.row))).toBe(true);
    }
  });
});

describe('selección', () => {
  it('commandable solo deja tropas propias que no son estructuras', () => {
    const state = { ...createInitialState('peronismo', { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 }), selection: [unit('a', 'player'), unit('b', 'enemy'), unit('c', 'player', 'structure')] };
    expect(commandable(state).map((u) => u.id)).toEqual(['a']);
  });

  it('sameSelectionIds compara ids en orden', () => {
    expect(sameSelectionIds([unit('a', 'player')], [{ ...unit('a', 'player'), hpRatio: 0.2 }])).toBe(true);
    expect(sameSelectionIds([unit('a', 'player')], [unit('b', 'player')])).toBe(false);
  });
});

describe('pixel a SVG', () => {
  it('agrupa corridas horizontales del mismo color en un solo rect', () => {
    const pc = new PixelCanvas(4, 2).set(0, 0, 0xff0000).set(1, 0, 0xff0000).set(2, 0, 0xff0000).set(0, 1, 0x00ff00);
    const svg = pixelCanvasToSvg(pc);
    expect(svg).toContain('viewBox="0 0 4 2"');
    expect(svg.match(/<rect/g)).toHaveLength(2);
    expect(svg).toContain('width="3"');
  });

  it('recorta un área del lienzo', () => {
    const pc = new PixelCanvas(8, 8).set(5, 6, 0x123456);
    const cropped = cropCanvas(pc, 4, 4, 4, 4);
    expect(cropped.width).toBe(4);
    expect(pixelCanvasToSvg(cropped)).toContain('x="1" y="2"');
  });

  it('los íconos salen como SVG nítido', () => {
    expect(pixelIconMarkup('attack')).toContain('crispEdges');
  });
});

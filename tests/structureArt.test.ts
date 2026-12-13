import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { hexToNumber, type FactionId } from '../src/factions/types';
import { drawStructure, structureSpec, type StructureLook } from '../src/world/pixel/structures';

const lookOf = (id: FactionId): StructureLook => ({
  primary: hexToNumber(factions[id].palette.primary),
  secondary: hexToNumber(factions[id].palette.secondary),
  accent: hexToNumber(factions[id].palette.accent),
});

const everyStructure = (Object.keys(factions) as FactionId[]).flatMap((factionId) =>
  ['base', ...factions[factionId].buildings.map((b) => b.id)].map((id) => ({ factionId, id })),
);

describe('edificios con diseño propio', () => {
  it('cada facción tiene su Centro de Mando y sus tres edificios dibujados', () => {
    everyStructure.forEach(({ factionId, id }) => expect(structureSpec(factionId, id), `${factionId}/${id}`).not.toBeNull());
  });

  it('calma, golpeado y por caerse comparten tamaño y ancla, y la huella no cambia', () => {
    everyStructure.forEach(({ factionId, id }) => {
      const spec = structureSpec(factionId, id)!;
      const footprint = id === 'base' ? 2 : 1;
      expect(spec.w).toBeCloseTo(footprint);
      expect(spec.d).toBeCloseTo(footprint);
      const arts = [drawStructure(spec, lookOf(factionId), 0), drawStructure(spec, lookOf(factionId), 1), drawStructure(spec, lookOf(factionId), 0, 'hurt', 3), drawStructure(spec, lookOf(factionId), 0, 'critical', 3)];
      arts.forEach((art) => {
        expect([art.canvas.width, art.canvas.height]).toEqual([arts[0].canvas.width, arts[0].canvas.height]);
        expect(art.anchor).toEqual(arts[0].anchor);
      });
    });
  });

  it('es pixel art puro: cada píxel es opaco o vacío, sin medias transparencias', () => {
    everyStructure.forEach(({ factionId, id }) => {
      const art = drawStructure(structureSpec(factionId, id)!, lookOf(factionId), 1, 'critical', 5);
      for (let y = 0; y < art.canvas.height; y += 1) {
        for (let x = 0; x < art.canvas.width; x += 1) {
          const alpha = art.canvas.alphaAt(x, y);
          expect(alpha === 0 || alpha === 255, `${factionId}/${id} (${x},${y}) alfa ${alpha}`).toBe(true);
        }
      }
    });
  });

  it('el cuadro 1 se mueve: cada edificio tiene algo vivo (bandera, humo, luces)', () => {
    everyStructure.forEach(({ factionId, id }) => {
      const spec = structureSpec(factionId, id)!;
      const a = drawStructure(spec, lookOf(factionId), 0).canvas.data;
      const b = drawStructure(spec, lookOf(factionId), 1).canvas.data;
      expect(a.some((v, i) => v !== b[i]), `${factionId}/${id}`).toBe(true);
    });
  });
});

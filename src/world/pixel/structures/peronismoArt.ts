import {
  acOnWall, at, awning, balcony, band, block, bombo, bunting, cornice, doorOn, flag, ground, onRoof, parrilla, plinth, quad, smoke, stairHut, streetLamp, terrace, waterTank, windowOn,
} from '../facadeKit';
import { isoBox } from '../mapArt';
import { shade } from '../pixelCanvas';
import { city, type StructureSpec } from './structureKit';

/** Peronismo: casonas de barrio, ollas y banderones; el bombo siempre a mano. */
export const peronismoArt: Record<string, StructureSpec> = {
  /** Centro de Mando: casona italianizante con mural del escudo, guirnalda y bombos en la puerta. */
  base: {
    w: 2, d: 2, h: 20, extraTop: 16,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 2, 2, 19, city.cream);
      terrace(pc, b, 2, 2, city.tile, shade(city.cream.right, -0.08));
      plinth(pc, b.left, 3, shade(look.primary, -0.25));
      plinth(pc, b.right, 3, shade(look.primary, -0.4));
      [3, 9, 22, 28].forEach((x) => windowOn(pc, b.left, x, 4, 2, 6, 'reja', city.glassDark, city.frame));
      [3, 9, 15, 22, 28].forEach((x) => windowOn(pc, b.left, x, 12, 2, 4, 'arco', city.glass, city.frame));
      balcony(pc, b.left, 13, 19, 11, city.iron, 0xe8dcc0);
      doorOn(pc, b.left, 14, 4, 8, city.wood);
      band(pc, b.left, 0, 32, 10, 0xfbf6ea, 1, 1);
      cornice(pc, b.left, 17, 0xfbf6ea);
      cornice(pc, b.right, 17, 0xe8dcc0);
      // Mural del escudo: franjas del bando y el sol en el medio.
      quad(pc, b.right, 3, 29, 4, 15, look.secondary);
      quad(pc, b.right, 3, 29, 4, 7, look.primary);
      quad(pc, b.right, 3, 29, 12, 15, look.primary);
      const sun = at(b.right, 16, 9.5);
      pc.ellipse(Math.round(sun.x), Math.round(sun.y), 3, 2, look.accent).set(Math.round(sun.x) - 1, Math.round(sun.y) - 1, shade(look.accent, 0.4));
      bunting(pc, { x: b.west.x + 1, y: b.west.y - 18 }, { x: b.south.x, y: b.south.y - 18 }, [look.primary, look.secondary, look.accent]);
      flag(pc, onRoof(b, 0.35, 0.35), 15, [look.primary, look.secondary, look.primary], frame, 9);
      waterTank(pc, onRoof(b, 1.5, 0.45));
      stairHut(pc, onRoof(b, 1.1, 1.2), city.cream, city.wood);
      parrilla(pc, onRoof(b, 0.5, 1.4), frame);
      bombo(pc, ground(north, 0.75, 2.2), look.primary);
      bombo(pc, ground(north, 1.3, 2.25), look.secondary);
      streetLamp(pc, ground(north, 0.2, 2.25), frame ? 0xffe9a8 : 0xf6c445, 12);
    },
  },

  /** Unidad Básica: casa chorizo con rejas, pintada en el costado y banderines. */
  unidadBasica: {
    w: 1, d: 1, h: 16, extraTop: 12,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 1, 15, city.beige);
      terrace(pc, b, 1, 1, city.tile, shade(city.beige.right, -0.08));
      plinth(pc, b.left, 2, shade(look.primary, -0.3));
      windowOn(pc, b.left, 2, 4, 2, 7, 'reja', city.glassDark, city.frame);
      doorOn(pc, b.left, 7, 3, 9, city.wood);
      windowOn(pc, b.left, 12, 4, 2, 7, 'reja', city.glassDark, city.frame);
      cornice(pc, b.left, 13, 0xfbf6ea);
      cornice(pc, b.right, 13, 0xe8dcc0);
      quad(pc, b.right, 2, 14, 3, 11, look.secondary);
      quad(pc, b.right, 2, 14, 9, 11, look.primary);
      quad(pc, b.right, 2, 14, 3, 4, look.primary);
      quad(pc, b.right, 6, 10, 5, 8, look.accent);
      bunting(pc, { x: b.west.x + 1, y: b.west.y - 14 }, { x: b.south.x, y: b.south.y - 14 }, [look.primary, look.secondary, look.accent]);
      flag(pc, onRoof(b, 0.25, 0.25), 10, [look.primary, look.secondary], frame);
      waterTank(pc, onRoof(b, 0.72, 0.4), 2);
      bombo(pc, ground(north, 0.3, 1.15), look.primary);
    },
  },

  /** Comedor Popular: mostrador con toldo a rayas, mesa larga y la olla humeando. */
  comedorPopular: {
    w: 1, d: 1, h: 12, extraTop: 6,
    draw(pc, north, look, frame) {
      block(pc, north, 1, 1, 1, { top: city.slab[0], left: city.slab[1], right: shade(city.slab[1], -0.2) });
      const back = block(pc, { x: north.x, y: north.y - 1 }, 1, 0.35, 11, city.cream);
      quad(pc, back.left, 2, 14, 2, 7, 0x3a2a24);
      quad(pc, back.left, 2, 14, 2, 3, 0xb9824f);
      [4, 8, 12].forEach((x) => quad(pc, back.left, x, x + 2, 4, 6, x === 8 ? look.accent : 0xd9d4c8));
      awning(pc, back.left, 0, 16, 10, [look.primary, look.secondary], 4, frame);
      quad(pc, back.right, 1, 5, 2, 7, 0x2f4a3a);
      [[2, 5], [3, 4], [2, 3]].forEach(([x, y]) => quad(pc, back.right, x, x + 1, y, y + 1, 0xe9e8e4));
      const table = ground(north, 0.18, 0.62);
      isoBox(pc, { x: table.x, y: table.y - 3 }, 0.55, 0.16, 3, { top: 0xf1e8d4, left: 0x9a6a3e, right: 0x825834 });
      pc.rect(table.x - 3, table.y + 2, 9, 1, 0x6b4429);
      const pot = ground(north, 0.8, 0.78);
      pc.rect(pot.x - 3, pot.y - 2, 7, 2, 0x5a5f72).ellipse(pot.x, pot.y - 4, 3, 2, 0x8e93a3).rect(pot.x - 3, pot.y - 5, 7, 1, 0xc9ced9);
      pc.set(pot.x - 1, pot.y, frame ? 0xff8a2a : 0xffd23f).set(pot.x + 1, pot.y, frame ? 0xffd23f : 0xff8a2a);
      smoke(pc, { x: pot.x, y: pot.y - 5 }, frame);
    },
  },

  /** Sede Gremial: edificio de departamentos con balcones, banderón colgado y tanque arriba. */
  sedeGremial: {
    w: 1, d: 1, h: 22, extraTop: 12,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 1, 21, city.beige);
      terrace(pc, b, 1, 1, city.slab, shade(city.beige.right, -0.1));
      plinth(pc, b.left, 4, 0x8d8a83);
      plinth(pc, b.right, 4, 0x75726b);
      doorOn(pc, b.left, 6, 4, 5, city.glassDark);
      [8, 14].forEach((lift) => {
        windowOn(pc, b.left, 3, lift, 3, 4, 'persiana', city.glass, city.frame);
        windowOn(pc, b.left, 10, lift, 3, 4, 'persiana', city.glass, city.frame);
        balcony(pc, b.left, 9, 14, lift - 1, city.iron, 0xd6cdb8);
      });
      windowOn(pc, b.right, 2, 9, 2, 4, 'persiana', city.glassDark, city.frame);
      windowOn(pc, b.right, 2, 15, 2, 4, 'persiana', city.glassDark, city.frame);
      acOnWall(pc, b.right, 11, 11);
      // Banderón vertical colgado del techo.
      quad(pc, b.right, 6, 10, 6, 20, look.primary, 1);
      quad(pc, b.right, 6, 10, 12, 14, look.secondary, 1);
      quad(pc, b.right, 7, 9, 12, 14, look.accent, 1);
      cornice(pc, b.left, 19, 0xfbf6ea);
      cornice(pc, b.right, 19, 0xe8dcc0);
      waterTank(pc, onRoof(b, 0.3, 0.6), 2);
      stairHut(pc, onRoof(b, 0.55, 0.12), city.beige, city.wood);
      flag(pc, onRoof(b, 0.82, 0.3), 8, [look.primary, look.secondary], frame, 6);
    },
  },
};

import type { PropKind } from '../../maps/types';
import { ink } from './factionLooks';
import type { IsoArt } from './groundArt';
import { PixelCanvas, shade, type Rgb, type Vec } from './pixelCanvas';
import { centeredBox } from './propArt';

/**
 * Flora de acá en pixel art: árboles de vereda y plaza (jacarandá, palo borracho, ceibo, plátano,
 * gomero, aromo, ombú) y plantas de balcón y patio (helecho, costilla de Adán, malvón, santa rita
 * sobre el murito). Todo con colores planos, sin rotar y con la copa separada del tronco para el viento.
 */

type Painter = (pc: PixelCanvas, base: Vec) => void;

export interface Species {
  id: string;
  /** Fila (desde el ancla hacia arriba) donde empieza lo que se mece. */
  cut: number;
  paint: Painter;
}

const bark = 0x6d4c35;
const barkDark = 0x4f3526;
const leaf = { dark: 0x2f6b35, mid: 0x3f8040, light: 0x5aa04d, shine: 0x8fd07a };
const terracotta = { top: 0xc4673f, left: 0xb35a36, right: 0x93462a };

/** Racimos: puñado de elipses chicas alrededor de un centro, con semilla fija. */
function clusters(pc: PixelCanvas, c: Vec, rx: number, ry: number, count: number, colors: Rgb[], size = 2): void {
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.5) / count);
    const x = Math.round(c.x + Math.cos(a) * rx * r);
    const y = Math.round(c.y + Math.sin(a) * ry * r);
    pc.ellipse(x, y, size, Math.max(1, size - 1), colors[i % colors.length]);
  }
}

/** Puntos sueltos (flores, brillos) repartidos en la copa. */
function sprinkle(pc: PixelCanvas, c: Vec, rx: number, ry: number, count: number, color: Rgb): void {
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.39996 + 0.7;
    const r = Math.sqrt((i + 0.3) / count);
    pc.set(Math.round(c.x + Math.cos(a) * rx * r), Math.round(c.y + Math.sin(a) * ry * r), color);
  }
}

function trunk(pc: PixelCanvas, base: Vec, height: number, width = 3, color = bark): void {
  pc.rect(base.x - Math.floor(width / 2), base.y - height, width, height, color).rect(base.x + Math.ceil(width / 2) - 1, base.y - height + 2, 1, height - 2, shade(color, -0.25));
}

function pot(pc: PixelCanvas, base: Vec): void {
  centeredBox(pc, base, 0.38, 0.38, 5, terracotta);
  pc.rect(base.x - 3, base.y - 6, 7, 1, shade(terracotta.top, 0.2));
}

const trees: Species[] = [
  {
    id: 'jacaranda',
    cut: 11,
    paint: (pc, base) => {
      trunk(pc, base, 13);
      pc.line(base.x, base.y - 12, base.x - 5, base.y - 17, bark).line(base.x + 1, base.y - 12, base.x + 6, base.y - 18, bark);
      const c = { x: base.x, y: base.y - 22 };
      pc.ellipse(c.x, c.y, 13, 7, 0x6f4fb8);
      clusters(pc, { x: c.x, y: c.y - 1 }, 12, 6, 14, [0x8e6bd8, 0xa98be6, 0x7a5cc8], 3);
      sprinkle(pc, c, 11, 6, 8, leaf.light);
      sprinkle(pc, { x: c.x - 2, y: c.y - 3 }, 8, 3, 6, 0xc9b5f2);
      // Flores caídas al pie (no se mecen: quedan debajo del corte).
      [[-6, -1], [-3, 1], [4, 0], [7, -2], [1, 2]].forEach(([dx, dy]) => pc.set(base.x + dx, base.y + dy, 0xa98be6));
    },
  },
  {
    id: 'paloBorracho',
    cut: 13,
    paint: (pc, base) => {
      // Tronco panzón verde con espinas.
      pc.ellipse(base.x, base.y - 6, 4, 6, 0x6f9a5a).rect(base.x - 1, base.y - 14, 3, 6, 0x6f9a5a).ellipse(base.x + 2, base.y - 5, 1, 4, 0x587d47);
      [[-3, -7], [2, -10], [-2, -3], [3, -4], [0, -12]].forEach(([dx, dy]) => pc.set(base.x + dx, base.y + dy, 0x3e5a33));
      const c = { x: base.x, y: base.y - 21 };
      pc.ellipse(c.x, c.y, 11, 6, leaf.mid);
      clusters(pc, c, 10, 5, 10, [leaf.light, leaf.mid], 2);
      clusters(pc, { x: c.x, y: c.y - 1 }, 10, 5, 9, [0xe58fb8, 0xf2b3d0], 1);
      sprinkle(pc, c, 9, 5, 5, 0xffffff);
    },
  },
  {
    id: 'ceibo',
    cut: 10,
    paint: (pc, base) => {
      // Tronco retorcido.
      for (let i = 0; i < 12; i += 1) pc.rect(base.x - 1 + Math.round(Math.sin(i / 2.2) * 1.5), base.y - i, 3, 1, i % 4 === 0 ? barkDark : bark);
      const c = { x: base.x + 1, y: base.y - 18 };
      pc.ellipse(c.x, c.y, 10, 6, leaf.dark);
      clusters(pc, c, 9, 5, 9, [leaf.mid, leaf.light], 2);
      clusters(pc, { x: c.x, y: c.y - 1 }, 9, 5, 8, [0xd8342c, 0xf0473b], 1);
      sprinkle(pc, { x: c.x, y: c.y - 2 }, 8, 4, 4, 0xff8a6a);
    },
  },
  {
    id: 'platano',
    cut: 15,
    paint: (pc, base) => {
      // Corteza de manchas claras, alto y derecho como en las veredas.
      trunk(pc, base, 17, 3, 0x9a8f78);
      [[-1, -4], [0, -9], [1, -13], [-1, -15]].forEach(([dx, dy]) => pc.rect(base.x + dx, base.y + dy, 2, 2, 0xd8cfb4));
      const c = { x: base.x, y: base.y - 25 };
      pc.ellipse(c.x, c.y, 11, 9, leaf.mid);
      clusters(pc, c, 10, 8, 12, [leaf.light, 0x6fb85a, leaf.mid], 3);
      sprinkle(pc, { x: c.x - 3, y: c.y - 3 }, 6, 4, 6, leaf.shine);
    },
  },
  {
    id: 'gomero',
    cut: 12,
    paint: (pc, base) => {
      // Tronco grueso con raíces aéreas colgando.
      trunk(pc, base, 13, 5, 0x7d6a5a);
      [[-5, 0], [5, -1], [-3, 1]].forEach(([dx, dy]) => pc.line(base.x, base.y - 3, base.x + dx, base.y + dy, 0x6a584a));
      const c = { x: base.x, y: base.y - 21 };
      pc.ellipse(c.x, c.y, 14, 8, 0x1f5530);
      clusters(pc, c, 13, 7, 14, [0x2a6b3c, 0x347c46, 0x1f5530], 3);
      sprinkle(pc, { x: c.x - 2, y: c.y - 2 }, 11, 5, 10, 0x6fb07a);
      [-8, -3, 4, 9].forEach((dx) => pc.rect(base.x + dx, c.y + 6, 1, 4 + (dx & 3), 0x6a584a));
    },
  },
  {
    id: 'aromo',
    cut: 9,
    paint: (pc, base) => {
      trunk(pc, base, 10, 2);
      const c = { x: base.x, y: base.y - 16 };
      pc.ellipse(c.x, c.y, 9, 6, 0x5f7f4a);
      clusters(pc, c, 8, 5, 8, [0x6f8f55, 0x5f7f4a], 2);
      clusters(pc, { x: c.x, y: c.y - 1 }, 8, 5, 12, [0xf6d23a, 0xffe36a], 1);
    },
  },
  {
    id: 'ombu',
    cut: 10,
    paint: (pc, base) => {
      // Pie enorme de raíces y copa de sombra ancha.
      pc.ellipse(base.x, base.y - 2, 8, 3, 0x7d6a5a).rect(base.x - 3, base.y - 11, 7, 10, 0x7d6a5a).rect(base.x + 2, base.y - 10, 2, 9, 0x63523f);
      [[-7, 0], [6, 1], [-4, 2]].forEach(([dx, dy]) => pc.rect(base.x + dx, base.y + dy - 1, 3, 1, 0x63523f));
      const c = { x: base.x, y: base.y - 18 };
      pc.ellipse(c.x, c.y, 15, 8, leaf.dark);
      clusters(pc, c, 14, 7, 15, [leaf.mid, leaf.dark, leaf.light], 3);
      sprinkle(pc, { x: c.x - 3, y: c.y - 3 }, 10, 4, 8, leaf.shine);
    },
  },
];

const pots: Species[] = [
  {
    id: 'helecho',
    cut: 6,
    paint: (pc, base) => {
      pot(pc, base);
      const top = { x: base.x, y: base.y - 7 };
      [[-7, 2], [-5, -3], [0, -5], [5, -3], [7, 2], [-2, -6], [3, -6]].forEach(([dx, dy], i) => {
        pc.line(top.x, top.y, top.x + dx, top.y + dy, i % 2 ? leaf.mid : leaf.light);
        pc.set(top.x + dx, top.y + dy + 1, leaf.dark);
      });
    },
  },
  {
    id: 'costilla',
    cut: 6,
    paint: (pc, base) => {
      pot(pc, base);
      [[-4, -11], [3, -13], [0, -17], [5, -9]].forEach(([dx, dy]) => {
        pc.ellipse(base.x + dx, base.y + dy, 4, 3, 0x1f6b3a);
        // Los tajos de la hoja.
        pc.set(base.x + dx - 2, base.y + dy, 0x0e3a20).set(base.x + dx + 1, base.y + dy + 1, 0x0e3a20).set(base.x + dx, base.y + dy - 1, 0x3f9a5a);
      });
      pc.line(base.x, base.y - 6, base.x - 3, base.y - 10, 0x2f7a45).line(base.x, base.y - 6, base.x + 3, base.y - 12, 0x2f7a45);
    },
  },
  {
    id: 'malvon',
    cut: 6,
    paint: (pc, base) => {
      pot(pc, base);
      clusters(pc, { x: base.x, y: base.y - 10 }, 5, 3, 6, [leaf.mid, leaf.light], 2);
      [[-3, -13], [3, -14], [0, -16]].forEach(([dx, dy], i) => {
        const flower = i === 1 ? 0xf06292 : 0xe2453c;
        pc.ellipse(base.x + dx, base.y + dy, 2, 1, flower).set(base.x + dx, base.y + dy - 1, shade(flower, 0.3));
      });
    },
  },
  {
    id: 'santaRita',
    cut: 7,
    paint: (pc, base) => {
      // Murito encalado con la santa rita cayendo por encima.
      const wall = centeredBox(pc, base, 0.9, 0.3, 7, { top: 0xe9e2d0, left: 0xf1ece0, right: 0xd3cbb8 });
      pc.line(wall.west.x, wall.west.y - 1, wall.south.x, wall.south.y - 1, 0xb9b3a6);
      const c = { x: base.x, y: base.y - 11 };
      clusters(pc, c, 10, 3, 10, [leaf.mid, leaf.dark], 2);
      clusters(pc, { x: c.x, y: c.y - 1 }, 10, 3, 12, [0xc2187b, 0xe0409a, 0xa0146a], 1);
      [-7, -2, 4, 8].forEach((dx) => pc.rect(base.x + dx, c.y + 2, 1, 2 + (dx & 1), 0xc2187b));
    },
  },
];

/** Especies que reemplazan a cada prop genérico. */
export const plantSpecies: Partial<Record<PropKind, Species[]>> = { tree: trees, plant: pots };

/** Clave de textura de una especie. */
export const plantKey = (kind: PropKind, id: string): string => `prop:${kind}:${id}`;

/** Dibuja una especie en el mismo lienzo que los props (48×56, ancla al pie, sombra y contorno). */
export function drawPlant(species: Species): IsoArt {
  const pc = new PixelCanvas(48, 56);
  const base = { x: 24, y: 48 };
  pc.ellipse(base.x, base.y, 8, 3, ink, 70);
  species.paint(pc, base);
  pc.outline(ink);
  return { canvas: pc, anchor: base };
}

/** Qué especie va en una casilla: fija por mapa y posición, así cada plaza tiene su mezcla. */
export function speciesAt(kind: PropKind, col: number, row: number, seed: number): Species | null {
  const pool = plantSpecies[kind];
  if (!pool) return null;
  const hash = Math.abs((col * 73856093) ^ (row * 19349663) ^ (seed * 83492791)) % 9973;
  return pool[hash % pool.length];
}

/** Fila de corte de la copa para una textura de especie (o null si no es una). */
export function speciesCut(textureKey: string): number | null {
  for (const [kind, pool] of Object.entries(plantSpecies)) {
    const found = pool?.find((s) => plantKey(kind as PropKind, s.id) === textureKey);
    if (found) return found.cut;
  }
  return null;
}

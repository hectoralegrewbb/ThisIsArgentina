import type { RelicKind } from '../../match/relics';
import { ink } from './factionLooks';
import { PixelCanvas } from './pixelCanvas';

/** Recolectables: íconos chiquitos con color propio, leídos de un vistazo sobre cualquier suelo. */
const bread = 0xe8b46a;
const breadDark = 0xb7823e;
const chori = 0xa8322c;
const choriLight = 0xd8564a;
const leather = 0x6b4226;
const leatherLight = 0x8c5a34;
const gold = 0xf6c445;
const bill = 0x7fc77a;
const billDark = 0x4f9a52;
const sack = 0xc9b48a;
const sackDark = 0x9a855e;
const paper = 0xf4f1e8;
const paperDark = 0xc8c2b0;

export const relicArt: Record<RelicKind, () => PixelCanvas> = {
  /** Choripán en su pan con chimichurri y un hilo de humo de la parrilla. */
  choripan: () =>
    new PixelCanvas(16, 14)
      .grid(['..s.....s.', '...s.....s', '..s.....s.'], { s: 0xdcdcdc }, 3, 0)
      .ellipse(7.5, 9, 7, 3.2, bread)
      .rect(1, 10, 14, 2, breadDark)
      .ellipse(7.5, 7.6, 6, 1.6, chori)
      .rect(3, 7, 9, 1, choriLight)
      .grid(['g.g..g.g', '.g..g..g'], { g: 0x5aa65a }, 4, 6)
      .outline(ink),
  /** Maletín de cuero con cierre dorado y billetes que se escapan por el costado. */
  maletin: () =>
    new PixelCanvas(16, 14)
      .rect(5, 1, 6, 2, leather)
      .rect(6, 2, 4, 1, 0x000000, 0)
      .rect(1, 3, 14, 10, leather)
      .rect(1, 3, 14, 2, leatherLight)
      .rect(1, 8, 14, 1, 0x4e2f1a)
      .rect(7, 7, 2, 3, gold)
      .rect(12, 4, 3, 2, bill)
      .rect(13, 4, 1, 1, billDark)
      .outline(ink),
  /** Bolsa de plata atada con hilo y el signo pesos. */
  jubilados: () =>
    new PixelCanvas(14, 15)
      .rect(5, 0, 4, 3, sack)
      .rect(4, 3, 6, 1, 0x8a3a2c)
      .ellipse(6.5, 9.5, 6, 5, sack)
      .rect(2, 12, 10, 2, sackDark)
      .grid(['.###.', '#.#..', '.###.', '..#.#', '.###.'], { '#': billDark }, 4, 7)
      .outline(ink),
  /** Sobre abierto con billetes adentro y un diario doblado atrás. */
  ensobrados: () =>
    new PixelCanvas(16, 13)
      .rect(8, 0, 7, 9, paperDark)
      .rect(9, 2, 5, 1, 0x3b3b46)
      .rect(9, 4, 4, 1, 0x9aa1b0)
      .rect(3, 2, 7, 3, bill)
      .rect(4, 3, 2, 1, billDark)
      .rect(0, 4, 13, 9, paper)
      .polygon([{ x: 0, y: 4 }, { x: 12, y: 4 }, { x: 6, y: 9 }], paperDark)
      .set(6, 8, 0xe2453c)
      .outline(ink),
};

import { ink } from './factionLooks';
import { PixelCanvas } from './pixelCanvas';
import { relicArt } from './relicArt';

/** Lo que se come en el modo historia para curarse (GDD §7.2.1): íconos chicos que flotan. */
export type SnackKind = 'milanesa' | 'alfajor' | 'choripan';

const crumb = 0xd99a4a;
const crumbDark = 0xa9682c;
const crumbLight = 0xf0c27a;

export const snackArt: Record<SnackKind, () => PixelCanvas> = {
  /** Milanesa dorada en su plato con una rodaja de limón. */
  milanesa: () =>
    new PixelCanvas(18, 13)
      .ellipse(9, 9, 8.5, 3.5, 0xf4f1ea)
      .ellipse(9, 9.5, 7, 2.5, 0xd8d4cc)
      .ellipse(8, 6.5, 6.5, 3.6, crumb)
      .ellipse(7, 5.8, 4.5, 2.2, crumbLight)
      .rect(3, 8, 10, 1, crumbDark)
      .grid(['.#...#.', '...#...', '#....#.'], { '#': crumbDark }, 4, 4)
      .ellipse(14.5, 5.5, 2.2, 2.2, 0xf6d846)
      .set(14, 5, 0xfff7b0)
      .outline(ink),
  /** Alfajor de chocolate con su gaseosa de vidrio al lado: lo que te da el kiosco. */
  alfajor: () =>
    new PixelCanvas(16, 15)
      .rect(11, 2, 3, 11, 0x5a2a1e)
      .rect(11, 0, 3, 2, 0xe2453c)
      .rect(12, 4, 1, 6, 0x8a4a34)
      .ellipse(6, 10, 5.5, 3.2, 0x4a2a1a)
      .rect(1, 8, 11, 2, 0xf4f1ea)
      .ellipse(6, 8, 5.5, 2.6, 0x5e3622)
      .set(4, 7, 0x8a5a3a)
      .outline(ink),
  choripan: () => relicArt.choripan(),
};

export const snackKinds = Object.keys(snackArt) as SnackKind[];

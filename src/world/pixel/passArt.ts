import { ink } from './factionLooks';
import { PixelCanvas, shade } from './pixelCanvas';

/**
 * Credencial de "amigo" del capítulo 5 (GDD §7.7): una tarjeta plastificada con su cinta celeste,
 * tirada en el piso. Se lee de lejos por el brillo dorado de la palabra VIP.
 */
export const passArt = (): PixelCanvas => {
  const ribbon = 0x74acdf;
  const card = 0xf4f1ea;
  const gold = 0xffd23f;
  const pc = new PixelCanvas(18, 16).ellipse(9, 13, 8, 2.2, shade(0x3a3f52, 0.2));
  // Cinta en V que baja hasta la tarjeta.
  pc.line(3, 1, 7, 6, ribbon).line(15, 1, 11, 6, ribbon).line(4, 1, 8, 6, shade(ribbon, -0.2)).line(14, 1, 10, 6, shade(ribbon, -0.2));
  pc.rect(5, 6, 8, 7, card).rect(5, 12, 8, 1, shade(card, -0.15)).rect(8, 5, 2, 2, 0x9aa1b0);
  // Foto, nombre y la franja dorada.
  pc.rect(6, 8, 2, 2, 0xc8a07a).rect(9, 8, 3, 1, 0x5a6a8a).rect(9, 10, 2, 1, 0x5a6a8a).rect(6, 11, 6, 1, gold).set(7, 11, shade(gold, 0.3));
  return pc.outline(ink);
};

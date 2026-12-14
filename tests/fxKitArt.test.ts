import { describe, expect, it } from 'vitest';
import {
  dotFrame,
  dotSizes,
  drawDotStrip,
  drawGlow,
  drawIsoBlob,
  drawIsoRing,
  drawPaperStrip,
  drawSparkStrip,
  drawSunburst,
  halveByMode,
  sparkFrame,
  sparkSizes,
} from '../src/world/pixel/fxKitArt';
import { PixelCanvas } from '../src/world/pixel/pixelCanvas';

const alphas = (pc: { data: Uint8ClampedArray }): number[] => {
  const out: number[] = [];
  for (let i = 3; i < pc.data.length; i += 4) out.push(pc.data[i]);
  return out;
};
const solid = (pc: PixelCanvas): boolean => alphas(pc).every((a) => a === 0 || a === 255);
const painted = (pc: PixelCanvas): number => alphas(pc).filter((a) => a > 0).length;

describe('kit de efectos pixel', () => {
  it('cada tamaño de punto y chispa es un cuadro dibujado y opaco', () => {
    const dots = drawDotStrip();
    expect(dots.width).toBe(6 * dotSizes.length);
    expect(solid(dots)).toBe(true);
    const sparks = drawSparkStrip();
    expect(sparks.width).toBe(7 * sparkSizes.length);
    expect(solid(sparks)).toBe(true);
    expect(solid(drawPaperStrip())).toBe(true);
  });

  it('los nombres de cuadro se redondean al tamaño dibujado más cercano', () => {
    expect(dotFrame(0.2)).toBe('d1');
    expect(dotFrame(3.6)).toBe('d4');
    expect(dotFrame(40)).toBe('d6');
    expect(sparkFrame(2)).toBe('s1');
    expect(sparkFrame(6.2)).toBe('s7');
  });

  it('el anillo y el sol se dibujan sin píxeles a medias', () => {
    for (const r of [2, 8, 30]) {
      const ring = drawIsoRing(r);
      expect(ring.width).toBe(r * 2 + 1);
      expect(ring.height).toBe(Math.round(r / 2) * 2 + 1);
      expect(solid(ring)).toBe(true);
      expect(painted(ring)).toBeGreaterThan(r * 2);
    }
    expect(solid(drawSunburst(40, 0))).toBe(true);
    expect(solid(drawGlow(8))).toBe(true);
  });

  it('las manchas de misión usan trama o contorno, nunca un degradé', () => {
    const gas = drawIsoBlob(20, 10, { fill: 0xd5e4b8, alpha: 255, edge: 'dither' });
    expect(new Set(alphas(gas))).toEqual(new Set([0, 255]));
    const mud = drawIsoBlob(12, 6, { fill: 0x6b4a2b, alpha: 150, edge: 'solid', rim: 0x4f3520 });
    // Dos opacidades fijas (relleno y borde), no una rampa.
    expect(new Set(alphas(mud).filter((a) => a > 0)).size).toBe(2);
  });

  it('achicar a la mitad conserva la tinta del contorno', () => {
    const src = new PixelCanvas(4, 4).rect(0, 0, 4, 4, 0x1a1c2c).rect(1, 1, 2, 2, 0xffffff);
    const half = halveByMode(src);
    expect(half.width).toBe(2);
    expect(half.height).toBe(2);
    expect(alphas(half).every((a) => a === 255)).toBe(true);
    // En cada bloque de 2×2 ganan 3 de tinta contra 1 blanco.
    expect(half.data[0]).toBe(0x1a);
  });
});

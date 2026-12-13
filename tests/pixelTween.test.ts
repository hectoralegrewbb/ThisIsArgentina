import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/world/textureFactory', () => ({ pixelScale: 3 }));

const { snapArtPixels } = await import('../src/world/pixelTween');

describe('tween de píxel entero', () => {
  it('redondea a píxel de arte y lo pasa a pantalla', () => {
    expect(snapArtPixels(0)).toBe(0);
    expect(snapArtPixels(1.4)).toBe(3);
    expect(snapArtPixels(-2.6)).toBe(-9);
    expect(snapArtPixels(15.5) % 3).toBe(0);
  });
});

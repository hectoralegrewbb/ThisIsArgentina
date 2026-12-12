import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fxSprites, type FxSpriteKey } from '../src/world/fxSpriteDefs';

function pngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(resolve(__dirname, '../public/fx', file));
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('efectos de Pixelwright', () => {
  (Object.keys(fxSprites) as FxSpriteKey[]).forEach((key) => {
    it(`${key}: la tira coincide con sus frames`, () => {
      const def = fxSprites[key];
      const size = pngSize(`${key}.png`);
      expect(size.height).toBe(def.height);
      expect(size.width).toBe(def.width * def.durations.length);
      expect(def.durations.every((ms) => ms > 0)).toBe(true);
      expect(def.originY).toBeGreaterThan(0);
      expect(def.originY).toBeLessThanOrEqual(1);
    });
  });
});

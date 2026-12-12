import { describe, expect, it, vi } from 'vitest';
import { createHaptics, hapticPatterns } from '../src/core/haptics';

describe('haptics', () => {
  it('vibra con el patrón pedido', () => {
    const vibrate = vi.fn(() => true);
    const haptics = createHaptics({ vibrate });
    expect(haptics.play('levelUp')).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([...hapticPatterns.levelUp]);
  });

  it('fallback silencioso sin soporte, sin permiso o deshabilitado', () => {
    expect(createHaptics({}).play('tap')).toBe(false);
    expect(createHaptics(undefined).play('tap')).toBe(false);
    const throwing = createHaptics({ vibrate: () => { throw new Error('sin gesto'); } });
    expect(throwing.play('tap')).toBe(false);
    const vibrate = vi.fn(() => true);
    const off = createHaptics({ vibrate }, false);
    expect(off.play('tap')).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });
});

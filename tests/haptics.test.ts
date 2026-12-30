// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindHaptics } from '../src/core/hapticBindings';
import { createHaptics, hapticPatterns, minPulseMs, scaledPattern, type HapticKind } from '../src/core/haptics';
import { vibrationTarget } from '../src/core/iosHaptics';
import { createInitialState } from '../src/core/gameState';
import { hapticLevelOf, loadPreferences, touchSwitch } from '../src/core/preferences';
import { createStore } from '../src/core/store';

const prefs = { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 };

/** Motor de mentira con reloj a mano: cuenta qué patrones le llegaron. */
const motor = () => {
  const clock = { ms: 0 };
  const vibrate = vi.fn(() => true);
  return { clock, vibrate, haptics: createHaptics({ vibrate }, true, { now: () => clock.ms }) };
};

describe('haptics', () => {
  it('vibra con el patrón pedido', () => {
    const { vibrate, haptics } = motor();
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

  it('un toque no corta un aviso importante, y un aviso sí corta un toque', () => {
    const { clock, vibrate, haptics } = motor();
    haptics.play('alert');
    clock.ms = 40;
    expect(haptics.play('tap')).toBe(false);
    expect(haptics.play('levelUp')).toBe(true);
    clock.ms = 2000;
    expect(haptics.play('tap')).toBe(true);
    expect(haptics.play('alert')).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(4);
  });

  it('lo que se repite respira: diez latidos seguidos son uno', () => {
    const { clock, vibrate, haptics } = motor();
    for (let i = 0; i < 10; i += 1) {
      clock.ms = i * 100;
      haptics.play('heartbeat');
    }
    expect(vibrate).toHaveBeenCalledTimes(1);
    clock.ms = 1500;
    expect(haptics.play('heartbeat')).toBe(true);
  });

  it('si el motor no arranca, no cuenta como que vibró', () => {
    const refused = createHaptics({ vibrate: () => false }, true, { now: () => 0 });
    expect(refused.play('victory')).toBe(false);
    expect(refused.play('tick')).toBe(false);
  });

  it('la fuerza estira los pulsos, nunca las pausas, y ninguno baja de lo que el motor puede', () => {
    (Object.keys(hapticPatterns) as HapticKind[]).forEach((kind) => {
      const [soft, medium, strong] = (['soft', 'medium', 'strong'] as const).map((level) => scaledPattern(kind, level));
      expect(medium, kind).toEqual([...hapticPatterns[kind]]);
      medium.forEach((ms, i) => {
        if (i % 2) expect([soft[i], strong[i]], kind).toEqual([ms, ms]);
        else {
          expect(soft[i], kind).toBeGreaterThanOrEqual(minPulseMs);
          expect(soft[i], kind).toBeLessThanOrEqual(ms);
          expect(strong[i], kind).toBeGreaterThan(ms);
        }
      });
    });
  });
});

describe('haptics en iPhone', () => {
  afterEach(() => document.body.replaceChildren());
  const phone = (userAgent: string) => ({ userAgent, platform: '', maxTouchPoints: 5 }) as unknown as Navigator;

  it('sin navigator.vibrate usa el interruptor nativo de iOS', () => {
    const target = vibrationTarget(phone('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'), document)!;
    expect(target.vibrate!([14])).toBe(true);
    const input = document.querySelector<HTMLInputElement>('input[switch]')!;
    expect(input.checked).toBe(true);
    target.vibrate!([14]);
    expect(input.checked).toBe(false);
    expect(document.querySelectorAll('input[switch]')).toHaveLength(1);
  });

  it('desde iOS 26.5 Apple no lo permite más: no se ofrece algo que no anda', () => {
    const safari = (version: string) => phone(`Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`);
    expect(vibrationTarget(safari('26.4'), document)).toBeDefined();
    expect(vibrationTarget(safari('26.5'), document)).toBeUndefined();
    expect(vibrationTarget(safari('27.3'), document)).toBeUndefined();
    expect(vibrationTarget(phone('Mozilla/5.0 (iPhone; CPU iPhone OS 16_7_2 like Mac OS X)'), document)).toBeUndefined();
  });

  it('en una compu sin motor no hay nada que hacer vibrar', () => {
    expect(vibrationTarget(phone('Mozilla/5.0 (X11; Linux x86_64)'), document)).toBeUndefined();
    const android = { ...phone('Android'), vibrate: () => true } as Navigator;
    expect(vibrationTarget(android, document)).toBe(android);
  });
});

describe('golpes que llegan solos', () => {
  it('le pegan a tu base: latido; sale una tropa: golpecito; en el menú, nada', () => {
    const store = createStore(createInitialState('peronismo', prefs, { phase: 'setup' }));
    const feel = vi.fn();
    const unbind = bindHaptics(store, { feel });
    const patchMatch = (patch: object): void => store.setState((s) => ({ match: { ...s.match, ...patch } }));
    patchMatch({ bases: { player: 0.9, enemy: 1 } });
    expect(feel).not.toHaveBeenCalled();
    patchMatch({ phase: 'playing' });
    patchMatch({ bases: { player: 0.8, enemy: 1 } });
    expect(feel).toHaveBeenLastCalledWith('heartbeat');
    patchMatch({ stats: { ...store.getState().match.stats, produced: 1 } });
    expect(feel).toHaveBeenLastCalledWith('recruit');
    patchMatch({ bases: { player: 0.8, enemy: 0.5 } });
    expect(feel).toHaveBeenCalledTimes(2);
    unbind();
  });
});

describe('preferencias del celular', () => {
  it('lo que nunca se tocó vale lo de siempre, y un dato roto no rompe nada', () => {
    const fresh = loadPreferences(undefined, false);
    expect(hapticLevelOf(fresh)).toBe('medium');
    expect([touchSwitch(fresh, 'joystick'), touchSwitch(fresh, 'leftHanded'), touchSwitch(fresh, 'fullscreen')]).toEqual([true, false, true]);
    expect(touchSwitch({ ...fresh, joystick: false }, 'joystick')).toBe(false);
    expect(hapticLevelOf({ ...fresh, hapticLevel: 'zumbido' as never })).toBe('medium');
  });
});

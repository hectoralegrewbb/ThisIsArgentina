import { describe, expect, it, vi } from 'vitest';
import { createFeedback } from '../src/audio/feedback';
import { jitterPitch, spatialize, VoiceGate, volumeCurve } from '../src/audio/mixing';
import { barsPerLoop, musicThemes, notesAt, stepsPerBar } from '../src/audio/musicThemes';
import { hapticSfx, recipeLength, sfxRecipes } from '../src/audio/sfxRecipes';
import { createSoundEngine } from '../src/audio/soundEngine';
import { createHaptics, hapticPatterns, type HapticKind } from '../src/core/haptics';
import { loadPreferences } from '../src/core/preferences';
import { HitStop } from '../src/world/hitStop';
import { factions } from '../src/factions';

describe('recetas de sonido', () => {
  it('cada efecto tiene capas, volumen sano y dura poco', () => {
    Object.entries(sfxRecipes).forEach(([id, recipe]) => {
      expect(recipe.layers.length, id).toBeGreaterThan(0);
      recipe.layers.forEach((layer) => {
        expect(layer.gain, id).toBeGreaterThan(0);
        expect(layer.gain, id).toBeLessThanOrEqual(1);
        expect(layer.dur, id).toBeGreaterThan(0);
        // Las rampas exponenciales de Web Audio no aceptan 0.
        [layer.from, layer.to ?? 1, layer.filter?.freq ?? 1, layer.filter?.to ?? 1].forEach((hz) => expect(hz, id).toBeGreaterThan(0));
      });
      expect(recipeLength(recipe), id).toBeLessThan(2.5);
    });
  });

  it('cada vibración tiene su sonido, salvo los roces, que se sienten en silencio', () => {
    const silent = (Object.keys(hapticPatterns) as HapticKind[]).filter((kind) => {
      const sfx = hapticSfx[kind];
      if (sfx) expect(sfxRecipes[sfx], kind).toBeDefined();
      return sfx === null;
    });
    expect(silent.sort()).toEqual(['boom', 'capturing', 'fallen', 'heartbeat', 'press', 'recruit', 'tick']);
  });
});

describe('mezcla', () => {
  const view = { x: 0, y: 0, width: 800, height: 600 };

  it('en pantalla suena a pleno y se ubica a los costados', () => {
    expect(spatialize({ x: 400, y: 300 }, view)).toEqual({ pan: 0, gain: 1 });
    expect(spatialize({ x: 0, y: 300 }, view).pan).toBeCloseTo(-0.6);
    expect(spatialize({ x: 800, y: 300 }, view).pan).toBeCloseTo(0.6);
  });

  it('fuera de cámara se escucha lejos pero nunca se pierde', () => {
    const near = spatialize({ x: 1000, y: 300 }, view).gain;
    const far = spatialize({ x: 9000, y: 300 }, view).gain;
    expect(near).toBeLessThan(1);
    expect(far).toBeLessThan(near);
    expect(far).toBeGreaterThanOrEqual(0.2);
  });

  it('el portero respeta la separación y el tope de voces', () => {
    const gate = new VoiceGate(2);
    expect(gate.allow('hit', 0, 50)).toBe(true);
    gate.hold(500);
    expect(gate.allow('hit', 20, 50)).toBe(false);
    expect(gate.allow('shot', 20, 0)).toBe(true);
    gate.hold(500);
    expect(gate.allow('swing', 30, 0)).toBe(false);
    expect(gate.allow('swing', 600, 0)).toBe(true);
    expect(gate.active).toBe(0);
  });

  it('el tono varía dentro del rango y el volumen sigue una curva', () => {
    expect(jitterPitch(0)).toBe(1);
    expect(jitterPitch(2, () => 1)).toBeCloseTo(2 ** (2 / 12));
    expect(jitterPitch(2, () => 0)).toBeCloseTo(2 ** (-2 / 12));
    expect(volumeCurve(0.5)).toBeCloseTo(0.25);
    expect(volumeCurve(2)).toBe(1);
    expect(volumeCurve(-1)).toBe(0);
  });
});

describe('música por facción', () => {
  it('cada facción tiene su tema con patrones completos', () => {
    Object.values(factions).forEach((faction) => {
      const theme = musicThemes[faction.id];
      expect(theme, faction.id).toBeDefined();
      expect(theme.chords).toHaveLength(barsPerLoop);
      expect(theme.lead).toHaveLength(barsPerLoop);
      theme.lead.forEach((bar) => expect(bar).toHaveLength(stepsPerBar));
      [theme.bass, theme.kick, theme.snare, theme.hat].forEach((pattern) => expect(pattern).toHaveLength(stepsPerBar));
    });
  });

  it('las notas quedan en un rango audible y el bajo va abajo', () => {
    Object.values(musicThemes).forEach((theme) => {
      for (let step = 0; step < stepsPerBar * barsPerLoop; step += 1) {
        const notes = notesAt(theme, step);
        if (notes.lead !== null) expect(notes.lead).toBeGreaterThan(48);
        if (notes.lead !== null) expect(notes.lead).toBeLessThan(100);
        if (notes.bass !== null) expect(notes.bass).toBeLessThan(theme.root);
      }
    });
  });
});

describe('sonido y vibración juntos', () => {
  it('cada respuesta vibra y suena; el interruptor solo apaga la vibración', () => {
    const vibrate = vi.fn(() => true);
    const play = vi.fn();
    const feedback = createFeedback(createHaptics({ vibrate }, true), { play });
    feedback.play('levelUp');
    expect(play).toHaveBeenCalledWith('levelUp');
    expect(vibrate).toHaveBeenCalledTimes(1);
    feedback.setEnabled(false);
    expect(feedback.play('tap')).toBe(false);
    expect(play).toHaveBeenLastCalledWith('uiTap');
    expect(feedback.isEnabled()).toBe(false);
  });

  it('sin Web Audio el motor no hace nada y no rompe', () => {
    const engine = createSoundEngine({ sfx: 1, music: 1 }, () => null);
    expect(() => {
      engine.playMusic('peronismo', 'full');
      engine.playMenuMusic();
      engine.playMusic('peronismo', 'full');
      engine.setVolumes(0.2, 0.2);
      engine.duck(true);
      engine.setSuspended(true);
      engine.stopMusic();
    }).not.toThrow();
  });
});

describe('preferencias de volumen', () => {
  it('arrancan con efectos y música a medio camino, y se respeta lo guardado', () => {
    const fresh = loadPreferences(undefined, false);
    expect(fresh.sfxVolume).toBe(0.8);
    expect(fresh.musicVolume).toBe(0.5);
    const stored = { getItem: () => JSON.stringify({ musicVolume: 0 }) } as unknown as Storage;
    expect(loadPreferences(stored, false)).toMatchObject({ musicVolume: 0, sfxVolume: 0.8, haptics: true });
  });
});

describe('pausa de impacto', () => {
  it('congela un instante y espera antes de volver a congelar', () => {
    const stop = new HitStop(400);
    expect(stop.trigger(1000, 70)).toBe(true);
    expect(stop.isFrozen(1050)).toBe(true);
    expect(stop.isFrozen(1071)).toBe(false);
    expect(stop.trigger(1200, 70)).toBe(false);
    expect(stop.trigger(1500, 55)).toBe(true);
    expect(stop.trigger(2000, 0)).toBe(false);
  });
});

describe('efectos grabados', () => {
  it('cada efecto grabado tiene su archivo, su receta de respaldo y un volumen sano', async () => {
    const { existsSync } = await import('node:fs');
    const { sampledIds, sampleGains, sampleUrl } = await import('../src/audio/sampleDefs');
    expect(sampledIds.length).toBeGreaterThanOrEqual(20);
    sampledIds.forEach((id) => {
      expect(sfxRecipes[id], id).toBeDefined();
      expect(existsSync(`public${sampleUrl(id, '/')}`), id).toBe(true);
      expect(sampleGains[id], id).toBeGreaterThan(0);
      expect(sampleGains[id], id).toBeLessThanOrEqual(2);
    });
  });

  it('si un archivo falla, ese efecto queda con la receta y los demás cargan', async () => {
    const { SampleBank } = await import('../src/audio/sampleBank');
    const fake = { decodeAudioData: (_data: ArrayBuffer, ok: (b: AudioBuffer) => void) => ok({ duration: 0.3 } as AudioBuffer) };
    const loader = vi.fn(async (url: string) => {
      if (url.includes('hit')) throw new Error('404');
      return new ArrayBuffer(8);
    });
    const bank = new SampleBank(fake as unknown as BaseAudioContext, [['hit', '/sfx/hit.mp3'], ['coin', '/sfx/coin.mp3']], loader);
    await bank.load();
    await bank.load();
    expect(loader).toHaveBeenCalledTimes(2);
    expect(bank.get('hit')).toBeUndefined();
    expect(bank.get('coin')?.duration).toBe(0.3);
    expect(bank.size).toBe(1);
  });
});

import type { FactionId } from '../factions/types';
import { jitterPitch, VoiceGate, volumeCurve } from './mixing';
import { MenuTrack } from './menuTrack';
import { MusicPlayer, type MusicMode } from './musicPlayer';
import { musicThemes } from './musicThemes';
import { SampleBank } from './sampleBank';
import { sampledIds, sampleGains, sampleUrl } from './sampleDefs';
import { recipeLength, sfxRecipes, type SfxId } from './sfxRecipes';
import { createSynthKit, playLayer, type SynthKit } from './synth';

export interface PlayOptions {
  /** -1..1 */
  pan?: number;
  /** 0..1 extra (distancia a cámara). */
  gain?: number;
}

export interface SoundEngine {
  play(id: SfxId, options?: PlayOptions): void;
  playMusic(factionId: FactionId, mode: MusicMode): void;
  /** Tema grabado del menú de inicio, en loop. */
  playMenuMusic(): void;
  stopMusic(): void;
  setVolumes(sfx: number, music: number): void;
  /** Baja la música (pausa) sin cortarla. */
  duck(on: boolean): void;
  /** Pestaña oculta: se suspende todo el audio. */
  setSuspended(suspended: boolean): void;
  /** Arranca el audio en el primer gesto del usuario (regla de autoplay de los navegadores). */
  unlockOn(target: EventTarget): void;
}

type ContextFactory = () => AudioContext | null;

const defaultFactory: ContextFactory = () => {
  const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  try {
    return Ctor ? new Ctor({ latencyHint: 'interactive' }) : null;
  } catch {
    return null;
  }
};

interface Graph {
  kit: SynthKit;
  sfx: GainNode;
  music: GainNode;
  player: MusicPlayer;
  menu: MenuTrack | null;
  samples: SampleBank;
}

type WantedMusic = { kind: 'theme'; factionId: FactionId; mode: MusicMode } | { kind: 'menu' };

/** Motor de sonido 8-bit generado por código. Sin contexto (o sin gesto todavía) todo es no-op. */
export function createSoundEngine(volumes: { sfx: number; music: number }, factory: ContextFactory = defaultFactory): SoundEngine {
  let graph: Graph | null = null;
  let sfxVolume = volumes.sfx;
  let musicVolume = volumes.music;
  let ducked = false;
  let wantedMusic: WantedMusic | null = null;
  const gate = new VoiceGate(20);

  const musicLevel = (): number => volumeCurve(musicVolume) * (ducked ? 0.35 : 1) * 0.8;

  const build = (): Graph | null => {
    if (graph) return graph;
    const ctx = factory();
    if (!ctx) return null;
    const kit = createSynthKit(ctx);
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 4;
    master.connect(ctx.destination);
    const sfx = ctx.createGain();
    sfx.gain.value = volumeCurve(sfxVolume);
    sfx.connect(master);
    const music = ctx.createGain();
    music.gain.value = musicLevel();
    music.connect(master);
    const samples = new SampleBank(ctx, sampledIds.map((id) => [id, sampleUrl(id)] as const));
    void samples.load();
    graph = { kit, sfx, music, player: new MusicPlayer(kit, music), menu: createMenu(ctx, music), samples };
    return graph;
  };

  const startWantedMusic = (): void => {
    if (!graph || !wantedMusic) return;
    if (wantedMusic.kind === 'menu' && graph.menu) {
      graph.player.stop();
      graph.menu.play();
      return;
    }
    graph.menu?.stop();
    // Sin pista grabada (navegador viejo), el menú usa el tema tranquilo de siempre.
    if (wantedMusic.kind === 'menu') graph.player.play(musicThemes.peronismo, 'calm');
    else graph.player.play(musicThemes[wantedMusic.factionId], wantedMusic.mode);
  };

  const ramp = (param: AudioParam, ctx: AudioContext, value: number): void => {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, 0.08);
  };

  return {
    play(id, options = {}) {
      if (!graph || graph.kit.ctx.state !== 'running' || sfxVolume <= 0) return;
      const recipe = sfxRecipes[id];
      const nowMs = graph.kit.ctx.currentTime * 1000;
      if (!gate.allow(id, nowMs, recipe.minGapMs ?? 0)) return;
      const { ctx } = graph.kit;
      const panner = ctx.createStereoPanner();
      panner.pan.value = options.pan ?? 0;
      panner.connect(graph.sfx);
      const pitch = jitterPitch(recipe.jitter ?? 0);
      const when = ctx.currentTime + 0.005;
      const level = options.gain ?? 1;
      const buffer = graph.samples.get(id);
      const length = buffer
        ? playSample(ctx, buffer, when, panner, pitch, level * (sampleGains[id] ?? 1))
        : playRecipe(graph.kit, id, when, panner, pitch, level);
      gate.hold(nowMs + length * 1000);
      setTimeout(() => panner.disconnect(), length * 1000 + 200);
    },
    playMusic(factionId, mode) {
      wantedMusic = { kind: 'theme', factionId, mode };
      startWantedMusic();
    },
    playMenuMusic() {
      if (wantedMusic?.kind === 'menu') return;
      wantedMusic = { kind: 'menu' };
      startWantedMusic();
    },
    stopMusic() {
      wantedMusic = null;
      graph?.player.stop();
      graph?.menu?.stop(0.6);
    },
    setVolumes(sfx, music) {
      sfxVolume = sfx;
      musicVolume = music;
      if (!graph) return;
      ramp(graph.sfx.gain, graph.kit.ctx, volumeCurve(sfx));
      ramp(graph.music.gain, graph.kit.ctx, musicLevel());
    },
    duck(on) {
      ducked = on;
      if (graph) ramp(graph.music.gain, graph.kit.ctx, musicLevel());
    },
    setSuspended(suspended) {
      if (!graph) return;
      void (suspended ? graph.kit.ctx.suspend() : graph.kit.ctx.resume()).catch(() => undefined);
    },
    unlockOn(target) {
      const unlock = (): void => {
        const g = build();
        if (!g) return;
        void g.kit.ctx.resume().then(startWantedMusic).catch(() => undefined);
        if (g.kit.ctx.state === 'running') startWantedMusic();
        ['pointerdown', 'keydown', 'touchend'].forEach((type) => target.removeEventListener(type, unlock, true));
      };
      ['pointerdown', 'keydown', 'touchend'].forEach((type) => target.addEventListener(type, unlock, true));
    },
  };
}

/** Efecto grabado; el jitter de la receta se vuelve velocidad de reproducción (cambia el tono). */
function playSample(ctx: AudioContext, buffer: AudioBuffer, when: number, dest: AudioNode, pitch: number, level: number): number {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = pitch;
  const amp = ctx.createGain();
  amp.gain.value = level;
  source.connect(amp).connect(dest);
  source.onended = () => amp.disconnect();
  source.start(when);
  return buffer.duration / pitch;
}

function playRecipe(kit: SynthKit, id: SfxId, when: number, dest: AudioNode, pitch: number, level: number): number {
  const recipe = sfxRecipes[id];
  recipe.layers.forEach((layer) => playLayer(kit, layer, when, dest, pitch, level));
  return recipeLength(recipe);
}

function createMenu(ctx: AudioContext, dest: AudioNode): MenuTrack | null {
  try {
    return typeof Audio === 'undefined' ? null : new MenuTrack(ctx, dest);
  } catch {
    return null;
  }
}

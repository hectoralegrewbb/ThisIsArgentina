import { afterEach, describe, expect, it, vi } from 'vitest';

// Los reclutas dibujan con Phaser: acá alcanzan figuras de mentira y tweens que se comportan como los de Phaser.
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/world/textureFactory', () => ({ pixelScale: 3, textureKeys: { unit: () => 'unit' }, unitAnimKey: () => 'anim' }));
vi.mock('../src/world/pixel/personArt', () => ({ bodyTypes: ['a', 'b', 'c'] }));
vi.mock('../src/world/pixelFx', () => ({ ringKey: () => 'ring', pixelRing: () => undefined, pixelTextImage: () => new FakeSprite() }));

import { MissionRecruits } from '../src/match/missionRecruits';
import { gridToWorld } from '../src/world/isoMath';
import { setViewRotation } from '../src/world/viewRotation';
import type { GridPoint } from '../src/maps/types';

class FakeSprite {
  x = 0;
  y = 0;
  depth = 0;
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setDepth(d: number) { this.depth = d; return this; }
  setOrigin() { return this; }
  setScale() { return this; }
  setAlpha() { return this; }
  setTint() { return this; }
  setVisible() { return this; }
  play() { return this; }
  destroy() {}
}

type Tick = (phase: number) => void;

/**
 * Tweens como los de Phaser: un tween de una propiedad guarda de dónde arrancó y vuelve a
 * escribir ese valor en cada cuadro; un contador solo avisa su valor.
 */
const fakeScene = () => {
  const ticks: Tick[] = [];
  const tweens = {
    add: (config: { targets: FakeSprite; y?: string | number }) => {
      if (config.y !== undefined) {
        const target = config.targets;
        const start = target.y;
        const end = typeof config.y === 'string' ? start - Number(config.y.replace('-=', '')) : config.y;
        ticks.push((phase) => (target.y = start + (end - start) * phase));
      }
      return { remove: () => undefined };
    },
    addCounter: (config: { from: number; to: number; onUpdate: (tween: { getValue(): number }) => void }) => {
      let live = true;
      ticks.push((phase) => live && config.onUpdate({ getValue: () => config.from + (config.to - config.from) * phase }));
      return { remove: () => (live = false) };
    },
  };
  const scene = { add: { sprite: () => new FakeSprite(), image: () => new FakeSprite() }, anims: { exists: () => false }, tweens };
  return { scene: scene as never, tick: (phase: number) => ticks.forEach((tick) => tick(phase)) };
};

const side = 20;
const center: GridPoint = { col: 6, row: 9 };
const cells: GridPoint[] = [{ col: 6, row: 9 }, { col: 7, row: 9 }, { col: 6, row: 10 }];

describe('reclutas al girar la vista', () => {
  afterEach(() => setViewRotation(0, side));

  it('los que esperan siguen en su casilla en los cuatro giros, aunque estén saltando', () => {
    setViewRotation(0, side);
    const { scene, tick } = fakeScene();
    const made: FakeSprite[] = [];
    const original = scene as unknown as { add: { sprite: () => FakeSprite } };
    const sprite = original.add.sprite;
    original.add.sprite = () => {
      const s = sprite();
      made.push(s);
      return s;
    };
    const recruits = new MissionRecruits({
      scene,
      factionId: 'peronismo',
      reducedMotion: () => false,
      resolve: () => center,
      slots: (_c, count) => cells.slice(0, count),
      mine: () => [],
      join: () => undefined,
    });
    recruits.add({ at: 'start' as never, troops: [{ kind: 'melee', count: 3 }] });
    expect(made).toHaveLength(3);
    tick(0.5);
    for (let q = 1; q <= 4; q += 1) {
      setViewRotation(q % 4, side);
      recruits.relayout();
      // A mitad del saltito: la figura está arriba de su casilla girada, no en la vieja.
      tick(0.5);
      made.forEach((figure, i) => {
        const p = gridToWorld(cells[i].col, cells[i].row);
        expect(figure.x, `giro ${q} figura ${i}`).toBeCloseTo(p.x);
        expect(figure.y, `giro ${q} figura ${i}`).toBeCloseTo(p.y - 4.5);
      });
    }
  });
});

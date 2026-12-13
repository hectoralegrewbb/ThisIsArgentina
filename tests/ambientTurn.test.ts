import { afterEach, describe, expect, it, vi } from 'vitest';

// Los vecinos y los autos dibujan con Phaser: acá alcanza con sprites de mentira que guardan posición.
vi.mock('../src/world/textureFactory', () => ({ pixelScale: 3, textureKeys: { prop: (kind: string) => `prop:${kind}` } }));
vi.mock('../src/world/worldBuilder', () => ({ anchoredSize: () => ({ width: 40, height: 20, anchor: { x: 20, y: 18 } }) }));
vi.mock('../src/world/ambient/ambientTextures', () => ({
  ambientKeys: { civilian: (v: number) => `civ:${v}`, civilianWalk: (v: number) => `civWalk:${v}`, car: (i: number) => `car:${i}` },
  civilianVariants: 3,
}));

import { Crowd } from '../src/world/ambient/crowd';
import { Traffic } from '../src/world/ambient/traffic';
import { gridToWorld } from '../src/world/isoMath';
import { setViewRotation } from '../src/world/viewRotation';
import type { NavGrid } from '../src/core/pathfinding';

class FakeSprite {
  x = 0;
  y = 0;
  depth = 0;
  flipX = false;
  originX = 0.5;
  originY = 1;
  alpha = 1;
  anims = { timeScale: 1 };
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setDepth(d: number) { this.depth = d; return this; }
  setOrigin(x: number, y: number) { this.originX = x; this.originY = y; return this; }
  setScale() { return this; }
  setFlipX(f: boolean) { this.flipX = f; return this; }
  setAlpha(a: number) { this.alpha = a; return this; }
  setTint() { return this; }
  setFrame() { return this; }
  play() { return this; }
  stop() { return this; }
  destroy() {}
}

const fakeScene = () => {
  const made: FakeSprite[] = [];
  const add = () => { const s = new FakeSprite(); made.push(s); return s; };
  return { made, scene: { add: { sprite: add, image: add }, tweens: { add: () => undefined } } as never };
};

const side = 12;
const openNav: NavGrid = { cols: side, rows: side, blocked: new Uint8Array(side * side) };

describe('vecinos y autos al girar la vista', () => {
  afterEach(() => setViewRotation(0, side));

  it('los vecinos quietos van a su lugar girado en los cuatro cuartos', () => {
    const { made, scene } = fakeScene();
    const crowd = new Crowd(scene, { nav: openNav, cols: side, rows: side, avoid: () => false, count: 6 });
    // Antes de girar nadie camina: todos arrancan descansando un rato.
    const before = made.map((s) => ({ x: s.x, y: s.y }));
    for (let q = 1; q <= 4; q += 1) {
      setViewRotation(q % 4, side);
      crowd.relayout();
      made.forEach((sprite, i) => {
        // La casilla de cada vecino no cambió: su lugar en pantalla es el del giro actual.
        const cell = (crowd as unknown as { people: Array<{ pos: { col: number; row: number } }> }).people[i].pos;
        const p = gridToWorld(cell.col, cell.row);
        expect([sprite.x, sprite.y]).toEqual([Math.round(p.x), Math.round(p.y)]);
        expect(sprite.depth).toBe(p.y);
      });
    }
    // Vuelta completa: cada uno donde empezó.
    made.forEach((s, i) => expect({ x: s.x, y: s.y }).toEqual(before[i]));
  });

  it('un auto frenado por tropas también se reubica y se espeja al girar', () => {
    const { made, scene } = fakeScene();
    const route = { cells: Array.from({ length: 8 }, (_, i) => ({ col: 2 + i, row: 5 })), axis: 'col' as const, dir: 1 as const, busOnly: false };
    const traffic = new Traffic(scene, { nav: openNav, routes: [route], obstacles: () => [{ col: 2.6, row: 5.5 }] });
    traffic.update(2000);
    traffic.update(1000);
    expect(made).toHaveLength(1);
    const car = made[0];
    for (let q = 0; q < 4; q += 1) {
      setViewRotation(q, side);
      traffic.relayout();
      const p = gridToWorld(2.0, 5.5);
      expect([car.x, car.y]).toEqual([Math.round(p.x), Math.round(p.y)]);
      expect(car.flipX).toBe(q % 2 === 1);
    }
  });
});

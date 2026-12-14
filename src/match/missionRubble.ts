import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import { isWalkable, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import type { MissionHazard } from '../story/missionScript';
import { RubbleField, rubbleRules, type RubblePatch } from '../story/rubbleField';
import type { Army } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import { pixelHop, stepTurn } from '../world/pixelFx';
import { pixelScale, textureKeys } from '../world/textureFactory';
import { anchoredSize, layoutPointArt } from '../world/worldBuilder';
import type { WorldFx } from '../world/worldFx';

export interface RubbleDeps {
  scene: Phaser.Scene;
  army: Army;
  nav: NavGrid;
  fx: WorldFx;
  reducedMotion: () => boolean;
  resolve(at: MissionHazard['at']): GridPoint;
  feel(kind: HapticKind): void;
}

type RubbleHazard = Extract<MissionHazard, { kind: 'rubble' }>;

interface Pile {
  cell: GridPoint;
  image: Phaser.GameObjects.Image;
}

const pulseEvery = 0.4;
const pulseLife = 0.6;
const pileKinds = ['pile0', 'pile1', 'pile2'];
const fallHeight = 260;

/**
 * Escombros con pedradas (capítulo 4, GDD §7.6): la lógica vive en `RubbleField`; acá caen las
 * piedras, se arman los montones sobre las casillas y se reparte freno y cubierta a los de adentro,
 * de los dos bandos. Los montones no cortan el paso: el mapa cambia sin encerrar a nadie.
 */
export class MissionRubble {
  private readonly field = new RubbleField();
  private readonly piles = new Map<number, Pile[]>();
  private readonly shown = new Set<string>();
  private since = 0;

  constructor(private readonly deps: RubbleDeps) {}

  add(hazard: RubbleHazard, falling: boolean): void {
    const center = this.deps.resolve(hazard.at);
    const patch = this.field.add(center, hazard.radius, hazard.tag, falling);
    const piles = this.cellsOf(patch).map((cell, i) => this.pile(cell, (patch.id + i) % pileKinds.length, falling));
    this.piles.set(patch.id, piles);
    if (falling) this.rain(patch, piles);
  }

  clear(tags: string[]): void {
    for (const patch of this.field.clear(tags)) {
      (this.piles.get(patch.id) ?? []).forEach(({ image }) =>
        this.deps.scene.tweens.add({ targets: image, alpha: 0, duration: 700, onComplete: () => image.destroy() }),
      );
      this.piles.delete(patch.id);
    }
  }

  update(dt: number): void {
    for (const event of this.field.step(dt)) this.land(event.patch);
    this.since += dt;
    if (this.since < pulseEvery) return;
    this.since = 0;
    this.pulse();
  }

  relayout(): void {
    this.piles.forEach((piles) => piles.forEach(({ cell, image }) => layoutPointArt(image, anchoredSize(this.deps.scene, image.texture.key), cell.col, cell.row, -2)));
  }

  destroy(): void {
    this.piles.forEach((piles) => piles.forEach(({ image }) => image.destroy()));
    this.piles.clear();
  }

  /** Casillas caminables dentro del radio, salteadas para que se vea un montón y no una alfombra. */
  private cellsOf(patch: RubblePatch): GridPoint[] {
    const cells: GridPoint[] = [];
    const r = Math.ceil(patch.radius);
    for (let dr = -r; dr <= r; dr += 1) {
      for (let dc = -r; dc <= r; dc += 1) {
        const col = Math.floor(patch.center.col) + dc;
        const row = Math.floor(patch.center.row) + dr;
        if (Math.hypot(dc, dr) > patch.radius || (col + row + patch.id) % 2 === 1) continue;
        if (isWalkable(this.deps.nav, col, row)) cells.push({ col, row });
      }
    }
    return cells;
  }

  private pile(cell: GridPoint, variant: number, hidden: boolean): Pile {
    const key = textureKeys.rubble(pileKinds[variant]);
    const image = layoutPointArt(this.deps.scene.add.image(0, 0, key).setScale(pixelScale), anchoredSize(this.deps.scene, key), cell.col, cell.row, -2);
    if (hidden) image.setAlpha(0);
    return { cell, image };
  }

  /** Pedrada: piedras que caen desde arriba de a una sobre cada montón. */
  private rain(patch: RubblePatch, piles: Pile[]): void {
    const { scene } = this.deps;
    const duration = rubbleRules.fallSeconds * 1000;
    const reduced = this.deps.reducedMotion();
    piles.forEach(({ cell }, i) => {
      const p = gridToWorld(cell.col + 0.5, cell.row + 0.5);
      const stone = scene.add.image(p.x + (i % 2 ? 18 : -18), p.y - fallHeight, textureKeys.rubble('stone')).setScale(pixelScale).setDepth(99990);
      const delay = (i * duration * 0.5) / Math.max(1, piles.length);
      // Da vueltas de a cuarto (dibujos girados exactos), no gira libre.
      if (!reduced) stepTurn(scene, stone, { key: textureKeys.rubble('stone'), from: 0, to: 180, steps: 2, duration: duration * 0.5, delay });
      scene.tweens.add({
        targets: stone,
        x: p.x,
        y: p.y - 6,
        delay,
        duration: duration * 0.5,
        ease: 'Quad.easeIn',
        onComplete: () => {
          stone.destroy();
          this.deps.fx.debris(p.x, p.y - 4, 3);
        },
      });
    });
    const at = gridToWorld(patch.center.col, patch.center.row);
    this.deps.fx.floatingText(at.x, at.y - 60, '¡Pedrada!', '#d9d4c8');
  }

  /** Se asentaron: el montón aparece con un saltito, polvo y un temblor corto. */
  private land(patch: RubblePatch): void {
    const piles = this.piles.get(patch.id) ?? [];
    piles.forEach(({ image }, i) =>
      {
        this.deps.scene.tweens.add({ targets: image, alpha: 1, delay: i * 40, duration: 160, ease: 'Stepped', easeParams: [2] });
        pixelHop(this.deps.scene, image, 3, 260, i * 40);
      },
    );
    const at = gridToWorld(patch.center.col, patch.center.row);
    this.deps.fx.puff(at.x, at.y - 6, 0xc4bdae, 1.3);
    if (!this.deps.reducedMotion()) this.deps.fx.shake(0.004);
    this.deps.feel('attack');
  }

  /** Freno y cubierta para todos los que están sobre un montón asentado; la flechita, al entrar. */
  private pulse(): void {
    const inside = this.deps.army.simUnits().filter((unit) => !unit.isStatic && unit.hp > 0 && this.field.covers(unit.pos));
    const ids = inside.map((unit) => unit.id);
    for (const id of [...this.shown]) if (!ids.includes(id)) this.shown.delete(id);
    if (!ids.length) return;
    const fresh = ids.filter((id) => !this.shown.has(id));
    fresh.forEach((id) => this.shown.add(id));
    this.deps.army.buffUnits(ids, 'speed', rubbleRules.slow, pulseLife, 'mision:escombro');
    this.deps.army.buffUnits(ids, 'taken', rubbleRules.taken, pulseLife, 'mision:escombroCubre');
    if (fresh.length) this.deps.army.buffUnits(fresh, 'taken', rubbleRules.taken, pulseLife, 'mision:escombroCubre', true);
  }
}

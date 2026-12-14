import Phaser from 'phaser';
import type { FactionId } from '../factions/types';
import type { GridPoint } from '../maps/types';
import { defaultRecruitRadius, type MissionRecruit } from '../story/missionScript';
import type { SimUnit } from '../units/battleSim';
import { kindRole } from '../units/troops';
import { bodyTypes } from '../world/pixel/personArt';
import { Bob } from '../world/bob';
import { gridToWorld } from '../world/isoMath';
import { pixelRing, pixelTextImage, ringKey } from '../world/pixelFx';
import { pixelScale, textureKeys, unitAnimKey } from '../world/textureFactory';

export interface RecruitDeps {
  scene: Phaser.Scene;
  factionId: FactionId;
  reducedMotion: () => boolean;
  resolve(at: MissionRecruit['at']): GridPoint;
  slots(center: GridPoint, count: number): GridPoint[];
  /** Tropas propias vivas, para ver quién pasa cerca. */
  mine(): SimUnit[];
  /** Se sumaron: la escena los pone como tropa propia. */
  join(post: MissionRecruit, at: GridPoint): void;
}

interface Post {
  spec: MissionRecruit;
  center: GridPoint;
  figures: Phaser.GameObjects.Sprite[];
  ring: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Image;
  cells: GridPoint[];
  tweens: Phaser.Tweens.Tween[];
  /** Saltitos de cada figura y del cartel. */
  bobs: Map<object, Bob>;
}

const recruitColor = 0x7dff8a;

/**
 * Gente suelta esperando en el camino: se ven parados, saludan y tienen un anillo verde.
 * Cuando una tropa propia se acerca se suman a la columna. Así la tropa crece avanzando.
 */
export class MissionRecruits {
  private readonly posts: Post[] = [];
  private readonly joinedByTag = new Map<string, number>();
  private joinedTotal = 0;

  constructor(private readonly deps: RecruitDeps) {}

  add(spec: MissionRecruit): void {
    const { scene } = this.deps;
    const center = this.deps.resolve(spec.at);
    const kinds = spec.troops.flatMap((troop) => Array.from({ length: troop.count }, () => troop.kind));
    const cells = this.deps.slots(center, Math.min(kinds.length, 5));
    const figures = cells.map((_cell, i) => {
      const key = textureKeys.unit(this.deps.factionId, kinds[i], kindRole(kinds[i]) === 'tank' ? 0 : (i * 2 + 1) % bodyTypes.length);
      const sprite = scene.add.sprite(0, 0, key, 'idle0').setOrigin(0.5, 0.92).setScale(pixelScale).setAlpha(0.92);
      if (scene.anims.exists(unitAnimKey(key, 'idle'))) sprite.play({ key: unitAnimKey(key, 'idle'), startFrame: i % 2 });
      return sprite;
    });
    const ring = scene.add.image(0, 0, ringKey(scene, 11)).setTint(recruitColor).setAlpha(0.5).setScale(pixelScale);
    // Letra pixel con contorno de tinta, dibujada en la grilla del mundo.
    const label = pixelTextImage(scene, 0, 0, '¡Sumate!', 0xb6ffbf).setDepth(99980);
    const post: Post = { spec, center, figures, ring, label, cells, tweens: [], bobs: new Map() };
    this.place(post);
    if (!this.deps.reducedMotion()) {
      // Saludan de a uno: un saltito cada tanto, para que se note que esperan a alguien.
      // El rebote va aparte de la posición, así al girar la vista siguen en su casilla.
      figures.forEach((figure, i) => post.bobs.set(figure, new Bob(scene, figure, { lift: 3 * pixelScale, duration: 260, repeatDelay: 1100 + i * 230, delay: i * 180, steps: 3 })));
      post.bobs.set(label, new Bob(scene, label, { lift: 4 * pixelScale, duration: 700, steps: 4 }));
      post.tweens.push(scene.tweens.add({ targets: ring, alpha: { from: 0.25, to: 0.65 }, duration: 900, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] }));
    }
    this.posts.push(post);
  }

  /** Grupos que ya se sumaron (con esa etiqueta, o todos). */
  joined(tag?: string): number {
    return tag ? this.joinedByTag.get(tag) ?? 0 : this.joinedTotal;
  }

  /** Lugares donde todavía espera gente (para el minimapa y la cámara). */
  waiting(): GridPoint[] {
    return this.posts.map((post) => post.center);
  }

  update(): void {
    if (!this.posts.length) return;
    const mine = this.deps.mine();
    for (const post of [...this.posts]) {
      const reach = post.spec.radius ?? defaultRecruitRadius;
      if (!mine.some((unit) => Math.hypot(unit.pos.col - post.center.col, unit.pos.row - post.center.row) <= reach)) continue;
      this.posts.splice(this.posts.indexOf(post), 1);
      this.joinedTotal += 1;
      if (post.spec.tag) this.joinedByTag.set(post.spec.tag, (this.joinedByTag.get(post.spec.tag) ?? 0) + 1);
      this.dissolve(post);
      this.deps.join(post.spec, post.center);
    }
  }

  relayout(): void {
    this.posts.forEach((post) => this.place(post));
  }

  destroy(): void {
    this.posts.forEach((post) => this.remove(post));
    this.posts.length = 0;
  }

  private place(post: Post): void {
    const put = (item: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, x: number, y: number): void => {
      const bob = post.bobs.get(item);
      if (bob) bob.moveTo(x, y);
      else item.setPosition(x, y);
    };
    post.figures.forEach((figure, i) => {
      const p = gridToWorld(post.cells[i].col, post.cells[i].row);
      put(figure, p.x, p.y);
      figure.setDepth(p.y);
    });
    const c = gridToWorld(post.center.col, post.center.row);
    post.ring.setPosition(c.x, c.y).setDepth(c.y - 3);
    put(post.label, c.x, c.y - 30 * pixelScale);
  }

  private stopBobs(post: Post): void {
    post.bobs.forEach((bob) => bob.stop());
    post.bobs.clear();
  }

  private dissolve(post: Post): void {
    this.stopBobs(post);
    post.tweens.forEach((tween) => tween.remove());
    post.tweens.length = 0;
    const { scene } = this.deps;
    scene.tweens.add({ targets: [...post.figures, post.label], alpha: 0, duration: 220, ease: 'Stepped', easeParams: [2], onComplete: () => this.remove(post) });
    pixelRing(scene, post.ring.x, post.ring.y, { from: 11, to: 26, duration: 420, color: recruitColor, depth: post.ring.depth, alpha: 0.6, ease: 'Sine.easeOut' });
    post.ring.setVisible(false);
  }

  private remove(post: Post): void {
    this.stopBobs(post);
    post.tweens.forEach((tween) => tween.remove());
    post.figures.forEach((figure) => figure.destroy());
    post.ring.destroy();
    post.label.destroy();
  }
}

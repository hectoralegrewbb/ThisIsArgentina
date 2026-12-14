import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import { hasLineOfSight, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import { inSight, lookAngle, sightRules } from '../story/alarmMeter';
import type { MissionHazard } from '../story/missionScript';
import type { Army } from '../world/army';
import { Bob } from '../world/bob';
import { gridToWorld } from '../world/isoMath';
import { PixelPen } from '../world/pixelFx';
import { pixelScale, textureKeys } from '../world/textureFactory';
import { anchoredSize, layoutPointArt } from '../world/worldBuilder';
import type { WorldFx } from '../world/worldFx';

export interface WatchDeps {
  scene: Phaser.Scene;
  army: Army;
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Grilla del mapa: los muros (también los bajos del jardín) tapan la vista. */
  nav: NavGrid;
  resolve(at: MissionHazard['at']): GridPoint;
  feel(kind: HapticKind): void;
  /** Se levantó una credencial: la escena le avisa al guion. */
  onPass(seconds: number): void;
}

type PassHazard = Extract<MissionHazard, { kind: 'pass' }>;

interface Pass {
  cell: GridPoint;
  seconds: number;
  tag?: string;
  image: Phaser.GameObjects.Image;
  bob?: Bob;
}

/** Colores del cono: tranquilo, viéndote, y apagado con la credencial. */
const coneCalm = 0xffe7a3;
const coneSeen = 0xff4a4a;
const coneOff = 0x9aa1b0;
const coneSteps = 10;
const pickRadius = 1.2;

/**
 * Guardias y credenciales del capítulo 5 (GDD §7.7). Cada guardia dibuja su cono en el piso y
 * cuenta a quién ve; la alarma la lleva el guion (`AlarmMeter`). Cuando suena, los guardias salen
 * hacia el último que vieron. La credencial tirada en el piso se levanta pasando por encima.
 */
export class MissionWatch {
  private readonly guards = new Map<string, number>();
  private readonly seenBy = new Set<string>();
  private readonly passes: Pass[] = [];
  private readonly cones: Phaser.GameObjects.Graphics;
  private time = 0;
  private lastSeen: GridPoint | null = null;

  constructor(private readonly deps: WatchDeps) {
    this.cones = deps.scene.add.graphics().setDepth(-45);
  }

  addGuard(id: string): void {
    this.guards.set(id, this.guards.size * 1.7);
  }

  addPass(hazard: PassHazard): void {
    const cell = this.deps.resolve(hazard.at);
    const image = this.deps.scene.add.image(0, 0, textureKeys.pass);
    this.place(image, cell);
    // Flota aparte de su lugar: al girar la vista la credencial sigue en su casilla.
    const bob = this.deps.reducedMotion() ? undefined : new Bob(this.deps.scene, image, { lift: pixelScale * 2, duration: 700 });
    this.passes.push({ cell, seconds: hazard.seconds, tag: hazard.tag, image, bob });
  }

  clear(tags: string[]): void {
    for (let i = this.passes.length - 1; i >= 0; i -= 1) {
      const pass = this.passes[i];
      if (!pass.tag || !tags.includes(pass.tag)) continue;
      pass.bob?.stop();
      pass.image.destroy();
      this.passes.splice(i, 1);
    }
  }

  /** Devuelve cuántos de la tropa propia están a la vista de algún guardia. */
  update(dt: number, disguised: boolean): number {
    this.time += dt;
    const units = this.deps.army.simUnits().filter((unit) => unit.hp > 0 && !unit.isStatic);
    const mine = units.filter((unit) => unit.team === 'player');
    this.pickPasses(mine.map((unit) => unit.pos));
    this.cones.clear();
    const spotted = new Set<string>();
    for (const [id, phase] of this.guards) {
      const guard = units.find((unit) => unit.id === id);
      if (!guard) {
        this.guards.delete(id);
        continue;
      }
      const moving = guard.activity !== 'idle';
      const angle = lookAngle(guard.heading, moving, this.time, phase);
      const seen = disguised ? [] : mine.filter((unit) => inSight(guard.pos, angle, unit.pos) && hasLineOfSight(this.deps.nav, guard.pos, unit.pos));
      seen.forEach((unit) => spotted.add(unit.id));
      if (seen.length) this.lastSeen = { ...seen[0].pos };
      this.drawCone(guard.pos, angle, disguised ? coneOff : seen.length ? coneSeen : coneCalm, seen.length > 0);
      this.exclaim(id, guard.pos, seen.length > 0);
    }
    return spotted.size;
  }

  /** Sonó la alarma: todos los guardias salen hacia el último que vieron. */
  chase(): void {
    const to = this.lastSeen;
    if (!to || !this.guards.size) return;
    this.deps.army.issue([...this.guards.keys()], 'attack', to, null, 'enemy');
  }

  relayout(): void {
    this.passes.forEach(({ cell, image, bob }) => {
      this.place(image, cell);
      if (bob) bob.moveTo(image.x, image.y);
    });
  }

  destroy(): void {
    this.cones.destroy();
    this.passes.forEach(({ image, bob }) => {
      bob?.stop();
      image.destroy();
    });
    this.passes.length = 0;
    this.guards.clear();
  }

  private place(image: Phaser.GameObjects.Image, cell: GridPoint): void {
    layoutPointArt(image, anchoredSize(this.deps.scene, textureKeys.pass), cell.col, cell.row, -2);
  }

  /** Abanico sobre el piso, de la grilla al mundo, más fuerte cuando te está viendo. */
  private drawCone(eye: GridPoint, angle: number, color: number, seeing: boolean): void {
    const points = [gridToWorld(eye.col, eye.row)];
    for (let i = 0; i <= coneSteps; i += 1) {
      const a = angle - sightRules.halfAngle + (i / coneSteps) * sightRules.halfAngle * 2;
      points.push(gridToWorld(eye.col + Math.cos(a) * sightRules.range, eye.row + Math.sin(a) * sightRules.range));
    }
    // Relleno y borde de a píxel de arte (sin trazos de 2 px sueltos ni bordes suaves).
    const pen = new PixelPen(this.cones).color(color, seeing ? 0.3 : 0.16).polygon(points).color(color, seeing ? 0.75 : 0.35);
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      pen.line(a.x, a.y, b.x, b.y);
    });
  }

  /** Un "!" sobre el guardia la primera vez que ve a alguien (como en los juegos de sigilo). */
  private exclaim(id: string, pos: GridPoint, seeing: boolean): void {
    if (!seeing) {
      this.seenBy.delete(id);
      return;
    }
    if (this.seenBy.has(id)) return;
    this.seenBy.add(id);
    const p = gridToWorld(pos.col, pos.row);
    this.deps.fx.floatingText(p.x, p.y - pixelScale * 30, '!', '#ff6b6b');
    this.deps.feel('alert');
  }

  private pickPasses(mine: GridPoint[]): void {
    for (let i = this.passes.length - 1; i >= 0; i -= 1) {
      const pass = this.passes[i];
      if (!mine.some((pos) => Math.hypot(pos.col - pass.cell.col, pos.row - pass.cell.row) <= pickRadius)) continue;
      this.passes.splice(i, 1);
      pass.bob?.stop();
      const { image } = pass;
      this.deps.fx.sparkle(image.x, image.y - 20, 0xffd23f, 1.2);
      this.deps.fx.floatingText(image.x, image.y - 50, '¡Sos amigo!', '#ffe7a3');
      this.deps.scene.tweens.add({ targets: image, y: image.y - 40, alpha: 0, duration: 450, ease: 'Back.In', onComplete: () => image.destroy() });
      this.deps.feel('capture');
      this.deps.onPass(pass.seconds);
    }
  }
}

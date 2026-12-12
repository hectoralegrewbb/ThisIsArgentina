import type Phaser from 'phaser';
import { setBlocked, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import type { MissionHazard } from '../story/missionScript';
import type { SimUnit } from '../units/battleSim';
import type { Army } from '../world/army';
import { gridToWorld, tileHeight, tileWidth } from '../world/isoMath';
import { pixelScale, textureKeys } from '../world/textureFactory';
import { anchoredSize, layoutPointArt } from '../world/worldBuilder';
import type { WorldFx } from '../world/worldFx';

export interface HazardDeps {
  scene: Phaser.Scene;
  army: Army;
  nav: NavGrid;
  fx: WorldFx;
  reducedMotion: () => boolean;
  resolve(at: MissionHazard['at']): GridPoint;
  /** Toque corto (vibración y sonido) cuando algo le pasa a la tropa propia. */
  feel(): void;
}

/** Cada cuánto se reparten los efectos de zona (segundos). */
const pulseEvery = 0.4;
/** Duran un poco más que el pulso, así no titilan. */
const pulseLife = 0.6;
const gasSlow = 0.55;
const coverTaken = 0.6;
const coverReach = 1.7;
const cacerolaReach = 3.2;
const cacerolaSpeed = 1.2;
const cacerolaMorale = 1.15;
const hydrantEvery = 3.4;
const hydrantReach = 3.6;
const hydrantPush = 2.2;
const gasTint = 0xd5e4b8;
const waterTints = [0x7ec8ff, 0xffffff, 0x4aa3e0];

interface Gas {
  center: GridPoint;
  radius: number;
  on: number;
  off: number;
  tag?: string;
  clock: number;
  active: boolean;
  cloud: Phaser.GameObjects.Ellipse;
  puffIn: number;
}

interface Cover {
  cell: GridPoint;
  image: Phaser.GameObjects.Image;
  tag?: string;
}

const near = (unit: SimUnit, at: GridPoint, radius: number): boolean => Math.hypot(unit.pos.col - at.col, unit.pos.row - at.row) <= radius;

/**
 * Lo que tiene el lugar y cambia cómo se juega una misión: nubes de gas que frenan, colectivos
 * que cubren, hidrantes que empujan y caceroleros que contagian ganas. Todo con su efecto visible,
 * para que el jugador entienda por qué su tropa va más lenta o aguanta más.
 */
export class MissionHazards {
  private readonly gases: Gas[] = [];
  private readonly covers: Cover[] = [];
  private readonly hydrants = new Map<string, number>();
  private readonly supporters = new Set<string>();
  /** Quiénes ya vieron la flechita de cada efecto (se muestra al entrar, no en cada pulso). */
  private readonly shown = new Map<string, Set<string>>();
  private sincePulse = 0;
  private sinceClang = 0;

  constructor(private readonly deps: HazardDeps) {}

  add(hazard: MissionHazard): void {
    const at = this.deps.resolve(hazard.at);
    if (hazard.kind === 'gas') this.addGas(at, hazard);
    else this.addCover(at, hazard.tag);
  }

  /** Saca los peligros con esas etiquetas (el gas se disipa, el colectivo arranca y se va). */
  clear(tags: string[]): void {
    const gone = (item: { tag?: string }): boolean => Boolean(item.tag && tags.includes(item.tag));
    for (const gas of this.gases.filter(gone)) {
      this.deps.scene.tweens.add({ targets: gas.cloud, alpha: 0, scale: 1.3, duration: 900, onComplete: () => gas.cloud.destroy() });
      this.gases.splice(this.gases.indexOf(gas), 1);
    }
    for (const cover of this.covers.filter(gone)) {
      setBlocked(this.deps.nav, cover.cell.col, cover.cell.row, false);
      const { image } = cover;
      this.deps.fx.puff(image.x, image.y, 0x9aa1b0, 1.2);
      this.deps.scene.tweens.add({ targets: image, alpha: 0, x: image.x + 60, duration: 700, ease: 'Cubic.easeIn', onComplete: () => image.destroy() });
      this.covers.splice(this.covers.indexOf(cover), 1);
    }
  }

  addHydrant(id: string): void {
    this.hydrants.set(id, hydrantEvery * 0.6);
  }

  addSupporter(id: string): void {
    this.supporters.add(id);
  }

  isSupporter(id: string): boolean {
    return this.supporters.has(id);
  }

  update(dt: number): void {
    this.gases.forEach((gas) => this.stepGas(gas, dt));
    this.sincePulse += dt;
    this.sinceClang += dt;
    if (this.sincePulse >= pulseEvery) {
      this.sincePulse = 0;
      this.pulse();
    }
    for (const [id, wait] of this.hydrants) {
      const next = wait - dt;
      if (next > 0) {
        this.hydrants.set(id, next);
        continue;
      }
      this.hydrants.set(id, hydrantEvery);
      this.spray(id);
    }
  }

  relayout(): void {
    this.gases.forEach((gas) => this.placeCloud(gas));
    this.covers.forEach((cover) => layoutPointArt(cover.image, anchoredSize(this.deps.scene, cover.image.texture.key), cover.cell.col, cover.cell.row));
  }

  destroy(): void {
    this.gases.forEach((gas) => gas.cloud.destroy());
    this.covers.forEach((cover) => cover.image.destroy());
    this.gases.length = 0;
    this.covers.length = 0;
  }

  // ── Gas ────────────────────────────────────────────────────────────

  private addGas(center: GridPoint, spec: Extract<MissionHazard, { kind: 'gas' }>): void {
    const cloud = this.deps.scene.add.ellipse(0, 0, 10, 10, gasTint, 0).setDepth(-50);
    const gas: Gas = { center, radius: spec.radius, on: spec.on ?? Infinity, off: spec.off ?? 0, tag: spec.tag, clock: 0, active: true, cloud, puffIn: 0 };
    this.placeCloud(gas);
    cloud.setScale(0.2);
    this.deps.scene.tweens.add({ targets: cloud, scale: 1, fillAlpha: 0.38, duration: 700, ease: 'Back.easeOut' });
    this.gases.push(gas);
  }

  private placeCloud(gas: Gas): void {
    const p = gridToWorld(gas.center.col, gas.center.row);
    // Un círculo de la grilla se ve como una elipse aplastada en isométrico.
    gas.cloud.setPosition(p.x, p.y).setSize(gas.radius * tileWidth * Math.SQRT2, gas.radius * tileHeight * Math.SQRT2);
    gas.cloud.setDisplaySize(gas.radius * tileWidth * Math.SQRT2, gas.radius * tileHeight * Math.SQRT2);
  }

  private stepGas(gas: Gas, dt: number): void {
    gas.clock += dt;
    const period = gas.on + gas.off;
    const phase = Number.isFinite(period) && gas.off > 0 ? gas.clock % period : 0;
    const active = phase < gas.on;
    // Un segundo antes de volver, la nube silba: se ve venir y se puede cruzar a tiempo.
    const warning = !active && period - phase < 1;
    if (active !== gas.active) {
      gas.active = active;
      this.deps.scene.tweens.add({ targets: gas.cloud, fillAlpha: active ? 0.38 : 0, duration: active ? 350 : 800 });
    }
    if (warning) gas.cloud.setFillStyle(gasTint, 0.08 + 0.08 * Math.sin(gas.clock * 20));
    if (!active) return;
    gas.puffIn -= dt;
    if (gas.puffIn > 0) return;
    gas.puffIn = this.deps.reducedMotion() ? 1.2 : 0.35;
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.random() * gas.radius * 0.8;
    const p = gridToWorld(gas.center.col + Math.cos(angle) * reach, gas.center.row + Math.sin(angle) * reach);
    this.deps.fx.puff(p.x, p.y - 6, gasTint, 1 + Math.random() * 0.6, Math.random() < 0.5);
  }

  // ── Colectivos ─────────────────────────────────────────────────────

  private addCover(at: GridPoint, tag?: string): void {
    const cell = { col: Math.floor(at.col), row: Math.floor(at.row) };
    const key = textureKeys.prop('bus');
    const image = layoutPointArt(this.deps.scene.add.image(0, 0, key).setScale(pixelScale), anchoredSize(this.deps.scene, key), cell.col, cell.row);
    setBlocked(this.deps.nav, cell.col, cell.row, true);
    const y = image.y;
    image.setY(y - 80).setAlpha(0);
    this.deps.scene.tweens.add({ targets: image, y, alpha: 1, duration: 420, ease: 'Bounce.easeOut' });
    this.covers.push({ cell, image, tag });
  }

  // ── Pulso de efectos de zona ───────────────────────────────────────

  private pulse(): void {
    const units = this.deps.army.simUnits().filter((unit) => !unit.isStatic && unit.hp > 0);
    const mine = units.filter((unit) => unit.team === 'player');
    const fighters = mine.filter((unit) => !this.supporters.has(unit.id));

    const gassed = mine.filter((unit) => this.gases.some((gas) => gas.active && near(unit, gas.center, gas.radius)));
    this.apply(gassed, 'speed', gasSlow, 'gas');

    const covered = fighters.filter((unit) => this.covers.some((cover) => near(unit, { col: cover.cell.col + 0.5, row: cover.cell.row + 0.5 }, coverReach)));
    this.apply(covered, 'taken', coverTaken, 'cover');

    const cheerers = mine.filter((unit) => this.supporters.has(unit.id));
    const cheered = fighters.filter((unit) => cheerers.some((cheer) => near(unit, cheer.pos, cacerolaReach)));
    this.apply(cheered, 'speed', cacerolaSpeed, 'cacerola');
    this.apply(cheered, 'dmg', cacerolaMorale, 'cacerolaMoral', false);
    if (cheerers.length && this.sinceClang > 1.6) {
      this.sinceClang = 0;
      // Cacerolas: un destello dorado sobre algunos, como el ruido que se ve.
      cheerers.slice(0, 4).forEach((cheer, i) => {
        const p = gridToWorld(cheer.pos.col, cheer.pos.row);
        this.deps.scene.time.delayedCall(i * 120, () => this.deps.fx.sparkle(p.x, p.y - 22 * pixelScale, 0xf6c445, 0.6));
      });
    }
  }

  /** Reparte un efecto corto y muestra la flechita solo a quien recién entra. */
  private apply(units: SimUnit[], stat: 'speed' | 'taken' | 'dmg', mult: number, source: string, mark = true): void {
    const seen = this.shown.get(source) ?? new Set<string>();
    this.shown.set(source, seen);
    const inside = new Set(units.map((unit) => unit.id));
    for (const id of [...seen]) if (!inside.has(id)) seen.delete(id);
    if (!units.length) return;
    const fresh = units.filter((unit) => !seen.has(unit.id)).map((unit) => unit.id);
    fresh.forEach((id) => seen.add(id));
    this.deps.army.buffUnits([...inside], stat, mult, pulseLife, `mision:${source}`);
    if (mark && fresh.length) this.deps.army.buffUnits(fresh, stat, mult, pulseLife, `mision:${source}`, true);
  }

  // ── Hidrante ───────────────────────────────────────────────────────

  private spray(id: string): void {
    const truck = this.deps.army.simUnit(id);
    if (!truck || truck.hp <= 0) {
      this.hydrants.delete(id);
      return;
    }
    const targets = this.deps.army.simUnits().filter((unit) => unit.team !== truck.team && !unit.isStatic && unit.hp > 0 && near(unit, truck.pos, hydrantReach));
    if (!targets.length) return;
    const from = gridToWorld(truck.pos.col, truck.pos.row);
    targets.forEach((unit, i) => {
      const dc = unit.pos.col - truck.pos.col;
      const dr = unit.pos.row - truck.pos.row;
      const length = Math.hypot(dc, dr) || 1;
      const force = hydrantPush * (1 - (length / hydrantReach) * 0.4);
      this.deps.army.shove(unit.id, (dc / length) * force, (dr / length) * force);
      const to = gridToWorld(unit.pos.col, unit.pos.row);
      this.deps.scene.time.delayedCall(i * 40, () => this.deps.fx.burst((from.x + to.x) / 2, (from.y + to.y) / 2 - 20, waterTints, 10, 'softDot'));
    });
    this.deps.army.buffUnits(targets.map((unit) => unit.id), 'speed', 0.7, 1.4, 'mision:mojado', true);
    this.deps.fx.floatingText(from.x, from.y - 70, '¡Splash!', '#9fd8ff');
    if (targets.some((unit) => unit.team === 'player')) this.deps.feel();
  }
}

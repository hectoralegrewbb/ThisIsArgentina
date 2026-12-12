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
const labelEvery = 5;
const labelReach = 4.5;
const labelTargets = 3;
const labelLife = 5;
const tiaReach = 3;
/** Fracción de la vida por segundo que cura la Tía Pocha a los de al lado. */
const tiaHeal = 0.035;
const gasTint = 0xd5e4b8;
const labelTints = [0xff7eb6, 0xffd23f, 0xffffff];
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

/** Olla popular: cura alrededor y larga vapor. */
interface Pot extends Cover {
  radius: number;
  perSecond: number;
  steamIn: number;
}

export type SupportKind = 'cheer' | 'heal';

const near = (unit: SimUnit, at: GridPoint, radius: number): boolean => Math.hypot(unit.pos.col - at.col, unit.pos.row - at.row) <= radius;

/**
 * Lo que tiene el lugar y cambia cómo se juega una misión: nubes de gas que frenan, colectivos
 * que cubren, hidrantes que empujan y caceroleros que contagian ganas. Todo con su efecto visible,
 * para que el jugador entienda por qué su tropa va más lenta o aguanta más.
 */
export class MissionHazards {
  private readonly gases: Gas[] = [];
  private readonly covers: Cover[] = [];
  private readonly pots: Pot[] = [];
  private readonly hydrants = new Map<string, number>();
  private readonly labelers = new Map<string, number>();
  private readonly supporters = new Map<string, SupportKind>();
  /** Quiénes ya vieron la flechita de cada efecto (se muestra al entrar, no en cada pulso). */
  private readonly shown = new Map<string, Set<string>>();
  private sincePulse = 0;
  private sinceClang = 0;
  private sinceGlow = 0;

  constructor(private readonly deps: HazardDeps) {}

  add(hazard: MissionHazard): void {
    const at = this.deps.resolve(hazard.at);
    if (hazard.kind === 'gas') this.addGas(at, hazard);
    else if (hazard.kind === 'heal') this.addPot(at, hazard);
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
    for (const pot of this.pots.filter(gone)) {
      setBlocked(this.deps.nav, pot.cell.col, pot.cell.row, false);
      const { image } = pot;
      this.deps.scene.tweens.add({ targets: image, alpha: 0, duration: 600, onComplete: () => image.destroy() });
      this.pots.splice(this.pots.indexOf(pot), 1);
    }
  }

  addHydrant(id: string): void {
    this.hydrants.set(id, hydrantEvery * 0.6);
  }

  addSupporter(id: string, kind: SupportKind = 'cheer'): void {
    this.supporters.set(id, kind);
  }

  /** El Remarcador: cada tanto le pega etiquetas a las tropas propias que tiene cerca. */
  addLabeler(id: string): void {
    this.labelers.set(id, labelEvery * 0.5);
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
    this.sinceGlow += dt;
    this.pots.forEach((pot) => this.steam(pot, dt));
    this.tick(this.hydrants, dt, hydrantEvery, (id) => this.spray(id));
    this.tick(this.labelers, dt, labelEvery, (id) => this.relabel(id));
  }

  /** Cuenta regresiva de cada equipo; al llegar a cero actúa y vuelve a empezar. */
  private tick(clocks: Map<string, number>, dt: number, every: number, act: (id: string) => void): void {
    for (const [id, wait] of clocks) {
      const next = wait - dt;
      if (next > 0) {
        clocks.set(id, next);
        continue;
      }
      clocks.set(id, every);
      act(id);
    }
  }

  relayout(): void {
    this.gases.forEach((gas) => this.placeCloud(gas));
    [...this.covers, ...this.pots].forEach((cover) => layoutPointArt(cover.image, anchoredSize(this.deps.scene, cover.image.texture.key), cover.cell.col, cover.cell.row));
  }

  destroy(): void {
    this.gases.forEach((gas) => gas.cloud.destroy());
    this.covers.forEach((cover) => cover.image.destroy());
    this.pots.forEach((pot) => pot.image.destroy());
    this.gases.length = 0;
    this.covers.length = 0;
    this.pots.length = 0;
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

  // ── Olla popular ───────────────────────────────────────────────────

  private addPot(at: GridPoint, spec: Extract<MissionHazard, { kind: 'heal' }>): void {
    const cell = { col: Math.floor(at.col), row: Math.floor(at.row) };
    const key = textureKeys.prop('olla');
    const image = layoutPointArt(this.deps.scene.add.image(0, 0, key).setScale(pixelScale), anchoredSize(this.deps.scene, key), cell.col, cell.row);
    setBlocked(this.deps.nav, cell.col, cell.row, true);
    const y = image.y;
    image.setY(y - 60).setAlpha(0);
    this.deps.scene.tweens.add({ targets: image, y, alpha: 1, duration: 480, ease: 'Bounce.easeOut' });
    const p = gridToWorld(cell.col + 0.5, cell.row + 0.5);
    this.deps.fx.shockwave(p.x, p.y, 0x7dff8a);
    this.pots.push({ cell, image, tag: spec.tag, radius: spec.radius, perSecond: spec.perSecond, steamIn: 0 });
  }

  /** Vapor que sube de la olla: se ve de lejos dónde se cura. */
  private steam(pot: Pot, dt: number): void {
    pot.steamIn -= dt;
    if (pot.steamIn > 0) return;
    pot.steamIn = this.deps.reducedMotion() ? 1.4 : 0.5;
    this.deps.fx.puff(pot.image.x + (Math.random() - 0.5) * 18, pot.image.y - 34 * pixelScale * 0.5, 0xf4f1ea, 0.6 + Math.random() * 0.4, true);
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

    this.healAround(fighters);

    const cheerers = mine.filter((unit) => this.supporters.get(unit.id) === 'cheer');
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

  /** La olla y la Tía Pocha curan a los heridos de alrededor; el destello verde sale de a ratos. */
  private healAround(fighters: SimUnit[]): void {
    const healers = this.deps.army.simUnits().filter((unit) => unit.hp > 0 && this.supporters.get(unit.id) === 'heal');
    const glow = this.sinceGlow > 1.6;
    if (glow) this.sinceGlow = 0;
    let shown = 0;
    for (const unit of fighters) {
      if (unit.hp >= unit.maxHp) continue;
      const pot = this.pots.find((item) => near(unit, { col: item.cell.col + 0.5, row: item.cell.row + 0.5 }, item.radius));
      const rate = (pot?.perSecond ?? 0) + (healers.some((tia) => near(unit, tia.pos, tiaReach)) ? tiaHeal : 0);
      if (rate <= 0) continue;
      const show = glow && shown < 4;
      if (show) shown += 1;
      this.deps.army.healUnit(unit.id, unit.maxHp * rate * pulseEvery, show);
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

  // ── Remarcadora ────────────────────────────────────────────────────

  /** Etiqueta nueva: a cada uno le toca al azar caminar o pegar peor un rato. */
  private relabel(id: string): void {
    const boss = this.deps.army.simUnit(id);
    if (!boss || boss.hp <= 0) {
      this.labelers.delete(id);
      return;
    }
    const targets = this.deps.army
      .simUnits()
      .filter((unit) => unit.team !== boss.team && !unit.isStatic && unit.hp > 0 && near(unit, boss.pos, labelReach))
      .sort((a, b) => Math.hypot(a.pos.col - boss.pos.col, a.pos.row - boss.pos.row) - Math.hypot(b.pos.col - boss.pos.col, b.pos.row - boss.pos.row))
      .slice(0, labelTargets);
    if (!targets.length) return;
    const from = gridToWorld(boss.pos.col, boss.pos.row);
    this.deps.fx.floatingText(from.x, from.y - 80, '¡Remarcado!', '#ff9ccb');
    targets.forEach((unit, i) => {
      const slow = Math.random() < 0.5;
      this.deps.army.buffUnits([unit.id], slow ? 'speed' : 'dmg', 0.7, labelLife, 'mision:etiqueta', true);
      const to = gridToWorld(unit.pos.col, unit.pos.row);
      this.deps.scene.time.delayedCall(i * 90, () => {
        this.deps.fx.burst(to.x, to.y - 30, labelTints, 8, 'softDot');
        this.deps.fx.floatingText(to.x, to.y - 56, slow ? '-velocidad' : '-daño', '#ff9ccb');
      });
    });
    this.deps.feel();
  }
}

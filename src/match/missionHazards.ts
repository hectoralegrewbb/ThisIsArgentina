import type Phaser from 'phaser';
import { setBlocked, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import type { MissionHazard } from '../story/missionScript';
import type { SimUnit } from '../units/battleSim';
import type { Army } from '../world/army';
import { gridToWorld, tileHeight, tileWidth } from '../world/isoMath';
import { drawIsoBlob } from '../world/pixel/fxKitArt';
import { cachedCanvas } from '../world/pixelFx';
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
const mudSlow = 0.5;
const mudTint = 0x6b4a2b;
const mudSplash = [0x6b4a2b, 0x8a6440, 0x4f3520];
const tractorReach = 2.2;
const tractorTaken = 0.75;
const exhaustEvery = 1.3;
const tiaReach = 3;
/** Fracción de la vida por segundo que cura la Tía Pocha a los de al lado. */
const tiaHeal = 0.035;
const gasTint = 0xd5e4b8;
const gasAlpha = 0.38;
const waterTints = [0x7ec8ff, 0xffffff, 0x4aa3e0];

interface Gas {
  center: GridPoint;
  radius: number;
  on: number;
  off: number;
  tag?: string;
  clock: number;
  active: boolean;
  cloud: Phaser.GameObjects.Image;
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

/** Barro: charco permanente que frena a todos menos a los tractores. */
interface Mud {
  center: GridPoint;
  radius: number;
  tag?: string;
  puddle: Phaser.GameObjects.Image;
  shine: Phaser.GameObjects.Image;
}

export type SupportKind = 'cheer' | 'heal';

/**
 * Jefes que le cambian los números a las tropas rivales de cerca, cada tanto y de a pocos:
 * la remarcadora (etiquetas al azar: velocidad o daño) y la retención (se queda con el 35% del daño).
 */
export type ZapKind = 'labeler' | 'retainer';

interface ZapProfile {
  every: number;
  reach: number;
  targets: number;
  life: number;
  shout: string;
  color: string;
  tints: number[];
  hit(): { stat: 'speed' | 'dmg'; mult: number; label: string };
}

const zapProfiles: Record<ZapKind, ZapProfile> = {
  labeler: {
    every: 5,
    reach: 4.5,
    targets: 3,
    life: 5,
    shout: '¡Remarcado!',
    color: '#ff9ccb',
    tints: [0xff7eb6, 0xffd23f, 0xffffff],
    hit: () => (Math.random() < 0.5 ? { stat: 'speed', mult: 0.7, label: '-velocidad' } : { stat: 'dmg', mult: 0.7, label: '-daño' }),
  },
  retainer: {
    every: 5.5,
    reach: 4.5,
    targets: 3,
    life: 6,
    shout: '¡Retención!',
    color: '#9fd8ff',
    tints: [0x74acdf, 0xffffff, 0xf6c445],
    hit: () => ({ stat: 'dmg', mult: 0.65, label: '-35%' }),
  },
};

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
  private readonly muds: Mud[] = [];
  private readonly zappers: Record<ZapKind, Map<string, number>> = { labeler: new Map(), retainer: new Map() };
  private readonly tractors = new Map<string, number>();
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
    else if (hazard.kind === 'mud') this.addMud(at, hazard);
    else if (hazard.kind === 'cover') this.addCover(at, hazard.tag);
  }

  /** Saca los peligros con esas etiquetas (el gas se disipa, el colectivo arranca y se va). */
  clear(tags: string[]): void {
    const gone = (item: { tag?: string }): boolean => Boolean(item.tag && tags.includes(item.tag));
    for (const gas of this.gases.filter(gone)) {
      this.deps.scene.tweens.add({ targets: gas.cloud, alpha: 0, duration: 900, ease: 'Stepped', easeParams: [4], onComplete: () => gas.cloud.destroy() });
      this.gases.splice(this.gases.indexOf(gas), 1);
    }
    for (const cover of this.covers.filter(gone)) {
      setBlocked(this.deps.nav, cover.cell.col, cover.cell.row, false);
      const { image } = cover;
      this.deps.fx.puff(image.x, image.y, 0x9aa1b0, 1.2);
      this.deps.scene.tweens.add({ targets: image, alpha: 0, x: image.x + 60, duration: 700, ease: 'Cubic.easeIn', onComplete: () => image.destroy() });
      this.covers.splice(this.covers.indexOf(cover), 1);
    }
    for (const mud of this.muds.filter(gone)) {
      this.deps.scene.tweens.add({ targets: [mud.puddle, mud.shine], alpha: 0, duration: 1200, ease: 'Stepped', easeParams: [4], onComplete: () => [mud.puddle, mud.shine].forEach((item) => item.destroy()) });
      this.muds.splice(this.muds.indexOf(mud), 1);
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

  /** El Remarcador o el Ministro de la Retención: cada tanto les cambia los números a los rivales de cerca. */
  addZapper(id: string, kind: ZapKind): void {
    this.zappers[kind].set(id, zapProfiles[kind].every * 0.5);
  }

  /** Tractor: cubre a los suyos de al lado y pasa por el barro como si nada. */
  addTractor(id: string): void {
    this.tractors.set(id, Math.random() * exhaustEvery);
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
    (Object.keys(this.zappers) as ZapKind[]).forEach((kind) => this.tick(this.zappers[kind], dt, zapProfiles[kind].every, (id) => this.zap(id, kind)));
    this.tick(this.tractors, dt, exhaustEvery, (id) => this.exhaust(id));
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
    this.muds.forEach((mud) => this.placeMud(mud));
    [...this.covers, ...this.pots].forEach((cover) => layoutPointArt(cover.image, anchoredSize(this.deps.scene, cover.image.texture.key), cover.cell.col, cover.cell.row));
  }

  destroy(): void {
    this.gases.forEach((gas) => gas.cloud.destroy());
    this.covers.forEach((cover) => cover.image.destroy());
    this.pots.forEach((pot) => pot.image.destroy());
    this.muds.forEach((mud) => [mud.puddle, mud.shine].forEach((item) => item.destroy()));
    this.muds.length = 0;
    this.gases.length = 0;
    this.covers.length = 0;
    this.pots.length = 0;
  }

  // ── Gas ────────────────────────────────────────────────────────────

  private addGas(center: GridPoint, spec: Extract<MissionHazard, { kind: 'gas' }>): void {
    // Nube de gas dibujada a su tamaño: relleno tenue con borde tramado (sin elipse suave).
    const rx = Math.round((spec.radius * tileWidth * Math.SQRT2) / 2 / pixelScale);
    const key = cachedCanvas(this.deps.scene, `gasCloud:${rx}`, () => drawIsoBlob(rx, rx / 2, { fill: gasTint, alpha: 255, edge: 'dither' }));
    const cloud = this.deps.scene.add.image(0, 0, key).setScale(pixelScale).setDepth(-50).setAlpha(0);
    const gas: Gas = { center, radius: spec.radius, on: spec.on ?? Infinity, off: spec.off ?? 0, tag: spec.tag, clock: 0, active: true, cloud, puffIn: 0 };
    this.placeCloud(gas);
    this.deps.scene.tweens.add({ targets: cloud, alpha: gasAlpha, duration: 700, ease: 'Stepped', easeParams: [3] });
    this.gases.push(gas);
  }

  private placeCloud(gas: Gas): void {
    const p = gridToWorld(gas.center.col, gas.center.row);
    // Un círculo de la grilla se ve como una elipse aplastada en isométrico.
    gas.cloud.setPosition(p.x, p.y);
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
      this.deps.scene.tweens.add({ targets: gas.cloud, alpha: active ? gasAlpha : 0, duration: active ? 350 : 800, ease: 'Stepped', easeParams: [3] });
    }
    // Titila en dos escalones antes de volver.
    if (warning) gas.cloud.setAlpha(Math.sin(gas.clock * 20) > 0 ? 0.18 : 0.06);
    if (!active) return;
    gas.puffIn -= dt;
    if (gas.puffIn > 0) return;
    gas.puffIn = this.deps.reducedMotion() ? 1.2 : 0.35;
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.random() * gas.radius * 0.8;
    const p = gridToWorld(gas.center.col + Math.cos(angle) * reach, gas.center.row + Math.sin(angle) * reach);
    this.deps.fx.puff(p.x, p.y - 6, gasTint, 1 + Math.random() * 0.6, Math.random() < 0.5);
  }

  // ── Barro ──────────────────────────────────────────────────────────

  private addMud(center: GridPoint, spec: Extract<MissionHazard, { kind: 'mud' }>): void {
    // Charco dibujado a su tamaño: barro con borde oscuro y un brillo de agua aparte que titila.
    const rx = Math.round((spec.radius * tileWidth * Math.SQRT2) / 2 / pixelScale);
    const scene = this.deps.scene;
    const puddleKey = cachedCanvas(scene, `mudPuddle:${rx}`, () => drawIsoBlob(rx, rx / 2, { fill: mudTint, alpha: 150, edge: 'solid', rim: 0x4f3520 }));
    const sx = Math.max(2, Math.round(rx * 0.45));
    const shineKey = cachedCanvas(scene, `mudShine:${sx}`, () => drawIsoBlob(sx, sx / 3, { fill: 0xb08a5c, alpha: 120, edge: 'dither', shine: 0xe8d4b0 }));
    const puddle = scene.add.image(0, 0, puddleKey).setScale(pixelScale).setDepth(-60).setAlpha(0);
    const shine = scene.add.image(0, 0, shineKey).setScale(pixelScale).setDepth(-59).setAlpha(0);
    const mud: Mud = { center, radius: spec.radius, tag: spec.tag, puddle, shine };
    this.placeMud(mud);
    scene.tweens.add({ targets: [puddle, shine], alpha: 1, duration: 600, ease: 'Stepped', easeParams: [3] });
    // El brillo del charco titila despacito en dos escalones: se ve húmedo aunque nadie lo pise.
    if (!this.deps.reducedMotion()) scene.tweens.add({ targets: shine, alpha: 0.4, duration: 1600, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [1], delay: 600 });
    this.muds.push(mud);
  }

  private placeMud(mud: Mud): void {
    const p = gridToWorld(mud.center.col, mud.center.row);
    const w = mud.radius * tileWidth * Math.SQRT2;
    const h = mud.radius * tileHeight * Math.SQRT2;
    const snap = (v: number): number => Math.round(v / pixelScale) * pixelScale;
    mud.puddle.setPosition(p.x, p.y);
    mud.shine.setPosition(p.x - snap(w * 0.12), p.y - snap(h * 0.1));
  }

  /** Salpica a algunos de los que van por el barro: se entiende por qué van lento. */
  private splash(units: SimUnit[]): void {
    units
      .filter((unit) => unit.path.length > 0)
      .slice(0, 3)
      .forEach((unit, i) => {
        if (Math.random() > 0.45) return;
        const p = gridToWorld(unit.pos.col, unit.pos.row);
        this.deps.scene.time.delayedCall(i * 80, () => this.deps.fx.burst(p.x, p.y - 4, mudSplash, 6, 'softDot'));
      });
  }

  // ── Tractores ──────────────────────────────────────────────────────

  /** Humo del caño de escape: se ve de lejos dónde están los tractores. */
  private exhaust(id: string): void {
    const tractor = this.deps.army.simUnit(id);
    if (!tractor || tractor.hp <= 0) {
      this.tractors.delete(id);
      return;
    }
    const p = gridToWorld(tractor.pos.col, tractor.pos.row);
    this.deps.fx.puff(p.x + 6, p.y - 30 * pixelScale * 0.5, 0x9a948a, 0.8 + Math.random() * 0.4, true);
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

    const muddy = units.filter((unit) => !this.tractors.has(unit.id) && this.muds.some((mud) => near(unit, mud.center, mud.radius)));
    this.apply(muddy, 'speed', mudSlow, 'barro');
    this.splash(muddy);

    const tractors = units.filter((unit) => this.tractors.has(unit.id));
    const sheltered = units.filter((unit) => !this.tractors.has(unit.id) && !this.supporters.has(unit.id) && tractors.some((tractor) => tractor.team === unit.team && near(unit, tractor.pos, tractorReach)));
    this.apply(sheltered, 'taken', tractorTaken, 'tractor');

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

  // ── Remarcadora y retención ────────────────────────────────────────

  /** Le cambia los números a los rivales más cercanos un rato, con su cartelito. */
  private zap(id: string, kind: ZapKind): void {
    const boss = this.deps.army.simUnit(id);
    if (!boss || boss.hp <= 0) {
      this.zappers[kind].delete(id);
      return;
    }
    const profile = zapProfiles[kind];
    const targets = this.deps.army
      .simUnits()
      .filter((unit) => unit.team !== boss.team && !unit.isStatic && unit.hp > 0 && near(unit, boss.pos, profile.reach))
      .sort((a, b) => Math.hypot(a.pos.col - boss.pos.col, a.pos.row - boss.pos.row) - Math.hypot(b.pos.col - boss.pos.col, b.pos.row - boss.pos.row))
      .slice(0, profile.targets);
    if (!targets.length) return;
    const from = gridToWorld(boss.pos.col, boss.pos.row);
    this.deps.fx.floatingText(from.x, from.y - 80, profile.shout, profile.color);
    targets.forEach((unit, i) => {
      const hit = profile.hit();
      this.deps.army.buffUnits([unit.id], hit.stat, hit.mult, profile.life, `mision:${kind}`, true);
      const to = gridToWorld(unit.pos.col, unit.pos.row);
      this.deps.scene.time.delayedCall(i * 90, () => {
        this.deps.fx.burst(to.x, to.y - 30, profile.tints, 8, 'softDot');
        this.deps.fx.floatingText(to.x, to.y - 56, hit.label, profile.color);
      });
    });
    if (targets.some((unit) => unit.team === 'player')) this.deps.feel();
  }
}

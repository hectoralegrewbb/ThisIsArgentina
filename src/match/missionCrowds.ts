import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import { isWalkable, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import { CrowdMeter, crowdSlow, tiredBelow, tiredSlow, tireAmount } from '../story/crowdMeter';
import type { MissionHazard } from '../story/missionScript';
import { ambientKeys, civilianVariants } from '../world/ambient/ambientTextures';
import type { Army } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import { MissionMarker } from '../world/missionMarker';
import { civilianBodyX, civilianFootY, civilianFrame } from '../world/pixel/ambientArt';
import { pixelScale } from '../world/textureFactory';
import type { WorldFx } from '../world/worldFx';
import type { SimUnit } from '../units/battleSim';

export interface CrowdsDeps {
  scene: Phaser.Scene;
  army: Army;
  nav: NavGrid;
  fx: WorldFx;
  reducedMotion: () => boolean;
  resolve(at: MissionHazard['at']): GridPoint;
  feel(kind: HapticKind): void;
  alert(text: string, tone: 'good' | 'bad'): void;
}

interface Fan {
  sprite: Phaser.GameObjects.Sprite;
  pos: GridPoint;
  jump?: Phaser.Tweens.Tween;
}

interface Crowd {
  center: GridPoint;
  radius: number;
  meter: CrowdMeter;
  fans: Fan[];
  marker: MissionMarker;
  tag?: string;
  /** Segundos para el próximo papelito o cantito. */
  confettiIn: number;
  chantIn: number;
}

const albiceleste = [0x74acdf, 0xffffff, 0xf6c445];
const chants = ['¡Muchachos!', '¡Vamos, vamos!', '¡Dale campeón!', '¡Olé, olé!', '¡Dale que sale!'];
const pulseEvery = 0.4;
const pulseLife = 0.6;

const near = (unit: SimUnit, at: GridPoint, radius: number): boolean => Math.hypot(unit.pos.col - at.col, unit.pos.row - at.row) <= radius;

/**
 * Amontonamientos del capítulo 7 en la escena: gente saltando con papelitos que frena y cansa a
 * la tropa propia. Quedarse adentro cantando llena el aro; cuando se llena, la gente se corre
 * para los costados y deja pasar. Cuenta cuántos se abrieron para el objetivo "abrí paso".
 */
export class MissionCrowds {
  private readonly crowds: Crowd[] = [];
  private opened = 0;
  private sincePulse = 0;
  private readonly shown = new Map<string, Set<string>>();

  constructor(private readonly deps: CrowdsDeps) {}

  /** Cuántos amontonamientos abrieron paso en toda la misión. */
  get cheered(): number {
    return this.opened;
  }

  /** Cuántos siguen esperando que la tropa cante adentro. */
  get closed(): number {
    return this.crowds.filter((crowd) => !crowd.meter.open).length;
  }

  add(spec: Extract<MissionHazard, { kind: 'crowd' }>, live: boolean): void {
    const center = this.deps.resolve(spec.at);
    const reduced = this.deps.reducedMotion();
    const count = Math.max(6, Math.min(16, Math.round(spec.radius * spec.radius * 2.2)));
    const fans: Fan[] = [];
    for (let i = 0; i < count * 3 && fans.length < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.sqrt(Math.random()) * spec.radius * 0.85;
      const pos = { col: center.col + Math.cos(angle) * reach, row: center.row + Math.sin(angle) * reach };
      if (!isWalkable(this.deps.nav, Math.floor(pos.col), Math.floor(pos.row))) continue;
      fans.push(this.fan(pos, fans.length, live, reduced));
    }
    const marker = new MissionMarker(this.deps.scene, center, spec.radius, reduced, 0xf6c445);
    this.crowds.push({ center, radius: spec.radius, meter: new CrowdMeter(spec.seconds), fans, marker, tag: spec.tag, confettiIn: Math.random(), chantIn: 1 });
    if (live) {
      const p = gridToWorld(center.col, center.row);
      this.deps.fx.burst(p.x, p.y - 20, albiceleste, 14, 'softDot');
    }
  }

  update(dt: number): void {
    // Sin amontonamientos (los otros capítulos) no hay cansancio de festejo.
    if (!this.crowds.length) return;
    const mine = this.deps.army.simUnits().filter((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0);
    const active = this.crowds.filter((crowd) => !crowd.meter.open);
    active.forEach((crowd) => {
      const inside = mine.filter((unit) => near(unit, crowd.center, crowd.radius));
      if (crowd.meter.step(dt, inside.length)) this.open(crowd);
      else crowd.marker.setProgress(crowd.meter.ratio);
      this.decorate(crowd, inside.length, dt);
      // Cansancio: la gente aprieta, pero nadie queda tirado.
      inside.forEach((unit) => {
        const amount = tireAmount(unit.hp, unit.maxHp, dt);
        if (amount > 0) this.deps.army.healUnit(unit.id, -amount);
      });
    });
    this.sincePulse += dt;
    if (this.sincePulse < pulseEvery) return;
    this.sincePulse = 0;
    const squeezed = mine.filter((unit) => active.some((crowd) => near(unit, crowd.center, crowd.radius)));
    this.apply(squeezed, crowdSlow, 'gente');
    this.apply(mine.filter((unit) => unit.hp < unit.maxHp * tiredBelow), tiredSlow, 'cansancio');
  }

  relayout(): void {
    this.crowds.forEach((crowd) => {
      crowd.marker.relayout();
      crowd.fans.forEach((fan) => this.place(fan));
    });
  }

  destroy(): void {
    this.crowds.forEach((crowd) => {
      crowd.marker.destroy();
      crowd.fans.forEach((fan) => fan.sprite.destroy());
    });
    this.crowds.length = 0;
  }

  private fan(pos: GridPoint, i: number, live: boolean, reduced: boolean): Fan {
    const variant = Math.floor(Math.random() * civilianVariants);
    const sprite = this.deps.scene.add
      .sprite(0, 0, ambientKeys.civilian(variant), 'stand')
      .setOrigin((civilianBodyX + 0.5) / civilianFrame.width, civilianFootY / civilianFrame.height)
      .setScale(pixelScale)
      .setFlipX(Math.random() < 0.5);
    const fan: Fan = { sprite, pos };
    this.place(fan, reduced);
    if (live) {
      sprite.setAlpha(0);
      this.deps.scene.tweens.add({ targets: sprite, alpha: 1, duration: 300, delay: i * 40 });
    }
    return fan;
  }

  /** Lo pone en su lugar y lo hace saltar a destiempo, como en la tribuna. */
  private place(fan: Fan, reduced = this.deps.reducedMotion()): void {
    const p = gridToWorld(fan.pos.col, fan.pos.row);
    const { scene } = this.deps;
    fan.jump?.remove();
    fan.jump = undefined;
    fan.sprite.setPosition(Math.round(p.x), Math.round(p.y)).setDepth(p.y);
    if (reduced) return;
    fan.jump = scene.tweens.add({ targets: fan.sprite, y: fan.sprite.y - 2 * pixelScale, duration: 200 + Math.random() * 120, yoyo: true, repeat: -1, ease: 'Quad.easeOut', delay: Math.random() * 400 });
  }

  /** Papelitos de vez en cuando; si la tropa canta adentro, el cantito se ve flotando. */
  private decorate(crowd: Crowd, inside: number, dt: number): void {
    const reduced = this.deps.reducedMotion();
    crowd.confettiIn -= dt;
    if (crowd.confettiIn <= 0) {
      crowd.confettiIn = reduced ? 3 : 1.1 + Math.random();
      const fan = crowd.fans[Math.floor(Math.random() * crowd.fans.length)];
      if (fan) this.deps.fx.burst(fan.sprite.x, fan.sprite.y - 40, albiceleste, 6, 'softDot');
    }
    if (inside === 0) return;
    crowd.chantIn -= dt;
    if (crowd.chantIn > 0) return;
    crowd.chantIn = 2.2;
    const p = gridToWorld(crowd.center.col, crowd.center.row);
    this.deps.fx.floatingText(p.x, p.y - 70, chants[Math.floor(Math.random() * chants.length)], '#bfe6ff');
  }

  /** Se llenó el aro: la gente se corre para los costados, festeja y deja pasar. */
  private open(crowd: Crowd): void {
    const { scene, fx } = this.deps;
    this.opened += 1;
    crowd.marker.destroy();
    crowd.fans.forEach((fan) => {
      const dc = fan.pos.col - crowd.center.col || 0.1;
      const dr = fan.pos.row - crowd.center.row || 0.1;
      const len = Math.hypot(dc, dr);
      const to = gridToWorld(fan.pos.col + (dc / len) * 2.5, fan.pos.row + (dr / len) * 2.5);
      scene.tweens.killTweensOf(fan.sprite);
      scene.tweens.add({ targets: fan.sprite, x: to.x, y: to.y, alpha: 0, duration: 900, ease: 'Cubic.easeIn', onComplete: () => fan.sprite.destroy() });
    });
    crowd.fans = [];
    const p = gridToWorld(crowd.center.col, crowd.center.row);
    fx.shockwave(p.x, p.y, 0x74acdf);
    fx.burst(p.x, p.y - 30, albiceleste, 22, 'softDot');
    fx.sparkle(p.x, p.y - 40, 0xffffff, 1.2);
    fx.floatingText(p.x, p.y - 80, '¡Abran paso!', '#ffd23f');
    this.deps.feel('capture');
    this.deps.alert('La gente se corrió: ¡pasamos!', 'good');
  }

  /** Efecto corto por pulso; la flechita solo a quien recién entra. */
  private apply(units: SimUnit[], mult: number, source: string): void {
    const seen = this.shown.get(source) ?? new Set<string>();
    this.shown.set(source, seen);
    const inside = new Set(units.map((unit) => unit.id));
    for (const id of [...seen]) if (!inside.has(id)) seen.delete(id);
    if (!units.length) return;
    const fresh = units.filter((unit) => !seen.has(unit.id)).map((unit) => unit.id);
    fresh.forEach((id) => seen.add(id));
    this.deps.army.buffUnits([...inside], 'speed', mult, pulseLife, `mision:${source}`);
    if (fresh.length) this.deps.army.buffUnits(fresh, 'speed', mult, pulseLife, `mision:${source}`, true);
  }
}

import type Phaser from 'phaser';
import type { HapticKind } from '../core/haptics';
import { setBlocked, type NavGrid } from '../core/pathfinding';
import type { GridPoint } from '../maps/types';
import { CureField, cureRules, type CureEvent, type CureKind, type CureSpot } from '../story/cureField';
import type { MissionHazard } from '../story/missionScript';
import type { Army } from '../world/army';
import { gridToWorld, tileHeight, tileWidth } from '../world/isoMath';
import type { SnackKind } from '../world/pixel/snackArt';
import { drawIsoBlob } from '../world/pixel/fxKitArt';
import { cachedCanvas, glowKey } from '../world/pixelFx';
import { pixelScale, textureKeys } from '../world/textureFactory';
import { anchoredSize, layoutPointArt } from '../world/worldBuilder';
import type { WorldFx } from '../world/worldFx';

export interface CureDeps {
  scene: Phaser.Scene;
  army: Army;
  nav: NavGrid;
  fx: WorldFx;
  reducedMotion: () => boolean;
  resolve(at: MissionHazard['at']): GridPoint;
  feel(kind: HapticKind): void;
  /** Se usó una ayuda (se comió algo o volvió alguien del hospital): suma al resumen. */
  onUsed?(): void;
  /** Cuántas tropas caídas esperan volver del hospital. */
  fallen(): number;
  /** El hospital devolvió una: la escena la pone en la puerta. */
  revive(at: GridPoint): void;
}

type CureHazard = Extract<MissionHazard, { kind: 'cure' }>;

/** Lo que se ve de cada cura: el edificio (hospital, kiosco) y lo que flota para agarrar. */
interface CureView {
  spot: CureSpot;
  cell: GridPoint;
  building?: Phaser.GameObjects.Image;
  icon?: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  ring?: Phaser.GameObjects.Image;
  /** Momento (s) del último saltito al aparecer la comida. */
  hopAt?: number;
  bar?: Phaser.GameObjects.Graphics;
  phase: number;
}

const snackOf: Record<Exclude<CureKind, 'hospital'>, SnackKind> = { kiosk: 'alfajor', milanesa: 'milanesa', choripan: 'choripan' };
const eatenLine: Record<Exclude<CureKind, 'hospital'>, string> = { kiosk: '¡Alfajor y gaseosa!', milanesa: '¡Milanesa!', choripan: '¡Choripán!' };
const stepEvery = 0.25;
const healGreen = 0x7dff8a;
const iconLift = 30;

/**
 * Curas con lore en las misiones (GDD §7.2.1): la lógica vive en `CureField`; acá se dibujan el
 * hospital, el kiosco y la comida que flota, y se reparten curas, chispas y vibraciones.
 */
export class MissionCures {
  private readonly field = new CureField();
  private readonly views = new Map<string, CureView>();
  private since = 0;
  private time = 0;

  constructor(private readonly deps: CureDeps) {}

  add(hazard: CureHazard): void {
    const at = this.deps.resolve(hazard.at);
    const cell = { col: Math.floor(at.col), row: Math.floor(at.row) };
    const spot = this.field.add(hazard.cure, { col: cell.col + 0.5, row: cell.row + 0.5 }, hazard.tag);
    const view: CureView = { spot, cell, phase: Math.random() * Math.PI * 2 };
    const building = hazard.cure === 'hospital' ? 'hospital' : hazard.cure === 'kiosk' ? 'kiosk' : null;
    if (building) view.building = this.drop(cell, building);
    if (hazard.cure === 'hospital') {
      const p = gridToWorld(spot.center.col, spot.center.row);
      const radius = cureRules.hospitalRadius;
      // Zona de cura dibujada en píxeles: verde tenue con borde de 1 px de arte.
      const rx = Math.round((radius * tileWidth * 0.7) / pixelScale);
      const ry = Math.round((radius * tileHeight * 0.7) / pixelScale);
      const key = cachedCanvas(this.deps.scene, `cureZone:${rx}x${ry}`, () => drawIsoBlob(rx, ry, { fill: healGreen, alpha: 26, edge: 'solid', rim: healGreen }));
      view.ring = this.deps.scene.add.image(p.x, p.y, key).setScale(pixelScale).setDepth(p.y - 40);
      view.bar = this.deps.scene.add.graphics().setDepth(100000);
    }
    const { cure } = hazard;
    if (cure !== 'hospital') this.addIcon(view, snackOf[cure]);
    this.views.set(spot.id, view);
    this.place(view);
  }

  clear(tags: string[]): void {
    this.field.clear(tags).forEach((spot) => {
      const view = this.views.get(spot.id);
      if (!view) return;
      if (view.building) setBlocked(this.deps.nav, view.cell.col, view.cell.row, false);
      this.dispose(view);
      this.views.delete(spot.id);
    });
  }

  update(dt: number): void {
    this.time += dt;
    this.views.forEach((view) => this.bob(view));
    this.since += dt;
    if (this.since < stepEvery) return;
    const step = this.since;
    this.since = 0;
    const mine = this.deps.army.simUnits().filter((unit) => unit.team === 'player' && !unit.isStatic && unit.hp > 0);
    const events = this.field.step(step, mine.map((unit) => ({ id: unit.id, pos: unit.pos, hp: unit.hp, maxHp: unit.maxHp })), this.deps.fallen());
    this.views.forEach((view) => view.bar?.clear());
    events.forEach((event) => this.show(event));
  }

  relayout(): void {
    this.views.forEach((view) => this.place(view));
  }

  destroy(): void {
    this.views.forEach((view) => this.dispose(view));
    this.views.clear();
  }

  private show(event: CureEvent): void {
    const view = this.views.get(event.spotId);
    if (event.type === 'heal') {
      this.deps.army.healUnit(event.unitId, event.amount, event.burst || Math.random() < 0.08);
      return;
    }
    if (!view) return;
    const p = gridToWorld(view.spot.center.col, view.spot.center.row);
    if (event.type === 'eaten') {
      this.deps.fx.shockwave(p.x, p.y, healGreen);
      this.deps.fx.sparkle(p.x, p.y - iconLift * pixelScale, 0xf6c445, 1);
      const kind = view.spot.kind as Exclude<CureKind, 'hospital'>;
      this.deps.fx.floatingText(p.x, p.y - 70, event.healed ? `${eatenLine[kind]} +${event.healed}` : eatenLine[kind], '#b6ffbf');
      this.deps.feel('capture');
      this.deps.onUsed?.();
      this.hideIcon(view, view.spot.kind !== 'kiosk');
    } else if (event.type === 'restock') {
      this.showIcon(view);
    } else if (event.type === 'revive') {
      this.deps.revive({ col: view.spot.center.col + 1, row: view.spot.center.row + 1 });
      this.deps.fx.shockwave(p.x, p.y, healGreen);
      this.deps.fx.floatingText(p.x, p.y - 80, '¡Volvió del hospital!', '#b6ffbf');
      this.deps.feel('levelUp');
      this.deps.onUsed?.();
    } else if (event.type === 'reviveProgress' && view.bar) {
      this.drawBar(view.bar, p.x, p.y - 34 * pixelScale, event.share);
    }
  }

  /** Barrita verde sobre el hospital: cuánto falta para que vuelva una tropa caída. */
  private drawBar(bar: Phaser.GameObjects.Graphics, x: number, y: number, share: number): void {
    const w = 56;
    bar.fillStyle(0x14141a, 0.75).fillRoundedRect(x - w / 2 - 2, y - 4, w + 4, 10, 4);
    bar.fillStyle(healGreen, 1).fillRoundedRect(x - w / 2, y - 2, Math.max(4, w * share), 6, 3);
    bar.fillStyle(0xffffff, 1).fillRect(x + w / 2 + 6, y - 1, 8, 4).fillRect(x + w / 2 + 8, y - 3, 4, 8);
  }

  private drop(cell: GridPoint, prop: 'hospital' | 'kiosk'): Phaser.GameObjects.Image {
    const key = textureKeys.prop(prop);
    const image = this.deps.scene.add.image(0, 0, key).setScale(pixelScale);
    setBlocked(this.deps.nav, cell.col, cell.row, true);
    layoutPointArt(image, anchoredSize(this.deps.scene, key), cell.col, cell.row);
    const y = image.y;
    image.setY(y - 60).setAlpha(0);
    this.deps.scene.tweens.add({ targets: image, y, alpha: 1, duration: 480, ease: 'Bounce.easeOut', onComplete: () => image.setY(y) });
    return image;
  }

  private addIcon(view: CureView, snack: SnackKind): void {
    const { scene } = this.deps;
    view.glow = scene.add.image(0, 0, glowKey(scene, 8)).setTint(healGreen).setScale(pixelScale);
    view.icon = scene.add.image(0, 0, textureKeys.snack(snack)).setScale(pixelScale);
  }

  private hideIcon(view: CureView, forGood: boolean): void {
    const targets = [view.icon, view.glow].filter(Boolean);
    this.deps.scene.tweens.add({ targets, alpha: 0, duration: 320, ease: 'Stepped', easeParams: [3] });
    if (forGood) this.deps.scene.time.delayedCall(340, () => targets.forEach((item) => item?.destroy()));
  }

  private showIcon(view: CureView): void {
    view.icon?.setAlpha(1);
    view.glow?.setAlpha(0.4);
    view.hopAt = this.time;
    const p = gridToWorld(view.spot.center.col, view.spot.center.row);
    this.deps.fx.sparkle(p.x, p.y - iconLift * pixelScale, healGreen, 0.7);
  }

  private place(view: CureView): void {
    if (view.building) layoutPointArt(view.building, anchoredSize(this.deps.scene, view.building.texture.key), view.cell.col, view.cell.row);
    const p = gridToWorld(view.spot.center.col, view.spot.center.row);
    view.ring?.setPosition(p.x, p.y).setDepth(p.y - 40);
  }

  /** La comida flota y late sobre su lugar (sobre el kiosco, más arriba). */
  private bob(view: CureView): void {
    const t = this.time + view.phase;
    const still = this.deps.reducedMotion();
    if (view.ring && !still) view.ring.setAlpha(Math.sin(t * 2) > 0 ? 1 : 0.7);
    if (!view.icon || !view.icon.active) return;
    const p = gridToWorld(view.spot.center.col, view.spot.center.row);
    const lift = (view.building ? 46 : iconLift) * pixelScale;
    // Flota y salta de a píxel de arte entero.
    const hopT = view.hopAt === undefined ? 1 : (this.time - view.hopAt) / 0.38;
    const hop = hopT < 1 ? Math.round(Math.sin(hopT * Math.PI) * 5) : 0;
    const bob = (still ? -hop : Math.round(Math.sin(t * 2.6) * 1.4) - hop) * pixelScale;
    view.icon.setPosition(p.x, p.y - lift + bob).setDepth(p.y + 60);
    view.glow?.setPosition(p.x, p.y - lift + bob).setDepth(p.y + 59);
    if (view.glow && view.icon.alpha === 1) view.glow.setAlpha(Math.sin(t * 3.2) > 0 ? 0.42 : 0.26);
  }

  private dispose(view: CureView): void {
    [view.building, view.icon, view.glow, view.ring, view.bar].forEach((item) => item?.destroy());
  }
}

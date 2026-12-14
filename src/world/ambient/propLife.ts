import type Phaser from 'phaser';
import { setBlocked, type NavGrid } from '../../core/pathfinding';
import type { GridPoint, PropKind } from '../../maps/types';
import { stepTurn } from '../pixelFx';
import { pixelScale } from '../textureFactory';
import type { WorldFx } from '../worldFx';
import { anchoredSize, layoutPointArt, type PlacedProp } from '../worldBuilder';
import { speciesCut } from '../pixel/plantArt';
import { ambientKeys } from './ambientTextures';
import { freesCell, propBreak } from './propBreak';

/** Fila del arte (contada desde el ancla hacia arriba) donde empieza la copa que se mece. */
const crownCut: Partial<Record<PropKind, number>> = { tree: 11, palm: 19, plant: 6 };
/** Segundos por vaivén: la palmera, más lenta y elástica. */
const swayPeriod: Partial<Record<PropKind, number>> = { tree: 2.6, palm: 3.4, plant: 2.2 };
/** Lo que deja cada rotura en el piso. */
const leftover: Partial<Record<PropKind, string>> = { tree: ambientKeys.stump, palm: ambientKeys.stump };

interface LiveProp {
  prop: PlacedProp;
  /** Copa recortada que se mece; null en los props sin viento. */
  crown: Phaser.GameObjects.Image | null;
  baseX: number;
  phase: number;
  period: number;
  broken: boolean;
}

export interface PropLifeDeps {
  props: PlacedProp[];
  nav: NavGrid;
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Algo se rompió en (x,y) del mundo: suena (más fuerte si es un vehículo). */
  onBreak: (x: number, y: number, vehicle: boolean) => void;
}

/**
 * Props con vida. Viento: la copa es una segunda imagen recortada que se corre un píxel de arte
 * a cada lado (sin rotar, así el pixel art no tiembla); la fase depende de la posición y la ráfaga
 * se ve cruzar el mapa. Explosiones: los árboles caen, los bancos y kioscos vuelan en pedazos y
 * los vehículos estacionados quedan quemados. Lo que se cae deja libre la casilla.
 */
export class PropLife {
  private readonly live: LiveProp[];
  /** Tocones y escombros que quedaron en el piso. */
  private readonly leftovers: Array<{ image: Phaser.GameObjects.Image; col: number; row: number }> = [];
  private clock = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly deps: PropLifeDeps,
  ) {
    this.live = deps.props.map((prop) => {
      const cut = speciesCut(prop.image.texture.key) ?? crownCut[prop.kind];
      const crown = cut === undefined ? null : this.splitCrown(prop, cut);
      return { prop, crown, baseX: prop.image.x, phase: prop.image.x * 0.006 + prop.image.y * 0.002, period: swayPeriod[prop.kind] ?? 2.6, broken: false };
    });
  }

  update(deltaMs: number): void {
    this.clock += deltaMs / 1000;
    const still = this.deps.reducedMotion();
    // Ráfagas: el viento sube y baja despacio.
    const gust = 0.75 + 0.35 * Math.sin(this.clock / 6);
    this.live.forEach((p) => {
      if (!p.crown || p.broken) return;
      const wave = still ? 0 : Math.sin((this.clock / p.period) * Math.PI * 2 + p.phase) * gust;
      p.crown.x = p.baseX + Math.round(wave) * pixelScale;
    });
  }

  /** La vista giró: cada prop (y su copa, y lo que quedó roto) vuelve a su casilla. */
  relayout(): void {
    this.live.forEach((p) => {
      const { image, col, row } = p.prop;
      if (!image.active) return;
      const size = anchoredSize(this.scene, image.texture.key);
      if (!p.broken) layoutPointArt(image, size, col, row);
      if (p.crown) {
        layoutPointArt(p.crown, size, col, row, 0.01);
        p.baseX = p.crown.x;
      }
    });
    this.leftovers.forEach(({ image, col, row }) => image.active && layoutPointArt(image, anchoredSize(this.scene, image.texture.key), col, row, -1));
  }

  get brokenCount(): number {
    return this.live.filter((p) => p.broken).length;
  }

  /** Dónde está el primer prop que todavía se puede romper (para los tests). */
  firstBreakable(): { x: number; y: number } | null {
    const p = this.live.find((item) => !item.broken && propBreak[item.prop.kind] !== 'none');
    return p ? { x: p.prop.image.x, y: p.prop.image.y } : null;
  }

  /** Rompe lo que esté dentro del radio (en casillas). Devuelve cuántos props se rompieron. */
  blast(center: GridPoint, radius: number, worldX: number): number {
    let count = 0;
    this.live.forEach((p) => {
      if (p.broken || propBreak[p.prop.kind] === 'none') return;
      const dist = Math.hypot(p.prop.col + 0.5 - center.col, p.prop.row + 0.5 - center.row);
      if (dist > radius) return;
      count += 1;
      // Lo más cercano se rompe primero: la onda se ve avanzar.
      this.scene.time.delayedCall(dist * 90, () => this.breakProp(p, worldX));
    });
    return count;
  }

  private breakProp(p: LiveProp, fromX: number): void {
    if (p.broken) return;
    p.broken = true;
    const { prop } = p;
    const { image } = prop;
    p.crown?.destroy();
    p.crown = null;
    image.setCrop();
    if (freesCell(prop.kind)) setBlocked(this.deps.nav, prop.col, prop.row, false);
    const kind = propBreak[prop.kind];
    this.deps.onBreak(image.x, image.y, kind === 'burn');
    if (kind === 'fall') this.fall(p, image.x >= fromX ? 1 : -1);
    else if (kind === 'shatter') this.shatter(p);
    else this.burn(p);
  }

  /** Se cae para el lado contrario a la explosión, rebota y se desvanece. */
  private fall(p: LiveProp, side: 1 | -1): void {
    const { image } = p.prop;
    this.leaveBehind(p);
    if (this.deps.reducedMotion()) {
      image.destroy();
      return;
    }
    // Cae girando sobre su pie en cuatro dibujos (vecino más cercano en arte), sin girar la textura.
    const key = image.texture.key;
    const frame = image.frame.name;
    const pivot = { x: Math.round(image.originX * image.frame.width), y: Math.round(image.originY * image.frame.height) };
    stepTurn(this.scene, image, {
      key,
      frame,
      from: 0,
      to: side * 84,
      steps: 4,
      duration: 460,
      pivot,
      onComplete: () => {
        this.deps.fx.puff(image.x + side * 30, image.y, 0xc4bdae, 0.9, side < 0);
        this.deps.fx.debris(image.x + side * 40, image.y - 6, 5);
        stepTurn(this.scene, image, { key, frame, from: side * 84, to: side * 72, steps: 1, duration: 120, pivot, yoyo: true });
        this.scene.tweens.add({ targets: image, alpha: 0, delay: 1800, duration: 900, ease: 'Stepped', easeParams: [4], onComplete: () => image.destroy() });
      },
    });
  }

  /** Vuela en pedazos y deja escombros. */
  private shatter(p: LiveProp): void {
    const { image } = p.prop;
    this.deps.fx.debris(image.x, image.y - 12, 9);
    this.deps.fx.puff(image.x, image.y, 0xc4bdae, 0.8);
    this.leaveBehind(p, ambientKeys.rubble);
    image.destroy();
  }

  /** Explota y queda el casco quemado humeando. */
  private burn(p: LiveProp): void {
    const { image } = p.prop;
    image.setTint(0x4a4240);
    // Explota de verdad: puede arrastrar lo que tenga al lado (cada cosa se rompe una sola vez).
    this.deps.fx.explosion(image.x, image.y - 10, pixelScale * 0.6);
    this.deps.fx.puff(image.x, image.y - 20, 0x5a5560, 1.2);
    this.deps.fx.debris(image.x, image.y - 16, 6);
  }

  private leaveBehind(p: LiveProp, key = leftover[p.prop.kind]): void {
    if (!key) return;
    const { col, row } = p.prop;
    const size = anchoredSize(this.scene, key);
    const rest = layoutPointArt(this.scene.add.image(0, 0, key).setScale(pixelScale), size, col, row, -1).setAlpha(0);
    this.leftovers.push({ image: rest, col, row });
    this.scene.tweens.add({ targets: rest, alpha: 1, duration: 300 });
  }

  private splitCrown(prop: PlacedProp, cut: number): Phaser.GameObjects.Image {
    const key = prop.image.texture.key;
    const size = anchoredSize(this.scene, key);
    const cutY = size.anchor.y - cut;
    prop.image.setCrop(0, cutY, size.width, size.height - cutY);
    return layoutPointArt(this.scene.add.image(0, 0, key).setScale(pixelScale), size, prop.col, prop.row, 0.01).setCrop(0, 0, size.width, cutY);
  }
}

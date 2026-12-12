import type Phaser from 'phaser';
import type { PropKind } from '../../maps/types';
import { pixelScale } from '../textureFactory';
import { anchoredSize, type PlacedProp } from '../worldBuilder';

/** Fila del arte (contada desde el ancla hacia arriba) donde empieza la copa que se mece. */
const crownCut: Partial<Record<PropKind, number>> = { tree: 11, palm: 19, plant: 6 };
/** Segundos por vaivén: la palmera, más lenta y elástica. */
const swayPeriod: Partial<Record<PropKind, number>> = { tree: 2.6, palm: 3.4, plant: 2.2 };

interface Swaying {
  prop: PlacedProp;
  crown: Phaser.GameObjects.Image;
  baseX: number;
  phase: number;
  period: number;
}

/**
 * Viento en los árboles: la copa es una segunda imagen recortada que se corre un píxel de arte
 * a cada lado (sin rotar, así el pixel art no tiembla). La fase depende de la posición:
 * la ráfaga se ve pasar de un lado al otro del mapa.
 */
export class PropLife {
  private readonly swaying: Swaying[] = [];
  private clock = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    props: PlacedProp[],
    private readonly reducedMotion: () => boolean,
  ) {
    props.forEach((prop) => {
      const cut = crownCut[prop.kind];
      if (cut !== undefined) this.swaying.push(this.split(prop, cut));
    });
  }

  update(deltaMs: number): void {
    this.clock += deltaMs / 1000;
    const still = this.reducedMotion();
    // Ráfagas: el viento sube y baja despacio.
    const gust = 0.75 + 0.35 * Math.sin(this.clock / 6);
    this.swaying.forEach((s) => {
      const wave = still ? 0 : Math.sin((this.clock / s.period) * Math.PI * 2 + s.phase) * gust;
      s.crown.x = s.baseX + Math.round(wave) * pixelScale;
    });
  }

  private split(prop: PlacedProp, cut: number): Swaying {
    const key = prop.image.texture.key;
    const size = anchoredSize(this.scene, key);
    const cutY = size.anchor.y - cut;
    prop.image.setCrop(0, cutY, size.width, size.height - cutY);
    const crown = this.scene.add
      .image(prop.image.x, prop.image.y, key)
      .setOrigin(prop.image.originX, prop.image.originY)
      .setScale(pixelScale)
      .setDepth(prop.image.depth + 0.01)
      .setCrop(0, 0, size.width, cutY);
    return { prop, crown, baseX: prop.image.x, phase: prop.image.x * 0.006 + prop.image.y * 0.002, period: swayPeriod[prop.kind] ?? 2.6 };
  }
}

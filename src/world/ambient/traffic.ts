import type Phaser from 'phaser';
import { isWalkable, type NavGrid } from '../../core/pathfinding';
import type { GridPoint } from '../../maps/types';
import { gridToWorld } from '../isoMath';
import { viewMirrored } from '../viewRotation';
import { pixelScale, textureKeys } from '../textureFactory';
import { anchoredSize } from '../worldBuilder';
import { carColors } from '../pixel/ambientArt';
import { ambientKeys } from './ambientTextures';
import type { TrafficRoute } from './trafficRoutes';

interface Car {
  image: Phaser.GameObjects.Image;
  route: TrafficRoute;
  /** Avance en casillas desde el borde de entrada del tramo. */
  travelled: number;
  speed: number;
  stoppedFor: number;
  leaving: boolean;
  wrecked: boolean;
}

export interface TrafficDeps {
  nav: NavGrid;
  routes: TrafficRoute[];
  /** Dónde hay gente (tropas): los autos frenan antes de pisarlas. */
  obstacles: () => GridPoint[];
}

const maxCars = 3;
const carSpeed = 1.5;
const busSpeed = 1.1;
const fadeMs = 350;
/** Si queda trabado más que esto, se va (se desvanece) para no tapar la calle. */
const giveUpAfter = 4;

/**
 * Tránsito de fondo: autos y colectivos que recorren las calles del mapa,
 * frenan ante tropas, obstáculos u otros autos y explotan si les cae algo encima.
 */
export class Traffic {
  private readonly cars: Car[] = [];
  private spawnIn = 1.5;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly deps: TrafficDeps,
  ) {}

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.deps.routes.length) {
      this.spawnIn = 5 + Math.random() * 4;
      if (this.active().length < maxCars) this.spawn();
    }
    const obstacles = this.deps.obstacles();
    this.cars.forEach((car) => this.drive(car, dt, obstacles));
  }

  /** La vista giró: todos los autos a su lugar, también los frenados, los chocados y los que se van. */
  relayout(): void {
    this.cars.forEach((car) => this.place(car));
  }

  /** Autos en movimiento (los chocados y los que se van no cuentan). */
  private active(): Car[] {
    return this.cars.filter((car) => !car.leaving && !car.wrecked);
  }

  /** Un auto dentro del radio queda chocado y quemado; devuelve dónde explotó cada uno. */
  blast(center: GridPoint, radius: number): GridPoint[] {
    const hit: GridPoint[] = [];
    this.active().forEach((car) => {
      const pos = this.position(car);
      if (Math.hypot(pos.col - center.col, pos.row - center.row) > radius) return;
      car.wrecked = true;
      car.image.setTint(0x4a4240);
      hit.push(pos);
      this.scene.tweens.add({ targets: car.image, alpha: 0, delay: 6000, duration: 900, onComplete: () => this.remove(car) });
    });
    return hit;
  }

  get size(): number {
    return this.cars.length;
  }

  destroy(): void {
    this.cars.forEach((car) => car.image.destroy());
    this.cars.length = 0;
  }

  private spawn(): void {
    const route = this.deps.routes[Math.floor(Math.random() * this.deps.routes.length)];
    if (!isWalkable(this.deps.nav, route.cells[0].col, route.cells[0].row)) return;
    const key = route.busOnly ? textureKeys.prop('bus') : Math.random() < 0.3 ? textureKeys.prop('taxi') : ambientKeys.car(Math.floor(Math.random() * carColors.length));
    const size = anchoredSize(this.scene, key);
    const image = this.scene.add
      .image(0, 0, key)
      .setOrigin(size.anchor.x / size.width, size.anchor.y / size.height)
      .setScale(pixelScale)
      .setAlpha(0)
      // El arte mira sobre las columnas; espejado queda sobre las filas.
      .setFlipX(route.axis === 'row');
    const car: Car = { image, route, travelled: 0, speed: route.busOnly ? busSpeed : carSpeed, stoppedFor: 0, leaving: false, wrecked: false };
    this.cars.push(car);
    this.place(car);
    this.scene.tweens.add({ targets: image, alpha: 1, duration: fadeMs });
  }

  private drive(car: Car, dt: number, obstacles: GridPoint[]): void {
    if (car.wrecked || car.leaving) return;
    if (this.blocked(car, obstacles)) {
      car.stoppedFor += dt;
      if (car.stoppedFor > giveUpAfter) this.leave(car);
      return;
    }
    car.stoppedFor = 0;
    car.travelled += car.speed * dt;
    if (car.travelled >= car.route.cells.length - 0.2) this.leave(car);
    this.place(car);
  }

  /** ¿Hay algo justo adelante? Gente, otro auto o una celda que se cerró (una obra nueva). */
  private blocked(car: Car, obstacles: GridPoint[]): boolean {
    const { route } = car;
    const pos = this.position(car);
    const next = route.cells[Math.min(route.cells.length - 1, Math.floor(car.travelled + 0.6))];
    if (!isWalkable(this.deps.nav, next.col, next.row)) return true;
    const ahead = (p: GridPoint): boolean => {
      const along = route.axis === 'col' ? (p.col - pos.col) * route.dir : (p.row - pos.row) * route.dir;
      const side = route.axis === 'col' ? p.row - pos.row : p.col - pos.col;
      return along > 0.1 && along < 1.1 && Math.abs(side) < 0.6;
    };
    if (obstacles.some(ahead)) return true;
    return this.cars.some((other) => other !== car && !other.leaving && ahead(this.position(other)));
  }

  private position(car: Car): GridPoint {
    const { cells, axis, dir } = car.route;
    const first = cells[0];
    const offset = car.travelled * dir;
    // Entra por el borde de la primera celda y avanza por el centro del carril.
    const start = dir === 1 ? 0 : 1;
    return axis === 'col' ? { col: first.col + start + offset, row: first.row + 0.5 } : { col: first.col + 0.5, row: first.row + start + offset };
  }

  private place(car: Car): void {
    const pos = this.position(car);
    const p = gridToWorld(pos.col, pos.row);
    car.image.setPosition(Math.round(p.x), Math.round(p.y)).setDepth(p.y);
    // Con la vista girada un cuarto, las columnas se ven donde estaban las filas.
    const flip = (car.route.axis === 'row') !== viewMirrored();
    if (car.image.flipX !== flip) car.image.setFlipX(flip);
  }

  private leave(car: Car): void {
    car.leaving = true;
    this.scene.tweens.add({ targets: car.image, alpha: 0, duration: fadeMs, onComplete: () => this.remove(car) });
  }

  private remove(car: Car): void {
    const i = this.cars.indexOf(car);
    if (i >= 0) this.cars.splice(i, 1);
    car.image.destroy();
  }
}

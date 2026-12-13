import type Phaser from 'phaser';
import { isWalkable, type NavGrid } from '../../core/pathfinding';
import type { GridPoint } from '../../maps/types';
import { gridDeltaToWorld, gridToWorld } from '../isoMath';
import { pixelScale } from '../textureFactory';
import { civilianBodyX, civilianFootY, civilianFrame } from '../pixel/ambientArt';
import { ambientKeys, civilianVariants } from './ambientTextures';

interface Civilian {
  sprite: Phaser.GameObjects.Sprite;
  pos: GridPoint;
  target: GridPoint | null;
  /** Segundos de pausa antes de elegir el próximo paso. */
  rest: number;
  panic: number;
  variant: number;
  /** De dónde escapa mientras dura el susto. */
  fleeFrom: GridPoint | null;
}

export interface CrowdDeps {
  nav: NavGrid;
  cols: number;
  rows: number;
  /** Celdas donde no conviene que arranquen (bases y alrededores). */
  avoid: (cell: GridPoint) => boolean;
  count: number;
}

const strollSpeed = 0.8;
const runSpeed = 2.4;
const panicRadius = 3.5;
const steps: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

/**
 * Vecinos que pasean por el mapa. No son unidades: nadie los ataca ni los elige.
 * Cuando algo explota o hay pelea cerca salen corriendo para el otro lado y después se calman.
 */
export class Crowd {
  private readonly people: Civilian[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly deps: CrowdDeps,
  ) {
    for (let i = 0; i < deps.count; i += 1) {
      const cell = this.randomCell();
      if (cell) this.people.push(this.create(i, cell));
    }
  }

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.people.forEach((person) => this.step(person, dt));
  }

  /**
   * La vista giró: cada vecino vuelve a su casilla en pantalla. Los que caminan se reubican solos,
   * pero los que están parados descansando se quedaban donde estaban antes del giro, en otra esquina.
   */
  relayout(): void {
    this.people.forEach((person) => this.place(person));
  }

  /** Algo pasó en (col,row): los que estén cerca disparan para el lado contrario. */
  scare(at: GridPoint, strength = 1): void {
    this.people.forEach((person) => {
      if (Math.hypot(person.pos.col - at.col, person.pos.row - at.row) > panicRadius * strength) return;
      if (person.panic <= 0) this.hop(person);
      person.fleeFrom = at;
      person.panic = 2.5;
      person.rest = 0;
    });
  }

  get size(): number {
    return this.people.length;
  }

  destroy(): void {
    this.people.forEach((person) => person.sprite.destroy());
    this.people.length = 0;
  }

  private create(i: number, cell: GridPoint): Civilian {
    const variant = i % civilianVariants;
    const sprite = this.scene.add
      .sprite(0, 0, ambientKeys.civilian(variant), 'stand')
      .setOrigin((civilianBodyX + 0.5) / civilianFrame.width, civilianFootY / civilianFrame.height)
      .setScale(pixelScale);
    const person: Civilian = { sprite, pos: { col: cell.col + 0.5, row: cell.row + 0.5 }, target: null, rest: Math.random() * 3, panic: 0, variant, fleeFrom: null };
    this.place(person);
    return person;
  }

  private step(person: Civilian, dt: number): void {
    person.panic = Math.max(0, person.panic - dt);
    if (!person.target) {
      person.rest -= dt;
      if (person.rest > 0) return;
      person.target = this.nextCell(person);
      if (!person.target) {
        person.rest = 1;
        return;
      }
      person.sprite.play(ambientKeys.civilianWalk(person.variant), true);
    }
    const speed = person.panic > 0 ? runSpeed : strollSpeed;
    const dx = person.target.col - person.pos.col;
    const dy = person.target.row - person.pos.row;
    const dist = Math.hypot(dx, dy);
    const move = speed * dt;
    // Si el próximo paso se cerró (una obra nueva) cambia de rumbo.
    if (!isWalkable(this.deps.nav, Math.floor(person.target.col), Math.floor(person.target.row))) {
      person.target = null;
      return;
    }
    if (dist <= move) {
      person.pos = { ...person.target };
      person.target = null;
      person.rest = person.panic > 0 ? 0 : 0.4 + Math.random() * 2.2;
      if (person.rest > 0) person.sprite.stop().setFrame('stand');
    } else {
      person.pos = { col: person.pos.col + (dx / dist) * move, row: person.pos.row + (dy / dist) * move };
    }
    const screenDx = gridDeltaToWorld(dx, dy).x;
    if (Math.abs(screenDx) > 0.01 && person.sprite.flipX !== screenDx < 0) {
      // El cuerpo no está centrado en el frame: al espejar, también se espeja el ancla.
      person.sprite.setFlipX(screenDx < 0).setOrigin(1 - person.sprite.originX, person.sprite.originY);
    }
    person.sprite.anims.timeScale = person.panic > 0 ? 2 : 1;
    this.place(person);
  }

  /** Próxima celda vecina: al azar paseando, la más lejana del susto si escapa. */
  private nextCell(person: Civilian): GridPoint | null {
    const col = Math.floor(person.pos.col);
    const row = Math.floor(person.pos.row);
    const options = steps
      .map(([dc, dr]) => ({ col: col + dc, row: row + dr }))
      .filter((cell) => isWalkable(this.deps.nav, cell.col, cell.row));
    if (!options.length) return null;
    const threat = person.panic > 0 ? person.fleeFrom : null;
    const pick = threat
      ? options.reduce((best, cell) => (distance(cell, threat) > distance(best, threat) ? cell : best))
      : options[Math.floor(Math.random() * options.length)];
    return { col: pick.col + 0.5, row: pick.row + 0.5 };
  }

  private randomCell(): GridPoint | null {
    for (let tries = 0; tries < 60; tries += 1) {
      const cell = { col: Math.floor(Math.random() * this.deps.cols), row: Math.floor(Math.random() * this.deps.rows) };
      if (isWalkable(this.deps.nav, cell.col, cell.row) && !this.deps.avoid(cell)) return cell;
    }
    return null;
  }

  /** Saltito de susto. */
  private hop(person: Civilian): void {
    this.scene.tweens.add({ targets: person.sprite, scaleY: pixelScale * 1.15, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  private place(person: Civilian): void {
    const p = gridToWorld(person.pos.col, person.pos.row);
    person.sprite.setPosition(Math.round(p.x), Math.round(p.y)).setDepth(p.y);
  }
}

const distance = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col + 0.5 - b.col, a.row + 0.5 - b.row);

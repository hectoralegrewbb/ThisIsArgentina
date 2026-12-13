/**
 * Amontonamiento del festejo (capítulo 7, GDD §7.9). No hay rival: lo difícil es pasar.
 * La gente frena a la tropa propia y la cansa de a poco (nunca la deja tirada: el festejo no
 * lastima). Si la tropa se queda cantando adentro, la gente se corre y abre paso.
 */

/** Velocidad adentro de un amontonamiento. */
export const crowdSlow = 0.4;
/** Cansancio por segundo adentro, como fracción de la vida. */
export const crowdTire = 0.025;
/** El cansancio no baja de acá: nadie queda tirado en un festejo. */
export const tiredFloor = 0.35;
/** Con menos vida que esto, la tropa anda cansada (más lenta) aunque esté afuera. */
export const tiredBelow = 0.6;
export const tiredSlow = 0.82;
/** Segundos cantando adentro para que se abra, si el guion no dice otra cosa. */
export const defaultCrowdSeconds = 7;

/** Cuánta vida le saca el cansancio en `dt` segundos, sin pasar del piso. */
export function tireAmount(hp: number, maxHp: number, dt: number): number {
  return Math.max(0, Math.min(maxHp * crowdTire * dt, hp - maxHp * tiredFloor));
}

/**
 * Cuánto falta para que la gente se corra. Más voces cantan más rápido (hasta el doble); sin
 * nadie adentro, el canto se apaga despacio.
 */
export class CrowdMeter {
  private sung = 0;
  private done = false;

  constructor(readonly seconds = defaultCrowdSeconds) {}

  /** `inside`: tropa propia cantando adentro. Devuelve true justo cuando abre paso. */
  step(dt: number, inside: number): boolean {
    if (this.done) return false;
    if (inside > 0) this.sung += dt * Math.min(2, 1 + (inside - 1) * 0.2);
    else this.sung = Math.max(0, this.sung - dt * 0.5);
    if (this.sung < this.seconds) return false;
    this.done = true;
    return true;
  }

  get open(): boolean {
    return this.done;
  }

  get ratio(): number {
    return this.done ? 1 : Math.min(1, this.sung / this.seconds);
  }
}

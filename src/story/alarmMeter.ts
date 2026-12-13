import type { GridPoint } from '../maps/types';

/**
 * Infiltración (capítulo 5, GDD §7.7): los guardias miran en un cono y, mientras ven a alguien
 * de la tropa propia, la alarma sube. Si se llena, suena: el guion manda refuerzos y los
 * guardias salen a buscar. Después de sonar hay un rato de calma para escaparse. Con la
 * credencial de "amigo" nadie te ve. Es puro: no conoce Phaser ni la simulación.
 */

export interface AlarmRules {
  /** Cuánto sube por segundo con una persona a la vista (0..1); con más gente sube más. */
  rise?: number;
  /** Cuánto baja por segundo cuando nadie te ve. */
  decay?: number;
  /** Segundos de calma después de que suena (no vuelve a subir). */
  calm?: number;
}

export const alarmDefaults: Required<AlarmRules> = { rise: 0.5, decay: 0.12, calm: 10 };

/** Cono de vista en casillas y radianes. Barre a los costados cuando el guardia está quieto. */
export const sightRules = { range: 4.5, halfAngle: 0.6, sweep: 0.8, sweepPeriod: 5.5 };

/** Con dos o tres a la vista sube más rápido, pero no se dispara de golpe. */
const crowdFactor = (seen: number): number => (seen <= 0 ? 0 : Math.min(2, 1 + (seen - 1) * 0.5));

export interface AlarmSnapshot {
  /** 0..1 */
  level: number;
  /** Segundos de calma que quedan después de sonar. */
  calm: number;
  /** Segundos de credencial que quedan. */
  disguised: number;
  /** Veces que sonó. */
  trips: number;
  /** Alguien te está viendo ahora. */
  seen: boolean;
}

export class AlarmMeter {
  private level = 0;
  private calmLeft = 0;
  private disguiseLeft = 0;
  private trips = 0;
  private seen = false;
  private readonly rules: Required<AlarmRules>;

  constructor(rules: AlarmRules = {}) {
    this.rules = { ...alarmDefaults, ...rules };
  }

  /** Credencial de amigo: los guardias miran para otro lado esos segundos. */
  disguise(seconds: number): void {
    this.disguiseLeft = Math.max(this.disguiseLeft, seconds);
  }

  get disguised(): boolean {
    return this.disguiseLeft > 0;
  }

  /** `seen`: cuántos de la tropa propia están en algún cono. Devuelve true si sonó. */
  step(dt: number, seen: number): boolean {
    this.disguiseLeft = Math.max(0, this.disguiseLeft - dt);
    this.calmLeft = Math.max(0, this.calmLeft - dt);
    this.seen = seen > 0 && !this.disguised;
    if (this.calmLeft > 0) {
      this.level = Math.max(0, this.level - dt * this.rules.decay * 2);
      return false;
    }
    if (!this.seen) {
      this.level = Math.max(0, this.level - dt * this.rules.decay);
      return false;
    }
    this.level = Math.min(1, this.level + dt * this.rules.rise * crowdFactor(seen));
    if (this.level < 1) return false;
    this.trips += 1;
    this.calmLeft = this.rules.calm;
    return true;
  }

  snapshot(): AlarmSnapshot {
    return {
      level: this.level,
      calm: Math.ceil(this.calmLeft),
      disguised: Math.ceil(this.disguiseLeft),
      trips: this.trips,
      seen: this.seen,
    };
  }
}

/**
 * Hacia dónde mira un guardia (radianes en la grilla): hacia donde camina, y si está quieto
 * barre a los costados de su última dirección. `phase` desfasa a cada guardia.
 */
export function lookAngle(heading: GridPoint, moving: boolean, time: number, phase: number): number {
  const base = heading.col === 0 && heading.row === 0 ? Math.PI * 0.75 : Math.atan2(heading.row, heading.col);
  if (moving) return base;
  return base + Math.sin((time / sightRules.sweepPeriod) * Math.PI * 2 + phase) * sightRules.sweep;
}

/** ¿El punto está dentro del cono? */
export function inSight(eye: GridPoint, angle: number, target: GridPoint, range = sightRules.range): boolean {
  const dc = target.col - eye.col;
  const dr = target.row - eye.row;
  const dist = Math.hypot(dc, dr);
  if (dist > range) return false;
  if (dist < 0.6) return true;
  const diff = Math.atan2(dr, dc) - angle;
  const wrapped = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.abs(wrapped) <= sightRules.halfAngle;
}

import type { Activity, CombatRole } from '../units/battleSim';

/**
 * Movimiento del cuerpo hecho por código, encima de la animación del sprite:
 * respirar, rebotar al caminar, aplastarse al arrancar y tambalear al frenar.
 * La parte de cálculo es pura (bodyPose) para poder probarla sin Phaser.
 */
export interface BodyPose {
  /** Desplazamiento vertical en píxeles de arte (negativo = arriba). */
  y: number;
  scaleX: number;
  scaleY: number;
  /** Inclinación en grados (positivo = hacia adelante si mira a la derecha). */
  angle: number;
}

export interface PoseInput {
  role: CombatRole;
  activity: Activity;
  /** Ms desde que cambió la actividad. */
  sinceChange: number;
  /** Ms absolutos, para los ciclos. */
  now: number;
  /** Desfase propio de cada unidad, para que no respiren todas juntas. */
  phase: number;
  facing: 1 | -1;
}

export const restPose: BodyPose = { y: 0, scaleX: 1, scaleY: 1, angle: 0 };

const stepMs = 170;
const breathMs = 1700;
const startMs = 150;
const settleMs = 360;

/** Arranque: se agacha un toque (anticipación) y sale estirado. */
function startSquash(t: number): number {
  if (t >= startMs) return 0;
  const k = t / startMs;
  return k < 0.45 ? -0.14 * (k / 0.45) : -0.14 + 0.24 * ((k - 0.45) / 0.55);
}

/** Frenada: rebote que se apaga, como gelatina. */
function settleWobble(t: number): number {
  if (t >= settleMs) return 0;
  return 0.12 * Math.exp(-t / 90) * Math.cos(t / 28);
}

export function bodyPose(input: PoseInput): BodyPose {
  const { role, activity, sinceChange, now, phase, facing } = input;
  const vehicle = role === 'tank';
  const moving = activity === 'moving';
  const clock = now + phase;

  if (vehicle) {
    // Motor: un temblor de un píxel que salta (no suave, así se ve pixel) y, andando, suspensión.
    const rumble = Math.floor(clock / (moving ? 60 : 110)) % 2 === 0 ? 0 : moving ? -1 : -0.5;
    const sway = moving ? Math.sin((clock / 320) * Math.PI * 2) * 0.03 : 0;
    const stop = moving ? 0 : settleWobble(sinceChange) * 0.6;
    return { y: rumble, scaleX: 1 - stop * 0.5, scaleY: 1 + sway + stop, angle: moving ? facing * -1.5 : 0 };
  }

  if (moving) {
    const step = Math.abs(Math.sin((clock / stepMs) * Math.PI));
    // Cerca del piso se aplasta (pisada) y arriba se estira.
    const land = 1 - Math.min(1, step / 0.25);
    const squash = startSquash(sinceChange) + land * -0.07 + step * 0.03;
    return {
      y: -Math.round(step * 2),
      scaleX: 1 - squash * 0.6,
      scaleY: 1 + squash,
      angle: facing * 3,
    };
  }

  const breath = Math.sin((clock / breathMs) * Math.PI * 2) * 0.022;
  const settle = settleWobble(sinceChange);
  const working = activity !== 'idle' ? 0.6 : 1;
  return {
    y: 0,
    scaleX: 1 - breath * 0.5 * working - settle * 0.5,
    scaleY: 1 + breath * working + settle,
    angle: 0,
  };
}

/** Lleva la cuenta de cuándo cambió la actividad de una unidad. */
export class MotionClock {
  private activity: Activity = 'idle';
  private changedAt = -Infinity;
  /** Ms quieta antes del último arranque (para levantar polvo solo en arranques de verdad). */
  restBefore = 0;

  constructor(readonly phase = Math.random() * 4000) {}

  /** Devuelve true si recién arrancó a caminar. */
  update(activity: Activity, now: number): boolean {
    if (activity === this.activity) return false;
    const started = activity === 'moving' && this.activity !== 'moving';
    this.restBefore = now - this.changedAt;
    this.activity = activity;
    this.changedAt = now;
    return started;
  }

  since(now: number): number {
    return now - this.changedAt;
  }
}

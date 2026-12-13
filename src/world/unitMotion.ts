import type { Activity, CombatRole } from '../units/battleSim';

/**
 * Movimiento del cuerpo hecho por código, encima de la animación del sprite.
 * Todo va en saltitos de píxel entero (regla del arte: nada de estirar, aplastar ni rotar):
 * respira subiendo un píxel, camina dando saltitos, se agacha un píxel antes de arrancar y
 * rebota al frenar. La parte de cálculo es pura (bodyPose) para poder probarla sin Phaser.
 */
export interface BodyPose {
  /** Desplazamiento vertical en píxeles de arte enteros (negativo = arriba). */
  y: number;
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
}

export const restPose: BodyPose = { y: 0 };

const stepMs = 170;
const breathMs = 1700;
/** Arranque: un píxel abajo (anticipación) y después el primer salto más alto. */
const crouchMs = 70;
const launchMs = 170;
/** Frenada: cae un píxel, rebota uno arriba y queda quieta. */
const landMs = 70;
const bounceMs = 150;

/** Saltito de caminar: 0, 1, 2, 1, 0 píxeles por paso. */
function walkHop(clock: number): number {
  const step = Math.abs(Math.sin((clock / stepMs) * Math.PI));
  return -Math.round(step * 2) || 0;
}

function settle(sinceChange: number): number | null {
  if (sinceChange < landMs) return 1;
  if (sinceChange < bounceMs) return -1;
  return null;
}

export function bodyPose(input: PoseInput): BodyPose {
  const { role, activity, sinceChange, now, phase } = input;
  const moving = activity === 'moving';
  const clock = now + phase;

  if (role === 'tank') {
    // Motor: andando tiembla un píxel cada 60 ms; quieto, un golpecito cada tanto.
    if (moving) return { y: Math.floor(clock / 60) % 2 === 0 ? 0 : -1 };
    const landed = settle(sinceChange);
    if (landed !== null) return { y: Math.max(0, landed) };
    return { y: Math.floor(clock / 220) % 4 === 0 ? -1 : 0 };
  }

  if (moving) {
    if (sinceChange < crouchMs) return { y: 1 };
    if (sinceChange < launchMs) return { y: -3 };
    return { y: walkHop(clock) };
  }

  const landed = settle(sinceChange);
  if (landed !== null) return { y: landed };
  // Respira: sube un píxel un rato de cada ciclo (menos rato si está trabajando).
  const cycle = (((clock % breathMs) + breathMs) % breathMs) / breathMs;
  const window = activity === 'idle' ? 0.4 : 0.25;
  return { y: cycle > 0.5 - window / 2 && cycle < 0.5 + window / 2 ? -1 : 0 };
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

/**
 * Avisos de ataque: cada golpe a algo tuyo deja un ping en el minimapa (agrupado por zona,
 * así una pelea larga no llena el mapa) y, si pasa fuera de cámara, un aviso con enfriamiento.
 * Puro: recibe posiciones normalizadas (0..1) y tiempo en ms.
 */
export interface AttackPing {
  u: number;
  v: number;
  /** 1 recién creado, 0 a punto de irse. */
  life: number;
}

export interface AttackWatchOptions {
  pingMs: number;
  /** Distancia normalizada en la que dos golpes son la misma pelea. */
  clusterRadius: number;
  alertGapMs: number;
}

export interface AttackReport {
  /** Se creó un ping nuevo (zona distinta o el anterior ya se fue). */
  newPing: boolean;
  /** Toca avisar en pantalla. */
  alert: boolean;
}

const defaults: AttackWatchOptions = { pingMs: 3500, clusterRadius: 0.12, alertGapMs: 15000 };

export class AttackWatch {
  private pings: Array<{ u: number; v: number; at: number }> = [];
  private lastAlert = -Infinity;
  private readonly options: AttackWatchOptions;

  constructor(options: Partial<AttackWatchOptions> = {}) {
    this.options = { ...defaults, ...options };
  }

  report(u: number, v: number, nowMs: number, onScreen: boolean): AttackReport {
    this.prune(nowMs);
    const near = this.pings.find((ping) => Math.hypot(ping.u - u, ping.v - v) <= this.options.clusterRadius);
    if (near) near.at = nowMs;
    else this.pings.push({ u, v, at: nowMs });
    const alert = !onScreen && nowMs - this.lastAlert >= this.options.alertGapMs;
    if (alert) this.lastAlert = nowMs;
    return { newPing: !near, alert };
  }

  active(nowMs: number): AttackPing[] {
    this.prune(nowMs);
    return this.pings.map(({ u, v, at }) => ({ u, v, life: Math.max(0, 1 - (nowMs - at) / this.options.pingMs) }));
  }

  private prune(nowMs: number): void {
    this.pings = this.pings.filter((ping) => nowMs - ping.at < this.options.pingMs);
  }
}

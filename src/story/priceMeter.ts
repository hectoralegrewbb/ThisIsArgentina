/**
 * Precios en vivo (capítulo 2, Hiperinflación): un cartel que remarca solo cada tanto. Es puro,
 * sin Phaser: el runner lo avanza y la escena traduce cada suba en rivales más fuertes.
 */
export interface PriceRules {
  /** Qué se remarca en el cartel ("Kilo de pan"). */
  item: string;
  /** Precio al empezar (australes). */
  start: number;
  /** Cuánto se multiplica en cada suba (1,35 = +35%). */
  rise: number;
  /** Segundos entre subas con todo abierto. */
  every: number;
  /** Si el precio llega acá, se pierde la misión. */
  limit: number;
  /** Segundos de precio congelado por cada lugar que se toma (pasos "juntá"). */
  freezeOnCollect?: number;
}

export type PriceOutput = { type: 'priceUp'; level: number; value: number } | { type: 'priceOver' };

/** Foto para el HUD. */
export interface PriceSnapshot {
  item: string;
  start: number;
  value: number;
  limit: number;
  /** 0..1 de lo que falta para la próxima suba. */
  next: number;
  /** Segundos que le quedan congelado (0 si corre). */
  frozen: number;
  /** Ritmo actual: 0 parado, 1 normal (los súper tomados lo frenan). */
  pace: number;
  stopped: boolean;
}

export class PriceMeter {
  private clock = 0;
  private frozenFor = 0;
  private level = 0;
  private stopped = false;
  private over = false;
  private pace = 1;

  constructor(private readonly rules: PriceRules) {}

  get value(): number {
    return Math.round(this.rules.start * this.rules.rise ** this.level);
  }

  get rises(): number {
    return this.level;
  }

  /** Congela la suba `seconds` (se suma a lo que quede). Infinity la para del todo. */
  freeze(seconds: number): void {
    if (!Number.isFinite(seconds)) {
      this.stopped = true;
      return;
    }
    this.frozenFor += Math.max(0, seconds);
  }

  get collectFreeze(): number {
    return this.rules.freezeOnCollect ?? 0;
  }

  /**
   * Avanza el reloj. `pace` (0..1) es qué tan rápido corre: con todos los súper tomados no se mueve.
   */
  step(dt: number, pace = 1): PriceOutput[] {
    if (this.stopped || this.over) return [];
    this.pace = Math.max(0, Math.min(1, pace));
    if (this.frozenFor > 0) {
      this.frozenFor = Math.max(0, this.frozenFor - dt);
      return [];
    }
    this.clock += dt * this.pace;
    if (this.clock < this.rules.every) return [];
    this.clock -= this.rules.every;
    this.level += 1;
    const out: PriceOutput[] = [{ type: 'priceUp', level: this.level, value: this.value }];
    if (this.value >= this.rules.limit) {
      this.over = true;
      out.push({ type: 'priceOver' });
    }
    return out;
  }

  snapshot(): PriceSnapshot {
    return {
      item: this.rules.item,
      start: this.rules.start,
      value: this.value,
      limit: this.rules.limit,
      next: this.stopped ? 0 : Math.min(1, this.clock / this.rules.every),
      frozen: Math.ceil(this.frozenFor),
      pace: this.stopped || this.frozenFor > 0 ? 0 : this.pace,
      stopped: this.stopped,
    };
  }
}

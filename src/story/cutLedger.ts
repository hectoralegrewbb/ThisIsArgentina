/**
 * Recortes (capítulo 6, GDD §7.8): cada tanto El Ajustador le corta algo a tu tropa (la
 * velocidad, el daño, la protección). Tomando ministerios recuperás lo último que te sacaron.
 * Es puro: devuelve qué cambió y cuánto pesa cada recorte; la escena lo aplica.
 */

export type CutKind = 'speed' | 'damage' | 'armor';

export interface CutRules {
  /** Segundos entre recortes; sin esto solo corta cuando el guion lo pide. */
  every?: number;
  /** En qué orden corta (salta lo que ya está cortado). */
  order?: CutKind[];
}

/** Cuánto pesa cada recorte sobre la tropa propia. */
export const cutEffects: Record<CutKind, { dmg: number; taken: number; speed: number }> = {
  speed: { dmg: 1, taken: 1, speed: 0.78 },
  damage: { dmg: 0.78, taken: 1, speed: 1 },
  armor: { dmg: 1, taken: 1.25, speed: 1 },
};

/** Cómo se cuenta cada recorte en el cartel y en el aviso. */
export const cutLabels: Record<CutKind, { icon: 'bus' | 'box' | 'clinic'; name: string; cut: string; back: string }> = {
  speed: { icon: 'bus', name: 'Boleto', cut: 'Te sacaron el boleto: todos más lentos', back: 'Volvió el boleto' },
  damage: { icon: 'box', name: 'Presupuesto', cut: 'Te licuaron el presupuesto: menos daño', back: 'Volvió el presupuesto' },
  armor: { icon: 'clinic', name: 'Salita', cut: 'Cerraron la salita: te lastiman más', back: 'Reabrió la salita' },
};

export const allCuts: CutKind[] = ['speed', 'damage', 'armor'];

export interface CutSnapshot {
  /** Lo que está cortado ahora, en el orden en que se cortó. */
  cuts: CutKind[];
  /** Segundos al próximo recorte; null si no hay reloj o ya cortó todo. */
  next: number | null;
}

export type CutChange = { type: 'cut'; kind: CutKind } | { type: 'restore'; kind: CutKind | null };

export class CutLedger {
  private readonly cuts: CutKind[] = [];
  private timer: number;
  private readonly every: number | null;
  private readonly order: CutKind[];

  constructor(rules: CutRules = {}) {
    this.every = rules.every ?? null;
    this.order = rules.order?.length ? rules.order : allCuts;
    this.timer = this.every ?? 0;
  }

  /** Corre el reloj; devuelve el recorte si tocó. */
  step(dt: number): CutChange[] {
    if (this.every === null || this.nextKind() === null) return [];
    this.timer -= dt;
    if (this.timer > 0) return [];
    this.timer = this.every;
    const kind = this.nextKind();
    return kind ? [this.cut(kind)] : [];
  }

  /** Corte en el acto (el jefe lo pide). Si ya estaba cortado, no cambia nada. */
  cut(kind: CutKind): CutChange {
    if (!this.cuts.includes(kind)) this.cuts.push(kind);
    return { type: 'cut', kind };
  }

  /** Recupera lo último que se cortó; si no había nada, demora el próximo recorte. */
  restore(): CutChange {
    const kind = this.cuts.pop() ?? null;
    if (this.every !== null) this.timer = Math.max(this.timer, this.every);
    return { type: 'restore', kind };
  }

  /** Peso de todos los recortes juntos sobre la tropa propia. */
  bonus(): { dmg: number; taken: number; speed: number } {
    return this.cuts.reduce(
      (acc, kind) => ({ dmg: acc.dmg * cutEffects[kind].dmg, taken: acc.taken * cutEffects[kind].taken, speed: acc.speed * cutEffects[kind].speed }),
      { dmg: 1, taken: 1, speed: 1 },
    );
  }

  snapshot(): CutSnapshot {
    const pending = this.every !== null && this.nextKind() !== null;
    return { cuts: [...this.cuts], next: pending ? Math.ceil(this.timer) : null };
  }

  private nextKind(): CutKind | null {
    return this.order.find((kind) => !this.cuts.includes(kind)) ?? null;
  }
}

/**
 * Ministerios para recuperar recortes: cada uno se toma una sola vez, quedándose `seconds`
 * con tropa propia y sin rivales cerca. Si lo soltás, el avance baja despacio.
 */
export class OfficeClaims {
  private readonly held: number[];
  private readonly taken = new Set<number>();

  constructor(
    count: number,
    private readonly seconds: number,
  ) {
    this.held = new Array<number>(count).fill(0);
  }

  /** `holding[i]`: el ministerio i está tomado ahora. Devuelve los que se acaban de recuperar. */
  step(dt: number, holding: boolean[]): number[] {
    const fresh: number[] = [];
    this.held.forEach((value, office) => {
      if (this.taken.has(office)) return;
      this.held[office] = holding[office] ? value + dt : Math.max(0, value - dt * 0.5);
      if (this.held[office] < this.seconds) return;
      this.taken.add(office);
      fresh.push(office);
    });
    return fresh;
  }

  isTaken(office: number): boolean {
    return this.taken.has(office);
  }

  get claimed(): number {
    return this.taken.size;
  }

  /** 0..1 por ministerio (1 = recuperado). */
  progress(): number[] {
    return this.held.map((value, office) => (this.taken.has(office) ? 1 : Math.min(1, value / this.seconds)));
  }
}

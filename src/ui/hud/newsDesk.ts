import type { PixelIcon } from '../pixelIcons';

export interface News<T extends string> {
  tone: T;
  text: string;
  lifeMs: number;
  /** Más alto, más urgente. */
  priority: number;
  icon?: PixelIcon;
}

export interface NewsOutlet<T extends string> {
  /** Pone la noticia al aire (reemplaza a la que hubiera). */
  air(news: News<T>): void;
  /** Se terminó y no hay otra esperando. */
  clear(): void;
}

/** Cuántas esperan turno: más que esto ya no son noticia. */
const waitingMax = 2;
/** Una noticia que esperó más que esto quedó vieja y no sale. */
const staleMs = 5000;
/** Lo mínimo que se ve una antes de que otra de igual urgencia la reemplace. */
const minAirMs = 700;

/**
 * Mesa de noticias: decide qué aviso sale al aire. De a uno por vez; lo urgente interrumpe, lo
 * demás espera su turno y lo repetido solo estira el que ya está. No sabe nada de cómo se dibuja.
 */
export class NewsDesk<T extends string> {
  private onAir: { news: News<T>; since: number } | null = null;
  private waiting: Array<{ news: News<T>; at: number }> = [];
  private timer = 0;

  constructor(
    private readonly outlet: NewsOutlet<T>,
    private readonly now: () => number = () => performance.now(),
  ) {}

  report(news: News<T>): void {
    const at = this.now();
    if (!this.onAir) return this.air(news);
    const { news: current, since } = this.onAir;
    if (current.text === news.text) {
      this.hold(news.lifeMs);
      return;
    }
    const interrupts = news.priority > current.priority || (news.priority === current.priority && at - since >= minAirMs);
    if (interrupts) return this.air(news);
    this.waiting = [...this.waiting.filter((item) => item.news.text !== news.text), { news, at }].sort((a, b) => b.news.priority - a.news.priority || a.at - b.at).slice(0, waitingMax);
    // Lo de igual urgencia espera apenas a que se lea el anterior.
    if (news.priority === current.priority) this.hold(minAirMs - (at - since));
  }

  close(): void {
    window.clearTimeout(this.timer);
    this.waiting = [];
    this.onAir = null;
  }

  private air(news: News<T>): void {
    this.onAir = { news, since: this.now() };
    this.outlet.air(news);
    this.hold(news.lifeMs);
  }

  private hold(ms: number): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.next(), ms);
  }

  private next(): void {
    const at = this.now();
    this.waiting = this.waiting.filter((item) => at - item.at < staleMs);
    const next = this.waiting.shift();
    if (next) return this.air(next.news);
    this.onAir = null;
    this.outlet.clear();
  }
}

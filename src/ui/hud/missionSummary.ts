import { h } from '../dom';

export interface SummaryRow {
  label: string;
  value: number;
  /** Cómo se escribe el número mientras cuenta (el tiempo va como reloj). */
  format?: (value: number) => string;
  /** Fila destacada (el puntaje). */
  big?: boolean;
}

export interface SummaryPlay {
  list: HTMLElement;
  rows: SummaryRow[];
  stars: HTMLElement[];
  earned: number;
  still: boolean;
  onRow(): void;
  onStar(index: number, last: boolean): void;
  onDone(): void;
}

const rowMs = 520;
const countMs = 420;
const starMs = 420;

const ease = (t: number): number => 1 - (1 - t) ** 3;

/**
 * Resumen animado del final de una misión: cada fila entra y cuenta desde cero, después caen
 * las estrellas de a una. Devuelve una función que lo salta hasta el final (un toque).
 */
export function playSummary(play: SummaryPlay): () => void {
  const timers: number[] = [];
  let frame = 0;
  let done = false;
  const cells = play.rows.map((row) => {
    const value = h('dd', { text: (row.format ?? String)(0) });
    const item = h('div', { class: `endScreen__stat is-pending${row.big ? ' is-big' : ''}` }, [h('dt', { text: row.label }), value]);
    return { row, item, value };
  });
  play.list.replaceChildren(...cells.map((cell) => cell.item));
  play.stars.forEach((star) => star.classList.remove('is-earned', 'is-pop'));

  const settle = (): void => {
    if (done) return;
    done = true;
    timers.forEach((id) => window.clearTimeout(id));
    cancelAnimationFrame(frame);
    cells.forEach(({ row, item, value }) => {
      item.classList.remove('is-pending');
      value.textContent = (row.format ?? String)(row.value);
    });
    play.stars.forEach((star, i) => star.classList.toggle('is-earned', i < play.earned));
    play.onDone();
  };

  if (play.still) {
    settle();
    return settle;
  }

  const count = (index: number): void => {
    const { row, item, value } = cells[index];
    item.classList.remove('is-pending');
    play.onRow();
    const start = performance.now();
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / countMs);
      value.textContent = (row.format ?? String)(Math.round(row.value * ease(t)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  cells.forEach((_, i) => timers.push(window.setTimeout(() => count(i), 200 + i * rowMs)));
  const starsAt = 200 + cells.length * rowMs + 120;
  for (let i = 0; i < play.earned; i += 1) {
    timers.push(
      window.setTimeout(() => {
        play.stars[i].classList.add('is-earned', 'is-pop');
        play.onStar(i, i === play.earned - 1);
      }, starsAt + i * starMs),
    );
  }
  timers.push(window.setTimeout(settle, starsAt + Math.max(1, play.earned) * starMs + 200));
  return settle;
}

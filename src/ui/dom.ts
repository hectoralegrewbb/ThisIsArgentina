type Attrs = Record<string, string | number | boolean | undefined>;

/** Helper mínimo para armar DOM sin framework. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: Array<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === 'class') el.className = String(value);
    else if (key === 'text') el.textContent = String(value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  el.append(...children);
  return el;
}

/** Muestra u oculta sin tocar el DOM si ya estaba así: escribir lo mismo también cuesta un recálculo. */
export function setHidden(el: HTMLElement, hidden: boolean): void {
  if (el.hidden !== hidden) el.hidden = hidden;
}

/** Cambia un texto solo si es otro (lo que se refresca varias veces por segundo casi siempre es igual). */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Reinicia una animación CSS de clase aunque ya esté puesta (para "pops" repetidos). */
export function replayClass(el: HTMLElement, className: string): void {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

const numberRuns = new WeakMap<HTMLElement, number>();

/** Avance acotado a [0, 1]: el reloj del cuadro puede venir antes del inicio (o muy atrasado) y no debe pasarse de largo. */
export function easedProgress(now: number, start: number, durationMs: number): number {
  const t = Math.min(1, Math.max(0, (now - start) / durationMs));
  return 1 - (1 - t) ** 3;
}

/** Cuenta animada de un número; una cuenta nueva corta la anterior del mismo elemento. */
export function animateNumber(el: HTMLElement, from: number, to: number, durationMs = 450): void {
  const previous = numberRuns.get(el);
  if (previous !== undefined) cancelAnimationFrame(previous);
  const start = performance.now();
  const step = (now: number): void => {
    const eased = easedProgress(now, start, durationMs);
    el.textContent = Math.round(from + (to - from) * eased).toLocaleString('es-AR');
    if (eased < 1) numberRuns.set(el, requestAnimationFrame(step));
    else numberRuns.delete(el);
  };
  numberRuns.set(el, requestAnimationFrame(step));
}

/** Ripple en el punto tocado: feedback inmediato en cualquier botón. */
export function attachRipple(button: HTMLElement): void {
  button.addEventListener('pointerdown', (event) => {
    const rect = button.getBoundingClientRect();
    const ripple = h('span', { class: 'ripple', 'aria-hidden': 'true' });
    ripple.style.left = `${event.clientX - rect.left}px`;
    ripple.style.top = `${event.clientY - rect.top}px`;
    button.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  });
}

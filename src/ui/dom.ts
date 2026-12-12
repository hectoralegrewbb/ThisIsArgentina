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

/** Reinicia una animación CSS de clase aunque ya esté puesta (para "pops" repetidos). */
export function replayClass(el: HTMLElement, className: string): void {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

/** Cuenta animada de números: el oro "sube" en vez de saltar. */
export function animateNumber(el: HTMLElement, from: number, to: number, durationMs = 450): void {
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - (1 - t) ** 3;
    el.textContent = Math.round(from + (to - from) * eased).toLocaleString('es-AR');
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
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

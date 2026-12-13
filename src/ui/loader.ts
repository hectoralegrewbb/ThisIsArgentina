import { loaderDurationMs, loaderProgress } from './loaderCurve';

const loaderBlocks = 20;

/**
 * Pantalla de carga en DOM (aparece antes que el JS de Phaser). Tiempo mínimo fijo,
 * 70 % rápido / 30 % lento, y figuras que se alternan para que no sea monótona.
 */
export function runLoader(gameReady: Promise<void>): Promise<void> {
  const root = document.getElementById('loader');
  if (!root) return gameReady;
  const bar = root.querySelector<HTMLElement>('.loader__barFill');
  const percent = root.querySelector<HTMLElement>('.loader__percent');
  const figures = Array.from(root.querySelectorAll<HTMLElement>('.loader__figure'));
  const tips = Array.from(root.querySelectorAll<HTMLElement>('.loader__tip'));
  const start = performance.now();
  let ready = false;
  void gameReady.then(() => {
    ready = true;
  });

  return new Promise((resolve) => {
    let figureIndex = 0;
    const swap = window.setInterval(() => {
      figures[figureIndex]?.classList.remove('is-active');
      tips[figureIndex % tips.length]?.classList.remove('is-active');
      figureIndex = (figureIndex + 1) % figures.length;
      figures[figureIndex]?.classList.add('is-active');
      tips[figureIndex % tips.length]?.classList.add('is-active');
    }, 850);

    const tick = (now: number): void => {
      const elapsed = now - start;
      // si el juego todavía no está listo, la barra espera en 96 %
      const progress = ready ? loaderProgress(elapsed) : Math.min(0.96, loaderProgress(elapsed));
      // la barra avanza por bloques enteros, sin estirarse
      bar?.style.setProperty('--progress', String(Math.floor(progress * loaderBlocks) / loaderBlocks));
      if (percent) percent.textContent = `${Math.round(progress * 100)}%`;
      if (ready && elapsed >= loaderDurationMs) {
        window.clearInterval(swap);
        root.classList.add('is-done');
        root.addEventListener('transitionend', () => root.remove(), { once: true });
        window.setTimeout(() => root.remove(), 900);
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

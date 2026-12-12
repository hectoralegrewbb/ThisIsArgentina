import { getChapter, type StoryLine, type StoryTrigger } from '../../story/chapters';
import { h } from '../dom';
import type { HudComponent, HudContext } from './context';

const lineLifeMs = 5200;
const startDelayMs = 1400;

/**
 * Burbuja de diálogo del modo historia: los personajes comentan la partida en momentos
 * clave (arranque, primer punto, nivel, primera obra). Cada momento habla una sola vez.
 * Un toque la cierra. En partida rápida no aparece.
 */
export function createStoryBubble(ctx: HudContext): HudComponent {
  const icon = h('span', { class: 'storyBubble__icon', 'aria-hidden': 'true' });
  const speaker = h('strong', { class: 'storyBubble__speaker' });
  const text = h('p', { class: 'storyBubble__text' });
  const el = h('button', { class: 'storyBubble', type: 'button', 'aria-live': 'polite', 'aria-label': 'Cerrar diálogo', hidden: true }, [
    icon,
    h('span', { class: 'storyBubble__body' }, [speaker, text]),
  ]);

  const queue: StoryLine[] = [];
  const spoken = new Set<StoryTrigger>();
  let timer = 0;
  let startTimer = 0;

  const showNext = (): void => {
    window.clearTimeout(timer);
    const line = queue.shift();
    if (!line) {
      el.classList.remove('is-open');
      timer = window.setTimeout(() => (el.hidden = true), 260);
      return;
    }
    icon.textContent = line.icon;
    speaker.textContent = line.speaker;
    text.textContent = line.text;
    el.hidden = false;
    el.classList.remove('is-open');
    requestAnimationFrame(() => el.classList.add('is-open'));
    timer = window.setTimeout(showNext, lineLifeMs);
  };

  const say = (trigger: StoryTrigger): void => {
    const line = getChapter(ctx.store.getState().chapterId)?.mission?.beats[trigger];
    if (!line || spoken.has(trigger)) return;
    spoken.add(trigger);
    queue.push(line);
    if (el.hidden || !el.classList.contains('is-open')) showNext();
  };

  const reset = (): void => {
    spoken.clear();
    queue.length = 0;
    window.clearTimeout(timer);
    window.clearTimeout(startTimer);
    el.hidden = true;
    el.classList.remove('is-open');
    if (ctx.store.getState().chapterId) startTimer = window.setTimeout(() => say('start'), startDelayMs);
  };

  el.addEventListener('click', () => {
    ctx.actions.tapFeedback();
    showNext();
  });

  const unsubs = [
    ctx.events.on('rematch', reset),
    ctx.events.on('pointChanged', ({ team }) => team === 'player' && say('firstCapture')),
    ctx.events.on('levelUp', () => say('levelUp')),
    // Misiones: el guion habla en cada paso, en los refuerzos y en el cierre.
    ctx.events.on('storyLines', ({ lines }) => {
      queue.push(...lines);
      if (el.hidden || !el.classList.contains('is-open')) showNext();
    }),
    ctx.events.on('buildRequested', () => say('firstBuild')),
    ctx.events.on('matchEnded', () => {
      queue.length = 0;
      showNext();
    }),
  ];
  // El HUD se vuelve a montar al cambiar de facción, justo antes de que arranque la partida.
  if (ctx.store.getState().match.phase === 'playing') reset();

  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      window.clearTimeout(timer);
      window.clearTimeout(startTimer);
    },
  };
}

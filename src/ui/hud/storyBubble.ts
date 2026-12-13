import { getChapter, type StoryLine, type StoryTrigger } from '../../story/chapters';
import { holdMs, isShout, revealPlan, voiceFor, type Voice } from '../../story/voices';
import { h } from '../dom';
import { speakerPortrait } from '../speakerPortrait';
import type { HudComponent, HudContext } from './context';

const startDelayMs = 1400;

/**
 * Burbuja de diálogo: los personajes comentan la partida. El texto aparece letra por letra
 * (o palabra por palabra) con la voz de cada uno: ritmo, bip y gesto propios. Un toque completa
 * la línea; otro pasa a la siguiente. En celular va arriba, debajo del objetivo, chiquita,
 * para no tapar las peleas del centro.
 */
export function createStoryBubble(ctx: HudContext): HudComponent {
  const icon = h('span', { class: 'storyBubble__icon', 'aria-hidden': 'true' });
  const speaker = h('strong', { class: 'storyBubble__speaker' });
  const spoken = h('span', { class: 'storyBubble__sr' });
  const shown = h('span', { class: 'storyBubble__typed', 'aria-hidden': 'true' });
  const text = h('p', { class: 'storyBubble__text' }, [spoken, shown]);
  const more = h('span', { class: 'storyBubble__more', 'aria-hidden': 'true' });
  // Flechita de "hay más" en píxeles (5×3), no con el ▼ de la tipografía.
  more.innerHTML = '<svg viewBox="0 0 5 3" width="15" height="9" shape-rendering="crispEdges"><path d="M0 0h5v1h-1v1h-1v1h-1v-1h-1v-1h-1z" fill="currentColor"/></svg>';
  const el = h('button', { class: 'storyBubble', type: 'button', 'aria-live': 'polite', hidden: true }, [
    icon,
    h('span', { class: 'storyBubble__body' }, [speaker, text]),
    more,
  ]);

  const queue: StoryLine[] = [];
  const said = new Set<StoryTrigger>();
  let timer = 0;
  let startTimer = 0;
  let typing = false;
  let chars: Array<HTMLElement | null> = [];
  let finish = (): void => undefined;

  const still = (): boolean => ctx.store.getState().preferences.reducedMotion;

  /** En pantallas chicas la burbuja va justo debajo de la tarjeta del objetivo. */
  const placeBelowGoal = (): void => {
    const goal = document.querySelector<HTMLElement>('.hud .goal');
    const rect = goal && !goal.hidden ? goal.getBoundingClientRect() : null;
    const top = rect && rect.height > 0 ? rect.bottom + 6 : null;
    if (top === null) el.style.removeProperty('--bubbleTop');
    else el.style.setProperty('--bubbleTop', `${Math.round(top)}px`);
  };

  /**
   * Arma el texto en palabras y letras ocultas: así no salta el renglón mientras aparece.
   * Los espacios quedan como texto (para que corte bien la línea) y ocupan un lugar vacío.
   */
  const compose = (line: string, voice: Voice): Array<HTMLElement | null> => {
    shown.replaceChildren();
    const letters: Array<HTMLElement | null> = [];
    for (const part of line.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        shown.append(document.createTextNode(part));
        for (let i = 0; i < part.length; i += 1) letters.push(null);
        continue;
      }
      const word = h('span', { class: 'storyBubble__word' });
      if (voice.mood === 'loud' && isShout(part)) word.classList.add('is-shout');
      for (const char of part) {
        const span = h('span', { class: 'storyBubble__ch', text: char });
        word.append(span);
        // Una letra fuera del plano básico (emoji) ocupa dos lugares en el texto.
        for (let i = 0; i < char.length; i += 1) letters.push(i === 0 ? span : null);
      }
      shown.append(word);
    }
    return letters;
  };

  const holdThenNext = (line: string): void => {
    typing = false;
    el.classList.add('is-done');
    window.clearTimeout(timer);
    timer = window.setTimeout(showNext, holdMs(line));
  };

  const type = (line: string, voice: Voice): void => {
    const plan = revealPlan(line, voice);
    let step = 0;
    let lit = 0;
    typing = true;
    el.classList.remove('is-done');
    const lightUpTo = (count: number): void => {
      for (; lit < count && lit < chars.length; lit += 1) {
        const char = chars[lit];
        char?.classList.add('is-on');
        char?.parentElement?.classList.add('is-on');
      }
    };
    finish = () => {
      lightUpTo(chars.length);
      holdThenNext(line);
    };
    if (still()) {
      ctx.events.emit('voiceBlip', { pitch: voice.pitch });
      finish();
      return;
    }
    const tick = (): void => {
      const current = plan[step];
      if (!current) {
        finish();
        return;
      }
      lightUpTo(current.shown);
      if (current.blip) ctx.events.emit('voiceBlip', { pitch: voice.pitch });
      step += 1;
      timer = window.setTimeout(tick, current.waitMs);
    };
    tick();
  };

  function showNext(): void {
    window.clearTimeout(timer);
    typing = false;
    const line = queue.shift();
    if (!line) {
      el.classList.remove('is-open');
      timer = window.setTimeout(() => (el.hidden = true), 260);
      return;
    }
    const voice = voiceFor(line.speaker);
    icon.replaceChildren(speakerPortrait(line.icon));
    speaker.textContent = line.speaker;
    spoken.textContent = `${line.speaker}: ${line.text}`;
    el.dataset.mood = voice.mood;
    el.setAttribute('aria-label', `${line.speaker}: ${line.text}. Tocá para seguir.`);
    chars = compose(line.text, voice);
    placeBelowGoal();
    el.hidden = false;
    el.classList.remove('is-open', 'is-done');
    requestAnimationFrame(() => el.classList.add('is-open'));
    // Arranca a escribir cuando la burbuja ya entró.
    timer = window.setTimeout(() => type(line.text, voice), still() ? 0 : 180);
  }

  const enqueue = (lines: StoryLine[]): void => {
    queue.push(...lines);
    if (el.hidden || !el.classList.contains('is-open')) showNext();
  };

  const say = (trigger: StoryTrigger): void => {
    const line = getChapter(ctx.store.getState().chapterId)?.mission?.beats[trigger];
    if (!line || said.has(trigger)) return;
    said.add(trigger);
    enqueue([line]);
  };

  const reset = (): void => {
    said.clear();
    queue.length = 0;
    typing = false;
    window.clearTimeout(timer);
    window.clearTimeout(startTimer);
    el.hidden = true;
    el.classList.remove('is-open', 'is-done');
    if (ctx.store.getState().chapterId) startTimer = window.setTimeout(() => say('start'), startDelayMs);
  };

  el.addEventListener('click', () => {
    ctx.actions.tapFeedback();
    if (typing) finish();
    else showNext();
  });

  const unsubs = [
    ctx.events.on('rematch', reset),
    ctx.events.on('pointChanged', ({ team }) => team === 'player' && say('firstCapture')),
    ctx.events.on('levelUp', () => say('levelUp')),
    // Misiones: el guion habla en cada paso, en los refuerzos y en el cierre.
    ctx.events.on('storyLines', ({ lines }) => enqueue(lines)),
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

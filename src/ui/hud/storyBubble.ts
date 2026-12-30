import { getFaction } from '../../factions';
import { getChapter, type StoryLine, type StoryTrigger } from '../../story/chapters';
import { holdMs, voiceFor } from '../../story/voices';
import { h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { speakerFaction, speakerPortrait } from '../speakerPortrait';
import { coversCenter, placeBalloon, type Size, type Spot } from './balloonPlacement';
import type { HudComponent, HudContext } from './context';
import { cornerRight, freeLane, hudBlocks, visibleBoxes, type Box } from './hudBlocks';
import { TypedText } from './typedText';

const startDelayMs = 1400;
const popMs = 160;

/**
 * Lo que dicen los personajes, en un globo de historieta que sale de su cabeza y los sigue por la
 * plaza. Si quien habla no está a la vista, asoma con su retrato en la esquina de abajo. El texto
 * se escribe con la voz de cada uno (ritmo, bip y gesto): un toque lo completa, otro pasa.
 *
 * El lugar se elige al empezar cada línea. Mientras dura solo puede pasar de la cabeza a la
 * esquina (si el personaje se va o lo tapan), nunca al revés: así no va y viene mientras se lee.
 */
export function createStoryBubble(ctx: HudContext): HudComponent {
  const portrait = h('span', { class: 'storyBubble__portrait', 'aria-hidden': 'true' });
  const speaker = h('strong', { class: 'storyBubble__speaker' });
  const spoken = h('span', { class: 'srOnly' });
  const shown = h('span', { class: 'typed', 'aria-hidden': 'true' });
  const balloon = h('span', { class: 'storyBubble__balloon' }, [
    speaker,
    h('span', { class: 'storyBubble__text' }, [spoken, shown]),
    h('span', { class: 'storyBubble__more', 'aria-hidden': 'true' }, [pixelIcon('next')]),
    h('span', { class: 'storyBubble__tail', 'aria-hidden': 'true' }),
  ]);
  const el = h('button', { class: 'storyBubble', type: 'button', 'aria-live': 'polite', hidden: true }, [portrait, balloon]);
  const typed = new TypedText(shown);

  const queue: StoryLine[] = [];
  const said = new Set<StoryTrigger>();
  let line: StoryLine | null = null;
  let timer = 0;
  let startTimer = 0;
  let size: Size = { width: 0, height: 0 };
  let blocks: Box[] = [];

  const still = (): boolean => ctx.store.getState().preferences.reducedMotion;
  const viewport = (): Size => ({ width: window.innerWidth, height: window.innerHeight });

  const spotOverSpeaker = (): Spot | null => {
    const head = line && ctx.probe?.speakerAt(line.icon);
    return head ? placeBalloon(head, size, blocks, viewport()) : null;
  };

  const anchorAt = (spot: Spot): void => {
    el.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
    el.style.setProperty('--tail', `${spot.tail}px`);
  };

  /** Al costado, con el retrato: abajo a la izquierda, sobre la botonera; acostado, entre los pulgares. */
  const dock = (): void => {
    el.dataset.place = 'docked';
    el.style.transform = '';
    if (document.body.dataset.layout === 'wide') el.style.setProperty('--bubbleLeft', `${Math.round(cornerRight(blocks, viewport())) + 10}px`);
    else el.style.removeProperty('--bubbleLeft');
    const rect = el.getBoundingClientRect();
    const { bottom } = freeLane(blocks, rect, window.innerHeight);
    el.style.setProperty('--bubbleBottom', `${Math.round(window.innerHeight - bottom)}px`);
  };

  const place = (): void => {
    blocks = visibleBoxes(hudBlocks);
    el.dataset.place = 'anchored';
    el.style.transform = '';
    size = { width: el.offsetWidth, height: el.offsetHeight };
    const spot = spotOverSpeaker();
    if (spot && !coversCenter(spot, size, viewport())) anchorAt(spot);
    else dock();
  };

  const close = (): void => {
    line = null;
    typed.stop();
    el.hidden = true;
    el.classList.remove('is-done', 'is-entering');
  };

  const showNext = (): void => {
    window.clearTimeout(timer);
    const next = queue.shift();
    if (!next) return close();
    line = next;
    const voice = voiceFor(next.speaker);
    portrait.replaceChildren(speakerPortrait(next.icon));
    speaker.textContent = next.speaker;
    spoken.textContent = `${next.speaker}: ${next.text}`;
    el.style.setProperty('--speaker', getFaction(speakerFaction(next.icon)).palette.primary);
    el.dataset.mood = voice.mood;
    el.setAttribute('aria-label', `${next.speaker}: ${next.text}. Tocá para seguir.`);
    typed.compose(next.text, voice);
    el.classList.remove('is-done');
    el.hidden = false;
    place();
    replayClass(el, 'is-entering');
    // Arranca a escribir cuando el globo ya se abrió.
    timer = window.setTimeout(
      () =>
        typed.write(next.text, voice, still(), {
          blip: () => ctx.events.emit('voiceBlip', { pitch: voice.pitch }),
          done: () => {
            el.classList.add('is-done');
            window.clearTimeout(timer);
            timer = window.setTimeout(showNext, holdMs(next.text));
          },
        }),
      still() ? 0 : popMs,
    );
  };

  const enqueue = (lines: StoryLine[]): void => {
    queue.push(...lines);
    if (!line) showNext();
  };

  const say = (trigger: StoryTrigger): void => {
    const beat = getChapter(ctx.store.getState().chapterId)?.mission?.beats[trigger];
    if (!beat || said.has(trigger)) return;
    said.add(trigger);
    enqueue([beat]);
  };

  const reset = (): void => {
    said.clear();
    queue.length = 0;
    window.clearTimeout(timer);
    window.clearTimeout(startTimer);
    close();
    if (ctx.store.getState().chapterId) startTimer = window.setTimeout(() => say('start'), startDelayMs);
  };

  el.addEventListener('click', () => {
    ctx.actions.tapFeedback();
    if (typed.typing) typed.finish();
    else showNext();
  });

  const replace = (): void => {
    if (line) place();
  };
  window.addEventListener('resize', replace);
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
    // Aparece o se va la botonera de órdenes: el globo del costado se corre con ella.
    ctx.store.select(
      (s) => `${s.selection.length > 0}${s.trayOpen}${Boolean(s.placing)}`,
      () => requestAnimationFrame(() => {
        if (!line) return;
        blocks = visibleBoxes(hudBlocks);
        if (el.dataset.place === 'docked') dock();
      }),
    ),
  ];
  // El HUD se vuelve a montar al cambiar de facción, justo antes de que arranque la partida.
  if (ctx.store.getState().match.phase === 'playing') reset();

  return {
    el,
    /** Va con el personaje, cuadro a cuadro. */
    update: () => {
      if (!line || el.dataset.place !== 'anchored') return;
      const spot = spotOverSpeaker();
      if (spot) anchorAt(spot);
      else dock();
    },
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      window.removeEventListener('resize', replace);
      window.clearTimeout(timer);
      window.clearTimeout(startTimer);
      typed.stop();
    },
  };
}

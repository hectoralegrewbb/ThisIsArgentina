import { isShout, revealPlan, type Voice } from '../../story/voices';
import { h } from '../dom';

export interface TypedTextHooks {
  /** Suena el "bip" de una letra o palabra. */
  blip(): void;
  /** La línea quedó escrita entera. */
  done(): void;
}

/**
 * Texto que se escribe solo: letra por letra o palabra por palabra, según la voz. Las letras están
 * todas desde el arranque, ocultas: así el globo ya nace de su tamaño y no salta el renglón.
 */
export class TypedText {
  private letters: Array<HTMLElement | null> = [];
  private lit = 0;
  private timer = 0;
  private hooks: TypedTextHooks | null = null;

  constructor(private readonly host: HTMLElement) {}

  get typing(): boolean {
    return this.hooks !== null;
  }

  /** Arma la línea en palabras y letras ocultas (los espacios quedan como texto para cortar bien). */
  compose(line: string, voice: Voice): void {
    this.stop();
    this.host.replaceChildren();
    this.letters = [];
    this.lit = 0;
    for (const part of line.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        this.host.append(document.createTextNode(part));
        for (let i = 0; i < part.length; i += 1) this.letters.push(null);
        continue;
      }
      const word = h('span', { class: 'typed__word' });
      if (voice.mood === 'loud' && isShout(part)) word.classList.add('is-shout');
      for (const char of part) {
        const letter = h('span', { class: 'typed__letter', text: char });
        word.append(letter);
        // Una letra fuera del plano básico ocupa dos lugares en el texto.
        for (let i = 0; i < char.length; i += 1) this.letters.push(i === 0 ? letter : null);
      }
      this.host.append(word);
    }
  }

  /** Empieza a escribir; con `still` aparece todo junto. */
  write(line: string, voice: Voice, still: boolean, hooks: TypedTextHooks): void {
    this.hooks = hooks;
    if (still) {
      hooks.blip();
      this.finish();
      return;
    }
    const plan = revealPlan(line, voice);
    let step = 0;
    const tick = (): void => {
      const current = plan[step];
      if (!current) return this.finish();
      this.lightUpTo(current.shown);
      if (current.blip) hooks.blip();
      step += 1;
      this.timer = window.setTimeout(tick, current.waitMs);
    };
    tick();
  }

  /** Muestra lo que falta de una. */
  finish(): void {
    const hooks = this.hooks;
    this.stop();
    this.lightUpTo(this.letters.length);
    hooks?.done();
  }

  stop(): void {
    window.clearTimeout(this.timer);
    this.hooks = null;
  }

  private lightUpTo(count: number): void {
    for (; this.lit < count && this.lit < this.letters.length; this.lit += 1) {
      const letter = this.letters[this.lit];
      letter?.classList.add('is-on');
      letter?.parentElement?.classList.add('is-on');
    }
  }
}

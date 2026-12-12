import type { GameActions } from '../../core/actions';
import { attachRipple, h } from '../dom';
import type { SetupDraft } from './setupDraft';

/** Lo que comparten los pasos del inicio: la elección en curso y cómo cambiarla. */
export interface StepContext {
  actions: GameActions;
  draft(): SetupDraft;
  /** Cambia la elección, la deja consistente, vibra y redibuja. */
  update(patch: Partial<SetupDraft>): void;
  bonusOpen(): boolean;
}

export interface PickerStep {
  el: HTMLElement;
  /** Título grande del paso. */
  title: string;
  render(): void;
  /** Flechas izquierda y derecha: cambia la opción del paso. */
  cycle?(step: 1 | -1): void;
}

/** Botón de opción (role radio) con ripple. */
export function choice(className: string, label: string, onPick: () => void, extra: Record<string, string> = {}): HTMLButtonElement {
  const button = h('button', { class: className, type: 'button', role: 'radio', ...extra }, [label]);
  attachRipple(button);
  button.addEventListener('click', onPick);
  return button;
}

export const cycleIn = <T>(list: readonly T[], current: T, step: 1 | -1): T => list[(list.indexOf(current) + step + list.length) % list.length];

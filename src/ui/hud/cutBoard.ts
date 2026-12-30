import { allCuts, cutLabels, type CutSnapshot } from '../../story/cutLedger';
import { h, replayClass, setHidden, setText } from '../dom';
import { storyIcon } from '../pixel/storyIcons';

/** Lo que dice la línea de abajo del cartel. */
export function cutStatus(cuts: CutSnapshot): string {
  if (cuts.next !== null) return `Próximo recorte en ${cuts.next} s`;
  return cuts.cuts.length ? 'Recuperá ministerios' : 'Sin recortes';
}

/**
 * Recortes (capítulo 6): una ficha por cosa que te pueden sacar (boleto, presupuesto, salita).
 * La cortada se tacha en rojo con un temblor; la que vuelve brilla. Debajo, cuánto falta para
 * el próximo tajo.
 */
export function createCutBoard(): { el: HTMLElement; render(cuts: CutSnapshot | null): void } {
  const chips = new Map(
    allCuts.map((kind) => [
      kind,
      h('span', { class: 'cuts__chip', 'data-kind': kind }, [h('span', { class: 'cuts__icon', 'aria-hidden': 'true' }, [storyIcon(cutLabels[kind].icon)]), h('span', { class: 'cuts__name', text: cutLabels[kind].name })]),
    ]),
  );
  const status = h('span', { class: 'cuts__status', text: '' });
  const el = h('span', { class: 'goal__cuts cuts', hidden: true }, [h('span', { class: 'cuts__row' }, [h('span', { class: 'cuts__label' }, [storyIcon('saw'), 'Recortes']), status]), h('span', { class: 'cuts__chips' }, [...chips.values()])]);
  let shown = '';

  const render = (cuts: CutSnapshot | null): void => {
    setHidden(el, !cuts);
    if (!cuts) {
      shown = '';
      return;
    }
    const key = cuts.cuts.join(',');
    chips.forEach((chip, kind) => {
      const isCut = cuts.cuts.includes(kind);
      const was = chip.classList.contains('is-cut');
      if (key !== shown && isCut !== was) replayClass(chip, isCut ? 'is-slashed' : 'is-back');
      chip.classList.toggle('is-cut', isCut);
    });
    shown = key;
    setText(status, cutStatus(cuts));
    el.setAttribute('aria-label', `Recortes: ${cuts.cuts.map((kind) => cutLabels[kind].name).join(', ') || 'ninguno'}. ${cutStatus(cuts)}`);
  };
  return { el, render };
}

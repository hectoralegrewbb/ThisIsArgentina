import { isFoeOfPlayer } from '../../world/teamTint';
import type { Team } from '../../core/teams';
import type { SelectedUnit } from '../../core/gameState';
import type { FactionDef } from '../../factions/types';
import { roleLabels, type UnitDef } from '../../units/types';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { unitPortrait } from '../portraits';
import { findUnitDef, type HudComponent, type HudContext } from './context';
import { buildingSheet } from './buildingSheet';
import { quickStats, sheetDetails } from './unitSheet';

const maxTiles = 12;
const hpSegments = 10;

/**
 * Panel de selección: tu facción si no hay nada, la ficha de una unidad,
 * o la grilla de retratos de un grupo (tocar uno lo deja solo a él).
 */
export function createSelectionPanel(ctx: HudContext): HudComponent {
  const body = h('div', { class: 'unitPanel__body' });
  const el = h('section', { class: 'hud__unit unitPanel', 'aria-live': 'polite', 'aria-label': 'Selección' }, [body]);
  let renderedKey: string | null = null;
  let refreshers: Array<(selection: SelectedUnit[]) => void> = [];

  const hpBar = (ratio: number): HTMLElement => {
    const bar = h('div', { class: 'hpBar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 });
    for (let i = 0; i < hpSegments; i += 1) bar.append(h('span', { class: 'hpBar__segment' }));
    setHp(bar, ratio);
    return bar;
  };

  const setHp = (bar: HTMLElement, ratio: number): void => {
    const filled = Math.max(ratio > 0 ? 1 : 0, Math.round(ratio * hpSegments));
    bar.dataset.level = ratio > 0.5 ? 'high' : ratio > 0.25 ? 'mid' : 'low';
    bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    [...bar.children].forEach((segment, i) => segment.classList.toggle('is-on', i < filled));
  };

  const deselectButton = (): HTMLButtonElement => {
    const button = h('button', { class: 'unitPanel__close', type: 'button', 'aria-label': 'Soltar selección (Esc)' }, [pixelIcon('close')]);
    attachRipple(button);
    button.addEventListener('click', () => ctx.actions.deselect());
    return button;
  };

  const renderFaction = (): void => {
    const touch = document.body.dataset.input === 'touch';
    const hint = touch
      ? 'Tocá una tropa para elegirla. Mantené y arrastrá para elegir varias.'
      : 'Arrastrá para elegir tropas. Clic derecho para moverlas o atacar.';
    body.replaceChildren(
      h('div', { class: 'avatar avatar--faction', 'aria-hidden': 'true' }, [pixelIcon('star')]),
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: 'Tu facción' }),
        h('h2', { class: 'unitPanel__title', text: ctx.faction.name }),
        h('p', { class: 'unitPanel__hint', text: hint }),
      ]),
    );
    refreshers = [];
  };

  const sheetButton = (sheet: HTMLElement): HTMLButtonElement => {
    const button = h('button', { class: 'unitPanel__more', type: 'button', 'aria-expanded': 'false', 'aria-controls': sheet.id }, [
      pixelIcon('info'),
      h('span', { text: 'Ficha' }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => {
      const open = el.dataset.sheet !== 'open';
      el.dataset.sheet = open ? 'open' : 'closed';
      button.setAttribute('aria-expanded', String(open));
      sheet.hidden = !open;
      ctx.actions.tapFeedback();
    });
    return button;
  };

  /** Un edificio: vida, para qué sirve, lo que aporta y qué se puede hacer con él. */
  const renderBuilding = (unit: SelectedUnit, def: UnitDef, faction: FactionDef): void => {
    const bar = hpBar(unit.hpRatio);
    const status = h('p', { class: 'unitPanel__status', text: unit.status });
    const sheet = buildingSheet(ctx, def, faction, unit);
    const hp = h('span', { class: 'buildingSheet__hp' });
    body.replaceChildren(
      sheet.avatar,
      h('div', { class: 'unitPanel__info buildingSheet' }, [
        h('p', { class: 'unitPanel__eyebrow', text: `${faction.name} · Edificio${sideTag(unit.team)}` }),
        h('h2', { class: 'unitPanel__title', text: def.name }),
        bar,
        h('div', { class: 'unitPanel__row' }, [status, hp]),
        ...sheet.info,
      ]),
      deselectButton(),
    );
    const builtAtRender = unit.built !== false;
    refreshers = [
      (selection) => {
        const current = selection[0];
        setHp(bar, current.hpRatio);
        hp.textContent = `${Math.max(current.hpRatio > 0 ? 1 : 0, Math.round(def.hp * current.hpRatio))}/${def.hp}`;
        status.textContent = current.status;
        // Se terminó la obra: la ficha cambia de consejo (y la base suma sus botones).
        if ((current.built !== false) !== builtAtRender) renderBuilding(current, def, faction);
      },
    ];
    refreshers[0]([unit]);
  };

  const renderSingle = (unit: SelectedUnit): void => {
    const found = findUnitDef(unit.defId);
    if (!found) return renderFaction();
    const { unit: def, faction, kind, art, hero } = found;
    if (def.role === 'structure') return renderBuilding(unit, def, faction);
    const bar = hpBar(unit.hpRatio);
    const quick = quickStats(def);
    const status = h('p', { class: 'unitPanel__status', text: unit.status });
    const sheet = sheetDetails(def);
    sheet.hidden = true;
    el.dataset.sheet = 'closed';
    const avatar = h('div', { class: 'avatar avatar--portrait', 'aria-hidden': 'true' }, [unitPortrait(faction.id, kind, art, hero)]);
    avatar.style.setProperty('--avatarColor', faction.palette.primary);
    body.replaceChildren(
      avatar,
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: `${faction.name} · ${roleLabels[def.role]}${sideTag(unit.team)}` }),
        h('h2', { class: 'unitPanel__title', text: def.name }),
        bar,
        quick.el,
        h('div', { class: 'unitPanel__row' }, [status, sheetButton(sheet)]),
        sheet,
      ]),
      deselectButton(),
    );
    refreshers = [
      (selection) => {
        const current = selection[0];
        setHp(bar, current.hpRatio);
        quick.hp.textContent = `${Math.max(current.hpRatio > 0 ? 1 : 0, Math.round(def.hp * current.hpRatio))}/${def.hp}`;
        status.textContent = current.status;
      },
    ];
    refreshers[0]([unit]);
  };

  const renderGroup = (selection: SelectedUnit[]): void => {
    const own = selection.filter((unit) => unit.team === 'player').length;
    const tiles = h('div', { class: 'squad', role: 'list' });
    const tileBars: HTMLElement[] = [];
    selection.slice(0, maxTiles).forEach((unit) => {
      const found = findUnitDef(unit.defId);
      if (!found) return;
      const bar = hpBar(unit.hpRatio);
      tileBars.push(bar);
      const tile = h('button', { class: 'squad__tile', type: 'button', role: 'listitem', 'aria-label': `${found.unit.name}: dejar solo esta` }, [
        unitPortrait(found.faction.id, found.kind, found.art, found.hero),
        bar,
      ]);
      attachRipple(tile);
      tile.addEventListener('click', () => ctx.actions.focusUnits([unit.id]));
      tiles.append(tile);
    });
    if (selection.length > maxTiles) tiles.append(h('span', { class: 'squad__more', text: `+${selection.length - maxTiles}` }));
    const status = h('p', { class: 'unitPanel__status', text: '' });
    body.replaceChildren(
      h('div', { class: 'unitPanel__info unitPanel__info--group' }, [
        h('p', { class: 'unitPanel__eyebrow', text: own ? 'Tus tropas' : 'Selección' }),
        h('h2', { class: 'unitPanel__title', text: `${selection.length} ${selection.length === 1 ? 'unidad' : 'unidades'}` }),
        status,
        tiles,
      ]),
      deselectButton(),
    );
    refreshers = [
      (current) => {
        current.slice(0, maxTiles).forEach((unit, i) => tileBars[i] && setHp(tileBars[i], unit.hpRatio));
        const fighting = current.filter((unit) => unit.status === 'Combatiendo').length;
        status.textContent = fighting ? `${fighting} combatiendo` : (current[0]?.status ?? '');
      },
    ];
    refreshers[0](selection);
  };

  const render = (selection: SelectedUnit[]): void => {
    const key = selection.map((unit) => unit.id).join(',');
    if (key === renderedKey) {
      refreshers.forEach((refresh) => refresh(selection));
      return;
    }
    renderedKey = key;
    if (!selection.length) renderFaction();
    else if (selection.length === 1) renderSingle(selection[0]);
    else renderGroup(selection);
    if (selection.length !== 1) delete el.dataset.sheet;
    el.dataset.mode = !selection.length ? 'faction' : selection.length === 1 ? 'single' : 'group';
    replayClass(el, 'is-swapped');
  };

  const unsub = ctx.store.select((s) => s.selection, render);
  render(ctx.store.getState().selection);
  return { el, destroy: unsub };
}

/** Marca de bando en la ficha: nada si es tuyo. */
const sideTag = (team: Team): string => (team === 'player' ? '' : isFoeOfPlayer(team) ? ' · Rival' : ' · Aliado');

import type { SelectedUnit } from '../../core/gameState';
import type { Team } from '../../core/teams';
import { roleLabels, type UnitDef } from '../../units/types';
import { isFoeOfPlayer } from '../../world/teamTint';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { buildingSprite, troopSprite } from '../sprites';
import { buildingFicha } from './buildingSheet';
import { findUnitDef, type HudComponent, type HudContext } from './context';
import { createHpBar } from './hpBar';
import { isFighting, squadStatus, stackHealth, stackSelection } from './squadStacks';
import { quickStats, unitFicha } from './unitSheet';

type Found = NonNullable<ReturnType<typeof findUnitDef>>;

/**
 * La vereda: lo que elegiste, parado sobre un pedazo de la plaza con los mismos dibujos del mapa.
 * Un grupo se junta por tipo con su cantidad (tocar un tipo deja solo a esos; tocarlo de nuevo, a
 * uno), una tropa muestra sus números y un edificio abre su ficha. Sin nada elegido, en el celular
 * no ocupa lugar.
 */
export function createSelectionPanel(ctx: HudContext): HudComponent {
  const body = h('div', { class: 'unitPanel__body' });
  /** La ficha de papel flota sobre la vereda: no empuja nada. */
  const fichaSlot = h('div', { class: 'unitPanel__ficha' });
  const el = h('section', { class: 'hud__unit unitPanel', 'aria-live': 'polite', 'aria-label': 'Selección' }, [fichaSlot, body]);
  let renderedKey: string | null = null;
  let refresh: ((selection: SelectedUnit[]) => void) | null = null;
  /** Abre o cierra la ficha de la tropa que se está mostrando. */
  let showSheet: ((open: boolean) => void) | null = null;

  const spriteOf = ({ unit, faction, kind, art, hero }: Found): Element =>
    kind === 'structure' ? (buildingSprite(faction.id, unit.id) ?? pixelIcon('build')) : troopSprite(faction.id, kind, art, hero);

  const deselectButton = (): HTMLButtonElement => {
    const button = h('button', { class: 'unitPanel__close plate', type: 'button', 'aria-label': 'Soltar selección (Esc)' }, [pixelIcon('close')]);
    attachRipple(button);
    button.addEventListener('click', () => ctx.actions.deselect());
    return button;
  };

  const renderFaction = (): void => {
    fichaSlot.replaceChildren();
    body.replaceChildren(
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: 'Tu facción' }),
        h('h2', { class: 'unitPanel__title', text: ctx.faction.name }),
        h('p', { class: 'unitPanel__hint', text: 'Arrastrá para elegir tropas. Clic derecho para moverlas o atacar.' }),
      ]),
    );
    refresh = null;
  };

  /** Botón que abre y cierra la ficha de papel. */
  const fichaButton = (ficha: HTMLElement): HTMLButtonElement => {
    const button = h('button', { class: 'unitPanel__more plate', type: 'button', 'aria-expanded': 'false', 'aria-controls': ficha.id, 'aria-label': 'Ficha' }, [pixelIcon('info'), h('span', { class: 'unitPanel__moreText', text: 'Ficha' })]);
    attachRipple(button);
    button.addEventListener('click', () => ctx.actions.toggleSheet());
    showSheet = (open) => {
      ficha.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) replayClass(ficha, 'is-entering');
    };
    return button;
  };

  const hpText = (def: UnitDef, ratio: number): string => `${Math.max(ratio > 0 ? 1 : 0, Math.round(def.hp * ratio))}/${def.hp}`;

  /** Un edificio: en la vereda su dibujo y su vida; arriba, la ficha con para qué sirve. */
  const renderBuilding = (unit: SelectedUnit, found: Found): void => {
    const { unit: def, faction } = found;
    const bar = createHpBar(unit.hpRatio);
    const status = h('p', { class: 'unitPanel__status', text: unit.status });
    const hp = h('span', { class: 'unitPanel__hp' });
    fichaSlot.replaceChildren(buildingFicha(ctx, def, faction, unit));
    body.replaceChildren(
      h('div', { class: 'unitPanel__portrait unitPanel__portrait--building', 'aria-hidden': 'true' }, [spriteOf(found)]),
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: eyebrow('Edificio', faction.name, unit.team) }),
        h('h2', { class: 'unitPanel__title', text: def.name }),
        bar.el,
        h('div', { class: 'unitPanel__row' }, [status, hp]),
      ]),
      deselectButton(),
    );
    const builtAtRender = unit.built !== false;
    refresh = ([current]) => {
      bar.set(current.hpRatio);
      hp.textContent = hpText(def, current.hpRatio);
      status.textContent = current.status;
      // Se terminó la obra: la ficha cambia de consejo (y la base suma sus botones).
      if ((current.built !== false) !== builtAtRender) renderBuilding(current, found);
    };
    refresh([unit]);
  };

  const renderTroop = (unit: SelectedUnit, found: Found): void => {
    const { unit: def, faction } = found;
    const bar = createHpBar(unit.hpRatio);
    const quick = quickStats(def);
    const status = h('p', { class: 'unitPanel__status', text: unit.status });
    const ficha = unitFicha(def, faction, spriteOf(found));
    ficha.hidden = true;
    fichaSlot.replaceChildren(ficha);
    body.replaceChildren(
      h('div', { class: 'unitPanel__portrait', 'aria-hidden': 'true' }, [spriteOf(found)]),
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: eyebrow(roleLabels[def.role], faction.name, unit.team) }),
        h('h2', { class: 'unitPanel__title', text: def.name }),
        bar.el,
        quick.el,
        status,
      ]),
      fichaButton(ficha),
      deselectButton(),
    );
    refresh = ([current]) => {
      bar.set(current.hpRatio);
      quick.hp.textContent = hpText(def, current.hpRatio);
      status.textContent = current.status;
    };
    refresh([unit]);
  };

  const renderGroup = (selection: SelectedUnit[]): void => {
    fichaSlot.replaceChildren();
    const own = selection.some((unit) => unit.team === 'player');
    const tiles = stackSelection(selection).flatMap((stack) => {
      const found = findUnitDef(stack.defId);
      if (!found) return [];
      const bar = createHpBar(stackHealth(stack));
      const count = h('span', { class: 'squad__count', text: `×${stack.units.length}` });
      count.hidden = stack.units.length === 1;
      const tile = h('button', { class: 'squad__tile', type: 'button', role: 'listitem', 'data-def': stack.defId, 'aria-label': `${stack.units.length} ${found.unit.name}: dejar solo ${stack.units.length === 1 ? 'esta' : 'estas'}` }, [
        h('span', { class: 'squad__sprite', 'aria-hidden': 'true' }, [spriteOf(found)]),
        count,
        bar.el,
      ]);
      attachRipple(tile);
      // Primero deja solo ese tipo; si ya es lo único elegido, elige a uno (y muestra su ficha).
      tile.addEventListener('click', () => ctx.actions.focusUnits(stack.units.length === selection.length ? [stack.units[0].id] : stack.units.map((unit) => unit.id)));
      return [{ defId: stack.defId, tile, bar }];
    });
    const status = h('p', { class: 'unitPanel__status', text: '' });
    body.replaceChildren(
      h('div', { class: 'unitPanel__info unitPanel__info--group' }, [
        h('p', { class: 'unitPanel__eyebrow', text: own ? 'Tus tropas' : 'Selección' }),
        h('h2', { class: 'unitPanel__title', text: `${selection.length} ${selection.length === 1 ? 'unidad' : 'unidades'}` }),
        status,
      ]),
      h('div', { class: 'squad', role: 'list' }, tiles.map(({ tile }) => tile)),
      deselectButton(),
    );
    refresh = (current) => {
      const stacks = new Map(stackSelection(current).map((stack) => [stack.defId, stack]));
      tiles.forEach(({ defId, tile, bar }) => {
        const stack = stacks.get(defId);
        if (!stack) return;
        bar.set(stackHealth(stack));
        tile.classList.toggle('is-fighting', isFighting(stack));
      });
      status.textContent = squadStatus(current);
    };
    refresh(selection);
  };

  const render = (selection: SelectedUnit[]): void => {
    const key = selection.map((unit) => unit.id).join(',');
    if (key === renderedKey) {
      refresh?.(selection);
      return;
    }
    renderedKey = key;
    showSheet = null;
    const found = selection.length === 1 ? findUnitDef(selection[0].defId) : null;
    const mode = selection.length > 1 ? 'group' : !found ? 'faction' : found.unit.role === 'structure' ? 'building' : 'single';
    if (mode === 'group') renderGroup(selection);
    else if (!found) renderFaction();
    else if (mode === 'building') renderBuilding(selection[0], found);
    else renderTroop(selection[0], found);
    el.dataset.mode = mode;
    document.body.dataset.selected = mode;
    replayClass(el, 'is-swapped');
  };

  const unsubs = [ctx.store.select((s) => s.selection, render), ctx.store.select((s) => s.sheetOpen, (open) => showSheet?.(open))];
  render(ctx.store.getState().selection);
  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      delete document.body.dataset.selected;
    },
  };
}

/** La línea de arriba del nombre: de lo tuyo dice qué es; de lo ajeno, de quién. */
const eyebrow = (kind: string, faction: string, team: Team): string => (team === 'player' ? kind : `${isFoeOfPlayer(team) ? 'Rival' : 'Aliado'} · ${faction}`);


import type { SelectedUnit } from '../../core/gameState';
import type { FactionDef } from '../../factions/types';
import { buildingInfo, effectOf, type BuildingAction } from '../../units/buildingInfo';
import type { UnitDef } from '../../units/types';
import { isFoeOfPlayer } from '../../world/teamTint';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudContext } from './context';

const actionLooks: Record<BuildingAction, { icon: PixelIcon; label: string }> = {
  produce: { icon: 'produce', label: 'Producir' },
  shop: { icon: 'star', label: 'Mejoras' },
};

/**
 * Ficha de un edificio: para qué sirve, lo que aporta mientras está en pie y qué se puede hacer
 * con él (en tu base, producir y comprar mejoras con un toque). Mismo papel que la de una tropa.
 */
export function buildingFicha(ctx: HudContext, def: UnitDef, faction: FactionDef, unit: SelectedUnit): HTMLElement {
  const info = buildingInfo(def, effectOf(faction, def.id), { team: unit.team, ally: unit.team !== 'player' && !isFoeOfPlayer(unit.team), built: unit.built !== false, hpRatio: unit.hpRatio });
  const buttons = info.actions.map((action) => {
    const look = actionLooks[action];
    const button = h('button', { class: `buildingSheet__action buildingSheet__action--${action} plate`, type: 'button' }, [pixelIcon(look.icon), h('span', { text: look.label })]);
    attachRipple(button);
    button.addEventListener('click', () => {
      replayClass(button, 'is-pressed');
      if (action === 'produce') ctx.actions.toggleTray(true);
      else ctx.actions.toggleShop(true);
    });
    return button;
  });
  return h('article', { class: 'ficha buildingSheet', 'aria-label': `Ficha de ${def.name}` }, [
    h('header', { class: 'ficha__head' }, [h('span', { class: 'ficha__form', text: 'Ficha de obra' }), h('span', { class: 'ficha__stamp', 'aria-hidden': 'true', text: faction.name })]),
    h('div', { class: 'ficha__lines' }, [
      h('p', { class: 'buildingSheet__purpose', text: info.purpose }),
      ...(info.perks.length
        ? [h('ul', { class: 'buildingSheet__perks', 'aria-label': 'Lo que aporta' }, info.perks.map((perk) => h('li', { class: 'buildingSheet__perk' }, [pixelIcon('check'), h('span', { text: perk })])))]
        : []),
      ...(info.tip ? [h('p', { class: 'buildingSheet__tip', text: info.tip })] : []),
      ...(buttons.length ? [h('div', { class: 'buildingSheet__actions' }, buttons)] : []),
    ]),
  ]);
}

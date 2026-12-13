import { isFoeOfPlayer } from '../../world/teamTint';
import type { SelectedUnit } from '../../core/gameState';
import type { FactionDef } from '../../factions/types';
import { buildingInfo, effectOf, isCommandCenter, type BuildingAction } from '../../units/buildingInfo';
import type { UnitDef } from '../../units/types';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { unitPortrait } from '../portraits';
import type { HudContext } from './context';

const actionLooks: Record<BuildingAction, { icon: PixelIcon; label: string }> = {
  produce: { icon: 'produce', label: 'Producir' },
  shop: { icon: 'star', label: 'Mejoras' },
};

/**
 * Ficha de un edificio elegido: para qué sirve, lo que aporta mientras está en pie
 * y qué se puede hacer con él (en tu base, producir y comprar mejoras con un toque).
 */
export function buildingSheet(ctx: HudContext, def: UnitDef, faction: FactionDef, unit: SelectedUnit): { avatar: HTMLElement; info: HTMLElement[] } {
  const info = buildingInfo(def, effectOf(faction, def.id), { team: unit.team, ally: unit.team !== 'player' && !isFoeOfPlayer(unit.team), built: unit.built !== false, hpRatio: unit.hpRatio });
  const avatar = h('div', { class: 'avatar avatar--portrait avatar--building', 'aria-hidden': 'true' }, [
    isCommandCenter(def.id) ? unitPortrait(faction.id, 'structure') : pixelIcon('build'),
  ]);
  avatar.style.setProperty('--avatarColor', faction.palette.primary);

  const perks = info.perks.length
    ? h('ul', { class: 'buildingSheet__perks', 'aria-label': 'Lo que aporta' }, info.perks.map((perk) => h('li', { class: 'buildingSheet__perk' }, [pixelIcon('check'), h('span', { text: perk })])))
    : null;
  const buttons = info.actions.map((action) => {
    const look = actionLooks[action];
    const button = h('button', { class: `buildingSheet__action buildingSheet__action--${action}`, type: 'button' }, [pixelIcon(look.icon), h('span', { text: look.label })]);
    attachRipple(button);
    button.addEventListener('click', () => {
      replayClass(button, 'is-pressed');
      if (action === 'produce') ctx.actions.openProduction();
      else ctx.actions.toggleShop(true);
    });
    return button;
  });
  return {
    avatar,
    info: [
      h('p', { class: 'buildingSheet__purpose', text: info.purpose }),
      ...(perks ? [perks] : []),
      ...(info.tip ? [h('p', { class: 'buildingSheet__tip', text: info.tip })] : []),
      ...(buttons.length ? [h('div', { class: 'buildingSheet__actions' }, buttons)] : []),
    ],
  };
}

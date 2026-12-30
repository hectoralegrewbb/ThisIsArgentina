import { factions, type FactionDef, type FactionId } from '../../factions';
import { abilityIcon } from '../abilityIcons';
import { h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { buildingSprite, troopSprite } from '../sprites';
import { choice, cycleIn, type PickerStep, type StepContext } from './pickerKit';
import { factionOrder } from './setupDraft';

const roles = ['melee', 'ranged', 'tank'] as const;

/** Paso 1: el bando, con sus tropas, habilidades y edificios. */
export function createFactionStep(ctx: StepContext): PickerStep {
  const pick = (factionId: FactionId): void => ctx.update({ factionId });
  const tabs = factionOrder.map((id) => {
    const faction = factions[id];
    const tab = choice('picker__tab', '', () => pick(id), { 'data-faction': id, 'aria-label': faction.name });
    tab.style.setProperty('--tabColor', faction.palette.primary);
    tab.style.setProperty('--tabAccent', faction.palette.accent);
    tab.replaceChildren(h('span', { class: 'picker__tabArt', 'aria-hidden': 'true' }, [troopSprite(id, 'melee')]), h('span', { class: 'picker__tabName', text: faction.name }));
    return tab;
  });

  const name = h('h3', { class: 'picker__name' });
  const identity = h('p', { class: 'picker__identity' });
  const motto = h('p', { class: 'picker__motto' });
  const units = h('ul', { class: 'picker__units' });
  const abilities = h('ol', { class: 'picker__abilities' });
  const buildings = h('ul', { class: 'picker__buildings', 'aria-label': 'Edificios' });
  const detail = h('article', { class: 'picker__detail', 'aria-live': 'polite' }, [name, identity, motto, units, abilities, buildings]);
  const el = h('section', { class: 'picker__step picker__step--faction', 'data-step': 'faction' }, [
    h('div', { class: 'picker__tabs', role: 'radiogroup', 'aria-label': 'Tu facción' }, tabs),
    detail,
  ]);

  const renderDetail = (faction: FactionDef): void => {
    name.textContent = faction.name;
    identity.textContent = faction.identity;
    motto.textContent = faction.motto;
    units.replaceChildren(
      ...roles.map((role) => {
        const unit = faction.units[role];
        return h('li', { class: 'picker__unit' }, [
          h('span', { class: 'picker__unitArt', 'aria-hidden': 'true' }, [troopSprite(faction.id, role)]),
          h('span', { class: 'picker__unitName', text: unit.name }),
          h('span', { class: 'picker__unitPassive', text: unit.passive }),
        ]);
      }),
    );
    abilities.replaceChildren(
      ...faction.abilities.map((ability) =>
        h('li', { class: 'picker__ability' }, [
          h('span', { class: 'picker__abilityIcon', 'aria-hidden': 'true' }, [pixelIcon(abilityIcon(ability.id))]),
          h('span', { class: 'picker__abilityName', text: `Nivel ${ability.level}: ${ability.name}` }),
          h('span', { class: 'picker__abilityText', text: ability.description }),
        ]),
      ),
    );
    buildings.replaceChildren(
      ...faction.buildings.map((building) =>
        h('li', { class: 'picker__building' }, [
          h('span', { class: 'picker__buildingArt', 'aria-hidden': 'true' }, [buildingSprite(faction.id, building.id) ?? pixelIcon('build')]),
          h('span', { class: 'picker__abilityName', text: building.name }),
          h('span', { class: 'picker__abilityText', text: building.passive }),
        ]),
      ),
    );
  };

  let shown: FactionId | null = null;
  return {
    el,
    title: 'Elegí tu bando',
    render: () => {
      const mine = ctx.draft().factionId;
      tabs.forEach((tab) => tab.setAttribute('aria-checked', String(tab.dataset.faction === mine)));
      if (shown === mine) return;
      renderDetail(factions[mine]);
      if (shown) replayClass(detail, 'is-swapped');
      shown = mine;
    },
    cycle: (step) => pick(cycleIn(factionOrder, ctx.draft().factionId, step)),
  };
}

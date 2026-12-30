import { abilityStatus, cooldownRatio, type AbilityStatus } from '../../core/gameState';
import { abilityIcon } from '../abilityIcons';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

export const abilityKeys = ['Q', 'W', 'E'] as const;

/** Escalones del tapado de la recarga: baja de a filas enteras, como todo lo demás. */
const cooldownSteps = 24;

/** Habilidades Q-W-E: bloqueadas por nivel, recarga que se destapa y golpecito al quedar listas. */
export function createAbilityBar(ctx: HudContext): HudComponent {
  const track = h('div', { class: 'abilityBar__track', role: 'toolbar', 'aria-label': 'Habilidades' });
  const el = h('section', { class: 'hud__abilities abilityBar' }, [track]);
  const lastStatus: AbilityStatus[] = [];

  const buttons = ctx.faction.abilities.map((ability, slot) => {
    const cooldownText = h('span', { class: 'ability__cooldown', 'aria-hidden': 'true' });
    const button = h('button', { class: 'ability plate', type: 'button', 'data-status': 'locked', 'data-key': abilityKeys[slot], 'aria-label': `${ability.name}. ${ability.description}`, 'data-tip-title': `${ability.name} (${abilityKeys[slot]})`, 'data-tip': `${ability.description} Se desbloquea en Nivel ${ability.level}.` }, [
      h('span', { class: 'ability__icon', 'aria-hidden': 'true' }, [pixelIcon(abilityIcon(ability.id))]),
      h('span', { class: 'ability__name', text: ability.name }),
      h('kbd', { class: 'ability__key', 'aria-hidden': 'true', text: abilityKeys[slot] ?? '' }),
      h('span', { class: 'ability__lock', 'aria-hidden': 'true' }, [pixelIcon('lock'), h('span', { text: `Nivel ${ability.level}` })]),
      cooldownText,
    ]);
    attachRipple(button);
    button.addEventListener('click', () => {
      if (ctx.actions.castAbility(slot)) replayClass(button, 'is-cast');
      else replayClass(button, 'is-denied');
    });
    track.append(button);
    return { button, cooldownText, ability, slot };
  });

  const update = (now: number): void => {
    const state = ctx.store.getState();
    for (const { button, cooldownText, ability, slot } of buttons) {
      const status = abilityStatus(state, ability, slot, now);
      if (status !== lastStatus[slot]) {
        const previous = lastStatus[slot];
        button.dataset.status = status;
        button.setAttribute('aria-disabled', String(status !== 'ready'));
        if (previous === 'locked' && status === 'ready') replayClass(button, 'is-unlocked');
        else if (previous === 'cooldown' && status === 'ready') {
          replayClass(button, 'is-ready');
          ctx.actions.feel('ready');
        }
        lastStatus[slot] = status;
      }
      const ratio = cooldownRatio(state, ability, slot, now);
      button.style.setProperty('--cooldown', (Math.ceil(ratio * cooldownSteps) / cooldownSteps).toFixed(3));
      const seconds = status === 'cooldown' ? String(Math.ceil((state.abilityReadyAt[slot] - now) / 1000)) : '';
      if (cooldownText.textContent !== seconds) cooldownText.textContent = seconds;
    }
  };

  return { el, update, destroy: () => undefined };
}

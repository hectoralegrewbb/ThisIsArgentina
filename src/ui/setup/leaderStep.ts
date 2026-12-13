import { factions, getLeader } from '../../factions';
import { h, replayClass } from '../dom';
import { leaderPortrait } from '../portraits';
import { choice, cycleIn, type PickerStep, type StepContext } from './pickerKit';

/** Paso 2: el líder de tu bando: quién es, la ventaja que da y su frase. */
export function createLeaderStep(ctx: StepContext): PickerStep {
  const art = h('span', { class: 'picker__leaderArt', 'aria-hidden': 'true' });
  const heroName = h('h3', { class: 'picker__leaderTitle' });
  const blurb = h('p', { class: 'picker__leaderBlurb' });
  const perk = h('p', { class: 'picker__leaderBuff' });
  const quote = h('p', { class: 'picker__quote' });
  const about = h('div', { class: 'picker__leaderAbout', 'aria-live': 'polite' }, [heroName, blurb, perk, quote]);
  const leaders = h('div', { class: 'picker__leaders', role: 'radiogroup', 'aria-label': 'Tu líder' });
  const el = h('section', { class: 'picker__step picker__step--leader', 'data-step': 'leader' }, [h('div', { class: 'picker__leaderHero' }, [art, about]), leaders]);

  let shownFaction = '';
  let shownLeader = '';
  const render = (): void => {
    const { factionId, leaderId } = ctx.draft();
    const faction = factions[factionId];
    if (shownFaction !== factionId) {
      leaders.replaceChildren(
        ...faction.leaders.map((leader) => {
          const card = choice('picker__leader', '', () => ctx.update({ leaderId: leader.id }), { 'data-leader': leader.id, 'aria-label': `${leader.name}: ${leader.perk}` });
          card.replaceChildren(
            h('span', { class: 'picker__leaderIcon', 'aria-hidden': 'true' }, [leaderPortrait(factionId, leader.id)]),
            h('span', { class: 'picker__leaderName', text: leader.name }),
            h('span', { class: 'picker__leaderPerk', text: leader.perk }),
          );
          return card;
        }),
      );
      shownFaction = factionId;
    }
    leaders.querySelectorAll<HTMLElement>('[data-leader]').forEach((card) => card.setAttribute('aria-checked', String(card.dataset.leader === leaderId)));
    if (shownLeader === leaderId) return;
    const leader = getLeader(factionId, leaderId);
    art.replaceChildren(leaderPortrait(factionId, leaderId));
    if (shownLeader) replayClass(art, 'is-swapped');
    heroName.textContent = `${leader.icon} ${leader.name}`;
    blurb.textContent = leader.blurb;
    perk.replaceChildren(h('span', { class: 'picker__buffTag', text: 'Ventaja' }), h('span', { text: leader.perk }));
    quote.textContent = `“${leader.quote}”`;
    if (shownLeader) replayClass(about, 'is-swapped');
    shownLeader = leaderId;
  };

  return {
    el,
    title: 'Elegí tu líder',
    render,
    cycle: (step) => {
      const ids = factions[ctx.draft().factionId].leaders.map((leader) => leader.id);
      ctx.update({ leaderId: cycleIn(ids, ctx.draft().leaderId, step) });
    },
  };
}

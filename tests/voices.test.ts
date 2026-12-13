import { describe, expect, it } from 'vitest';
import { campaign } from '../src/story/campaign';
import { holdMs, isShout, revealPlan, voiceFor } from '../src/story/voices';

describe('voces de la burbuja', () => {
  it('letra por letra: termina mostrando todo, con pausa en los puntos y un bip cada dos letras', () => {
    const plan = revealPlan('Hola, che.', voiceFor('Rulo'));
    expect(plan.at(-1)!.shown).toBe('Hola, che.'.length);
    const comma = plan[4];
    expect(comma.waitMs).toBeGreaterThan(plan[0].waitMs);
    expect(plan.filter((s) => s.blip).length).toBe(4);
  });

  it('Don Lentísimo habla palabra por palabra y mucho más lento que El Relator', () => {
    const text = 'Estamos analizando la situación con mucha calma.';
    const slow = revealPlan(text, voiceFor('Don Lentísimo'));
    const fast = revealPlan(text, voiceFor('El Relator'));
    expect(slow).toHaveLength(7);
    expect(slow.at(-1)!.shown).toBe(text.length);
    const total = (plan: typeof slow): number => plan.reduce((sum, s) => sum + s.waitMs, 0);
    expect(total(slow)).toBeGreaterThan(total(fast) * 2);
  });

  it('cada personaje de la campaña tiene voz propia', () => {
    const speakers = new Set<string>();
    for (const chapter of campaign) for (const mission of chapter.missions) {
      const m = mission.mission!;
      [...m.briefing, ...m.victory, ...m.defeat].forEach((line) => speakers.add(line.speaker));
    }
    const generic = voiceFor('Nadie');
    for (const speaker of speakers) expect(voiceFor(speaker), speaker).not.toBe(generic);
  });

  it('gritos y tiempo en pantalla', () => {
    expect(isShout('BASTA')).toBe(true);
    expect(isShout('policía!')).toBe(true);
    expect(isShout('Rulo')).toBe(false);
    expect(isShout('OK')).toBe(false);
    expect(holdMs('corto')).toBe(2400);
    expect(holdMs('x'.repeat(400))).toBe(6500);
  });
});

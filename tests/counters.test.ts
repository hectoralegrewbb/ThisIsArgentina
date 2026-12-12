import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { getFaction } from '../src/factions';
import { BattleSim, type SimEvent } from '../src/units/battleSim';
import { counterBonus, counterMult, counterOf } from '../src/units/counters';
import { counterText } from '../src/ui/hud/counterInfo';

const firstHit = (attackerRole: 'melee' | 'ranged' | 'tank', targetRole: 'melee' | 'ranged' | 'tank') => {
  const sim = new BattleSim(createNavGrid(16, 16, []), { player: { col: 1.5, row: 14.5 }, enemy: { col: 14.5, row: 1.5 } });
  const attacker = getFaction('peronismo').units[attackerRole];
  const target = getFaction('liberales').units[targetRole];
  sim.addUnit({ id: 'a', team: 'player', def: attacker, pos: { col: 6, row: 6 } });
  sim.addUnit({ id: 't', team: 'enemy', def: target, pos: { col: 6.8, row: 6 }, order: { kind: 'defend', anchor: { col: 6.8, row: 6 } } });
  sim.issue(['a'], 'attack', null, 't');
  const events: SimEvent[] = [];
  for (let i = 0; i < 40 && !events.some((e) => e.type === 'damage' && e.unitId === 't'); i += 1) events.push(...sim.step(0.05));
  return events.find((e): e is Extract<SimEvent, { type: 'damage' }> => e.type === 'damage' && e.unitId === 't');
};

describe('ventajas entre roles', () => {
  it('es un triángulo: cada rol gana a uno y sufre a otro', () => {
    expect(counterOf('melee')).toEqual({ strong: 'ranged', weak: 'tank' });
    expect(counterOf('ranged')).toEqual({ strong: 'tank', weak: 'melee' });
    expect(counterOf('tank')).toEqual({ strong: 'melee', weak: 'ranged' });
    expect(counterOf('structure')).toBeNull();
    expect(counterMult('melee', 'ranged')).toBe(1 + counterBonus);
    expect(counterMult('ranged', 'melee')).toBe(1);
    expect(counterMult('tank', 'structure')).toBe(1);
  });

  it('el golpe con ventaja pega más y se marca como efectivo', () => {
    const strong = firstHit('melee', 'ranged');
    const plain = firstHit('melee', 'melee');
    expect(strong?.effective).toBe(true);
    expect(plain?.effective).toBeUndefined();
    expect(strong!.amount).toBeGreaterThan(plain!.amount);
  });

  it('el tooltip de producir lo dice en palabras', () => {
    expect(counterText('tank')).toBe('Fuerte contra Cuerpo a cuerpo. Débil contra Distancia.');
    expect(counterText('structure')).toBe('');
  });
});

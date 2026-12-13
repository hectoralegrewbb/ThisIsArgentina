import { describe, expect, it } from 'vitest';
import { EmoteDirector, type EmoteActor } from '../src/world/emotes/emoteDirector';
import { drawEmoteStrip, emoteFrame, emoteFrameNames } from '../src/world/emotes/emoteArt';

const actor = (id: string, col: number, row: number, idle = true, team: EmoteActor['team'] = 'player'): EmoteActor => ({ id, team, col, row, idle });
const fixed = (): number => 0;

describe('EmoteDirector', () => {
  it('saca "!" solo en el primer golpe después de un rato tranquilo', () => {
    const d = new EmoteDirector({}, fixed);
    d.hurt('a', 0);
    d.hurt('a', 500);
    expect(d.drain(600).map((s) => s.kind)).toEqual(['alert']);
    d.hurt('a', 3000);
    expect(d.drain(3100)).toEqual([]);
    d.hurt('a', 20000);
    expect(d.drain(20000).map((s) => s.kind)).toEqual(['alert']);
  });

  it('pone corazones a lo sumo a tres curados', () => {
    const d = new EmoteDirector({}, fixed);
    d.healed(['a', 'b', 'c', 'd'], 0);
    expect(d.drain(1000).map((s) => s.unitId)).toEqual(['a', 'b', 'c']);
  });

  it('cuando cae una tropa lloran los compañeros cercanos, no los rivales', () => {
    const d = new EmoteDirector({}, fixed);
    d.observe([actor('dead', 5, 5, false), actor('near', 6, 5, false), actor('far', 15, 15, false), actor('foe', 5, 6, false, 'enemy')], 0);
    d.died('dead', 100);
    const shown = d.drain(2000);
    expect(shown.map((s) => s.unitId)).toEqual(['near']);
    expect(shown[0].kind).toBe('tear');
  });

  it('dos vecinos quietos arman una charla de idas y vueltas', () => {
    const d = new EmoteDirector({}, fixed);
    const pair = [actor('a', 3, 3), actor('b', 4, 3)];
    d.observe(pair, 0);
    d.observe(pair, 8000);
    expect(d.activeChats()).toHaveLength(1);
    const speakers: string[] = [];
    for (let t = 8000; t <= 16000; t += 250) speakers.push(...d.drain(t).map((s) => s.unitId));
    expect(speakers.slice(0, 3)).toEqual(['a', 'b', 'a']);
  });

  it('la charla se corta si uno se mueve', () => {
    const d = new EmoteDirector({}, fixed);
    d.observe([actor('a', 3, 3), actor('b', 4, 3)], 0);
    d.observe([actor('a', 3, 3), actor('b', 4, 3)], 8000);
    d.observe([actor('a', 3, 3, false), actor('b', 4, 3)], 8100);
    expect(d.activeChats()).toHaveLength(0);
    expect(d.drain(20000).filter((s) => s.unitId === 'a')).toEqual([]);
  });

  it('no charlan tropas de bandos distintos ni lejanas', () => {
    const d = new EmoteDirector({}, fixed);
    const list = [actor('a', 3, 3), actor('b', 4, 3, true, 'enemy'), actor('c', 12, 12)];
    d.observe(list, 0);
    d.observe(list, 9000);
    expect(d.activeChats()).toHaveLength(0);
  });

  it('una tropa sola y quieta suspira "…"', () => {
    const d = new EmoteDirector({}, fixed);
    d.observe([actor('a', 3, 3)], 0);
    d.observe([actor('a', 3, 3)], 12000);
    expect(d.drain(12000).map((s) => s.kind)).toEqual(['dots']);
  });

  it('no muestra más globos que el máximo', () => {
    const d = new EmoteDirector({ maxActive: 2 }, fixed);
    ['a', 'b', 'c', 'd'].forEach((id) => d.hurt(id, 0));
    expect(d.drain(0)).toHaveLength(2);
  });

  it('al final festejan los que ganan y lloran los que pierden', () => {
    const d = new EmoteDirector({}, fixed);
    d.observe([actor('a', 1, 1, false), actor('z', 9, 9, false, 'enemy')], 0);
    d.celebrate((team) => team === 'player', 100);
    const shown = d.drain(5000);
    expect(shown.find((s) => s.unitId === 'a')?.kind).toBe('star');
    expect(shown.find((s) => s.unitId === 'z')?.kind).toBe('tear');
  });
});

describe('emoteArt', () => {
  it('dibuja un cuadro por nombre, de 13×13', () => {
    const strip = drawEmoteStrip();
    expect(strip.width).toBe(emoteFrame.width * emoteFrameNames.length);
    expect(strip.height).toBe(emoteFrame.height);
  });
});

describe('EmoteDirector con auras', () => {
  it('un aura que cura seguido no llena de corazones', () => {
    const d = new EmoteDirector({}, () => 0);
    d.healed(['a'], 0);
    d.healed(['a'], 1000);
    d.healed(['a'], 2000);
    expect(d.drain(3000)).toHaveLength(1);
  });
});

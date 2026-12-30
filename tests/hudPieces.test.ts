// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SelectedUnit } from '../src/core/gameState';
import { allMaps, getMap } from '../src/maps';
import { coversCenter, placeBalloon, squeeze, tailReach } from '../src/ui/hud/balloonPlacement';
import { freeLane } from '../src/ui/hud/hudBlocks';
import { drawMinimapGround, minimapCell, minimapPoint, minimapSize } from '../src/ui/hud/minimapArt';
import { NewsDesk, type News } from '../src/ui/hud/newsDesk';
import { squadStatus, stackHealth, stackSelection } from '../src/ui/hud/squadStacks';
import { softBreaks } from '../src/ui/softBreaks';

describe('mesa de noticias: un aviso por vez', () => {
  const news = (text: string, priority: number, lifeMs = 2000): News<'x'> => ({ tone: 'x', text, priority, lifeMs });
  let aired: string[];
  let desk: NewsDesk<'x'>;
  beforeEach(() => {
    vi.useFakeTimers();
    aired = [];
    desk = new NewsDesk<'x'>({ air: ({ text }) => aired.push(text), clear: () => aired.push('-') }, () => Date.now());
  });
  afterEach(() => vi.useRealTimers());

  it('lo urgente interrumpe; lo menor espera y sale después', () => {
    desk.report(news('tomaste el Cabildo', 2));
    desk.report(news('no te alcanza', 1));
    desk.report(news('te atacan la base', 3));
    expect(aired).toEqual(['tomaste el Cabildo', 'te atacan la base']);
    vi.advanceTimersByTime(2000);
    expect(aired.at(-1)).toBe('no te alcanza');
    vi.advanceTimersByTime(2000);
    expect(aired.at(-1)).toBe('-');
  });

  it('repetir lo mismo estira el que está, no lo vuelve a poner', () => {
    desk.report(news('no te alcanza', 1));
    vi.advanceTimersByTime(1500);
    desk.report(news('no te alcanza', 1));
    vi.advanceTimersByTime(1500);
    expect(aired).toEqual(['no te alcanza']);
    vi.advanceTimersByTime(600);
    expect(aired.at(-1)).toBe('-');
  });

  it('dos de igual urgencia: la segunda espera a que se lea la primera', () => {
    desk.report(news('uno', 1));
    desk.report(news('dos', 1));
    expect(aired).toEqual(['uno']);
    vi.advanceTimersByTime(700);
    expect(aired).toEqual(['uno', 'dos']);
  });

  it('una noticia vieja no sale', () => {
    desk.report(news('te atacan', 3, 6000));
    desk.report(news('tomaste el Cabildo', 2));
    vi.advanceTimersByTime(6000);
    expect(aired).toEqual(['te atacan', '-']);
  });
});

describe('nombres largos en carteles angostos', () => {
  const shown = (text: string): string => softBreaks(text).replaceAll('\u00ad', '|');

  it('una palabra larga se puede partir entre sílabas, sin dejar puntas sueltas', () => {
    expect(shown('Móvil de Comunicaciones')).toBe('Móvil de Comu|ni|ca|cio|nes');
    expect(shown('Francotirador de Elite')).toBe('Franco|ti|ra|dor de Elite');
    expect(shown('Topadora de la Fábrica Recuperada')).toBe('Topadora de la Fábrica Recu|pe|rada');
  });

  it('las cortas quedan como están', () => {
    expect(shown('Militante de Base')).toBe('Militante de Base');
  });
});

describe('globo de quien habla', () => {
  const phone = { width: 360, height: 740 };
  const size = { width: 200, height: 80 };
  const top = { left: 0, right: 360, top: 0, bottom: 120 };
  const pad = { left: 110, right: 360, top: 610, bottom: 740 };

  it('va encima de la cabeza, con la colita apuntándole', () => {
    const spot = placeBalloon({ x: 180, y: 420 }, size, [top, pad], phone)!;
    expect(spot.y + size.height + tailReach).toBe(420);
    expect(spot.x + spot.tail + 9).toBeCloseTo(180, 0);
  });

  it('cerca del borde se corre el globo, no se sale de la pantalla', () => {
    const spot = placeBalloon({ x: 340, y: 420 }, size, [top, pad], phone)!;
    expect(spot.x + size.width).toBeLessThanOrEqual(phone.width - 8);
    expect(spot.x + spot.tail).toBeGreaterThan(280);
  });

  it('si el HUD de arriba no le deja lugar, o está tapado abajo, va al costado', () => {
    expect(placeBalloon({ x: 180, y: 190 }, size, [top, pad], phone)).toBeNull();
    expect(placeBalloon({ x: 200, y: 660 }, size, [top, pad], phone)).toBeNull();
    expect(placeBalloon({ x: -20, y: 400 }, size, [top, pad], phone)).toBeNull();
  });

  it('si le falta un poquito de aire se aprieta contra la cabeza, y recién después va al costado', () => {
    // Debajo de lo de arriba el hueco empieza en 126. Con 5 px de menos baja; con 13 ya no.
    expect(placeBalloon({ x: 180, y: 223 }, size, [top, pad], phone)?.y).toBe(126);
    expect(placeBalloon({ x: 180, y: 126 + size.height + tailReach - squeeze }, size, [top, pad], phone)?.y).toBe(126);
    expect(placeBalloon({ x: 180, y: 126 + size.height + tailReach - squeeze - 1 }, size, [top, pad], phone)).toBeNull();
  });

  it('sabe si caería sobre el centro, donde se mira la pelea', () => {
    expect(coversCenter({ x: 80, y: 330, tail: 0 }, size, phone)).toBe(true);
    expect(coversCenter({ x: 80, y: 230, tail: 0 }, size, phone)).toBe(false);
  });

  it('el hueco libre de una columna mira solo lo que la cruza', () => {
    const joystick = { left: 0, right: 104, top: 630, bottom: 740 };
    expect(freeLane([top, pad, joystick], { left: 0, right: 100 }, 740)).toEqual({ top: 126, bottom: 624 });
    expect(freeLane([top, pad, joystick], { left: 200, right: 300 }, 740)).toEqual({ top: 126, bottom: 604 });
  });
});

describe('vereda', () => {
  const unit = (id: string, defId: string, hpRatio = 1, status = 'Quietos'): SelectedUnit => ({ id, defId, team: 'player', role: 'melee', hpRatio, status });

  it('junta por tipo en el orden en que aparecen, con la vida promedio', () => {
    const stacks = stackSelection([unit('a', 'militante', 1), unit('b', 'agitador'), unit('c', 'militante', 0.5)]);
    expect(stacks.map(({ defId, units }) => [defId, units.length])).toEqual([['militante', 2], ['agitador', 1]]);
    expect(stackHealth(stacks[0])).toBeCloseTo(0.75);
  });

  it('si alguno pelea, lo dice', () => {
    expect(squadStatus([unit('a', 'x'), unit('b', 'x', 1, 'Combatiendo')])).toBe('1 combatiendo');
    expect(squadStatus([unit('a', 'x', 1, 'Avanzando')])).toBe('Avanzando');
    expect(squadStatus([])).toBe('');
  });
});

describe('minimapa', () => {
  it('ida y vuelta entre la grilla y el pixel, con lugar para las puntas', () => {
    const { width, height } = minimapSize(124, 2);
    expect(width).toBe(62);
    [[0.1, 0.2], [0.5, 0.5], [0.9, 0.7]].forEach(([u, v]) => {
      const p = minimapPoint(u, v, width, height);
      const back = minimapCell(p.x, p.y, width, height);
      expect(back.u).toBeCloseTo(u, 1);
      expect(back.v).toBeCloseTo(v, 1);
    });
  });

  it('dibuja el piso de cada mapa como un rombo opaco y sin salirse', () => {
    allMaps.forEach((map) => {
      const pc = drawMinimapGround(getMap(map.id), 0, 62, 35);
      expect(pc.alphaAt(31, 17), map.id).toBe(255);
      [[0, 0], [61, 0], [0, 34], [61, 34]].forEach(([x, y]) => expect(pc.alphaAt(x, y), map.id).toBe(0));
    });
  });

  it('gira con el mundo', () => {
    const map = getMap('casaRosadaAdentro');
    const [north, east] = [0, 1].map((quarter) => drawMinimapGround(map, quarter, 62, 35).data.join());
    expect(north).not.toBe(east);
  });
});

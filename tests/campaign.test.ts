import { describe, expect, it } from 'vitest';
import { isWalkable, setBlocked, type NavGrid } from '../src/core/pathfinding';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { campaign, campaignMissions } from '../src/story/campaign';
import { chapterStatus, nextChapter } from '../src/story/chapters';
import { resolveAnchor } from '../src/story/missionAnchors';
import type { MissionAnchor, MissionEvent, MissionScript } from '../src/story/missionScript';

/** Todos los lugares y etiquetas que nombra un guion. */
function collect(script: MissionScript): { anchors: MissionAnchor[]; tags: Set<string>; recruitTags: string[] } {
  const anchors: MissionAnchor[] = [];
  const tags = new Set<string>();
  const recruitTags: string[] = [];
  const event = (e?: MissionEvent): void => {
    if (!e) return;
    e.squads?.forEach((s) => {
      anchors.push(s.at, ...(s.to ? [s.to] : []));
      if (s.tag) tags.add(s.tag);
    });
    e.structures?.forEach((s) => {
      anchors.push(s.at);
      if (s.tag) tags.add(s.tag);
    });
    e.recruits?.forEach((r) => {
      anchors.push(r.at);
      recruitTags.push(r.tag ?? '');
    });
    e.hazards?.forEach((h) => anchors.push(h.at));
  };
  event({ squads: [...script.player.map((s) => ({ ...s, team: 'player' as const })), ...script.enemy.map((s) => ({ ...s, team: 'enemy' as const }))], structures: script.structures, recruits: script.recruits, hazards: script.hazards });
  for (const step of script.steps) {
    event(step.onStart);
    event(step.onDone);
    step.waves?.forEach((w) => event(w.event));
    const o = step.objective;
    if ('at' in o) anchors.push(...(Array.isArray(o.at) ? o.at : [o.at]));
  }
  return { anchors, tags, recruitTags };
}

describe('campaña Historia argentina', () => {
  it('siete capítulos y el primero con cuatro misiones', () => {
    expect(campaign).toHaveLength(7);
    expect(campaign[0].missions).toHaveLength(4);
    expect(campaign[1].missions.map((m) => m.id)).toEqual(['hip1', 'hip2', 'hip3']);
    expect(campaign[2].missions.map((m) => m.id)).toEqual(['cam1', 'cam2', 'cam3']);
  });

  it('hiperinflación: cada misión tiene cartel de precios con margen para ganar', () => {
    for (const mission of campaign[1].missions) {
      const prices = mission.mission?.script?.prices;
      expect(prices, mission.id).toBeDefined();
      if (!prices) continue;
      const rises = Math.log(prices.limit / prices.start) / Math.log(prices.rise);
      // Al menos 2 minutos y medio de partida antes de pasarse, sin congelar nada.
      expect(rises * prices.every, mission.id).toBeGreaterThan(150);
    }
  });

  for (const mission of campaignMissions()) {
    it(`${mission.id}: mapa, lugares y etiquetas válidos`, () => {
      const map = getMap(mission.mapId);
      expect(map.id).toBe(mission.mapId);
      const script = mission.mission?.script;
      expect(script).toBeDefined();
      if (!script) return;
      const layout = buildLayout(map, false);
      const { anchors, tags, recruitTags } = collect(script);
      for (const anchor of anchors) {
        if ('point' in anchor) expect(map.strategicPoints.map((p) => p.name), `${mission.id} punto ${anchor.point}`).toContain(anchor.point);
        const at = resolveAnchor(anchor, map, layout);
        expect(isWalkable(layout.nav, Math.floor(at.col), Math.floor(at.row))).toBe(true);
      }
      for (const step of script.steps) {
        const o = step.objective;
        if (o.kind === 'destroy' || o.kind === 'escort') expect(tags, `${mission.id} etiqueta ${o.tag}`).toContain(o.tag);
        if (o.kind === 'recruit') expect(recruitTags.filter((t) => !o.tag || t === o.tag).length).toBeGreaterThanOrEqual(o.count);
      }
    });
  }

  // Un paso que espera algo que recién aparece en un paso posterior queda trabado para siempre.
  for (const mission of campaignMissions()) {
    it(`${mission.id}: ningún paso espera algo que todavía no salió`, () => {
      const script = mission.mission?.script;
      if (!script) return;
      const tags = new Set<string>();
      const recruitTags: string[] = [];
      const add = (e?: MissionEvent): void => {
        e?.squads?.forEach((sq) => sq.tag && tags.add(sq.tag));
        e?.structures?.forEach((st) => st.tag && tags.add(st.tag));
        e?.recruits?.forEach((r) => recruitTags.push(r.tag ?? ''));
      };
      add({ squads: [...script.player, ...script.enemy].map((sq) => ({ ...sq, team: 'enemy' as const })), structures: script.structures, recruits: script.recruits });
      script.steps.forEach((step, index) => {
        add(step.onStart);
        step.waves?.forEach((w) => add(w.event));
        const o = step.objective;
        const where = `${mission.id} paso ${index + 1}`;
        if (o.kind === 'destroy' || o.kind === 'escort') expect(tags, `${where}: ${o.tag}`).toContain(o.tag);
        if (o.kind === 'recruit') expect(recruitTags.filter((t) => !o.tag || t === o.tag).length, where).toBeGreaterThanOrEqual(o.count);
        add(step.onDone);
      });
    });
  }

  it('dic1: las vallas cierran el único paso del puente', () => {
    const mission = campaignMissions()[0];
    const script = mission.mission!.script!;
    const map = getMap(mission.mapId);
    const layout = buildLayout(map, false);
    const from = resolveAnchor(script.player[0].at, map, layout);
    const to = resolveAnchor({ point: 'Capital' }, map, layout);
    expect(reachable(layout.nav, from, to)).toBe(true);
    for (const valla of script.structures ?? []) {
      const at = resolveAnchor(valla.at, map, layout);
      setBlocked(layout.nav, Math.floor(at.col), Math.floor(at.row), true);
    }
    expect(reachable(layout.nav, from, to)).toBe(false);
  });

  it('las misiones se abren en orden y la última no tiene siguiente', () => {
    const [first, second] = campaignMissions();
    expect(chapterStatus(first, [])).toBe('open');
    expect(chapterStatus(second, [])).toBe('locked');
    expect(chapterStatus(second, [first.id])).toBe('open');
    expect(nextChapter(first.id)?.id).toBe(second.id);
    expect(nextChapter(campaignMissions().at(-1)!.id)).toBeUndefined();
  });
});

/** ¿Se llega caminando? (paso a los 4 vecinos, alcanza para saber si hay un corte). */
function reachable(nav: NavGrid, from: { col: number; row: number }, to: { col: number; row: number }): boolean {
  const key = (c: number, r: number): number => r * nav.cols + c;
  const seen = new Set<number>([key(Math.floor(from.col), Math.floor(from.row))]);
  const queue = [[Math.floor(from.col), Math.floor(from.row)]];
  while (queue.length) {
    const [c, r] = queue.shift()!;
    if (c === Math.floor(to.col) && r === Math.floor(to.row)) return true;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (!isWalkable(nav, nc, nr) || seen.has(key(nc, nr))) continue;
      seen.add(key(nc, nr));
      queue.push([nc, nr]);
    }
  }
  return false;
}

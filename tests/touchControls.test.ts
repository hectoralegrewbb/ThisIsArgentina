import { describe, expect, it } from 'vitest';
import { gainedNotch, type CaptureState } from '../src/match/capture';
import { lessons, nextLesson } from '../src/ui/hud/touchCoach';
import { angleDelta, fingerPair, isTwoFingerTap, twistAngle, twistDirection } from '../src/world/touchGestures';

/** Dos dedos a `distance` px, con la línea entre ellos a `angle` radianes. */
const fingers = (distance: number, angle: number) => fingerPair({ x: 200, y: 200 }, { x: 200 + Math.cos(angle) * distance, y: 200 + Math.sin(angle) * distance });

describe('gestos de dos dedos', () => {
  it('girar los dedos gira el mundo hacia ese lado, recién pasado un buen tramo', () => {
    const start = fingers(120, 0.2);
    expect(twistDirection(start, fingers(120, 0.2 + twistAngle * 0.8))).toBe(0);
    expect(twistDirection(start, fingers(124, 0.2 + twistAngle * 1.1))).toBe(1);
    expect(twistDirection(start, fingers(116, 0.2 - twistAngle * 1.1))).toBe(-1);
  });

  it('si los dedos se abren, es zoom aunque giren un poco', () => {
    expect(twistDirection(fingers(100, 0), fingers(170, twistAngle * 1.3))).toBe(0);
  });

  it('el ángulo va por el camino corto al cruzar media vuelta', () => {
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(angleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
    expect(twistDirection(fingers(120, Math.PI - 0.2), fingers(120, Math.PI - 0.2 + twistAngle * 1.2))).toBe(1);
  });

  it('un toque de dos dedos es corto y casi no se mueve', () => {
    expect(isTwoFingerTap(120, 4)).toBe(true);
    expect(isTwoFingerTap(600, 4)).toBe(false);
    expect(isTwoFingerTap(120, 40)).toBe(false);
  });
});

describe('bandera que se llena', () => {
  const at = (claimant: CaptureState['claimant'], progress: number, owner: CaptureState['owner'] = null): CaptureState => ({ owner, claimant, progress });

  it('avisa en cada cuarto que suma tu bando, y no en la captura misma', () => {
    expect(gainedNotch(at('player', 0.2), at('player', 0.24), 'player')).toBe(false);
    expect(gainedNotch(at('player', 0.24), at('player', 0.26), 'player')).toBe(true);
    expect(gainedNotch(at('player', 0.74), at('player', 0.76), 'player')).toBe(true);
    expect(gainedNotch(at('player', 0.98), at(null, 1, 'player'), 'player')).toBe(false);
  });

  it('lo que suma el rival no se siente', () => {
    expect(gainedNotch(at('enemy', 0.24), at('enemy', 0.26), 'player')).toBe(false);
    expect(gainedNotch(at('enemy', 0.1), at('player', 0.3), 'player')).toBe(true);
  });
});

describe('consejos de dedo', () => {
  it('salen en orden, una sola vez cada uno', () => {
    const seen: string[] = [];
    for (let lesson = nextLesson(seen); lesson; lesson = nextLesson(seen)) seen.push(lesson.id);
    expect(seen).toEqual(lessons.map(({ id }) => id));
    expect(new Set(seen).size).toBe(lessons.length);
    expect(nextLesson(['charge'])?.id).toBe('move');
  });
});

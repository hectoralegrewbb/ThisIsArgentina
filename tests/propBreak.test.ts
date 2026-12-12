import { describe, expect, it } from 'vitest';
import { propKinds } from '../src/maps/types';
import { blastRadius, freesCell, propBreak } from '../src/world/ambient/propBreak';

describe('roturas del mapa', () => {
  it('los monumentos aguantan y los vehículos quedan como casco', () => {
    (['monument', 'piramide', 'statue', 'fountain', 'column', 'gold'] as const).forEach((kind) => expect(propBreak[kind]).toBe('none'));
    expect(freesCell('bus')).toBe(false);
    expect(freesCell('tree')).toBe(true);
    expect(freesCell('kiosk')).toBe(true);
  });

  it('todo prop tiene una regla y las explosiones chicas igual rompen lo que tocan', () => {
    propKinds.forEach((kind) => expect(propBreak[kind]).toBeDefined());
    expect(blastRadius(0.35)).toBeGreaterThanOrEqual(0.5);
    expect(blastRadius(1.1)).toBeGreaterThan(blastRadius(0.8));
  });
});

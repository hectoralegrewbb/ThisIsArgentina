import { describe, expect, it } from 'vitest';
import { fontSafe } from '../src/core/fontSafe';
import { abilityIcon } from '../src/ui/abilityIcons';
import { factions } from '../src/factions';

describe('fontSafe', () => {
  it('saca emoji y símbolos que la letra pixel no trae', () => {
    expect(fontSafe('🌭 Apareció el puesto')).toBe('Apareció el puesto');
    expect(fontSafe('+120 ✦')).toBe('+120');
    expect(fontSafe('✓ Hecho · otra vez')).toBe('Hecho · otra vez');
    expect(fontSafe('🎖️ El General: «Mejor que decir es hacer»')).toBe('El General: «Mejor que decir es hacer»');
  });

  it('deja tildes, eñes, comillas y puntos medios', () => {
    expect(fontSafe('¿Ñandú? «Sí» · 100%')).toBe('¿Ñandú? «Sí» · 100%');
  });

  it('escribe los australes con A, como los carteles de la época', () => {
    expect(fontSafe('¡Remarcaron! ₳ 1.200')).toBe('¡Remarcaron! A 1.200');
  });

  it('cambia flechas por palabras', () => {
    expect(fontSafe('Producir → edificio')).toBe('Producir, después edificio');
  });
});

describe('abilityIcon', () => {
  it('cada habilidad de cada facción tiene su ícono propio', () => {
    for (const faction of Object.values(factions)) {
      for (const ability of faction.abilities) expect(abilityIcon(ability.id), ability.id).not.toBe('star');
    }
  });
});

import { createRng } from '../../../core/rng';
import { shade, type PixelCanvas } from '../pixelCanvas';

export type DamageLevel = 'ok' | 'hurt' | 'critical';

const soot = 0x2c2a2e;

/**
 * Daño en píxeles sobre un edificio ya pintado: grietas y vidrios rotos si está golpeado;
 * además mordiscos en la silueta, hollín y escombro al pie si está por caerse.
 */
export function damageArt(pc: PixelCanvas, level: Exclude<DamageLevel, 'ok'>, seed: number): void {
  const rng = createRng(seed * 7919 + (level === 'critical' ? 13 : 3));
  const solid = (x: number, y: number): boolean => pc.alphaAt(x, y) > 200;

  // Grietas: caminitos que bajan zigzagueando por las paredes.
  const cracks = level === 'critical' ? 7 : 3;
  for (let i = 0; i < cracks; i += 1) {
    let x = Math.floor(rng() * pc.width);
    let y = Math.floor(rng() * pc.height * 0.6);
    for (let tries = 0; tries < 30 && !solid(x, y); tries += 1) y += 1;
    const length = 4 + Math.floor(rng() * 6);
    for (let s = 0; s < length && solid(x, y); s += 1) {
      pc.set(x, y, shade(pc.colorAt(x, y), -0.55));
      y += 1;
      x += rng() > 0.5 ? 1 : -1;
    }
  }

  // Vidrios rotos: algunos píxeles azulados pasan a negro.
  for (let y = 0; y < pc.height; y += 1) {
    for (let x = 0; x < pc.width; x += 1) {
      if (!solid(x, y)) continue;
      const c = pc.colorAt(x, y);
      const red = (c >> 16) & 255;
      const blue = c & 255;
      // Solo vidrio (azul grisáceo), no los azules fuertes de las facciones.
      const blueish = blue > red + 25 && blue - red < 110 && blue < 215;
      if (blueish && rng() < (level === 'critical' ? 0.5 : 0.2)) pc.set(x, y, 0x15161d);
    }
  }

  if (level !== 'critical') return;

  // Hollín: manchas oscuras sobre lo opaco.
  for (let i = 0; i < 5; i += 1) {
    const cx = Math.floor(rng() * pc.width);
    const cy = Math.floor(pc.height * 0.3 + rng() * pc.height * 0.5);
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const inBlob = (dx * dx) / 9 + (dy * dy) / 4 <= 1 + (rng() - 0.5) * 0.6;
        if (inBlob && solid(cx + dx, cy + dy)) pc.set(cx + dx, cy + dy, shade(pc.colorAt(cx + dx, cy + dy), -0.45));
      }
    }
  }

  // Mordiscos: la silueta de arriba pierde pedazos.
  for (let x = 0; x < pc.width; x += 1) {
    let top = 0;
    while (top < pc.height && !solid(x, top)) top += 1;
    if (top >= pc.height) continue;
    const bite = Math.round(Math.max(0, Math.sin(x * 0.7 + seed) * 2 + rng() * 2.2 - 0.8));
    for (let k = 0; k < bite; k += 1) pc.set(x, top + k, 0, 0);
  }

  // Escombro al pie.
  for (let i = 0; i < 10; i += 1) {
    const x = Math.floor(pc.width * 0.2 + rng() * pc.width * 0.6);
    let y = pc.height - 1;
    while (y > 0 && !solid(x, y)) y -= 1;
    pc.set(x, y + 1, rng() > 0.5 ? 0x8a8378 : soot);
  }
}

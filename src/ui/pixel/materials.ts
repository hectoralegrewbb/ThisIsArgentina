import { PixelCanvas, shade, type Rgb } from '../../world/pixel/pixelCanvas';
import { pixelCanvasToSvg } from '../pixelSvg';

/**
 * Los materiales de la interfaz, dibujados pixel por pixel como el resto del juego. Cada tipo de
 * mensaje tiene su objeto de la calle y no un cuadro genérico:
 *
 * - **globo** de historieta: lo que dice alguien (sale de su cabeza, igual que los globos del mapa);
 * - **pancarta** de tela entre dos palos: lo que hay que hacer;
 * - **papel** de afiche o de ficha: lo que se lee con calma;
 * - **vereda** con su cordón: donde se para la tropa elegida;
 * - **valla** a rayas: la partida cortada (pausa, elegir dónde construir).
 *
 * Se instalan como variables CSS (`--img…`): las hojas de estilo eligen la escala con `--px`.
 */
const ink: Rgb = 0x1a1c2c;
const paper: Rgb = 0xe9dfc8;
const paperEdge: Rgb = 0xb9ab8c;
const cloth: Rgb = 0xf4efe2;
const white: Rgb = 0xf4f6fb;
const balloonShade: Rgb = 0xc9cede;

/** Rotura del papel: fija por posición y periódica, para que la guarda se repita sin costura. */
const tears = [1, 0, 0, 1, 2, 1, 0, 1, 1, 2, 1, 0] as const;
const tear = (n: number): number => tears[n % tears.length];

/** Papel en 9 partes: esquinas de 6 y lados de 12, rotos arriba y abajo. */
function paperArt(): PixelCanvas {
  const size = 24;
  const pc = new PixelCanvas(size, size);
  for (let x = 1; x < size - 1; x += 1) {
    const top = tear(x);
    const bottom = tear(x + 5);
    pc.rect(x, top, 1, size - top - bottom, paper);
    pc.set(x, top, shade(paper, 0.45)).set(x, size - 1 - bottom, paperEdge);
  }
  pc.rect(1, 3, 1, size - 6, shade(paper, 0.3)).rect(size - 2, 3, 1, size - 6, paperEdge);
  return pc;
}

/** Dobladillo de la pancarta: ondea y se repite a lo ancho; el resto de la tela es color plano. */
function clothHemArt(): PixelCanvas {
  const wave = [0, 0, 1, 1, 1, 0, 0, 0];
  const pc = new PixelCanvas(wave.length, 4);
  wave.forEach((drop, x) => {
    pc.rect(x, 0, 1, 1 + drop, cloth).set(x, 1 + drop, shade(cloth, -0.18)).set(x, 2 + drop, ink);
  });
  return pc;
}

/** Palo de madera (se repite a lo alto): contorno, luz y sombra. */
function poleArt(): PixelCanvas {
  const pc = new PixelCanvas(4, 8);
  pc.rect(0, 0, 1, 8, ink).rect(1, 0, 1, 8, 0xb07a48).rect(2, 0, 1, 8, 0x7d5230).rect(3, 0, 1, 8, ink);
  pc.set(1, 5, 0xc99561).set(2, 2, 0x6b4429);
  return pc;
}

/** Globo de historieta en 9 partes, con la misma línea y la misma sombra que los del mapa. */
function balloonArt(): PixelCanvas {
  const size = 11;
  const pc = new PixelCanvas(size, size);
  pc.rect(2, 0, size - 4, size, ink).rect(0, 2, size, size - 4, ink).rect(1, 1, size - 2, size - 2, ink);
  pc.rect(2, 1, size - 4, size - 2, white).rect(1, 2, size - 2, size - 4, white);
  pc.rect(2, size - 2, size - 4, 1, balloonShade).rect(1, size - 3, 1, 1, balloonShade).rect(size - 2, size - 3, 1, 1, balloonShade);
  return pc;
}

/** Colita del globo: pisa el borde de abajo y baja hacia quien habla. */
function balloonTailArt(): PixelCanvas {
  return new PixelCanvas(9, 7).grid(['owwwwwwwo', '.owwwwwo.', '.owwwwo..', '..owwwo..', '..owwo...', '..owo....', '...o.....'], { o: ink, w: white });
}

/** La misma colita acostada, para el globo que sale de un retrato a su izquierda. */
function balloonTailSideArt(): PixelCanvas {
  const down = balloonTailArt();
  const pc = new PixelCanvas(down.height, down.width);
  for (let y = 0; y < down.height; y += 1) for (let x = 0; x < down.width; x += 1) if (down.alphaAt(x, y)) pc.set(down.height - 1 - y, x, down.colorAt(x, y));
  return pc;
}

/** Baldosas de la plaza (las mismas del mapa): se repiten a lo ancho y a lo alto. */
function sidewalkArt(): PixelCanvas {
  const pc = new PixelCanvas(32, 16);
  const fills: Rgb[] = [0xd9c9a7, 0xd1bf9b, 0xe0d2b3, 0xd9c9a7];
  const seam: Rgb = 0xb9a681;
  for (let y = 0; y < 16; y += 1)
    for (let x = 0; x < 32; x += 1) {
      const u = Math.floor((x + y * 2) / 32);
      const v = Math.floor((x - y * 2 + 64) / 32);
      pc.set(x, y, fills[(u * 2 + v * 3) % fills.length]);
    }
  pc.line(0, 0, 31, 15, seam).line(0, 15, 31, 0, seam);
  pc.set(9, 11, 0xc4b189).set(21, 5, 0xc4b189).set(24, 12, 0xc4b189);
  return pc;
}

/** Cordón de la vereda visto de frente, con el amarillo de "no estacionar". */
function curbArt(): PixelCanvas {
  const pc = new PixelCanvas(24, 6);
  pc.rect(0, 0, 24, 1, 0xf1e8d4).rect(0, 1, 24, 3, 0xb7b6ae).rect(0, 1, 12, 3, 0xf6c445);
  pc.rect(0, 4, 24, 1, 0x8c8a82).rect(0, 4, 12, 1, 0xc98a1e).rect(0, 5, 24, 1, ink);
  pc.set(12, 1, 0x8c8a82).set(12, 2, 0x8c8a82).set(12, 3, 0x8c8a82).set(5, 2, 0xffe08a).set(18, 2, 0xc9c8c0);
  return pc;
}

/** Tablón de una valla de corte: rayas en escalera, claro y sombra. */
function barrierArt(): PixelCanvas {
  const pc = new PixelCanvas(16, 10);
  for (let y = 0; y < 10; y += 1)
    for (let x = 0; x < 16; x += 1) {
      const stripe = (x + y) % 16 < 8;
      pc.set(x, y, stripe ? 0xe2453c : white);
    }
  for (let x = 0; x < 16; x += 1) {
    pc.set(x, 0, ink).set(x, 9, ink);
    pc.set(x, 8, shade(pc.colorAt(x, 8), -0.25)).set(x, 1, shade(pc.colorAt(x, 1), 0.25));
  }
  return pc;
}

/** Trama que se deshace hacia abajo (Bayer 4×4): el "degradé" de los que hacían arte con 16 colores. */
function ditherFadeArt(height = 32): PixelCanvas {
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const pc = new PixelCanvas(4, height);
  for (let y = 0; y < height; y += 1) {
    const strength = (1 - y / height) ** 1.15;
    for (let x = 0; x < 4; x += 1) if (strength * 16 > bayer[(y % 4) * 4 + x]) pc.set(x, y, 0x0b0d1a, 205);
  }
  return pc;
}

/** Escarapela: celeste, blanco, celeste y su cinta doblada al medio. La perilla del joystick. */
function cockadeArt(): PixelCanvas {
  const pc = new PixelCanvas(23, 23);
  pc.ellipse(11, 11, 11, 11, ink).ellipse(11, 11, 10, 10, 0x74acdf).ellipse(11, 11, 7, 7, white).ellipse(11, 11, 4, 4, 0x74acdf).ellipse(11, 11, 1, 1, 0xf6b40e);
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    pc.line(11 + Math.cos(angle) * 8, 11 + Math.sin(angle) * 8, 11 + Math.cos(angle) * 10, 11 + Math.sin(angle) * 10, 0x5b93c9);
  }
  pc.ellipseOutline(11, 11, 11, 11, ink);
  pc.rect(6, 4, 4, 1, 0xa9d2f5).rect(5, 5, 2, 2, 0xa9d2f5);
  return pc;
}

/** Medalla del nivel: el aro apagado, o encendido para taparlo de abajo hacia arriba según el avance. */
function medalArt(lit: boolean): PixelCanvas {
  const pc = new PixelCanvas(17, 17);
  const ring: Rgb = lit ? 0xf6c445 : 0x4a5273;
  pc.ellipse(8, 8, 8, 8, ink).ellipse(8, 8, 7, 7, ring).ellipse(8, 8, 5, 5, ink).ellipse(8, 8, 4, 4, 0x232a4b);
  if (lit) pc.rect(4, 2, 3, 1, 0xffe9a8).rect(3, 3, 2, 1, 0xffe9a8).rect(2, 4, 1, 3, 0xffe9a8).rect(10, 14, 3, 1, 0xc98a1e).rect(12, 13, 2, 1, 0xc98a1e);
  else pc.rect(4, 2, 3, 1, 0x6b7499);
  return pc;
}

/** Aro del joystick: puntitos y cuatro flechas, sin tapa, para que se siga viendo la plaza. */
function joystickRingArt(): PixelCanvas {
  const size = 49;
  const mid = 24;
  const pc = new PixelCanvas(size, size);
  pc.ellipse(mid, mid, 23, 23, 0x0b0d1a, 70);
  pc.ellipseOutline(mid, mid, 24, 24, ink, 200).ellipseOutline(mid, mid, 23, 23, white, 150);
  const arrow = ['...o...', '..owo..', '.owwwo.', 'owwwwwo', '.ooooo.'];
  const legend = { o: ink, w: white };
  pc.grid(arrow, legend, mid - 3, 3);
  pc.grid([...arrow].reverse(), legend, mid - 3, size - 8);
  const turned = [0, 1, 2, 3, 4, 5, 6].map((row) => arrow.map((line) => line[row]).join(''));
  pc.grid(turned, legend, 3, mid - 3).grid(turned, legend, size - 8, mid - 3, true);
  return pc;
}

/** Cinta de papel con la que se pega un afiche. */
function tapeArt(): PixelCanvas {
  const pc = new PixelCanvas(12, 5);
  pc.rect(1, 0, 10, 5, 0xf6e7b0, 225).rect(1, 4, 10, 1, 0xd9c17a, 225);
  pc.set(0, 1, 0xf6e7b0, 225).set(0, 3, 0xf6e7b0, 225).set(11, 0, 0xf6e7b0, 225).set(11, 2, 0xf6e7b0, 225);
  return pc;
}

/** Pared de la calle: ladrillo revocado y oscuro, el fondo de los afiches. */
function wallArt(): PixelCanvas {
  const pc = new PixelCanvas(32, 24);
  const base: Rgb = 0x2b2f45;
  pc.rect(0, 0, 32, 24, base);
  for (let row = 0; row < 4; row += 1) {
    pc.rect(0, row * 6 + 5, 32, 1, 0x232639);
    const shift = row % 2 ? 8 : 0;
    for (let x = shift; x < 32; x += 16) pc.rect(x, row * 6, 1, 5, 0x232639);
  }
  pc.rect(3, 1, 6, 1, 0x343952).rect(18, 7, 8, 1, 0x343952).rect(5, 13, 5, 1, 0x343952).rect(22, 19, 6, 1, 0x343952);
  return pc;
}

/** Estrella del resultado: ganada en oro o apenas marcada en el papel. */
function starArt(earned: boolean): PixelCanvas {
  const rows = ['.....o.....', '....o*o....', '....o+o....', '...o+**o...', 'oooo+**oooo', 'o++++*****o', '.o*******o.', '..o*****o..', '.o*******o.', '.o**ooo**o.', '.ooo...ooo.'];
  return new PixelCanvas(11, 11).grid(rows, earned ? { o: ink, '*': 0xf6b40e, '+': 0xffe9a8 } : { o: 0xb9ab8c, '*': 0xd9cdb2, '+': 0xe0d5bd });
}

const materials: Record<string, () => PixelCanvas> = {
  imgPaper: paperArt,
  imgClothHem: clothHemArt,
  imgPole: poleArt,
  imgBalloon: balloonArt,
  imgBalloonTail: balloonTailArt,
  imgBalloonTailSide: balloonTailSideArt,
  imgSidewalk: sidewalkArt,
  imgCurb: curbArt,
  imgBarrier: barrierArt,
  imgDither: ditherFadeArt,
  imgCockade: cockadeArt,
  imgMedal: () => medalArt(false),
  imgMedalLit: () => medalArt(true),
  imgJoystick: joystickRingArt,
  imgTape: tapeArt,
  imgWall: wallArt,
  imgStar: () => starArt(true),
  imgStarOff: () => starArt(false),
};

/** Un dibujo como `url(...)` de CSS: SVG con el tamaño nativo, nítido a cualquier escala entera. */
function materialUrl(pc: PixelCanvas): string {
  const svg = pixelCanvasToSvg(pc, 'material').replace('<svg class="material"', `<svg xmlns="http://www.w3.org/2000/svg" width="${pc.width}" height="${pc.height}"`);
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Deja los materiales listos para las hojas de estilo. Se llama una vez al arrancar. */
export function installMaterials(root: HTMLElement = document.documentElement): void {
  Object.entries(materials).forEach(([name, draw]) => root.style.setProperty(`--${name}`, materialUrl(draw())));
}

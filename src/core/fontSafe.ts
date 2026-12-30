/**
 * Texto que la letra pixel del juego puede dibujar: saca emoji y símbolos que "Tia Pixel" no trae
 * (el navegador los dibujaría con otra letra, suave, y rompería el arte). Las flechas pasan a palabras cortas.
 */
const swaps: Array<[RegExp, string]> = [
  [/\s*[→⟶]\s*/gu, ', después '],
  // Australes como en los carteles de la época: la letra pixel no trae el signo.
  [/₳\s*/gu, 'A '],
  [/[\p{Extended_Pictographic}\u{FE0F}\u{200D}✓✔✕✖★☆✦✧▶▸►▲▼◀◂●○■□]/gu, ''],
];

export function fontSafe(text: string): string {
  let out = text;
  for (const [pattern, swap] of swaps) out = out.replace(pattern, swap);
  return out.replace(/\s{2,}/g, ' ').trim();
}

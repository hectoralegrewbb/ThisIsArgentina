/**
 * Cómo habla cada personaje en la burbuja: a qué ritmo aparece el texto, si sale letra por
 * letra o palabra por palabra, con qué tono suena el "bip" y qué gesto hace el texto.
 * Todo puro: la burbuja solo pide el plan y lo reproduce.
 */
export type VoicePitch = 'low' | 'mid' | 'high';

/**
 * Gesto del texto: `calm` aparece y ya; `loud` sacude las palabras gritadas; `sleepy` aparece
 * despacito y bostezando; `fast` vuela (relatores, contadoras).
 */
export type VoiceMood = 'calm' | 'loud' | 'sleepy' | 'fast';

export interface Voice {
  /** Letras por segundo (si va palabra por palabra, se usa `wordMs`). */
  cps: number;
  /** Palabra por palabra en lugar de letra por letra. */
  byWord?: boolean;
  /** Pausa entre palabras cuando va palabra por palabra. */
  wordMs?: number;
  pitch: VoicePitch;
  mood: VoiceMood;
}

const plain: Voice = { cps: 40, pitch: 'mid', mood: 'calm' };

const voices: Record<string, Voice> = {
  Rulo: { cps: 40, pitch: 'mid', mood: 'calm' },
  Rulito: { cps: 48, pitch: 'high', mood: 'calm' },
  'Don Lentísimo': { cps: 14, byWord: true, wordMs: 300, pitch: 'low', mood: 'sleepy' },
  'Doña Chela': { cps: 42, pitch: 'high', mood: 'loud' },
  'El Comisario': { cps: 34, pitch: 'low', mood: 'loud' },
  'La Tía Pocha': { cps: 36, pitch: 'mid', mood: 'calm' },
  'El Remarcador': { cps: 58, pitch: 'high', mood: 'fast' },
  'Don Cosecha': { cps: 30, pitch: 'low', mood: 'calm' },
  'La Patrona del Silo': { cps: 34, pitch: 'mid', mood: 'loud' },
  'El Ministro de la Retención': { cps: 30, pitch: 'low', mood: 'calm' },
  'El Desempatador': { cps: 20, byWord: true, wordMs: 220, pitch: 'low', mood: 'calm' },
  'La Vendedora de Choripán': { cps: 50, pitch: 'high', mood: 'loud' },
  'El Diputado Dormilón': { cps: 12, byWord: true, wordMs: 340, pitch: 'low', mood: 'sleepy' },
  'La Enfermera Firme': { cps: 42, pitch: 'mid', mood: 'calm' },
  'El Ministro Amigable': { cps: 28, pitch: 'mid', mood: 'calm' },
  'El Padrino de la Lista': { cps: 28, pitch: 'low', mood: 'calm' },
  'El Ajustador': { cps: 52, pitch: 'low', mood: 'loud' },
  'La Contadora': { cps: 62, pitch: 'high', mood: 'fast' },
  'La Nieta': { cps: 44, pitch: 'high', mood: 'calm' },
  'La Hinchada': { cps: 40, byWord: true, wordMs: 110, pitch: 'high', mood: 'loud' },
  'El Relator': { cps: 72, pitch: 'mid', mood: 'fast' },
  'El Cronista': { cps: 38, pitch: 'mid', mood: 'calm' },
};

export function voiceFor(speaker: string): Voice {
  return voices[speaker] ?? plain;
}

/** Un paso de la animación: cuántas letras se ven y cuánto esperar antes del siguiente. */
export interface RevealStep {
  shown: number;
  waitMs: number;
  /** Este paso hace "bip". */
  blip: boolean;
}

const pauseAfter = (char: string): number => {
  if ('.!?…'.includes(char)) return 260;
  if (',;:'.includes(char)) return 120;
  return 0;
};

/**
 * Plan de aparición de un texto: letra por letra (con pausas en las comas y los puntos) o
 * palabra por palabra. Los bips van cada dos letras o en cada palabra, para que no aturda.
 */
export function revealPlan(text: string, voice: Voice): RevealStep[] {
  const steps: RevealStep[] = [];
  if (voice.byWord) {
    const word = voice.wordMs ?? 200;
    const re = /\S+\s*/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      const shown = match.index + match[0].length;
      const last = match[0].trim().slice(-1);
      steps.push({ shown, waitMs: word + pauseAfter(last), blip: true });
    }
    return steps;
  }
  const letter = 1000 / voice.cps;
  let sinceBlip = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const spoken = char.trim() !== '';
    sinceBlip = spoken ? sinceBlip + 1 : sinceBlip;
    const blip = spoken && sinceBlip >= 2;
    if (blip) sinceBlip = 0;
    steps.push({ shown: i + 1, waitMs: letter + pauseAfter(char), blip });
  }
  return steps;
}

/** Cuánto queda el texto completo en pantalla antes de pasar solo: más largo, más tiempo. */
export function holdMs(text: string): number {
  return Math.min(6500, Math.max(2400, 1500 + text.length * 38));
}

/** Palabras gritadas: todo en mayúsculas (3 letras o más) o con signo de exclamación. */
export function isShout(word: string): boolean {
  const letters = word.replace(/[^\p{L}]/gu, '');
  if (letters.length >= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return true;
  return /!/.test(word);
}

/** Palabras de este largo no entran en un cartel angosto. */
const longWord = /\p{L}{10,}/gu;
/** La vocal que cierra una sílaba: lo que sigue arranca con una sola consonante, así que ahí se puede cortar. */
const syllableEnd = /[aeiouáéíóúü](?=[bcdfghjklmnñpqrstvxyz][aeiouáéíóúü])/giu;
/** Ni al principio ni al final quedan menos letras que estas. */
const minPiece = 3;

/**
 * Marca dónde se puede partir una palabra larga ("Comunica-ciones") con guiones opcionales: el
 * navegador los usa solo si no entra entera.
 */
export const softBreaks = (text: string): string =>
  text.replace(longWord, (word) =>
    word.replace(syllableEnd, (vowel, index: number) => {
      const before = index + 1;
      return before >= minPiece && word.length - before >= minPiece ? `${vowel}\u00ad` : vowel;
    }),
  );

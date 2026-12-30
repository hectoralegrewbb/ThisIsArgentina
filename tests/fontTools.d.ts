/** Las dos librerías con las que se arma la tipografía no traen tipos: acá va solo lo que usa el test. */
declare module 'opentype.js' {
  const opentype: { parse(buffer: ArrayBufferLike): { charToGlyph(char: string): { unicode?: number; advanceWidth?: number } } };
  export default opentype;
}
declare module 'wawoff2' {
  export function decompress(data: Uint8Array): Promise<Uint8Array>;
}

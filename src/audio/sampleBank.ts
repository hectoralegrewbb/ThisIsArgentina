import type { SfxId } from './sfxRecipes';

export type SampleLoader = (url: string) => Promise<ArrayBuffer>;

const fetchLoader: SampleLoader = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.arrayBuffer();
};

/**
 * Banco de efectos grabados. Se carga una sola vez, después del primer gesto (cuando ya hay
 * AudioContext). Cada archivo carga por su cuenta: si uno falla, ese efecto sigue con su receta.
 */
export class SampleBank {
  private readonly buffers = new Map<SfxId, AudioBuffer>();
  private loading: Promise<void> | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly urls: ReadonlyArray<readonly [SfxId, string]>,
    private readonly loader: SampleLoader = fetchLoader,
  ) {}

  load(): Promise<void> {
    this.loading ??= Promise.all(this.urls.map(([id, url]) => this.loadOne(id, url))).then(() => undefined);
    return this.loading;
  }

  get(id: SfxId): AudioBuffer | undefined {
    return this.buffers.get(id);
  }

  get size(): number {
    return this.buffers.size;
  }

  private async loadOne(id: SfxId, url: string): Promise<void> {
    try {
      const data = await this.loader(url);
      // Forma con callbacks: Safari viejo no devuelve promesa.
      const buffer = await new Promise<AudioBuffer>((resolve, reject) => {
        const maybe = this.ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
        maybe?.catch?.(reject);
      });
      this.buffers.set(id, buffer);
    } catch {
      // Sin archivo, sin red o formato raro: queda la receta por código.
    }
  }
}

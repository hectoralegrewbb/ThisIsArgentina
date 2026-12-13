/** Tema del menú de inicio: "Boleta de Pixel" (versión B), 8-bit con ritmo de murga. */
export const menuTrackUrl = `${import.meta.env.BASE_URL}music/boletaDePixel.mp3`;

/**
 * Pista grabada del menú: un <audio> en loop que pasa por el bus de música, así respeta el volumen
 * de Ajustes y la pausa. Entra y sale con fundido; se descarga recién la primera vez que suena.
 */
export class MenuTrack {
  private readonly audio: HTMLAudioElement;
  private readonly gain: GainNode;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly ctx: AudioContext, dest: AudioNode, url = menuTrackUrl) {
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'none';
    this.audio.src = url;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    ctx.createMediaElementSource(this.audio).connect(this.gain);
    this.gain.connect(dest);
  }

  play(fadeSec = 1.2): void {
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.stopTimer = null;
    this.fadeTo(1, fadeSec);
    if (this.audio.paused) void this.audio.play().catch(() => undefined);
  }

  /** Fundido al salir (al entrar a una partida); recién al final se pausa, y vuelve donde quedó. */
  stop(fadeSec = 1.2): void {
    if (this.audio.paused || this.stopTimer) return;
    this.fadeTo(0, fadeSec);
    this.stopTimer = setTimeout(() => {
      this.stopTimer = null;
      this.audio.pause();
    }, fadeSec * 1000 + 50);
  }

  private fadeTo(value: number, seconds: number): void {
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(value, now + seconds);
  }
}

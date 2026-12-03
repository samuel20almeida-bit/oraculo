/**
 * Camada multissensorial opcional: ambiência sonora sintetizada (Web Audio,
 * sem arquivos) e vibração curta. Tudo desligável; nada toca sem o usuário
 * ter ativado o som.
 */

export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drones: OscillatorNode[] = [];

  /** Inicia o fundo sonoro: duas senoides graves, quase imperceptíveis. */
  start(): void {
    if (this.ctx) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.2);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      filter.connect(master);
      for (const [freq, gain] of [[55, 0.05], [82.5, 0.03], [110.4, 0.015]] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        g.gain.value = gain;
        osc.connect(g).connect(filter);
        osc.start();
        this.drones.push(osc);
      }
      this.ctx = ctx;
      this.master = master;
      void ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  private tone(freq: number, at: number, duration: number, peak: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = this.ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  /** Sopro de ruído filtrado: a passagem de um estágio para o outro. */
  private whoosh(duration: number, from: number, to: number, peak: number): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const frames = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    const t = ctx.currentTime;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + duration * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
  }

  /** A cada estágio (1 a 4): um sopro e uma nota, em escala ascendente. */
  stage(n: number): void {
    const f = [220, 277.2, 329.6, 415.3][n - 1] ?? 220;
    this.whoosh(0.7, 300 + n * 120, 1400 + n * 300, 0.035);
    this.tone(f, 0.05, 1.4, 0.05);
    this.tone(f * 2, 0.05, 0.9, 0.012);
  }

  /** A esfera se abre: grave que sobe. */
  open(): void {
    this.whoosh(1.6, 180, 2400, 0.05);
    this.tone(110, 0, 1.8, 0.06);
    this.tone(164.8, 0.2, 1.6, 0.04);
  }

  /** Um número se fixa na tela: estalo curto, cada vez um pouco mais agudo. */
  tick(index: number): void {
    const f = 880 * Math.pow(2, Math.min(index, 11) / 12);
    this.tone(f, 0, 0.16, 0.035);
    this.tone(f * 2.01, 0, 0.08, 0.012);
  }

  /** Acorde aberto ao final da revelação. */
  reveal(): void {
    [440, 554.4, 659.3, 880, 1318.5].forEach((f, i) => this.tone(f, i * 0.07, 2.8, 0.034));
    this.tone(110, 0, 3, 0.05);
  }

  stop(): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    this.ctx = null;
    this.master = null;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      window.setTimeout(() => { this.drones.forEach((o) => { try { o.stop(); } catch { /* já parado */ } }); void ctx.close().catch(() => undefined); }, 1200);
    } catch { /* contexto já encerrado */ }
    this.drones = [];
  }
}

/** Vibração curta, onde o aparelho permitir. */
export function haptic(enabled: boolean, pattern: number | number[] = 12): void {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try { navigator.vibrate(pattern); } catch { /* sem suporte */ }
}

export type SoundName = 'blaster' | 'boom' | 'bigboom' | 'saber' | 'chime';

/** 全部用 Web Audio 合成，冇任何音檔 → 零授權風險 */
export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = false;

  async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.enabled = false;
      return false;
    }
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.45;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.enabled = this.ctx.state === 'running';
      return this.enabled;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  private noise(dur: number, freq: number, gain: number): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    dur: number,
    gain: number,
    delay = 0,
  ): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  play(name: SoundName, intensity = 1): void {
    if (!this.enabled || !this.ctx) return;
    const k = Math.min(1.5, Math.max(0.3, intensity));
    switch (name) {
      case 'blaster':
        this.tone('sawtooth', 1900, 260, 0.13, 0.12 * k);
        this.noise(0.06, 2400, 0.05 * k);
        break;
      case 'boom':
        this.noise(0.5, 420, 0.3 * k);
        this.tone('sine', 110, 42, 0.4, 0.25 * k);
        break;
      case 'bigboom':
        this.noise(1.2, 320, 0.45 * k);
        this.tone('sine', 80, 28, 1.0, 0.4 * k);
        this.tone('triangle', 220, 60, 0.5, 0.15 * k);
        break;
      case 'saber':
        this.tone('sawtooth', 92, 96, 0.7, 0.12 * k);
        this.tone('sawtooth', 138, 141, 0.7, 0.1 * k);
        this.noise(0.7, 900, 0.04 * k);
        break;
      case 'chime':
        this.tone('sine', 880, 880, 0.18, 0.14 * k);
        this.tone('sine', 1320, 1320, 0.28, 0.12 * k, 0.12);
        break;
    }
  }
}

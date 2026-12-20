/**
 * 星戰風格合成音效（全部 Web Audio 合成，零音檔 → 零授權風險）
 * 公開介面同舊版 Ge 一致：isEnabled / enable / disable / setVolume / strike / charge / confirm
 * 另外加 boom() 俾清算用。
 */
export type Side = 'buy' | 'sell';

const MAX_VOICES = 64; // 安全閥：同時最多幾多個發聲節點，防止極端爆量時瀏覽器頂唔順

export class StarWarsAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = false;
  private volume = 0.675;
  private active = 0;

  get isEnabled(): boolean {
    return this.enabled;
  }

  async enable(): Promise<boolean> {
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 1;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.enabled = this.ctx.state === 'running';
      if (this.enabled) this.confirm();
      return this.enabled;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    void this.ctx?.suspend();
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v / 100));
  }

  /** 只檢查「開咗同未爆上限」；實際節點數喺 tone()/noise() 入面逐個計 */
  private voice(): boolean {
    return this.enabled && !!this.ctx && !!this.master && this.active < MAX_VOICES;
  }

  private release(node: AudioScheduledSourceNode): void {
    node.onended = () => {
      this.active = Math.max(0, this.active - 1);
    };
  }

  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    dur: number,
    gain: number,
    delay = 0,
    cutoff?: number,
    attack = 0.005,
  ): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, from), t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (cutoff) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cutoff, t0);
      o.connect(f).connect(g);
    } else {
      o.connect(g);
    }
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
    this.active++;
    this.release(o);
  }

  private noise(dur: number, cutoff: number, gain: number, delay = 0, type: BiquadFilterType = 'lowpass'): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(cutoff, t0);
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, gain), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    this.active++;
    this.release(src);
  }

  /** 成交：爆能槍「pew」—— 高頻下掃 + 短噪音；買方較亮、賣方較暗 */
  strike(side: Side, heavy: boolean): void {
    if (!this.voice()) return;
    const v = this.volume;
    const hi = side === 'buy' ? 2100 : 1500;
    const lo = side === 'buy' ? 420 : 260;
    const dur = heavy ? 0.16 : 0.05;
    const g = (heavy ? 0.2 : 0.055) * v;
    this.tone('sawtooth', hi, lo, dur, g, 0, heavy ? 5200 : 4200);
    this.noise(dur * 0.6, 2600, g * 0.5, 0, 'bandpass');
    if (heavy) this.tone('sine', 140, 50, 0.18, g * 1.2);
  }

  /** 衝鋒：銅管感號角（兩條 detuned sawtooth + lowpass），兩個音上行 */
  charge(side: Side): void {
    if (!this.voice()) return;
    const base = side === 'buy' ? 392 : 294;
    const g = 0.16 * this.volume;
    for (const [mult, delay, dur] of [
      [1, 0, 0.2],
      [1.335, 0.15, 0.36],
    ] as const) {
      this.tone('sawtooth', base * mult * 1.004, base * mult * 1.004, dur, g, delay, 1900, 0.03);
      this.tone('sawtooth', base * mult * 0.996, base * mult * 0.996, dur, g, delay, 1900, 0.03);
    }
  }

  /** 開啟音效：光劍嗡鳴（92Hz + 138Hz 兩條 sawtooth，slow attack） */
  confirm(): void {
    if (!this.voice()) return;
    const g = 0.13 * this.volume;
    this.tone('sawtooth', 92, 96, 0.7, g, 0, 900, 0.08);
    this.tone('sawtooth', 138, 141, 0.7, g * 0.8, 0, 900, 0.08);
    this.noise(0.7, 900, g * 0.25);
  }

  /** 清算：爆炸（低通噪音 + sub bass） */
  boom(size = 1): void {
    if (!this.voice()) return;
    const g = Math.min(0.5, 0.22 * Math.max(0.4, size)) * this.volume;
    this.noise(1.0, 380, g);
    this.tone('sine', 90, 28, 0.9, g * 1.1);
  }
}

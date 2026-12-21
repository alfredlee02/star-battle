/**
 * 走勢數據：最近 250 根 1 分鐘現貨 K 線（約 4 小時）＋ 1 小時波峰波谷支持／壓力。
 * 只提供數據畀戰場價位軸，唔再畫獨立 K 線條。
 * 讀唔到就標記 fail，唔保留上一份數據。
 */

export interface Kline {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TrendLevels {
  resistance: number[];
  support: number[];
}

export interface PriceRange {
  low: number;
  high: number;
  last: number;
}

export interface TrendSnapshot {
  state: 'loading' | 'ok' | 'fail';
  failMsg: string;
  bars: Kline[] | null;
  hourly: Kline[] | null;
  levels: TrendLevels;
  range: PriceRange | null;
  updatedAt: number;
}

export const TREND_BARS = 250;
export const HOURLY_BARS = 240;
const SWING_BARS = 2;
const CLUSTER_PCT = 0.002;
const MAX_RES = 2;
const MAX_SUP = 2;
const REFRESH_MS = 30_000;
const KLINE_HOSTS = ['https://data-api.binance.vision', 'https://api.binance.com'];

async function fetchKlines(symbol: string, interval: string, limit: number): Promise<Kline[]> {
  let lastErr: unknown = null;
  for (const host of KLINE_HOSTS) {
    try {
      const r = await fetch(`${host}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`, {
        cache: 'no-store',
      });
      if (!r.ok) throw new Error(`klines ${r.status}`);
      const rows = (await r.json()) as unknown[][];
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('klines empty');
      return rows.map((k) => ({
        time: Number(k[0]),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[7]),
      }));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error('klines failed');
}

/** 1 小時 K 線波峰波谷 → 合併相近價位 → 現價上下各最多 2 條 */
export function computeLevels(hourly: Kline[], price: number): TrendLevels {
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = SWING_BARS; i < hourly.length - SWING_BARS; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = 1; j <= SWING_BARS; j++) {
      if (hourly[i].high <= hourly[i - j].high || hourly[i].high <= hourly[i + j].high) isHigh = false;
      if (hourly[i].low >= hourly[i - j].low || hourly[i].low >= hourly[i + j].low) isLow = false;
    }
    if (isHigh) highs.push(hourly[i].high);
    if (isLow) lows.push(hourly[i].low);
  }
  const cluster = (vals: number[]): number[] => {
    const sorted = [...vals].sort((a, b) => a - b);
    const out: { sum: number; n: number }[] = [];
    for (const v of sorted) {
      const last = out[out.length - 1];
      if (last && Math.abs(v - last.sum / last.n) / (last.sum / last.n) <= CLUSTER_PCT) {
        last.sum += v;
        last.n++;
      } else out.push({ sum: v, n: 1 });
    }
    return out.map((c) => c.sum / c.n);
  };
  const resistance = cluster(highs)
    .filter((v) => v > price)
    .sort((a, b) => a - b)
    .slice(0, MAX_RES);
  const support = cluster(lows)
    .filter((v) => v < price)
    .sort((a, b) => b - a)
    .slice(0, MAX_SUP);
  return { resistance, support };
}

/** 近 4 小時高低＋近距離支持壓力，定戰場價位闊度 */
export function computePriceRange(bars: Kline[], levels: TrendLevels): PriceRange {
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bars) {
    lo = Math.min(lo, b.low);
    hi = Math.max(hi, b.high);
  }
  const last = bars[bars.length - 1].close;
  const span0 = hi - lo || hi * 0.001 || 1;
  for (const v of [...levels.resistance, ...levels.support]) {
    if (v > hi && v - hi < span0 * 0.6) hi = v;
    if (v < lo && lo - v < span0 * 0.6) lo = v;
  }
  const pad = (hi - lo) * 0.06 || 1;
  lo -= pad;
  hi += pad;
  return { low: lo, high: hi, last };
}

/** v0.2.20：BTC 戰場最少闊度（點）。XAUT 唔套用 */
export const BTC_MIN_SPAN = 3500;

/**
 * BTC：闊度細過最少闊度時，以現價（range.last）為中心向兩邊拉開到最少闊度；
 * 原本已經夠闊就保留，唔收窄。其他品種原樣返回。
 */
export function applyMinSpan(range: PriceRange, symbol: string): PriceRange {
  if (symbol !== 'BTCUSDT') return range;
  if (range.high - range.low >= BTC_MIN_SPAN) return range;
  const half = BTC_MIN_SPAN / 2;
  return { low: range.last - half, high: range.last + half, last: range.last };
}

export type TrendListener = (snap: TrendSnapshot) => void;

/** 走勢數據源（無畫面） */
export class TrendStrip {
  private bars: Kline[] | null = null;
  private hourly: Kline[] | null = null;
  private levels: TrendLevels = { resistance: [], support: [] };
  private range: PriceRange | null = null;
  private state: 'loading' | 'ok' | 'fail' = 'loading';
  private failMsg = '';
  private updatedAt = 0;
  private timer: number | null = null;
  private gen = 0;
  private symbol = '';
  private listeners = new Set<TrendListener>();

  constructor(_host?: HTMLElement | null) {
    /* host 可選：舊版有 DOM，而家只做數據 */
    if (_host) {
      _host.replaceChildren();
      _host.style.display = 'none';
      _host.setAttribute('aria-hidden', 'true');
    }
  }

  onChange(fn: TrendListener): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  start(symbol: string): void {
    this.stop();
    this.symbol = symbol;
    this.bars = null;
    this.hourly = null;
    this.levels = { resistance: [], support: [] };
    this.range = null;
    this.state = 'loading';
    this.failMsg = '';
    this.notify();
    void this.load();
    this.timer = window.setInterval(() => void this.load(), REFRESH_MS);
  }

  stop(): void {
    this.gen++;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  snapshot(): TrendSnapshot {
    return {
      state: this.state,
      failMsg: this.failMsg,
      bars: this.bars,
      hourly: this.hourly,
      levels: this.levels,
      range: this.range,
      updatedAt: this.updatedAt,
    };
  }

  private notify(): void {
    const snap = this.snapshot();
    for (const fn of this.listeners) fn(snap);
  }

  private async load(): Promise<void> {
    const g = this.gen;
    try {
      const [m1, h1] = await Promise.all([
        fetchKlines(this.symbol, '1m', TREND_BARS),
        fetchKlines(this.symbol, '1h', HOURLY_BARS),
      ]);
      if (g !== this.gen) return;
      this.bars = m1;
      this.hourly = h1;
      this.levels = computeLevels(h1, m1[m1.length - 1].close);
      this.range = applyMinSpan(computePriceRange(m1, this.levels), this.symbol);
      this.state = 'ok';
      this.failMsg = '';
      this.updatedAt = Date.now();
    } catch {
      if (g !== this.gen) return;
      this.bars = null;
      this.hourly = null;
      this.levels = { resistance: [], support: [] };
      this.range = null;
      this.state = 'fail';
      this.failMsg = '走勢讀取失敗（Binance K 線攞唔到），30 秒後再試。唔會用舊數據頂住。';
    }
    this.notify();
  }

  debug(): unknown {
    return {
      state: this.state,
      bars: this.bars?.length ?? 0,
      hourly: this.hourly?.length ?? 0,
      last: this.bars ? this.bars[this.bars.length - 1].close : null,
      levels: this.levels,
      range: this.range,
      updatedAt: this.updatedAt,
    };
  }
}

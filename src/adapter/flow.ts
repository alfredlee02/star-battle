/**
 * 成交聚合器（取代舊版 nt）—— 輸出格式完全對齊舊版 HUD / 戰場所需，
 * 另外多出「大單 vs 散單分歧」同清算累計。
 * 時間單位：trade.time / now 用「秒」，deltas.at 用「毫秒」（同舊版一致）。
 */
export type Side = 'buy' | 'sell';
export type Tier = 'infantry' | 'grenade' | 'armor' | 'artillery' | 'air';

export const TIERS: { tier: Tier; min: number; zh: string }[] = [
  { tier: 'infantry', min: 0, zh: '步兵' },
  { tier: 'grenade', min: 1e4, zh: '手榴彈' },
  { tier: 'armor', min: 5e4, zh: '炮擊' },
  { tier: 'artillery', min: 25e4, zh: '重炮' },
  { tier: 'air', min: 1e6, zh: '空襲' },
];

export const WINDOW_S = 60;
/**
 * 「未來成交」容忍度。舊版用 2 秒，但實測本機時鐘比 Binance 慢約 2.1 秒，
 * 令所有成交都被當成「未來」而丟棄（787 筆全部 rejected）。放寬到 15 秒。
 */
export const FUTURE_TOLERANCE_S = 15;
/** 清算視覺下限：實測 10 分鐘 47 單，55% 細過 $1k、中位數 $785 */
export const LIQ_MIN_VISUAL = 5_000;
/** 分歧指標最低樣本數 */
export const DIVERGENCE_MIN_SAMPLES = 20;

export function tierOf(notional: number): Tier {
  let t: Tier = 'infantry';
  for (const x of TIERS) if (notional >= x.min) t = x.tier;
  return t;
}

export interface TradeIn {
  id: string;
  side: Side;
  notional: number;
  time: number; // 秒
  price: number;
}

export interface FlowEvent {
  id: string;
  side: Side;
  notional: number;
  heavy: boolean;
  tier: Tier;
  price: number;
}

export interface FlowDelta {
  side: Side;
  notional: number;
  at: number; // 毫秒
}

export interface FlowBucket {
  start: number;
  buy: number;
  sell: number;
}

export interface FlowSnapshot {
  buy: number;
  sell: number;
  count: number;
  firstTime: number;
  lastTime: number;
  windowSeconds: number;
  buckets: FlowBucket[];
  largest: { time: number; side: Side; amount: number; price: number } | null;
}

export interface FlowExtras {
  takerFlow: number; // -1..1 按金額
  retailFlow: number; // -1..1 按筆數
  divergence: number; // takerFlow − retailFlow，範圍 ±2
  samples: number;
  buyCount: number;
  sellCount: number;
}

export interface LiqStats {
  longUsd: number; // 多單被強平累計
  shortUsd: number; // 空單被強平累計
  biggest: number;
  events: number;
  lastSide: Side | null;
  lastNotional: number;
}

interface Sec {
  buy: number;
  sell: number;
  buyCount: number;
  sellCount: number;
  largest: TradeIn;
  first: number;
  last: number;
}

export class Flow {
  private seconds = new Map<number, Sec>();
  private seen = new Set<string>();
  private lastBySide: Partial<Record<Side, TradeIn>> = {};
  lastTrade: TradeIn | null = null;
  /** 最新成交時間（秒）。用嚟做窗口錨點，避免時鐘偏差令「未來成交」唔入窗口 */
  private anchorSec = 0;
  extras: FlowExtras = {
    takerFlow: 0,
    retailFlow: 0,
    divergence: 0,
    samples: 0,
    buyCount: 0,
    sellCount: 0,
  };
  liq: LiqStats = {
    longUsd: 0,
    shortUsd: 0,
    biggest: 0,
    events: 0,
    lastSide: null,
    lastNotional: 0,
  };

  reset(): void {
    this.seconds.clear();
    this.seen.clear();
    this.lastBySide = {};
    this.lastTrade = null;
    this.anchorSec = 0;
    this.extras = {
      takerFlow: 0,
      retailFlow: 0,
      divergence: 0,
      samples: 0,
      buyCount: 0,
      sellCount: 0,
    };
    this.liq = { longUsd: 0, shortUsd: 0, biggest: 0, events: 0, lastSide: null, lastNotional: 0 };
  }

  ingest(
    trades: TradeIn[],
    nowSec: number,
  ): { events: FlowEvent[]; deltas: FlowDelta[]; flow: FlowSnapshot } {
    const events: FlowEvent[] = [];
    const byMs = new Map<number, { buy: number; sell: number }>();
    const floor = nowSec - WINDOW_S;
    for (const t of trades) {
      if (
        this.seen.has(t.id) ||
        !Number.isFinite(t.time) ||
        t.time < floor - 2 ||
        t.time > nowSec + FUTURE_TOLERANCE_S ||
        !Number.isFinite(t.notional) ||
        t.notional <= 0
      ) {
        continue;
      }
      this.seen.add(t.id);
      if (
        !this.lastTrade ||
        t.time > this.lastTrade.time ||
        (t.time === this.lastTrade.time && t.id > this.lastTrade.id)
      ) {
        this.lastTrade = t;
      }
      this.lastBySide[t.side] = t;
      if (t.time > this.anchorSec) this.anchorSec = t.time;
      const sec = Math.floor(t.time);
      let s = this.seconds.get(sec);
      if (!s) {
        s = { buy: 0, sell: 0, buyCount: 0, sellCount: 0, largest: t, first: t.time, last: t.time };
        this.seconds.set(sec, s);
      }
      s[t.side] += t.notional;
      if (t.side === 'buy') s.buyCount++;
      else s.sellCount++;
      s.first = Math.min(s.first, t.time);
      s.last = Math.max(s.last, t.time);
      if (t.notional > s.largest.notional) s.largest = t;
      const ms = Math.round(t.time * 1000);
      const g = byMs.get(ms) ?? { buy: 0, sell: 0 };
      g[t.side] += t.notional;
      byMs.set(ms, g);
      const tier = tierOf(t.notional);
      events.push({ id: t.id, side: t.side, notional: t.notional, heavy: tier !== 'infantry', tier, price: t.price });
    }
    const pruneBefore = Math.floor(Math.max(nowSec, this.anchorSec)) - WINDOW_S;
    for (const k of [...this.seconds.keys()]) {
      if (k < pruneBefore) this.seconds.delete(k);
    }
    if (this.seen.size > 8000) this.seen = new Set([...this.seen].slice(-4000));
    const deltas: FlowDelta[] = [];
    for (const [at, v] of byMs) {
      if (v.buy > 0) deltas.push({ side: 'buy', notional: v.buy, at });
      if (v.sell > 0) deltas.push({ side: 'sell', notional: v.sell, at });
    }
    const flow = this.snapshot(nowSec);
    return { events, deltas, flow };
  }

  snapshot(nowSec: number): FlowSnapshot {
    // 錨點 = max(本機 now, 最新成交時間)。時鐘慢過交易所時，成交時間會「喺未來」，
    // 若窗口跟本機 now 就會漏咗最近幾秒（XAUT 實測：price 更新咗但 60 秒窗口 0 筆）。
    const anchor = Math.max(nowSec, this.anchorSec);
    const startSec = Math.floor(anchor) - WINDOW_S + 1;
    const endSec = Math.floor(anchor);
    let buy = 0;
    let sell = 0;
    let buyCount = 0;
    let sellCount = 0;
    let count = 0;
    let firstTime = anchor;
    let lastTime = anchor - WINDOW_S;
    let largest: TradeIn | null = null;
    for (let f = startSec; f <= endSec; f++) {
      const s = this.seconds.get(f);
      if (!s) continue;
      buy += s.buy;
      sell += s.sell;
      buyCount += s.buyCount;
      sellCount += s.sellCount;
      count++;
      firstTime = Math.min(firstTime, s.first);
      lastTime = Math.max(lastTime, s.last);
      if (!largest || s.largest.notional > largest.notional) largest = s.largest;
    }
    const buckets: FlowBucket[] = [];
    for (let f = 5; f >= 0; f--) {
      const bStart = endSec - f * 10 - 9;
      let b = 0;
      let s2 = 0;
      for (let v = bStart; v < bStart + 10; v++) {
        const sec = this.seconds.get(v);
        if (sec) {
          b += sec.buy;
          s2 += sec.sell;
        }
      }
      buckets.push({ start: bStart, buy: b, sell: s2 });
    }
    const takerFlow = buy + sell > 0 ? (buy - sell) / (buy + sell) : 0;
    const retailFlow = buyCount + sellCount > 0 ? (buyCount - sellCount) / (buyCount + sellCount) : 0;
    this.extras = {
      takerFlow,
      retailFlow,
      divergence: takerFlow - retailFlow,
      samples: buyCount + sellCount,
      buyCount,
      sellCount,
    };
    return {
      buy,
      sell,
      count,
      firstTime,
      lastTime,
      windowSeconds: WINDOW_S,
      buckets,
      largest: largest
        ? { time: largest.time, side: largest.side, amount: largest.notional, price: largest.price }
        : null,
    };
  }

  fills(): Partial<Record<Side, TradeIn>> {
    return this.lastBySide;
  }

  /** 清算：side = 被平倉嘅倉位方向（buy = 多單被平） */
  ingestLiq(side: Side, notional: number): void {
    this.liq.events++;
    if (side === 'buy') this.liq.longUsd += notional;
    else this.liq.shortUsd += notional;
    if (notional > this.liq.biggest) this.liq.biggest = notional;
    this.liq.lastSide = side;
    this.liq.lastNotional = notional;
  }
}

import type { DepthSnapshot, LiqTick, Side, TradeTick } from '../data/types.js';

export type Tier = 'infantry' | 'grenade' | 'cannon' | 'heavy' | 'air';

export const TIERS: { tier: Tier; min: number; zh: string }[] = [
  { tier: 'infantry', min: 0, zh: '步兵' },
  { tier: 'grenade', min: 1e4, zh: '手榴彈' },
  { tier: 'cannon', min: 5e4, zh: '炮擊' },
  { tier: 'heavy', min: 25e4, zh: '重炮' },
  { tier: 'air', min: 1e6, zh: '空襲' },
];

export function tierOf(notional: number): Tier {
  let t: Tier = 'infantry';
  for (const x of TIERS) if (notional >= x.min) t = x.tier;
  return t;
}

const WINDOW_S = 60; // 滾動窗口（秒）
/** 清算視覺下限：細過呢個金額唔出爆炸（實測 55% 清算細過 $1k，中位數 $785） */
export const LIQ_MIN_VISUAL = 5_000;
/** 分歧指標最低樣本數：太少會變噪 */
export const DIVERGENCE_MIN_SAMPLES = 20;
const EXPLOSION_TTL_MS = 2500;
const MAX_EXPLOSIONS = 80;

export interface Explosion {
  id: number;
  kind: 'trade' | 'liq';
  side: Side;
  notional: number;
  tier: Tier;
  time: number;
}

export interface SimSnapshot {
  time: number;
  pressure: number; // -1..1，正 = 多軍
  frontline: number; // 0..1 畫面位置，0.5 = 中間
  takerFlow: number; // -1..1 按金額
  retailFlow: number; // -1..1 按筆數
  divergence: number; // 大單流向 − 散單流向
  depthImbalance: number; // -1..1
  buyUsd: number;
  sellUsd: number;
  buyCount: number;
  sellCount: number;
  bidUsd: number;
  askUsd: number;
  lastPrice: number;
  buyUnits: number;
  sellUnits: number;
  explosions: Explosion[];
  liqLong: number; // 多單被強平累計 USD
  liqShort: number; // 空單被強平累計 USD
  biggestLiq: number;
  liqEvents: number;
}

interface Bucket {
  buyUsd: number;
  sellUsd: number;
  buyCount: number;
  sellCount: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 深度 → 單位數量（log 映射） */
export function unitsFor(usd: number): number {
  if (!(usd > 0)) return 0;
  return clamp(Math.round((Math.log10(usd) - 5.5) * 40), 0, 150);
}

export class Sim {
  private buckets = new Map<number, Bucket>();
  private explosions: Explosion[] = [];
  private nextId = 1;
  private pressure = 0;
  private depth: DepthSnapshot | null = null;
  private lastPrice = 0;
  private liqLong = 0;
  private liqShort = 0;
  private biggestLiq = 0;
  private liqEvents = 0;

  ingestTrade(t: TradeTick): void {
    const sec = Math.floor(t.time / 1000);
    const b = this.buckets.get(sec) ?? { buyUsd: 0, sellUsd: 0, buyCount: 0, sellCount: 0 };
    if (t.side === 'buy') {
      b.buyUsd += t.notional;
      b.buyCount++;
    } else {
      b.sellUsd += t.notional;
      b.sellCount++;
    }
    this.buckets.set(sec, b);
    this.lastPrice = t.price;
    if (t.notional >= 1e4) {
      this.pushExplosion('trade', t.side, t.notional, t.time);
    }
  }

  ingestLiq(l: LiqTick): void {
    this.liqEvents++;
    if (l.side === 'buy') this.liqLong += l.notional; // 多單被強平
    else this.liqShort += l.notional; // 空單被強平
    if (l.notional > this.biggestLiq) this.biggestLiq = l.notional;
    if (l.notional >= LIQ_MIN_VISUAL) this.pushExplosion('liq', l.side, l.notional, l.time);
  }

  ingestDepth(d: DepthSnapshot): void {
    this.depth = d;
  }

  private pushExplosion(kind: 'trade' | 'liq', side: Side, notional: number, time: number): void {
    this.explosions.push({ id: this.nextId++, kind, side, notional, tier: tierOf(notional), time });
    if (this.explosions.length > MAX_EXPLOSIONS) this.explosions.splice(0, this.explosions.length - MAX_EXPLOSIONS);
  }

  tick(now = Date.now()): SimSnapshot {
    const secNow = Math.floor(now / 1000);
    for (const k of this.buckets.keys()) {
      if (k < secNow - WINDOW_S) this.buckets.delete(k);
    }
    let buyUsd = 0;
    let sellUsd = 0;
    let buyCount = 0;
    let sellCount = 0;
    for (const b of this.buckets.values()) {
      buyUsd += b.buyUsd;
      sellUsd += b.sellUsd;
      buyCount += b.buyCount;
      sellCount += b.sellCount;
    }
    const takerFlow = buyUsd + sellUsd > 0 ? (buyUsd - sellUsd) / (buyUsd + sellUsd) : 0;
    const retailFlow = buyCount + sellCount > 0 ? (buyCount - sellCount) / (buyCount + sellCount) : 0;
    const divergence = takerFlow - retailFlow;
    const d = this.depth;
    const bidUsd = d?.bidUsd ?? 0;
    const askUsd = d?.askUsd ?? 0;
    const depthImbalance = bidUsd + askUsd > 0 ? (bidUsd - askUsd) / (bidUsd + askUsd) : 0;

    const target = clamp(0.55 * takerFlow + 0.3 * depthImbalance + 0.15 * divergence, -1, 1);
    this.pressure += (target - this.pressure) * 0.15; // 平滑，避免前線跳動

    this.explosions = this.explosions.filter((e) => now - e.time < EXPLOSION_TTL_MS);

    return {
      time: now,
      pressure: this.pressure,
      frontline: 0.5 + 0.35 * this.pressure,
      takerFlow,
      retailFlow,
      divergence,
      depthImbalance,
      buyUsd,
      sellUsd,
      buyCount,
      sellCount,
      bidUsd,
      askUsd,
      lastPrice: this.lastPrice,
      buyUnits: unitsFor(bidUsd),
      sellUnits: unitsFor(askUsd),
      explosions: this.explosions,
      liqLong: this.liqLong,
      liqShort: this.liqShort,
      biggestLiq: this.biggestLiq,
      liqEvents: this.liqEvents,
    };
  }
}

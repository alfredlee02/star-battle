/**
 * 現貨掛單 → 戰場價位直欄企兵。
 * 厚度相對同一畫面最厚欄（唔用固定美元門檻）。
 */
export type Side = 'buy' | 'sell';

export interface Level {
  price: number;
  qty: number;
}

export interface BookColumn {
  index: number;
  lo: number;
  hi: number;
  mid: number;
  side: Side;
  usd: number;
  ratio: number;
  xFrac: number;
  hasVehicle: boolean;
  artillery: boolean;
  heavy: boolean;
  superheavy: boolean;
  soldierCount: number;
}

/** 相對最厚欄：≥ 呢個比例先出載具 */
export const VEHICLE_RATIO = 0.25;
/** 相對最厚欄：≥ 呢個比例改出炮兵載具 */
export const ARTILLERY_RATIO = 0.55;
/** 相對最厚欄：≥ 呢個比例改出重型載具（預覽門檻） */
export const HEAVY_RATIO = 0.75;
/** 相對最厚欄：≥ 呢個比例改出超重載具（預覽門檻） */
export const SUPER_RATIO = 0.92;
/** 低過呢個比例當空欄（太薄睇唔清） */
export const MIN_RATIO = 0.02;

function sumUsd(levels: Level[], lo: number, hi: number): number {
  let s = 0;
  for (const lv of levels) {
    if (lv.price >= lo && lv.price < hi) s += lv.price * lv.qty;
  }
  return s;
}

export function buildColumns(
  bids: Level[],
  asks: Level[],
  rangeLo: number,
  rangeHi: number,
  midPrice: number,
  widthPx: number,
): BookColumn[] {
  if (!(rangeHi > rangeLo) || !(midPrice > 0) || widthPx <= 0) return [];
  const nCols = Math.max(16, Math.min(36, Math.floor(widthPx / 30)));
  const span = rangeHi - rangeLo;
  const raw: Omit<BookColumn, 'ratio' | 'hasVehicle' | 'artillery' | 'heavy' | 'superheavy' | 'soldierCount'>[] = [];

  for (let i = 0; i < nCols; i++) {
    const lo = rangeLo + (span * i) / nCols;
    const hi = rangeLo + (span * (i + 1)) / nCols;
    const mid = (lo + hi) / 2;
    const xFrac = (i + 0.5) / nCols;
    if (hi <= midPrice) {
      raw.push({
        index: i,
        lo,
        hi,
        mid,
        side: 'buy',
        usd: sumUsd(bids, lo, hi),
        xFrac,
      });
    } else if (lo >= midPrice) {
      raw.push({
        index: i,
        lo,
        hi,
        mid,
        side: 'sell',
        usd: sumUsd(asks, lo, hi),
        xFrac,
      });
    } else {
      // 跨越現價：左半買、右半賣分開計，用較大嗰邊做呢欄
      const bidUsd = sumUsd(bids, lo, midPrice);
      const askUsd = sumUsd(asks, midPrice, hi);
      if (bidUsd >= askUsd) {
        raw.push({ index: i, lo, hi: midPrice, mid: (lo + midPrice) / 2, side: 'buy', usd: bidUsd, xFrac: Math.min(xFrac, (midPrice - rangeLo) / span - 0.01) });
      } else {
        raw.push({ index: i, lo: midPrice, hi, mid: (midPrice + hi) / 2, side: 'sell', usd: askUsd, xFrac: Math.max(xFrac, (midPrice - rangeLo) / span + 0.01) });
      }
    }
  }

  const maxUsd = Math.max(0, ...raw.map((c) => c.usd));
  return raw.map((c) => {
    const ratio = maxUsd > 0 ? c.usd / maxUsd : 0;
    if (ratio < MIN_RATIO || c.usd <= 0) {
      return { ...c, ratio: 0, hasVehicle: false, artillery: false, heavy: false, superheavy: false, soldierCount: 0 };
    }
    const hasVehicle = ratio >= VEHICLE_RATIO;
    const artillery = ratio >= ARTILLERY_RATIO;
    const heavy = ratio >= HEAVY_RATIO;
    const superheavy = ratio >= SUPER_RATIO;
    const soldierCount = Math.max(1, Math.min(8, Math.round(ratio * 8)));
    return { ...c, ratio, hasVehicle, artillery, heavy, superheavy, soldierCount };
  });
}

export function priceToFrac(price: number, lo: number, hi: number): number {
  if (!(hi > lo) || !Number.isFinite(price)) return 0.5;
  const t = (price - lo) / (hi - lo);
  return Math.min(0.97, Math.max(0.03, t));
}

export type Side = 'buy' | 'sell';
export type Venue = 'Binance' | 'OKX';
export type FeedStatus = 'connecting' | 'live' | 'retrying' | 'error';

export interface SymbolSpec {
  key: 'BTC' | 'XAUT';
  label: string;
  binance: string; // BTCUSDT
  okx: string; // BTC-USDT
}

export interface TradeTick {
  id: string;
  time: number; // ms
  side: Side; // 主動方向：buy = 主動買入
  notional: number; // USDT
  price: number;
  venue: Venue;
}

export interface LiqTick {
  id: string;
  time: number;
  side: Side; // 被平倉嘅倉位方向：buy = 多單被強平（強制賣出）、sell = 空單被強平
  notional: number;
  price: number;
}

export interface DepthLevel {
  price: number;
  qty: number;
}

export interface DepthSnapshot {
  time: number;
  mid: number;
  bids: DepthLevel[]; // 由近到遠
  asks: DepthLevel[];
  bidUsd: number; // 距中間價 ±0.3% 以內嘅 USD 總和
  askUsd: number;
  covered: boolean; // 本地簿兩邊都覆蓋到 ±0.3%
}

export interface FarDepth {
  time: number;
  mid: number;
  bids: { price: number; cumUsd: number }[];
  asks: { price: number; cumUsd: number }[];
  bidUsd: number;
  askUsd: number;
}

/** 現貨本地掛單簿：每檔數量，用嚟企兵 */
export interface SpotBookSnapshot {
  time: number;
  mid: number;
  bids: DepthLevel[]; // 由高到低（最佳買一先）
  asks: DepthLevel[]; // 由低到高（最佳賣一先）
}

export interface FeedState {
  trades: FeedStatus;
  depth: FeedStatus;
  spotBook: FeedStatus;
  liq: FeedStatus;
  venue: Venue;
}

export interface FeedHandlers {
  onTrade(t: TradeTick): void;
  onLiq(l: LiqTick): void;
  onDepth(d: DepthSnapshot): void;
  /** 期貨深度是否可用（連線 + 已同步）。false 時上層唔可以用上一份深度 */
  onDepthState?(ok: boolean): void;
  /** 現貨本地掛單簿（企兵用） */
  onSpotBook?(d: SpotBookSnapshot): void;
  /** 現貨掛單簿是否可用。false 時清走企兵，唔用舊簿頂住 */
  onSpotBookState?(ok: boolean): void;
  onFarDepth(d: FarDepth): void;
  onStatus(s: FeedState): void;
}

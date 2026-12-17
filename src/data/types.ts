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
  bidUsd: number; // 全部檔位 USD 總和
  askUsd: number;
}

export interface FarDepth {
  time: number;
  mid: number;
  bids: { price: number; cumUsd: number }[];
  asks: { price: number; cumUsd: number }[];
  bidUsd: number;
  askUsd: number;
}

export interface FeedState {
  trades: FeedStatus;
  depth: FeedStatus;
  liq: FeedStatus;
  venue: Venue;
}

export interface FeedHandlers {
  onTrade(t: TradeTick): void;
  onLiq(l: LiqTick): void;
  onDepth(d: DepthSnapshot): void;
  onFarDepth(d: FarDepth): void;
  onStatus(s: FeedState): void;
}

import type {
  DepthSnapshot,
  FarDepth,
  FeedHandlers,
  FeedState,
  FeedStatus,
  LiqTick,
  Side,
  SpotBookSnapshot,
  SymbolSpec,
  TradeTick,
} from './types.js';

const BACKOFF_MAX = 12_000;
/** 期貨近牆範圍：距離中間價 ±0.3% */
export const NEAR_PCT = 0.003;
const FAPI = 'https://fapi.binance.com';
const SPOT_API = 'https://api.binance.com';
const SPOT_WS = 'wss://data-stream.binance.vision/ws';
// 2026-04-23 起 Binance 退役舊 USD-M WS 路徑：depth → /public、成交/清算 → /market
const FWS_PUBLIC = 'wss://fstream.binance.com/public/ws';
const FWS_MARKET = 'wss://fstream.binance.com/market/ws';
const OKX_WS = 'wss://ws.okx.com/ws/v5/public';

/** 帶指數退避重連嘅 WebSocket 封裝 */
class Conn {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private timer: number | null = null;
  private disposed = false;

  constructor(
    private readonly url: string,
    private readonly onOpen: (send: (m: string) => void) => void,
    private readonly onMessage: (data: Record<string, unknown>) => void,
    private readonly onStatus: (s: FeedStatus) => void,
  ) {}

  open(): void {
    if (this.disposed) return;
    this.onStatus(this.attempt === 0 ? 'connecting' : 'retrying');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.schedule();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.disposed || this.ws !== ws) return;
      this.attempt = 0;
      this.onStatus('live');
      this.onOpen((m) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(m);
      });
    };
    ws.onmessage = (e) => {
      if (this.disposed || this.ws !== ws) return;
      try {
        this.onMessage(JSON.parse(String(e.data)) as Record<string, unknown>);
      } catch {
        /* 忽略格式異常訊息 */
      }
    };
    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      if (!this.disposed) this.schedule();
    };
    ws.onerror = () => {
      /* onclose 會跟住處理 */
    };
  }

  private schedule(): void {
    if (this.disposed) return;
    this.onStatus('retrying');
    const delay = Math.min(1000 * 2 ** Math.min(this.attempt, 4), BACKOFF_MAX);
    this.attempt++;
    this.timer = window.setTimeout(() => this.open(), delay);
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* noop */
      }
      this.ws = null;
    }
  }
}

function applyLevels(
  map: Map<number, number>,
  rows: [string, string][],
): void {
  for (const [p, q] of rows) {
    const P = Number(p);
    const Q = Number(q);
    if (Q === 0) map.delete(P);
    else map.set(P, Q);
  }
}

/** 期貨本地 order book：REST snapshot + diff stream 同步 */
class LocalBook {
  private bids = new Map<number, number>();
  private asks = new Map<number, number>();
  private lastUpdateId = 0;
  private lastU = 0;
  private buffer: Record<string, unknown>[] = [];
  synced = false;

  async sync(symbol: string): Promise<void> {
    this.synced = false;
    this.buffer = [];
    const r = await fetch(`${FAPI}/fapi/v1/depth?symbol=${symbol}&limit=1000`);
    if (!r.ok) throw new Error(`depth ${r.status}`);
    const snap = (await r.json()) as {
      lastUpdateId: number;
      bids: [string, string][];
      asks: [string, string][];
    };
    this.bids.clear();
    this.asks.clear();
    for (const [p, q] of snap.bids) this.bids.set(Number(p), Number(q));
    for (const [p, q] of snap.asks) this.asks.set(Number(p), Number(q));
    this.lastUpdateId = Number(snap.lastUpdateId);
    this.lastU = 0;
    const pending = this.buffer;
    this.buffer = [];
    for (const d of pending) this.push(d);
    this.synced = true;
  }

  /** 回傳 true 代表要重新同步 */
  push(d: Record<string, unknown>): boolean {
    if (!this.synced) {
      this.buffer.push(d);
      return false;
    }
    const u = Number(d.u);
    if (u <= this.lastUpdateId) return false;
    if (this.lastU !== 0 && Number(d.pu) !== this.lastU) return true;
    this.apply(d);
    return false;
  }

  private apply(d: Record<string, unknown>): void {
    applyLevels(this.bids, (d.b ?? []) as [string, string][]);
    applyLevels(this.asks, (d.a ?? []) as [string, string][]);
    this.lastU = Number(d.u);
  }

  /** 近牆：只加總距離中間價 ±NEAR_PCT 以內嘅掛單 */
  snapshot(nearPct = NEAR_PCT): DepthSnapshot {
    let bestBid = 0;
    let bestAsk = Infinity;
    for (const p of this.bids.keys()) if (p > bestBid) bestBid = p;
    for (const p of this.asks.keys()) if (p < bestAsk) bestAsk = p;
    const mid = bestBid > 0 && Number.isFinite(bestAsk) ? (bestBid + bestAsk) / 2 : 0;
    const lo = mid * (1 - nearPct);
    const hi = mid * (1 + nearPct);
    const bids: { price: number; qty: number }[] = [];
    const asks: { price: number; qty: number }[] = [];
    let bidUsd = 0;
    let askUsd = 0;
    let bidMin = Infinity;
    let askMax = 0;
    for (const [price, qty] of this.bids) {
      bidMin = Math.min(bidMin, price);
      if (mid > 0 && price >= lo) {
        bids.push({ price, qty });
        bidUsd += price * qty;
      }
    }
    for (const [price, qty] of this.asks) {
      askMax = Math.max(askMax, price);
      if (mid > 0 && price <= hi) {
        asks.push({ price, qty });
        askUsd += price * qty;
      }
    }
    bids.sort((x, y) => y.price - x.price);
    asks.sort((x, y) => x.price - y.price);
    const covered = mid > 0 && bidMin <= lo && askMax >= hi;
    return { time: Date.now(), mid, bids, asks, bidUsd, askUsd, covered };
  }
}

/**
 * 現貨本地 order book：REST snapshot + depth diff，保留每檔數量。
 * 用嚟企兵（唔用 30 秒累計遠牆）。
 */
class SpotLocalBook {
  private bids = new Map<number, number>();
  private asks = new Map<number, number>();
  private lastUpdateId = 0;
  private lastU = 0;
  private buffer: Record<string, unknown>[] = [];
  synced = false;

  async sync(symbol: string): Promise<void> {
    // 唔清 buffer：REST 期間 WS 繼續入嚟，之後先對 lastUpdateId 過濾
    this.synced = false;
    this.lastU = 0;
    const r = await fetch(SPOT_API + '/api/v3/depth?symbol=' + symbol + '&limit=5000');
    if (!r.ok) throw new Error('spot depth ' + r.status);
    const snap = (await r.json()) as {
      lastUpdateId: number;
      bids: [string, string][];
      asks: [string, string][];
    };
    this.bids.clear();
    this.asks.clear();
    for (const [p, q] of snap.bids) this.bids.set(Number(p), Number(q));
    for (const [p, q] of snap.asks) this.asks.set(Number(p), Number(q));
    this.lastUpdateId = Number(snap.lastUpdateId);
    const pending = this.buffer;
    this.buffer = [];
    this.synced = true;
    for (let i = 0; i < pending.length; i++) {
      if (this.push(pending[i])) {
        this.synced = false;
        this.buffer = pending.slice(i).concat(this.buffer);
        throw new Error('spot book gap after snapshot');
      }
    }
  }

  /** 回傳 true 代表要重新同步 */
  push(d: Record<string, unknown>): boolean {
    if (!this.synced) {
      this.buffer.push(d);
      if (this.buffer.length > 5000) this.buffer.splice(0, this.buffer.length - 4000);
      return false;
    }
    const U = Number(d.U);
    const u = Number(d.u);
    if (!Number.isFinite(U) || !Number.isFinite(u)) return false;
    if (u <= this.lastUpdateId) return false;
    if (this.lastU === 0) {
      if (U > this.lastUpdateId + 1) return true;
      if (u < this.lastUpdateId + 1) return false;
    } else if (U !== this.lastU + 1) {
      return true;
    }
    applyLevels(this.bids, (d.b ?? []) as [string, string][]);
    applyLevels(this.asks, (d.a ?? []) as [string, string][]);
    this.lastU = u;
    return false;
  }

  snapshot(): SpotBookSnapshot {
    let bestBid = 0;
    let bestAsk = Infinity;
    const bids: { price: number; qty: number }[] = [];
    const asks: { price: number; qty: number }[] = [];
    for (const [price, qty] of this.bids) {
      if (qty <= 0) continue;
      if (price > bestBid) bestBid = price;
      bids.push({ price, qty });
    }
    for (const [price, qty] of this.asks) {
      if (qty <= 0) continue;
      if (price < bestAsk) bestAsk = price;
      asks.push({ price, qty });
    }
    bids.sort((x, y) => y.price - x.price);
    asks.sort((x, y) => x.price - y.price);
    const mid = bestBid > 0 && Number.isFinite(bestAsk) ? (bestBid + bestAsk) / 2 : 0;
    return { time: Date.now(), mid, bids, asks };
  }
}


export class Feeds {
  private conns: Conn[] = [];
  private book = new LocalBook();
  private spotBook = new SpotLocalBook();
  private binanceTradeLive = false;
  private depthLive = false;
  private spotLive = false;
  private depthTimer: number | null = null;
  private spotTimer: number | null = null;
  private farTimer: number | null = null;
  private state: FeedState = {
    trades: 'connecting',
    depth: 'connecting',
    spotBook: 'connecting',
    liq: 'connecting',
    venue: 'Binance',
  };

  constructor(
    private readonly sym: SymbolSpec,
    private readonly h: FeedHandlers,
  ) {}

  start(): void {
    this.openTrades();
    this.openDepth();
    this.openSpotBook();
    this.openLiq();
    void this.pollFar();
    this.farTimer = window.setInterval(() => {
      void this.pollFar();
    }, 30_000);
    this.emit();
  }

  stop(): void {
    for (const c of this.conns) c.dispose();
    this.conns = [];
    if (this.depthTimer !== null) window.clearTimeout(this.depthTimer);
    this.depthTimer = null;
    if (this.spotTimer !== null) window.clearTimeout(this.spotTimer);
    this.spotTimer = null;
    if (this.farTimer !== null) window.clearInterval(this.farTimer);
    this.farTimer = null;
    this.book = new LocalBook();
    this.spotBook = new SpotLocalBook();
    this.spotLive = false;
    this.depthLive = false;
    this.h.onSpotBookState?.(false);
    this.h.onDepthState?.(false);
  }

  private emit(): void {
    this.h.onStatus({ ...this.state });
  }

  private openTrades(): void {
    const s = this.sym;
    const binance = new Conn(
      `${SPOT_WS}/${s.binance.toLowerCase()}@trade`,
      () => {},
      (d) => this.onBinanceTrade(d),
      (st) => {
        this.binanceTradeLive = st === 'live';
        this.state.trades = st;
        this.state.venue = 'Binance';
        this.emit();
      },
    );
    binance.open();
    this.conns.push(binance);

    const okx = new Conn(
      OKX_WS,
      (send) =>
        send(JSON.stringify({ op: 'subscribe', args: [{ channel: 'trades', instId: s.okx }] })),
      (d) => {
        if (this.binanceTradeLive) return;
        this.onOkxTrade(d);
      },
      (st) => {
        if (this.binanceTradeLive) return;
        this.state.trades = st;
        this.state.venue = 'OKX';
        this.emit();
      },
    );
    okx.open();
    this.conns.push(okx);
  }

  private onBinanceTrade(d: Record<string, unknown>): void {
    const price = Number(d.p);
    const qty = Number(d.q);
    if (!Number.isFinite(price) || !Number.isFinite(qty)) return;
    const t: TradeTick = {
      id: `B/${d.t}`,
      time: Number(d.T) || Number(d.E) || Date.now(),
      side: d.m === true ? 'sell' : 'buy',
      notional: price * qty,
      price,
      venue: 'Binance',
    };
    this.h.onTrade(t);
  }

  private onOkxTrade(d: Record<string, unknown>): void {
    const rows = (d.data ?? []) as Record<string, unknown>[];
    for (const r of rows) {
      const price = Number(r.px);
      const qty = Number(r.sz);
      if (!Number.isFinite(price) || !Number.isFinite(qty)) continue;
      const t: TradeTick = {
        id: `O/${r.tradeId}`,
        time: Number(r.ts) || Date.now(),
        side: r.side === 'sell' ? 'sell' : 'buy',
        notional: price * qty,
        price,
        venue: 'OKX',
      };
      this.h.onTrade(t);
    }
  }

  private openDepth(): void {
    const c = new Conn(
      `${FWS_PUBLIC}/${this.sym.binance.toLowerCase()}@depth@100ms`,
      () => {
        void this.resync();
      },
      (d) => this.onDepthDiff(d),
      (st) => {
        this.state.depth = st;
        this.depthLive = st === 'live';
        if (st !== 'live') this.book.synced = false;
        this.emit();
        this.h.onDepthState?.(this.depthOk());
      },
    );
    c.open();
    this.conns.push(c);
  }

  private openSpotBook(): void {
    const c = new Conn(
      `${SPOT_WS}/${this.sym.binance.toLowerCase()}@depth@100ms`,
      () => {
        void this.resyncSpot();
      },
      (d) => this.onSpotDiff(d),
      (st) => {
        this.state.spotBook = st;
        this.spotLive = st === 'live';
        if (st !== 'live') this.spotBook.synced = false;
        this.emit();
        this.h.onSpotBookState?.(this.spotOk());
      },
    );
    c.open();
    this.conns.push(c);
  }

  private async resync(): Promise<void> {
    try {
      await this.book.sync(this.sym.binance);
    } catch {
      /* 下次 diff 斷序時會再試 */
    }
    this.h.onDepthState?.(this.depthOk());
  }

  private async resyncSpot(): Promise<void> {
    let ok = false;
    for (let i = 0; i < 8; i++) {
      try {
        await this.spotBook.sync(this.sym.binance);
        ok = true;
        break;
      } catch {
        await new Promise((r) => window.setTimeout(r, 250 + 150 * i));
      }
    }
    if (!ok) {
      this.h.onSpotBookState?.(false);
      return;
    }
    this.h.onSpotBookState?.(this.spotOk());
    if (this.spotOk()) this.h.onSpotBook?.(this.spotBook.snapshot());
  }

  private depthOk(): boolean {
    return this.depthLive && this.book.synced;
  }

  private spotOk(): boolean {
    return this.spotLive && this.spotBook.synced;
  }

  private onDepthDiff(d: Record<string, unknown>): void {
    if (this.book.push(d)) {
      this.h.onDepthState?.(false);
      void this.resync();
      return;
    }
    if (!this.book.synced) return;
    if (this.depthTimer !== null) return;
    this.depthTimer = window.setTimeout(() => {
      this.depthTimer = null;
      if (!this.depthOk()) {
        this.h.onDepthState?.(false);
        return;
      }
      this.h.onDepthState?.(true);
      this.h.onDepth(this.book.snapshot());
    }, 200);
  }

  private onSpotDiff(d: Record<string, unknown>): void {
    if (this.spotBook.push(d)) {
      this.h.onSpotBookState?.(false);
      void this.resyncSpot();
      return;
    }
    if (!this.spotBook.synced) return;
    if (this.spotTimer !== null) return;
    this.spotTimer = window.setTimeout(() => {
      this.spotTimer = null;
      if (!this.spotOk()) {
        this.h.onSpotBookState?.(false);
        return;
      }
      this.h.onSpotBookState?.(true);
      this.h.onSpotBook?.(this.spotBook.snapshot());
    }, 250);
  }

  /** 遠牆面板：現貨 REST 5000 檔，每 30 秒一次（企兵唔用呢個） */
  private async pollFar(): Promise<void> {
    try {
      const r = await fetch(
        `${SPOT_API}/api/v3/depth?symbol=${this.sym.binance}&limit=5000`,
      );
      if (!r.ok) return;
      const snap = (await r.json()) as { bids: [string, string][]; asks: [string, string][] };
      const build = (rows: [string, string][]): { price: number; cumUsd: number }[] => {
        const cum: { price: number; cumUsd: number }[] = [];
        let acc = 0;
        for (const [p, q] of rows) {
          const price = Number(p);
          acc += price * Number(q);
          cum.push({ price, cumUsd: acc });
        }
        const step = Math.max(1, Math.ceil(cum.length / 150));
        return cum.filter((_, i) => i % step === 0 || i === cum.length - 1);
      };
      const bids = build(snap.bids);
      const asks = build(snap.asks);
      if (!bids.length || !asks.length) return;
      const far: FarDepth = {
        time: Date.now(),
        mid: (bids[0].price + asks[0].price) / 2,
        bids,
        asks,
        bidUsd: bids[bids.length - 1].cumUsd,
        askUsd: asks[asks.length - 1].cumUsd,
      };
      this.h.onFarDepth(far);
    } catch {
      /* 下次再試 */
    }
  }

  private openLiq(): void {
    const c = new Conn(
      `${FWS_MARKET}/${this.sym.binance.toLowerCase()}@forceOrder`,
      () => {},
      (d) => this.onLiq(d),
      (st) => {
        this.state.liq = st;
        this.emit();
      },
    );
    c.open();
    this.conns.push(c);
  }

  private onLiq(d: Record<string, unknown>): void {
    const o = d.o as Record<string, unknown> | undefined;
    if (!o) return;
    const qty = Number(o.q);
    const ap = Number(o.ap) || Number(o.p);
    if (!Number.isFinite(qty) || !Number.isFinite(ap) || qty <= 0) return;
    const side: Side = o.S === 'SELL' ? 'buy' : 'sell';
    const l: LiqTick = {
      id: `L/${o.T}/${o.q}/${o.ap}`,
      time: Number(o.T) || Date.now(),
      side,
      notional: qty * ap,
      price: ap,
    };
    this.h.onLiq(l);
  }
}

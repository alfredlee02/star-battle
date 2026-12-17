import type {
  DepthSnapshot,
  FarDepth,
  FeedHandlers,
  FeedState,
  FeedStatus,
  LiqTick,
  Side,
  SymbolSpec,
  TradeTick,
} from './types.js';

const BACKOFF_MAX = 12_000;
const FAPI = 'https://fapi.binance.com';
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
    const b = (d.b ?? []) as [string, string][];
    const a = (d.a ?? []) as [string, string][];
    for (const [p, q] of b) {
      const P = Number(p);
      const Q = Number(q);
      if (Q === 0) this.bids.delete(P);
      else this.bids.set(P, Q);
    }
    for (const [p, q] of a) {
      const P = Number(p);
      const Q = Number(q);
      if (Q === 0) this.asks.delete(P);
      else this.asks.set(P, Q);
    }
    this.lastU = Number(d.u);
  }

  snapshot(levels = 400): DepthSnapshot {
    const bids = [...this.bids.entries()]
      .sort((x, y) => y[0] - x[0])
      .slice(0, levels)
      .map(([price, qty]) => ({ price, qty }));
    const asks = [...this.asks.entries()]
      .sort((x, y) => x[0] - y[0])
      .slice(0, levels)
      .map(([price, qty]) => ({ price, qty }));
    const mid = bids.length && asks.length ? (bids[0].price + asks[0].price) / 2 : 0;
    let bidUsd = 0;
    let askUsd = 0;
    for (const l of bids) bidUsd += l.price * l.qty;
    for (const l of asks) askUsd += l.price * l.qty;
    return { time: Date.now(), mid, bids, asks, bidUsd, askUsd };
  }
}

export class Feeds {
  private conns: Conn[] = [];
  private book = new LocalBook();
  private binanceTradeLive = false;
  private depthTimer: number | null = null;
  private farTimer: number | null = null;
  private state: FeedState = {
    trades: 'connecting',
    depth: 'connecting',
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
    if (this.farTimer !== null) window.clearInterval(this.farTimer);
    this.farTimer = null;
    this.book = new LocalBook();
  }

  private emit(): void {
    this.h.onStatus({ ...this.state });
  }

  private openTrades(): void {
    const s = this.sym;
    const binance = new Conn(
      `wss://data-stream.binance.vision/ws/${s.binance.toLowerCase()}@trade`,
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
        if (this.binanceTradeLive) return; // Binance 正常時唔用 OKX，避免重複計算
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
      side: d.m === true ? 'sell' : 'buy', // m = buyer is maker → 主動賣出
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
        this.emit();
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
  }

  private onDepthDiff(d: Record<string, unknown>): void {
    if (this.book.push(d)) {
      void this.resync();
      return;
    }
    if (!this.book.synced) return;
    if (this.depthTimer !== null) return;
    this.depthTimer = window.setTimeout(() => {
      this.depthTimer = null;
      this.h.onDepth(this.book.snapshot());
    }, 200);
  }

  /** 遠牆：現貨 REST 5000 檔（±3.4%），每 30 秒一次，抽樣成約 150 點 */
  private async pollFar(): Promise<void> {
    try {
      const r = await fetch(
        `https://api.binance.com/api/v3/depth?symbol=${this.sym.binance}&limit=5000`,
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
    const side: Side = o.S === 'SELL' ? 'buy' : 'sell'; // 強制賣出 = 多單被平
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

import type { FeedState, SymbolSpec } from '../data/types.js';
import { DIVERGENCE_MIN_SAMPLES, type SimSnapshot } from '../sim/sim.js';

export interface HudCallbacks {
  onSymbol(key: SymbolSpec['key']): void;
  onSound(): void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString('zh-HK');
}

function usd(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toFixed(0);
}

function dotClass(s: string | undefined): string {
  return s === 'live' ? 'live' : s === 'retrying' || s === 'connecting' ? 'retrying' : 'error';
}

export class Hud {
  private readonly el: Record<string, HTMLElement> = {};
  private bannerTimer: number | null = null;
  private lastBanner = 0;

  constructor(parent: HTMLElement, symbols: SymbolSpec[], private readonly cb: HudCallbacks) {
    parent.innerHTML = `
      <div class="panel score">
        <div>清算 · 多 <b data-k="liqLong">0</b> / 空 <b data-k="liqShort">0</b></div>
        <div class="muted">最大一擊 <b data-k="biggest">0</b> · 事件 <b data-k="liqEvents">0</b></div>
      </div>
      <div class="panel price">
        <div class="p" data-k="price">—</div>
        <div class="sub"><span data-k="symbol">—</span> · <span data-k="clock">--:--:--</span> UTC</div>
      </div>
      <div class="panel target">
        <div>下一目標 <b data-k="targetPrice">—</b></div>
        <div class="bar"><i data-k="targetBar"></i></div>
        <div class="muted" data-k="targetDist">—</div>
      </div>
      <div class="panel wall buy">
        <div class="muted">買牆（期貨深度）</div>
        <div class="v" data-k="bidUsd">—</div>
      </div>
      <div class="panel wall sell">
        <div class="muted">賣牆（期貨深度）</div>
        <div class="v" data-k="askUsd">—</div>
      </div>
      <div class="panel flow">
        <div class="row"><span>大單流向</span><div class="track"><i class="buy" data-k="tkBuy"></i><i class="sell" data-k="tkSell"></i></div><span data-k="tkVal">0%</span></div>
        <div class="row"><span>散單流向</span><div class="track"><i class="buy" data-k="rtBuy"></i><i class="sell" data-k="rtSell"></i></div><span data-k="rtVal">0%</span></div>
        <div class="divergence" data-k="div">分歧 —</div>
      </div>
      <div class="panel banner" data-k="banner"></div>
      <div class="panel status">
        <span><i class="dot" data-k="dTrades"></i>成交</span>
        <span><i class="dot" data-k="dDepth"></i>深度</span>
        <span><i class="dot" data-k="dLiq"></i>清算</span>
        <span class="muted" data-k="venue">—</span>
        <span style="flex:1"></span>
        ${symbols.map((s) => `<button data-sym="${s.key}">${s.key}</button>`).join('')}
        <button data-k="sound">音效：關</button>
      </div>`;
    parent.querySelectorAll<HTMLElement>('[data-k]').forEach((n) => {
      this.el[n.dataset.k as string] = n;
    });
    parent.querySelectorAll<HTMLButtonElement>('[data-sym]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onSymbol(b.dataset.sym as SymbolSpec['key']));
    });
    this.el.sound.addEventListener('click', () => this.cb.onSound());
  }

  setSound(on: boolean): void {
    this.el.sound.textContent = on ? '音效：開' : '音效：關';
    this.el.sound.classList.toggle('on', on);
  }

  setSymbol(key: SymbolSpec['key']): void {
    this.el.symbol.textContent = key;
    document.querySelectorAll<HTMLButtonElement>('[data-sym]').forEach((b) => {
      b.classList.toggle('on', b.dataset.sym === key);
    });
  }

  private bar(el: HTMLElement, v: number): void {
    const pct = Math.min(50, Math.abs(v) * 50);
    el.style.width = `${pct}%`;
    if (v >= 0) {
      el.style.left = '50%';
      el.style.right = 'auto';
    } else {
      el.style.left = 'auto';
      el.style.right = '50%';
    }
  }

  update(snap: SimSnapshot, feed: FeedState | null, now: number): void {
    const e = this.el;
    e.price.textContent = snap.lastPrice ? `$${fmt(snap.lastPrice)}` : '—';
    e.clock.textContent = new Date(now).toISOString().slice(11, 19);
    e.liqLong.textContent = usd(snap.liqLong);
    e.liqShort.textContent = usd(snap.liqShort);
    e.biggest.textContent = usd(snap.biggestLiq);
    e.liqEvents.textContent = String(snap.liqEvents);
    e.bidUsd.textContent = `$${usd(snap.bidUsd)}`;
    e.askUsd.textContent = `$${usd(snap.askUsd)}`;

    const p = snap.lastPrice;
    if (p > 0) {
      const step = p >= 10000 ? 1000 : p >= 1000 ? 100 : 10;
      const up = Math.ceil(p / step) * step;
      const down = Math.floor(p / step) * step;
      const target = up - p < p - down ? up : down;
      const dir = target > p ? '上' : '下';
      const span = step;
      const prog = 1 - Math.min(1, Math.abs(target - p) / span);
      e.targetPrice.textContent = `$${fmt(target)}`;
      e.targetBar.style.width = `${(prog * 100).toFixed(1)}%`;
      e.targetDist.textContent = `仲差 $${fmt(Math.abs(target - p))}（${dir}）`;
    }

    const samples = snap.buyCount + snap.sellCount;
    if (samples < DIVERGENCE_MIN_SAMPLES) {
      // 樣本不足：清空流向條、百分比顯示「—」，避免 1 筆就顯示 100%
      this.bar(e.tkBuy, 0);
      this.bar(e.tkSell, 0);
      this.bar(e.rtBuy, 0);
      this.bar(e.rtSell, 0);
      e.tkVal.textContent = '—';
      e.rtVal.textContent = '—';
      e.div.textContent = `分歧 — 數據不足（${samples}/${DIVERGENCE_MIN_SAMPLES} 筆）`;
    } else {
      this.bar(e.tkBuy, snap.takerFlow);
      this.bar(e.tkSell, snap.takerFlow < 0 ? snap.takerFlow : 0);
      e.tkVal.textContent = `${(snap.takerFlow * 100).toFixed(0)}%`;
      this.bar(e.rtBuy, snap.retailFlow);
      this.bar(e.rtSell, snap.retailFlow < 0 ? snap.retailFlow : 0);
      e.rtVal.textContent = `${(snap.retailFlow * 100).toFixed(0)}%`;
      const d = snap.divergence;
      const tag = Math.abs(d) < 0.25 ? '一致' : d > 0 ? '大單買／散單賣' : '大單賣／散單買';
      e.div.textContent = `分歧 ${d >= 0 ? '+' : ''}${d.toFixed(2)}（範圍 ±2）· ${tag}`;
    }

    if (feed) {
      e.dTrades.className = `dot ${dotClass(feed.trades)}`;
      e.dDepth.className = `dot ${dotClass(feed.depth)}`;
      e.dLiq.className = `dot ${dotClass(feed.liq)}`;
      e.venue.textContent = `venue ${feed.venue}`;
    }
  }

  banner(text: string, now = Date.now()): void {
    if (now - this.lastBanner < 30_000) return; // 限流：30 秒最多一次
    this.lastBanner = now;
    this.el.banner.textContent = text;
    this.el.banner.classList.add('show');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.el.banner.classList.remove('show'), 4000);
  }
}

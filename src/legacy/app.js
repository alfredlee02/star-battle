import './app.css';
import { drawChibiUnit, drawChibiHQ, onChibiReady, isNightScene, setNightScene } from './chibiUnits.js';
import { Feeds } from '../data/feeds.ts';
import { Flow, tierOf, LIQ_MIN_VISUAL, DIVERGENCE_MIN_SAMPLES } from '../adapter/flow.ts';
import { StarWarsAudio } from '../audio/starwars.ts';
import { TrendStrip } from '../trend/trend.ts';
import { buildColumns, priceToFrac, VEHICLE_RATIO, ARTILLERY_RATIO, MIN_RATIO } from '../battle/bookFormation.ts';
var Ye = Object.defineProperty;
var $e = (e, a, s) =>
  a in e
    ? Ye(e, a, { enumerable: !0, configurable: !0, writable: !0, value: s })
    : (e[a] = s);
var F = (e, a, s) => $e(e, typeof a != "symbol" ? a + "" : a, s);
(function () {
  const a = document.createElement("link").relList;
  if (a && a.supports && a.supports("modulepreload")) return;
  for (const n of document.querySelectorAll('link[rel="modulepreload"]')) t(n);
  new MutationObserver((n) => {
    for (const o of n)
      if (o.type === "childList")
        for (const d of o.addedNodes)
          d.tagName === "LINK" && d.rel === "modulepreload" && t(d);
  }).observe(document, { childList: !0, subtree: !0 });
  function s(n) {
    const o = {};
    return (
      n.integrity && (o.integrity = n.integrity),
      n.referrerPolicy && (o.referrerPolicy = n.referrerPolicy),
      n.crossOrigin === "use-credentials"
        ? (o.credentials = "include")
        : n.crossOrigin === "anonymous"
          ? (o.credentials = "omit")
          : (o.credentials = "same-origin"),
      o
    );
  }
  function t(n) {
    if (n.ep) return;
    n.ep = !0;
    const o = s(n);
    fetch(n.href, o);
  }
})();
const De = __APP_VERSION__;
class Ge {
  constructor() {
    F(this, "ctx", null);
    F(this, "enabled", !1);
    F(this, "volume", 0.45);
  }
  get isEnabled() {
    return this.enabled;
  }
  async enable() {
    try {
      return (
        this.ctx ?? (this.ctx = new AudioContext()),
        this.ctx.state === "suspended" && (await this.ctx.resume()),
        (this.enabled = this.ctx.state === "running"),
        this.enabled && this.confirm(),
        this.enabled
      );
    } catch {
      return ((this.enabled = !1), !1);
    }
  }
  disable() {
    var a;
    ((this.enabled = !1), (a = this.ctx) == null || a.suspend());
  }
  setVolume(a) {
    this.volume = Math.min(1, Math.max(0, a / 100));
  }
  strike(a, s) {
    if (!this.enabled || !this.ctx) return;
    const t = a === "buy" ? 420 : 280;
    this.beep(t + (s ? 80 : 0), s ? 0.09 : 0.04, s ? 0.12 : 0.06);
  }
  charge(a) {
    if (!this.enabled || !this.ctx) return;
    const s = a === "buy" ? 360 : 220;
    (this.beep(s, 0.12, 0.16),
      setTimeout(() => this.beep(s * 1.33, 0.14, 0.18), 90));
  }
  confirm() {
    (this.beep(660, 0.28, 0.55, 0, !0), this.beep(880, 0.38, 0.62, 0.26, !0));
  }
  beep(a, s, t, n = 0, o = !1) {
    const d = this.ctx;
    if (!d) return;
    const i = d.createOscillator(),
      r = d.createGain();
    ((i.type = "triangle"), (i.frequency.value = a));
    const l = d.currentTime + n,
      f = Math.max(1e-4, t * this.volume);
    (r.gain.setValueAtTime(1e-4, l),
      o
        ? (r.gain.exponentialRampToValueAtTime(f, l + 0.02),
          r.gain.exponentialRampToValueAtTime(
            Math.max(1e-4, f * 0.75),
            l + Math.max(0.05, s - 0.1),
          ),
          r.gain.exponentialRampToValueAtTime(1e-4, l + s))
        : (r.gain.exponentialRampToValueAtTime(f, l + 0.01),
          r.gain.exponentialRampToValueAtTime(1e-4, l + s)),
      i.connect(r),
      r.connect(d.destination),
      i.start(l),
      i.stop(l + s + 0.02));
  }
}
const ae = 4e3;
class Je {
  constructor() {
    F(this, "position", null);
    F(this, "amounts", []);
    F(this, "lastTick", -1 / 0);
    F(this, "lastSignal", -1 / 0);
  }
  reset() {
    ((this.position = null),
      (this.amounts = []),
      (this.lastTick = this.lastSignal = -1 / 0));
  }
  update(a, s, t) {
    if (
      a === null ||
      !Number.isFinite(a) ||
      a < 0 ||
      a > 100 ||
      !Number.isFinite(t)
    )
      return (this.reset(), null);
    ((t < this.lastTick || t - this.lastTick > ae) && this.reset(),
      (this.lastTick = t),
      (this.amounts = this.amounts.filter((l) => t - l.at < ae)));
    let n = 0;
    for (const l of s) {
      const f = l.at ?? t;
      if (
        !Number.isFinite(f) ||
        f > t ||
        t - f >= ae ||
        !Number.isFinite(l.notional) ||
        l.notional <= 0 ||
        (l.side !== "buy" && l.side !== "sell")
      )
        continue;
      const L = l.side === "buy" ? l.notional : -l.notional;
      (this.amounts.push({ at: f, net: L }), (n += L));
    }
    if (!Number.isFinite(n)) return null;
    const o = a >= 52 ? "buy" : a <= 48 ? "sell" : null;
    if (!o || o === this.position) return null;
    const d = this.position;
    if (((this.position = o), d === null || t - this.lastSignal < ae))
      return null;
    const i = o === "buy" ? 1 : -1;
    if (n * i <= 0) return null;
    const r = this.amounts.reduce((l, f) => l + f.net, 0) * i;
    return !Number.isFinite(r) || r < 5e4
      ? null
      : ((this.lastSignal = t), { side: o, notional: r });
  }
}
const oe = {
  BTC: { key: "BTC", label: "BTC / USDT", binance: "BTCUSDT", okx: "BTC-USDT" },
  XAUT: {
    key: "XAUT",
    label: "XAUT / USDT（黃金）",
    binance: "XAUTUSDT",
    okx: "XAUT-USDT",
  },
};
function le(e) {
  if (typeof e != "string" || !/^\d+(?:\.\d+)?$/.test(e)) return NaN;
  const a = Number(e);
  return Number.isFinite(a) && a > 0 ? a : NaN;
}
function xe(e, a, s) {
  if (!a || typeof a != "object") return [];
  const t = a;
  if (t.e !== "trade" || t.s !== e || typeof t.m != "boolean") return [];
  if (typeof t.t != "number" || typeof t.T != "number") return [];
  const n = le(t.p),
    o = le(t.q),
    d = n * o,
    i = t.T;
  if (!Number.isFinite(d) || d <= 0) return [];
  if (!Number.isSafeInteger(i) || i < s - 15e3 || i > s + 2500) return [];
  const r = t.m ? "sell" : "buy";
  return [
    {
      id: `Binance/${e}/${t.t}`,
      time: i / 1e3,
      side: r,
      notional: d,
      price: n,
    },
  ];
}
function et(e, a, s) {
  if (!a || typeof a != "object") return [];
  const t = a,
    n = t.arg && typeof t.arg == "object" ? t.arg : {};
  if (n.channel !== "trades" || n.instId !== e || !Array.isArray(t.data))
    return [];
  const o = [];
  for (const d of t.data) {
    if (!d || typeof d != "object") continue;
    const i = d;
    if (
      i.instId !== e ||
      typeof i.tradeId != "string" ||
      typeof i.ts != "string" ||
      !/^\d+$/.test(i.ts) ||
      (i.side !== "buy" && i.side !== "sell")
    )
      continue;
    const r = le(i.px),
      l = le(i.sz),
      f = r * l,
      L = Number(i.ts);
    !Number.isFinite(f) ||
      f <= 0 ||
      !Number.isSafeInteger(L) ||
      L < s - 15e3 ||
      L > s + 2500 ||
      o.push({
        id: `OKX/${e.replace("-", "")}/${i.tradeId}`,
        time: L / 1e3,
        side: i.side,
        notional: f,
        price: r,
      });
  }
  return o;
}
class tt {
  constructor(a) {
    F(this, "ws", null);
    F(this, "disposed", !1);
    F(this, "venue", null);
    F(this, "retryTimer");
    F(this, "quietTimer");
    F(this, "attempt", 0);
    F(this, "symbol");
    F(this, "prefer", "Binance");
    this.handlers = a;
  }
  start(a, s = "Binance") {
    (this.stop(),
      (this.disposed = !1),
      (this.symbol = a),
      (this.prefer = s),
      (this.attempt = 0),
      this.open(s));
  }
  stop() {
    var a;
    ((this.disposed = !0),
      window.clearTimeout(this.retryTimer),
      window.clearTimeout(this.quietTimer));
    try {
      (a = this.ws) == null || a.close();
    } catch {}
    ((this.ws = null), (this.venue = null));
  }
  open(a) {
    if (this.disposed) return;
    (window.clearTimeout(this.quietTimer),
      (this.venue = a),
      this.handlers.onStatus(
        this.attempt === 0 ? "connecting" : "retrying",
        a,
      ));
    const s =
      a === "Binance"
        ? `wss://data-stream.binance.vision/ws/${this.symbol.binance.toLowerCase()}@trade`
        : "wss://ws.okx.com/ws/v5/public";
    let t;
    try {
      t = new WebSocket(s);
    } catch (n) {
      this.fail(String(n));
      return;
    }
    ((this.ws = t),
      t.addEventListener("open", () => {
        this.disposed ||
          this.ws !== t ||
          (a === "OKX" &&
            t.send(
              JSON.stringify({
                op: "subscribe",
                args: [{ channel: "trades", instId: this.symbol.okx }],
              }),
            ),
          this.handlers.onStatus("live", a),
          this.armQuiet());
      }),
      t.addEventListener("message", (n) => {
        if (this.disposed || this.ws !== t) return;
        let o;
        try {
          o = JSON.parse(String(n.data));
        } catch {
          return;
        }
        const d = Date.now(),
          i =
            a === "Binance"
              ? xe(this.symbol.binance, o, d)
              : et(this.symbol.okx, o, d);
        i.length && (this.armQuiet(), this.handlers.onTrades(i, a));
      }),
      t.addEventListener("error", () => {
        this.disposed || this.ws;
      }),
      t.addEventListener("close", () => {
        this.disposed ||
          this.ws !== t ||
          ((this.ws = null), this.scheduleRetry());
      }));
  }
  armQuiet() {
    window.clearTimeout(this.quietTimer);
    const a = this.symbol.key === "XAUT" ? 45e3 : 2e4;
    this.quietTimer = window.setTimeout(() => {
      var s;
      if (!this.disposed) {
        this.handlers.onStatus("error", this.venue, "成交流已靜止，正在重連…");
        try {
          (s = this.ws) == null || s.close();
        } catch {}
      }
    }, a);
  }
  scheduleRetry() {
    if (this.disposed) return;
    this.attempt += 1;
    const a = this.venue === "Binance" ? "OKX" : "Binance",
      s = this.attempt <= 1 ? this.prefer : a;
    this.handlers.onStatus("retrying", s, "連線中斷，正在重試…");
    const t = Math.min(1e3 * 2 ** Math.min(this.attempt, 4), 12e3);
    this.retryTimer = window.setTimeout(() => this.open(s), t);
  }
  fail(a) {
    (this.handlers.onStatus("error", this.venue, a), this.scheduleRetry());
  }
}
const qe = [
  { tier: "infantry", min: 0, zh: "步兵", en: "Infantry" },
  { tier: "grenade", min: 1e4, zh: "手榴弹", en: "Grenade" },
  { tier: "armor", min: 5e4, zh: "炮击", en: "Cannon" },
  { tier: "artillery", min: 25e4, zh: "重炮", en: "Heavy artillery" },
  { tier: "air", min: 1e6, zh: "空袭", en: "Airstrike" },
];
function Fe(e) {
  let a = qe[0];
  for (const s of qe) e >= s.min && (a = s);
  return a;
}
function Pe(e) {
  return Fe(e).tier;
}
const ce = 60;
function Ue(e, a) {
  const s = e + a;
  return s > 0 ? Math.round((1e3 * e) / s) / 10 : null;
}
class nt {
  constructor() {
    F(this, "seconds", new Map());
    F(this, "seen", new Set());
    F(this, "lastBySide", {});
    F(this, "lastTrade", null);
  }
  reset() {
    (this.seconds.clear(),
      this.seen.clear(),
      (this.lastBySide = {}),
      (this.lastTrade = null));
  }
  ingest(a, s) {
    const t = [],
      n = new Map(),
      o = s - ce;
    for (const i of a) {
      if (
        this.seen.has(i.id) ||
        !Number.isFinite(i.time) ||
        i.time < o - 2 ||
        i.time > s + 2 ||
        !Number.isFinite(i.notional) ||
        i.notional <= 0
      )
        continue;
      (this.seen.add(i.id),
        (!this.lastTrade ||
          i.time > this.lastTrade.time ||
          (i.time === this.lastTrade.time && i.id > this.lastTrade.id)) &&
          (this.lastTrade = i),
        (this.lastBySide[i.side] = i));
      const r = Math.floor(i.time);
      let l = this.seconds.get(r);
      (l ||
        ((l = { buy: 0, sell: 0, largest: i, first: i.time, last: i.time }),
        this.seconds.set(r, l)),
        (l[i.side] += i.notional),
        (l.first = Math.min(l.first, i.time)),
        (l.last = Math.max(l.last, i.time)),
        i.notional > l.largest.notional && (l.largest = i));
      const f = Math.round(i.time * 1e3),
        L = n.get(f) ?? { buy: 0, sell: 0 };
      ((L[i.side] += i.notional), n.set(f, L));
      const g = Pe(i.notional);
      t.push({
        id: i.id,
        side: i.side,
        notional: i.notional,
        heavy: g !== "infantry",
        tier: g,
      });
    }
    for (const i of [...this.seconds.keys()])
      i < Math.floor(o) && this.seconds.delete(i);
    this.seen.size > 8e3 && (this.seen = new Set([...this.seen].slice(-4e3)));
    const d = [];
    for (const [i, r] of n)
      (r.buy > 0 && d.push({ side: "buy", notional: r.buy, at: i }),
        r.sell > 0 && d.push({ side: "sell", notional: r.sell, at: i }));
    return { events: t, deltas: d, flow: this.snapshot(s) };
  }
  snapshot(a) {
    const s = Math.floor(a) - ce + 1;
    let t = 0,
      n = 0,
      o = 0,
      d = a,
      i = a - ce,
      r = null;
    for (let f = s; f <= Math.floor(a); f++) {
      const L = this.seconds.get(f);
      L &&
        ((t += L.buy),
        (n += L.sell),
        (o += 1),
        (d = Math.min(d, L.first)),
        (i = Math.max(i, L.last)),
        (!r || L.largest.notional > r.notional) && (r = L.largest));
    }
    const l = [];
    for (let f = 5; f >= 0; f--) {
      const L = Math.floor(a) - f * 10 - 9;
      let g = 0,
        h = 0;
      for (let v = L; v < L + 10; v++) {
        const T = this.seconds.get(v);
        T && ((g += T.buy), (h += T.sell));
      }
      l.push({ start: L, buy: g, sell: h });
    }
    return {
      buy: t,
      sell: n,
      count: o,
      firstTime: d,
      lastTime: i,
      windowSeconds: 60,
      buckets: l,
      largest: r
        ? { time: r.time, side: r.side, amount: r.notional, price: r.price }
        : null,
    };
  }
  fills() {
    return { ...this.lastBySide };
  }
}
const He = {
    infantry: 0.4,
    grenade: 0.64,
    armor: 0.59,
    artillery: 0.68,
    air: 0.59,
  },
  c = "#0d1218",
  ue = {
    buy: {
      shadow: "#153c35",
      dark: "#1b6550",
      coat: "#238e66",
      light: "#62c88c",
      edge: "#cbefd2",
      signal: "#7bffb0",
    },
    sell: {
      shadow: "#41232e",
      dark: "#853c4c",
      coat: "#b64e59",
      light: "#f28882",
      edge: "#ffe5bc",
      signal: "#ff9c8f",
    },
  };
function u(e, a, s, t, n = 0.65) {
  const o = new Path2D(a);
  ((e.fillStyle = s),
    e.fill(o),
    t &&
      ((e.strokeStyle = t),
      (e.lineWidth = n),
      (e.lineJoin = "round"),
      e.stroke(o)));
}
function Z(e, a, s, ...t) {
  const n = e.createLinearGradient(0, a, 0, a + s);
  return (t.forEach((o, d) => n.addColorStop(d / (t.length - 1), o)), n);
}
function H(e, a, s) {
  ((e.fillStyle = a), e.beginPath(), e.moveTo(s[0], s[1]));
  for (let t = 2; t < s.length; t += 2) e.lineTo(s[t], s[t + 1]);
  (e.closePath(), e.fill());
}
function w(e, a, s, t, n, o) {
  ((e.fillStyle = a), e.fillRect(s, t, n, o));
}
function p(e, a, s, t, n, o) {
  ((e.fillStyle = a),
    e.beginPath(),
    e.ellipse(s, t, n, o, 0, 0, Math.PI * 2),
    e.fill());
}
function S(e, a, s, t) {
  ((e.strokeStyle = a), (e.lineWidth = s), e.beginPath(), e.moveTo(t[0], t[1]));
  for (let n = 2; n < t.length; n += 2) e.lineTo(t[n], t[n + 1]);
  e.stroke();
}
function at(e, a) {
  for (const s of [-1, 1]) {
    const t = s * a,
      n = s < 0;
    (e.save(),
      e.translate(s * 1.85, 0),
      S(e, c, 4.2, [-0.4, -11, t * 2.8, -6.2, -t * 3, -1]),
      S(e, "#6b5a3e", 3.1, [-0.4, -11, t * 2.8, -6.2, -t * 3, -1]),
      p(e, n ? "#3a3228" : "#5a4a38", t * 2.8 + 0.3, -6.2, 1.7, 1.4),
      u(
        e,
        "M" +
          (-t * 3 - 1.6) +
          ",-2.5 q1.9,-.4 3.1,.5 l2.4,.55 q1.3,.15 1,1.25 h-6.9z",
        "#2a241c",
        c,
        0.55,
      ),
      e.restore());
  }
}
function st(e, a) {
  for (const s of [-1, 1]) {
    const t = s * a;
    (e.save(),
      e.translate(s * 1.9, 0),
      S(e, c, 4.3, [-0.4, -11, t * 2.9, -6.1, -t * 3.1, -1]),
      S(e, "#e8eef2", 3.2, [-0.4, -11, t * 2.9, -6.1, -t * 3.1, -1]),
      p(e, "#11161b", t * 2.9 + 0.2, -6.1, 1.7, 1.5),
      u(
        e,
        "M" +
          (-t * 3.1 - 1.7) +
          ",-2.6 q2,-.45 3.2,.45 l2.5,.6 q1.35,.1 1.05,1.3 h-7.1z",
        "#f4f7fa",
        c,
        0.55,
      ),
      w(e, "#11161b", t * 2.6 - 1.2, -7.2, 2.4, 1.1),
      e.restore());
  }
}
function it(e, a, s, t, n) {
  if (
    ((e.lineCap = "round"),
    at(e, s),
    e.save(),
    e.translate(-t * 0.65, Math.abs(s) * -0.47),
    u(
      e,
      "M-8.2 -21.5 Q-11 -21 -10.6 -17 L-10 -10.2 Q-9.4 -8.4 -7.1 -9 L-5 -10.5 L-4.6 -19Z",
      Z(e, -22, 14, "#5a5040", "#3a3428", "#1e1a14"),
      c,
      0.7,
    ),
    u(
      e,
      "M-4.4 -22 Q-.5 -23.2 2.6 -20.4 L4.8 -16.8 L3.2 -11 Q.1 -8.6 -5.9 -10.1 L-6.9 -14.2 L-7.6 -19.5Z",
      Z(e, -22, 14, "#c4a878", "#8a7048", "#4a3a28"),
      c,
      0.85,
    ),
    u(
      e,
      "M-5 -20 L.8 -19.8 L3 -17.4 L2.2 -13.2 L-2.2 -12 L-5.3 -13.1Z",
      Z(e, -20, 8, "#4a5a40", "#2e3a2a", "#1a2218"),
      c,
      0.6,
    ),
    S(e, a.signal, 0.75, [-4.4, -15.6, 1.6, -15.8]),
    w(e, "#1a2218", -5.5, -12.2, 8.5, 1.6),
    u(
      e,
      "M-2.6 -23.8 Q-1.4 -27.6 2.4 -26.8 Q4.8 -26.2 5 -24.4 L6 -23 L4.8 -22.4 Q4.6 -19.4 2.2 -19.6 L-1.2 -20.8Z",
      Z(e, -27, 8, "#e8c4a0", "#c4926e", "#7a5640"),
      c,
      0.6,
    ),
    u(
      e,
      "M-5.8 -24.4 Q-6.4 -29.6 -1.2 -30.4 Q4.6 -31.2 6.2 -26 L7 -25.2 L6 -24.2 L1.4 -24.4 L-.2 -22.4 L-4.8 -22.5Z",
      Z(e, -31, 9, "#b8c0c8", "#6a747e", "#3a4248"),
      c,
      0.85,
    ),
    u(e, "M-4.2 -24.6 L5.2 -24.8 L4.6 -23.2 L-3.6 -23Z", "#3a4248"),
    S(e, "#2a3036", 1.1, [-3.8, -26.8, 4.2, -27]),
    p(e, "#1a1e22", 4.4, -24.8, 1.05, 1.35),
    S(e, "#3a4248", 1, [-2.2, -22.2, 4.2, -23.6]),
    n !== void 0)
  ) {
    const o = -6 + n * 11,
      d = -25 + n * 2,
      i = -9 + n * 20,
      r = -32 + n * 5,
      l = [-1, -20, o, d, i, r];
    (S(e, c, 4.4, l),
      S(e, "#8a7048", 3.2, l),
      p(e, "#e7be94", i, r, 1.8, 1.7),
      n < 1 && ye(e, i, r - 2, 0, 0.46, a.signal),
      e.restore());
    return;
  }
  (u(
    e,
    "M-2.2 -19.6 Q.2 -20 1.6 -17.6 L4.2 -16.4 L7.4 -17.2 L8 -15.3 L4 -14 Q2.5 -14 1 -15 L-3 -17Z",
    "#8a7048",
    c,
    0.8,
  ),
    u(
      e,
      "M.4 -16.2 L3.2 -17.4 L8 -17 L10 -18 L18 -17.8 L18 -17 L22.5 -17 L22.5 -16 L17.2 -15.8 L14.6 -15.1 L9.2 -14.9 L8.4 -12.6 L6.4 -12.8 L7.1 -14.8 L3.8 -14.7 L2.2 -13.8Z",
      Z(e, -18, 6, "#6a7470", "#3a4448", c),
      c,
      0.55,
    ),
    w(e, a.signal, 11, -17.5, 3.6, 0.5),
    p(e, "#be9c77", 4.4, -15.8, 1.35, 1),
    e.restore());
}
function rt(e, a, s, t, n) {
  ((e.lineCap = "round"),
    st(e, s),
    e.save(),
    e.translate(-t * 0.65, Math.abs(s) * -0.47),
    u(
      e,
      "M-7.8 -21.8 Q-10.8 -21.4 -10.4 -17.6 L-9.9 -10.2 Q-9.3 -8.3 -7 -9 L-5 -10.5 L-4.5 -19.2Z",
      Z(e, -22, 14, "#eef2f5", "#9aa3ab", "#4a5258"),
      c,
      0.7,
    ),
    u(
      e,
      "M-4.2 -22.2 Q-.4 -23.2 2.8 -20.2 L5.1 -16.6 L3.4 -11 Q.1 -8.5 -5.8 -10 L-6.8 -14.2 L-7.5 -19.4Z",
      Z(e, -22, 14, "#ffffff", "#d8e0e6", "#9aa4ae"),
      c,
      0.9,
    ),
    u(
      e,
      "M-5.2 -19.6 L.7 -19.4 L3.1 -17.2 L2.3 -13 L-2.1 -11.8 L-5.4 -12.9Z",
      "#11161b",
    ),
    S(e, "#c5ced6", 0.65, [-4.4, -15.6, 1.6, -15.8]),
    u(e, "M-5.7 -12.2 L2.9 -13.1 L3.3 -11.1 L-5.5 -10.1Z", "#0a0d10"),
    u(
      e,
      "M-5.6 -24.2 Q-6.6 -31 -1.2 -32 Q4.8 -32.8 6.6 -26.4 L7.4 -25.2 L6.2 -24 L1.2 -24.2 L-.4 -22.1 L-4.8 -22.3Z",
      Z(e, -32, 10, "#ffffff", "#dce3e9", "#8b949e"),
      c,
      0.95,
    ),
    u(e, "M-4.2 -27.6 L5.8 -27.8 L5.4 -25.2 L-3.8 -25Z", c),
    p(e, "#05070a", -1.5, -26.4, 1.7, 1),
    p(e, "#05070a", 2.8, -26.5, 1.7, 1),
    u(e, "M-1.4 -24.6 L4.4 -24.7 L3.8 -22.8 L-.8 -22.7Z", "#1a2228"));
  for (const o of [-0.4, 0.8, 2, 3.2])
    S(e, "#6a737c", 0.45, [o, -24.4, o - 0.2, -23]);
  if (
    (u(e, "M-7 -22.6 L-3.4 -23.4 L-2.8 -19.8 L-6.6 -19.2Z", a.coat, c, 0.55),
    n !== void 0)
  ) {
    const o = -6 + n * 11,
      d = -25 + n * 2,
      i = -9 + n * 20,
      r = -32 + n * 5,
      l = [-1, -20, o, d, i, r];
    (S(e, c, 4.4, l),
      S(e, "#d5dde3", 3.2, l),
      p(e, "#c8d0d6", i, r, 1.8, 1.7),
      n < 1 && ye(e, i, r - 2, 0, 0.46, a.signal),
      e.restore());
    return;
  }
  (u(
    e,
    "M-2.2 -19.6 Q.2 -20 1.6 -17.6 L4.2 -16.4 L7.4 -17.2 L8 -15.3 L4 -14 Q2.5 -14 1 -15 L-3 -17Z",
    "#d5dde3",
    c,
    0.8,
  ),
    u(
      e,
      "M.3 -16 L3 -17.2 L7.6 -16.8 L9.6 -18 L16.8 -17.6 L16.8 -17 L21.2 -17 L21.2 -16 L16.2 -15.8 L14 -15.1 L9.2 -14.9 L8.5 -12.6 L6.5 -12.8 L7.2 -14.8 L3.9 -14.7 L2.2 -13.7Z",
      Z(e, -18, 6, "#3a4048", "#11161b", c),
      c,
      0.55,
    ),
    w(e, "#6a737c", 8.5, -18.6, 2.2, 1.4),
    w(e, a.signal, 12, -17.4, 3.2, 0.45),
    p(e, "#c8d0d6", 4.3, -15.7, 1.35, 1),
    e.restore());
}
function Ee(e, a, s, t, n, o) {
  s === "buy" ? it(e, a, t, n, o) : rt(e, a, t, n, o);
}
function ot(e, a, s, t) {
  p(e, "#7bffb028", 0, -0.4, 18, 2.8);
  for (let n = -12; n <= 12; n += 6) p(e, "#62c88c40", n, -0.2, 2.8, 1.1);
  (u(
    e,
    "M-22 -6 L-18 -12 L-6 -14.5 L8 -14 L18 -10 L22 -5 L16 -3.5 L-16 -3.5Z",
    Z(e, -14, 12, "#c8d0d4", "#6a747e", "#2a3238"),
    c,
    0.95,
  ),
    u(e, "M-16 -11.5 L-6 -14 L7 -13.5 L12 -10 L-10 -9.5Z", "#9aa4ae"),
    u(
      e,
      "M-4 -13.5 Q-2 -19 3 -19.5 Q8 -19 8.5 -13 L3 -12.5Z",
      Z(e, -19, 7, "#a8d4e8", "#3a5a68", "#1a2830"),
      c,
      0.75,
    ),
    p(e, "#7bffb066", 3, -16.5, 1.8, 1.2),
    e.save(),
    e.translate(-t * 1.1, 0),
    u(e, "M6 -11 L20 -10.5 L20.5 -9 L6 -9.2Z", "#3a4448", c, 0.5),
    u(e, "M6 -8.5 L18 -8.2 L18.4 -7 L6 -7.2Z", "#3a4448", c, 0.5),
    e.restore());
  for (const n of [-14, 6])
    u(e, "M" + n + " -8 l5 -.15 l-.8 2.8 l-4.6 .2z", "#4a545c", c, 0.45);
  (w(e, a.signal, -10, -10.5, 3.5, 0.7),
    u(e, "M-22 -7 L-28 -9 L-26 -5 L-22 -4.5Z", "#8a949c", c, 0.5));
}
function lt(e, a, s, t) {
  for (const n of [-1, 1]) {
    const o = n * 3.5,
      d = n * 9,
      i = n * 11;
    (S(e, c, 5.4, [o, -15, d, -8, i, -1]),
      S(e, "#c8d0d6", 4, [o, -15, d, -8, i, -1]),
      p(e, "#8a939c", d, -8, 2, 2),
      u(
        e,
        "M" +
          (i - 4) +
          " -1.5 L" +
          (i + 4.5) +
          " -1.5 L" +
          (i + 5) +
          " 1.2 L" +
          (i - 4.5) +
          " 1.2Z",
        "#dfe6ea",
        c,
        0.6,
      ),
      p(e, "#6a737c", i, -1.2, 1.5, 1.2));
  }
  (u(
    e,
    "M-9 -16.5 L9 -16.5 L8 -12.5 L-8 -12.5Z",
    Z(e, -16.5, 5, "#eef2f5", "#9aa3ab"),
    c,
    0.75,
  ),
    e.save(),
    e.translate(-t * 0.8, 0),
    u(
      e,
      "M-10 -17 L-11 -26 L-5 -31 L5 -31 L11 -26 L10 -17 L4 -15.5 L-4 -15.5Z",
      Z(e, -31, 15, "#ffffff", "#c5ced6", "#6a737c"),
      c,
      1,
    ),
    u(e, "M-7.5 -27.5 L7.5 -27.5 L7 -23.5 L-7 -23.5Z", c),
    p(e, "#ff9c8f99", -3.5, -25.5, 1.8, 1.2),
    p(e, "#ff9c8f99", 3.5, -25.5, 1.8, 1.2),
    w(e, "#2a3036", -3.5, -16.5, 7, 2.2),
    u(e, "M5 -21 L19 -20.2 L19.5 -18.6 L5 -19Z", "#3a4048", c, 0.5),
    u(e, "M-5 -21 L-17 -20 L-16.5 -18.4 L-5 -19Z", "#3a4048", c, 0.5),
    w(e, a.coat, -9.5, -19, 3, 1.3),
    e.restore());
}
function dt(e, a, s, t, n) {
  s === "buy" ? ot(e, a, t, n) : lt(e, a, t, n);
}
function ft(e, a, s, t) {
  (p(e, "#7bffb022", 0, -0.5, 18, 2.4),
    u(
      e,
      "M-18 -5 L-12 -12 L4 -13.5 L18 -9 L20 -4 L12 -2.5 L-14 -2.5Z",
      Z(e, -13, 12, "#e0e4e8", "#8a949c", "#3a444c"),
      c,
      0.95,
    ),
    u(
      e,
      "M-6 -12 Q-4 -17 0 -17.5 Q4 -17 5 -12 L0 -11.2Z",
      Z(e, -17, 6, "#a8d0e8", "#3a5a6a", "#1a2830"),
      c,
      0.7,
    ),
    u(
      e,
      "M2 -11.5 Q4 -16.5 8 -16.8 Q12 -16 12.5 -11.2 L7 -10.8Z",
      Z(e, -16, 6, "#a8d0e8", "#3a5a6a", "#1a2830"),
      c,
      0.65,
    ),
    w(e, "#d87828", -14, -7.5, 6, 1.5),
    w(e, "#d87828", 10, -6.5, 5, 1.3),
    u(e, "M-18 -5 L-26 -8 L-24 -3 L-18 -2.5Z", "#6a747c", c, 0.5),
    u(e, "M-18 -3 L-25 1 L-22 2 L-18 -1Z", "#4a545c", c, 0.5),
    p(e, "#7bffb055", -24, -4, 2, 1.2),
    u(e, "M-4 -6 L-16 -14 L-12 -14.5 L-2 -8Z", "#9aa4ae", c, 0.55),
    u(e, "M-4 -3 L-14 4 L-10 4.5 L-2 -1Z", "#7a848c", c, 0.55),
    u(e, "M10 -6 L22 -13 L26 -12 L14 -6.5Z", "#9aa4ae", c, 0.55),
    u(e, "M10 -3 L22 4 L18 4.5 L12 -1Z", "#7a848c", c, 0.55),
    e.save(),
    e.translate(4, -9),
    e.rotate(-0.22),
    e.translate(-t * 1.4, 0),
    u(
      e,
      "M-3 -1.2 L24 -1 L25 0 L24 1 L-3 1.2Z",
      Z(e, -2, 4, "#c8d0d4", "#4a545c", c),
      c,
      0.55,
    ),
    p(e, "#3a4448", -1.5, 0, 2.2, 2.2),
    e.restore(),
    w(e, a.signal, -4, -10, 2.6, 0.55));
}
function ut(e, a, s, t) {
  const n = [
      [-16, -1],
      [-6, -1],
      [6, -1],
      [16, -1],
    ],
    o = [
      [-12, -22],
      [-5, -22],
      [5, -22],
      [12, -22],
    ];
  for (let d = 0; d < 4; d++) {
    const i = n[d][0],
      r = n[d][1],
      l = o[d][0],
      f = o[d][1],
      L = (i + l) / 2 + (d % 2 ? 1.6 : -1.6),
      g = -11,
      h = d < 2 ? 3.2 : 2.8;
    (H(e, c, [
      l - h * 0.35,
      f,
      L - h * 0.55,
      g,
      i - h * 0.7,
      r - 1,
      i + h * 0.7,
      r - 1,
      L + h * 0.55,
      g,
      l + h * 0.35,
      f,
    ]),
      H(e, "#c8d0d6", [
        l - h * 0.22,
        f + 0.3,
        L - h * 0.4,
        g,
        i - h * 0.5,
        r - 1.1,
        i + h * 0.5,
        r - 1.1,
        L + h * 0.4,
        g,
        l + h * 0.22,
        f + 0.3,
      ]),
      p(e, "#8a939c", L, g, 2.6, 2.3),
      u(
        e,
        "M" +
          (i - 4.2) +
          " " +
          (r - 1.4) +
          " L" +
          (i + 4.8) +
          " " +
          (r - 1.4) +
          " L" +
          (i + 5.2) +
          " " +
          (r + 1.4) +
          " L" +
          (i - 4.6) +
          " " +
          (r + 1.4) +
          "Z",
        "#dfe6ea",
        c,
        0.55,
      ));
  }
  (u(
    e,
    "M-18 -24 L18 -24 L17 -14 L-17 -14Z",
    Z(e, -24, 11, "#eef2f5", "#a8b0b8", "#5a636c"),
    c,
    1,
  ),
    u(e, "M-16 -23 L16 -23 L15 -16 L-15 -16Z", "#d5dde3"),
    S(e, "#8a939c", 0.7, [-15, -19, 15, -19]),
    w(e, a.coat, -17, -20.5, 5, 1.6),
    u(e, "M10 -18 L20 -16.5 L22 -14 L12 -15.5Z", "#b0b8c0", c, 0.55),
    e.save(),
    e.translate(-t * 0.6, 0),
    u(
      e,
      "M18 -17.5 L24 -20 L32 -18 L33 -13.5 L26 -11.5 L18 -13Z",
      Z(e, -20, 9, "#ffffff", "#c5ced6", "#6a737c"),
      c,
      0.95,
    ),
    u(e, "M22 -18.5 L30 -17.5 L29.5 -14.8 L22 -15.5Z", c),
    p(e, "#ff9c8f99", 24, -16.5, 1.5, 1),
    p(e, "#ff9c8f99", 27.5, -16.2, 1.5, 1),
    u(e, "M24 -12.8 L31 -12.2 L31.3 -11 L24 -11.4Z", "#3a4048", c, 0.45),
    u(e, "M22 -12.2 L28 -11.6 L28.2 -10.5 L22 -10.9Z", "#3a4048", c, 0.45),
    e.restore());
}
function ct(e, a, s, t, n) {
  s === "buy" ? ft(e, a, t, n) : ut(e, a, t, n);
}
function Lt(e, a, s) {
  (e.save(),
    e.translate(0, -10),
    u(
      e,
      "M-24 -1.5 Q" + (-30 - s) + " -1.5 -36 0 Q-30 1.5 -24 1.8Z",
      Z(e, -2, 4, a.signal, "#fff4bc", "#d87954"),
    ),
    u(
      e,
      "M-18 -3 L10 -3.8 Q20 -3 26 0 Q20 3 10 2.8 L-18 2Z",
      Z(e, -4, 8, "#f0f2f4", "#a8b0b8", "#5a636c"),
      c,
      0.9,
    ),
    u(
      e,
      "M-2 -2.8 L8 -3.2 Q12 -2.5 14 0 Q10 2 4 1.6 L-2 1.2Z",
      Z(e, -3, 5, "#8ab0c8", "#3a5a6a", "#1a2830"),
    ),
    u(e, "M22 -1 L32 0 L22 1.1Z", "#d0d6dc", c, 0.5),
    w(e, "#c43028", -8, -2.6, 5, 0.9),
    w(e, "#c43028", 4, -2.4, 3.5, 0.7),
    p(e, "#d8e0e8", -6, -4.5, 2.4, 2.2),
    p(e, "#3a80c8", -6, -5.2, 1.1, 0.9),
    p(e, "#c43028", -5.2, -4.2, 0.5, 0.5));
  const t = (n, o, d, i, r, l) => {
    u(
      e,
      "M" +
        n +
        " " +
        o +
        " L" +
        d +
        " " +
        i +
        " L" +
        r +
        " " +
        l +
        " L" +
        (n + 2) +
        " " +
        o * 0.3 +
        "Z",
      Z(e, Math.min(o, i, l), 14, "#e8ecf0", "#8a949c", "#3a444c"),
      c,
      0.65,
    );
  };
  (t(-6, -3, -20, -17, -14, -18),
    t(-6, 2, -20, 16, -14, 17),
    t(4, -3, 16, -16, 20, -15),
    t(4, 2, 16, 15, 20, 14));
  for (const n of [
    [-17, -17.5],
    [-17, 16.5],
    [18, -15.5],
    [18, 14.5],
  ])
    (w(e, "#2a3036", n[0], n[1], 4.5, 0.9),
      p(e, "#6a737c", n[0] + 4.5, n[1] + 0.45, 1, 0.7));
  for (const n of [
    [-19, -15],
    [-19, 14],
    [-8, -4],
    [-8, 3],
  ])
    w(e, "#3a4448", n[0], n[1], 3, 1.4);
  (w(e, a.signal, -2, -1, 2.5, 0.55), e.restore());
}
function ht(e, a, s) {
  (e.save(), e.translate(0, -10));
  const t = (n) => {
    const d = [];
    for (let r = 0; r < 6; r++) {
      const l = -Math.PI / 2 + (r * Math.PI) / 3;
      d.push(n + Math.cos(l) * 13 * 0.55, Math.sin(l) * 13);
    }
    H(e, c, d);
    const i = [];
    for (let r = 0; r < 6; r++) {
      const l = -Math.PI / 2 + (r * Math.PI) / 3;
      i.push(n + Math.cos(l) * 13 * 0.42, Math.sin(l) * 13 * 0.82);
    }
    (H(e, "#1a1f28", i),
      S(e, "#4a525c", 0.65, [n, -13 * 0.82, n, 13 * 0.82]),
      S(e, "#4a525c", 0.65, [n - 13 * 0.42, 0, n + 13 * 0.42, 0]),
      S(e, "#2a3238", 0.4, [n - 13 * 0.2, -13 * 0.4, n + 13 * 0.2, -13 * 0.4]),
      S(e, "#2a3238", 0.4, [n - 13 * 0.2, 13 * 0.4, n + 13 * 0.2, 13 * 0.4]));
  };
  (t(-22),
    t(22),
    S(e, "#6a737c", 2.6, [-14.5, 0, -7, 0]),
    S(e, "#6a737c", 2.6, [7, 0, 14.5, 0]),
    p(e, c, 0, 0, 7.8, 7.8),
    p(e, Z(e, -7, 14, "#4a525c", "#1a1f28", "#0a0d10"), 0, 0, 6.6, 6.6),
    p(e, "#8a939c", 0, -1.2, 3.4, 2.9),
    p(e, a.signal, 0, -1.2, 1.5, 1.15),
    w(e, "#3a4048", -2.2, 5.2, 4.4, 1.4),
    p(
      e,
      "rgba(255,156,143," + (0.35 + 0.2 * Math.sin(s)) + ")",
      0,
      6.6,
      1.3,
      0.65,
    ),
    e.restore());
}
function mt(e, a, s, t) {
  s === "buy" ? Lt(e, a, t) : ht(e, a, t);
}
const bt = {
    infantry: (e, a, s, t, n) => Ee(e, a, s, t, n),
    grenade: (e, a, s, t, n) => Ee(e, a, s, 0, 0, n),
    armor: (e, a, s, t, n) => dt(e, a, s, t, n),
    artillery: (e, a, s, t, n) => ct(e, a, s, t, n),
    air: (e, a, s, t, n) => mt(e, a, s, t),
  },
  Be = new Map();
function W(e, a, s, t, n, o = 1, d = 0, i = 0, hover = false, lift = 0) {
  // Q 版預覽：用批准嘅 Q 版 sprite
  drawChibiUnit(e, a, s, t, n, o, d, i, hover, lift);
}
function Ne(e, a, s, t, n) {
  // Q 版預覽：Q 版 HQ sprite
  drawChibiHQ(e, a, s, t, n);
}
function pt(e, a, s) {
  const night = isNightScene();
  const t = document.createElement("canvas");
  ((t.width = Math.ceil(e * s)), (t.height = Math.ceil(a * s)));
  const n = t.getContext("2d");
  if (!n) return t;
  (n.scale(t.width / e, t.height / a),
    n.save(),
    n.scale(e / 1e3, a / 400),
    (n.fillStyle = Z(n, 0, 170, night ? "#071426" : "#a9d4ea", night ? "#0d2240" : "#c2e2f1", night ? "#163456" : "#dceefa")),
    n.fillRect(0, 0, 1e3, 170));
  const o = n.createRadialGradient(175, 62, 70, 175, 62, 150);
  (o.addColorStop(0, night ? "#d7e4f211" : "#fffdf2aa"),
    o.addColorStop(1, "#fffdf200"),
    (n.fillStyle = o),
    n.fillRect(0, 0, 360, 230),
    p(n, night ? "#d5deea" : "#fbfaf1", 175, 62, 104, 104),
    p(n, night ? "#eef3f8" : "#ffffff", 160, 48, 70, 66));
  const d = n.createRadialGradient(880, 50, 24, 880, 50, 62);
  (d.addColorStop(0, night ? "#d7e4f20d" : "#ffffff88"),
    d.addColorStop(1, "#ffffff00"),
    (n.fillStyle = d),
    n.fillRect(800, 0, 160, 130),
    p(n, night ? "#d5deea" : "#f8fbfe", 880, 50, 34, 34),
    u(
      n,
      "M0 128 L40 112 L70 120 L110 70 L128 92 L150 40 L172 96 L196 78 L214 104 L240 122 L300 112 L340 104 L380 116 L440 120 L520 112 L600 118 L680 108 L720 116 L760 106 L800 70 L812 44 L820 78 L836 96 L850 120 L900 112 L940 100 L962 114 L1000 106 V170 H0Z",
      night ? "#24384c" : "#8aa6b5",
    ),
    u(
      n,
      "M0 136 L30 118 L52 126 L72 100 L92 118 L118 96 L142 86 L160 112 L186 104 L210 122 L260 120 L290 110 L320 122 L380 126 L430 116 L470 126 L530 122 L590 128 L640 116 L690 124 L740 118 L775 128 L820 112 L860 122 L905 116 L950 124 L1000 118 V170 H0Z",
      night ? "#1c2e40" : "#6c8d9e",
    ),
    u(
      n,
      "M0 146 L36 130 L60 140 L90 124 L120 136 L150 120 L175 132 L205 126 L230 140 L280 134 L320 142 L370 132 L410 140 L460 136 L510 142 L560 132 L600 140 L650 134 L690 142 L735 130 L770 140 L815 132 L850 140 L900 132 L940 142 L1000 134 V170 H0Z",
      night ? "#152536" : "#4f7386",
    ),
    u(
      n,
      "M0 150 L22 144 L40 150 L58 142 L80 149 L104 143 L126 151 L150 145 L172 150 L196 142 L214 150 L240 146 L262 152 L286 144 L310 150 L334 143 L356 151 L380 146 L402 150 L426 142 L448 150 L472 145 L496 152 L520 144 L542 150 L566 143 L590 151 L612 145 L636 150 L660 142 L682 150 L706 146 L730 152 L752 143 L776 150 L800 145 L822 151 L846 142 L870 150 L892 144 L916 151 L940 145 L962 150 L984 143 L1000 149 L1000 172 L978 166 L950 172 L922 165 L896 172 L868 166 L840 172 L812 165 L786 172 L758 166 L730 172 L704 165 L676 172 L648 166 L622 172 L594 165 L566 172 L540 166 L512 172 L484 165 L458 172 L430 166 L402 172 L376 165 L348 172 L320 166 L294 172 L266 165 L238 172 L212 166 L184 172 L156 165 L130 172 L102 166 L74 172 L48 165 L22 172 L0 166Z",
      night ? "#24180f" : "#5a3a22",
    ),
    u(
      n,
      "M0 156 L40 152 L80 157 L120 152 L170 157 L220 153 L270 157 L330 152 L390 157 L450 153 L510 157 L570 152 L630 157 L690 153 L750 157 L810 152 L870 157 L930 153 L1000 156 V166 H0Z",
      night ? "#322216" : "#6e4829",
    ),
    (n.fillStyle = Z(n, 160, 240, night ? "#6d5836" : "#f3dd9c", night ? "#5e4b2e" : "#eed48c", night ? "#514026" : "#e6c97c")),
    u(n, "M0 164 Q200 156 400 164 T800 160 T1000 164 V401 H0Z", n.fillStyle),
    u(
      n,
      "M0 214 Q120 190 250 206 Q340 218 420 206 L420 226 Q320 236 220 226 Q100 214 0 236Z",
      night ? "#7d684040" : "#f8e7ad",
    ),
    u(
      n,
      "M0 236 Q100 214 220 226 Q320 236 420 226 L420 240 Q300 252 190 240 Q90 230 0 250Z",
      night ? "#2c22142a" : "#d9b86655",
    ),
    u(
      n,
      "M560 196 Q700 172 840 190 Q930 202 1000 188 L1000 206 Q920 220 830 208 Q700 192 560 214Z",
      night ? "#7d684040" : "#f8e7ad",
    ),
    u(
      n,
      "M560 214 Q700 192 830 208 Q920 220 1000 206 L1000 220 Q900 234 820 222 Q700 208 560 228Z",
      night ? "#2c22142a" : "#d9b86655",
    ),
    u(
      n,
      "M300 262 Q440 236 600 256 Q720 270 820 254 L820 272 Q700 288 580 274 Q440 256 300 282Z",
      night ? "#7d684040" : "#f8e7ad",
    ),
    u(
      n,
      "M300 282 Q440 256 580 274 Q700 288 820 272 L820 288 Q690 304 570 290 Q440 274 300 298Z",
      night ? "#2c22142f" : "#d9b86666",
    ),
    u(
      n,
      "M0 330 Q160 306 320 326 Q420 338 500 328 L500 346 Q400 356 300 344 Q150 326 0 350Z",
      night ? "#7d684040" : "#f8e7ad",
    ),
    u(
      n,
      "M0 350 Q150 326 300 344 Q400 356 500 346 L500 362 Q380 374 280 360 Q140 344 0 366Z",
      night ? "#2c22142a" : "#d9b86655",
    ),
    u(n, "M640 344 Q800 320 1000 340 L1000 356 Q820 338 640 362Z", night ? "#7d684040" : "#f8e7ad"),
    u(n, "M640 362 Q820 338 1000 356 L1000 372 Q820 354 640 378Z", night ? "#2c22142a" : "#d9b86655"),
    p(n, night ? "#1c160e15" : "#d6b25a2e", 140, 300, 120, 16),
    p(n, night ? "#1c160e15" : "#d6b25a2e", 900, 270, 110, 14),
    p(n, night ? "#1c160e11" : "#d6b25a26", 520, 380, 180, 14),
    n.restore());
  const i = Math.min(1.1, e / 620);
  return (
    Ne(n, e * 0.09, a * 0.4, i, "buy"),
    Ne(n, e * 0.91, a * 0.4, i, "sell"),
    t
  );
}
const se = 172 / 400;
let Y;
onChibiReady(() => {
  Y = void 0;
});
function yt(e, a, s, t, n = 0.5) {
  if (a < 1 || s < 1) return;
  const o = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const night = isNightScene();
  ((!Y || Y.w !== a || Y.h !== s || Y.density !== o || Y.night !== night) &&
    (Y = { w: a, h: s, density: o, night, canvas: pt(a, s, o) }),
    e.save(),
    (e.imageSmoothingEnabled = !0),
    e.drawImage(Y.canvas, 0, 0, a, s),
    e.restore());
  const d = Math.min(0.76, Math.max(0.24, n)) * a,
    i = [];
  for (let l = 0; l <= 16; l++) {
    const f = l / 16,
      L =
        (Math.sin(l * 0.91) + 0.48 * Math.sin(l * 1.88)) *
        Math.min(a * 0.009, 7) *
        (0.5 + f * 0.5);
    i.push(
      a * 0.5 + (d - a * 0.5) * (0.67 + 0.33 * f) + L,
      s * (se + (1 - se) * f),
    );
  }
  // 舊嘅淺色波浪前線唔再畫；兩側淡綠／淡紅底色保留
  (H(e, "#4a8a6a12", [0, s * se, ...i, 0, s]),
    H(e, "#d85f5e12", [a, s * se, ...i, a, s]));
  // 舊 HQ 旗已刪：Q 版 HQ 圖本身已有旗
}
function x(e, a, s, t, n, o) {
  if (n < 0 || n >= 1) return;
  (e.save(), (e.globalAlpha = 1 - n));
  for (let r = 0; r < 5; r++) {
    const l = -Math.PI * 0.89 + r * 0.56,
      f = t * (0.35 + n * 0.9),
      L = a + Math.cos(l) * f,
      g = s + Math.sin(l) * f - n * t * 0.44;
    p(
      e,
      r % 2 ? "#a39c84" : "#797e72",
      L,
      g,
      t * (0.16 + n * 0.14),
      t * (0.17 + n * 0.12),
    );
  }
  const d = t * (0.3 + 0.7 * Math.sin(Math.min(1, n * 1.8) * Math.PI)),
    i = [];
  for (let r = 0; r < 16; r++) {
    const l = (r * Math.PI) / 8,
      f = (r % 2 ? 0.4 : 1) * d;
    i.push(a + Math.cos(l) * f, s + Math.sin(l) * f);
  }
  n < 0.65 && (H(e, o, i), p(e, "#fff5bb", a, s, d * 0.29, d * 0.29));
  for (let r = 0; r < 6; r++) {
    const l = (r * Math.PI) / 3 + 0.25,
      f = t * (0.7 + n * 0.8);
    w(
      e,
      "#ffd085",
      a + Math.cos(l) * f,
      s + Math.sin(l) * f + n * n * t * 0.4,
      2.5,
      1.5,
    );
  }
  e.restore();
}
function Le(e, a, s, t, n, o, d) {
  const i = n === "artillery",
    r = n === "air";
  if ((e.save(), e.translate(a, s), e.rotate(t), e.scale(o, o), r))
    (H(e, c, [-10, -2, -4, -1.2, 8, -1, 10, 0, 8, 1, -4, 1.2, -10, 2, -8, 0]),
      H(e, d, [-6, -1, 6, -0.7, 8, 0, 6, 0.7, -6, 1]),
      H(e, "#fff5bb", [-2, -0.4, 5, -0.35, 6, 0, 5, 0.35, -2, 0.4]));
  else {
    const l = i ? 8 : 6,
      f = i ? 3.8 : 2.7;
    (H(e, "#ed7d34bb", [
      -l,
      -f * 0.85,
      -l - 11,
      -1,
      -l - 20,
      0,
      -l - 9,
      2,
      -l,
      f * 0.85,
    ]),
      H(e, "#fff1a7", [-l, -f * 0.52, -l - 12, 0, -l, f * 0.52]),
      H(e, c, [-l, -f, l - 2, -f, l + 4, 0, l - 2, f, -l, f]),
      H(e, i ? "#b98f56" : "#a1b8be", [
        -l + 1,
        -f + 1,
        l - 2,
        -f + 1,
        l + 2,
        0,
        l - 2,
        f - 1,
        -l + 1,
        f - 1,
      ]),
      w(e, "#fff5cc", -l + 2, -f + 1, l + 1, 1.2),
      w(e, d, -l + 2, -f + 1, 2.5, f * 2 - 2),
      i && w(e, "#563b32", l - 4, -f + 1, 1.5, f * 2 - 2));
  }
  e.restore();
}
function ye(e, a, s, t, n, o) {
  (e.save(),
    e.translate(a, s),
    e.rotate(t),
    e.scale(n, n),
    p(e, c, 0, 0, 5.4, 6.5),
    p(e, "#56613d", 0, 0.2, 4.6, 5.5),
    S(e, "#99a66b", 0.9, [-2.1, -4.3, -2.2, 3.3]),
    S(e, "#a3a975", 0.8, [-3.8, -1.1, 3.7, -1.2]),
    S(e, o, 1.2, [-2.5, 2.4, 2.8, 2.1]),
    w(e, "#c1bda7", -2, -7.2, 4, 2.7),
    S(e, c, 2.5, [-1.7, -7.4, 2.7, -7.5, 5.9, -1.6]),
    S(e, "#efe6c0", 1.4, [-0.8, -7.2, 2.1, -7.3, 4.8, -2.4]),
    e.restore());
}
function ie(e, a, s, t, n, o, d, i, r = 1, l = 0.22) {
  const f = ue[o].signal,
    L = He[d],
    g = Math.max(0, Math.min(1, i));
  if (d === "infantry") {
    if (g < L) {
      const y = g / L,
        [b, Q] = [a + (t - a) * y, s + (n - s) * y];
      Le(e, b, Q, Math.atan2(n - s, t - a), d, Math.max(0.7, r * 0.55), f);
    } else x(e, t, n, 10 * r, (g - L) / (1 - L), "#ffb45c");
    if (l !== null && g > l) {
      const y = (g - l) / (1 - l);
      if (y < L) {
        const b = y / L,
          [Q, M] = [a + (t - a) * b * 0.92, s + (n - s) * b - 4 * r];
        Le(e, Q, M, Math.atan2(n - s, t - a), d, Math.max(0.55, r * 0.42), f);
      } else x(e, t, n, 7 * r, (y - L) / 0.3, "#ffcf79");
    }
    return;
  }
  const h = Math.max(0.86, r),
    v = d === "air",
    T = d === "artillery",
    D = d === "grenade",
    C = D
      ? Math.min(45 * h, Math.abs(t - a) * 0.72)
      : T
        ? Math.min(76 * h, Math.abs(t - a) * 0.42)
        : 8 * h,
    B = (y) => [a + (t - a) * y, s + (n - s) * y - 4 * C * y * (1 - y)];
  if (i < L) {
    const y = i / L,
      b = B(y);
    if (D) {
      for (const M of [0.19, 0.11, 0.045]) {
        if (y < M) continue;
        const q = B(y - M);
        p(e, "#ffe4a19c", q[0], q[1], (2 - M * 6) * h, h);
      }
      ye(e, b[0], b[1], Math.sign(t - a) * y * 6.4, h, f);
      return;
    }
    if (v) {
      const M = B(Math.max(0, y - 0.12));
      S(e, f + "99", 2.2 * h, [M[0], M[1], b[0], b[1]]);
    } else {
      const M = T ? 0.34 : 0.18,
        q = [];
      for (let E = 0; E <= 5; E++) {
        const O = y - M * (1 - E / 5);
        if (O < 0) continue;
        const X = B(O);
        (q.push(X[0], X[1]),
          T &&
            E < 4 &&
            p(
              e,
              "#ddd4b872",
              X[0],
              X[1] - (4 - E) * 0.8 * h,
              (5 - E * 0.65) * h,
              (3.8 - E * 0.45) * h,
            ));
      }
      (q.length >= 4 &&
        S(e, T ? "#ffcb7988" : "#ffe396b3", T ? 3 * h : 1.7 * h, q),
        y < 0.28 && x(e, a, s, (T ? 14 : 10) * h, y / 0.28, "#ffd071"));
    }
    const Q = Math.atan2(n - s - 4 * C * (1 - 2 * y), t - a);
    Le(e, b[0], b[1], Q, d, h, f);
  } else {
    const y = (i - L) / (1 - L),
      b = (v ? 26 : T ? 25 : D ? 12 : 16) * h;
    (e.save(),
      (e.globalAlpha = (1 - y) * 0.85),
      (e.lineWidth = (T ? 2.3 : 1.5) * h),
      (e.strokeStyle = T ? "#ffe2a0" : f));
    const Q = b * (0.32 + 1.28 * y);
    if (
      (e.beginPath(),
      e.ellipse(t, n + 2 * h, Q, Q * 0.32, 0, 0, Math.PI * 2),
      e.stroke(),
      e.restore(),
      x(e, t, n, b, y, "#ff994b"),
      v)
    )
      for (const M of [-1, 1])
        x(
          e,
          t + M * b * 0.96,
          n + M * 2 * r,
          b * 0.65,
          (y - 0.18) / 0.82,
          "#ffa24b",
        );
  }
}
function ge(e, a) {
  let s = e >>> 0;
  for (let t = 0; t < a.length; t++)
    s = Math.imul(s ^ a.charCodeAt(t), 16777619) >>> 0;
  return () => {
    s = (s + 1831565813) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    return (
      (t ^= t + Math.imul(t ^ (t >>> 7), t | 61)),
      ((t ^ (t >>> 14)) >>> 0) / 4294967296
    );
  };
}
const gt = 4;
function Re(e, a) {
  for (let s = e.length - 1; s > 0; s--) {
    const t = Math.floor(a() * (s + 1));
    [e[s], e[t]] = [e[t], e[s]];
  }
  return e;
}
function Mt(e, a, s, t) {
  const n = ge(e, a),
    o = Math.floor(n() * gt),
    d = s === "infantry" ? 1 + Math.floor(n() * (t ? 3 : 5)) : 1,
    i = n() < 0.5 ? -1 : 1,
    r = Array.from({ length: d }, (l, f) => ({
      wait: f === 0 ? 0 : 0.025 + n() * 0.14,
      approach: 0.11 + n() * 0.17,
      spacing: f * 0.01 + n() * 0.026,
      depth: (n() - 0.5) * 0.044,
      curve: (0.012 + n() * 0.037) * i * (f % 2 ? -0.65 : 1),
      pace: 0.37 + n() * 0.23,
      phase: n() * Math.PI * 2,
      scale: 0.86 + n() * 0.19,
      fire: 0.255 + n() * 0.075,
      second: n() < 0.67 ? 0.14 + n() * 0.18 : null,
    }));
  return { lane: o, soldiers: r };
}
function re(e, a, s) {
  const t = ge(e, "garrison/" + a);
  return Re(s ? [1, 2, 2, 3] : [6, 7, 9, 10], t).map((o) => {
    const d = 0.045 + t() * 0.2,
      i = Array.from({ length: o }, (r, l) => ({
        post: 0.3 + (0.61 * (l + 0.2 + t() * 0.55)) / o,
        patrol: t() < 0.26,
        depth: (t() - 0.5) * 0.052,
        stride: t() * Math.PI * 2,
        pace: 0.82 + t() * 0.62,
        scale: 0.82 + t() * 0.16,
      }));
    return { vehicle: d, artillery: t() > 0.52, soldiers: i };
  });
}
function vt(e, a, s) {
  const t = ge(e, "charge/" + a);
  return Re([0, 1, 2, 3], t).map((o) => {
    const d = (s ? 1 : 2) + Math.floor(t() * (s ? 3 : 4));
    return {
      wait: o * 0.028 + t() * 0.02,
      reach: 0.13 + t() * 0.065,
      flag: o % 2 === 0,
      soldiers: Array.from({ length: d }, (i, r) => ({
        trail: r * (8 + t() * 6),
        depth: (t() - 0.5) * 0.029,
        pace: 30 + t() * 11,
        phase: t() * Math.PI * 2,
      })),
    };
  });
}
const be = 4,
  Tt = 4,
  St = be * (Tt * 2 + 1),
  pe = ["buy", "sell"],
  Me = {
    infantry: 1550,
    grenade: 1500,
    armor: 2e3,
    artillery: 2330,
    air: 2650,
  },
  he = 4e3,
  ze = {
    garrison: {
      buy: { armor: 2.494, artillery: 2.561 },
      sell: { armor: 1.791, artillery: 3.06 },
    },
    deployed: {
      buy: { armor: 2.079, artillery: 2.135 },
      sell: { armor: 1.493, artillery: 2.551 },
    },
  },
  R = (e, a, s) => Math.min(s, Math.max(a, e)),
  Zt = (e) =>
    e === null || !Number.isFinite(e)
      ? 0.5
      : 0.28 + (0.44 * R(e, 0, 100)) / 100,
  Oe = (e, a) => 0.5 + (e - 0.5) * (0.73 + 0.075 * a),
  ve = (e) => 0.475 + 0.131 * e;
function Qt(e, a, s, t, n, o, d) {
  const i = n === "buy" ? 1 : -1,
    r = R(a / 780, 0.56, 1.35) * (0.85 + 0.1 * t),
    l = R((o - d.wait) / 0.88, 0, 1),
    f = 1 - (1 - l) ** 2,
    L = R(l * 18, 0, 1) * R((1 - o) * 6, 0, 1),
    g = a * (0.5 + i * (-0.14 + (0.14 + d.reach) * f)),
    h = s * (ve(t) + 0.013);
  (e.save(), (e.globalAlpha = L));
  const v = n === "buy" ? "#37df87" : "#ff6462";
  for (let T = d.soldiers.length - 1; T >= 0; T--) {
    const D = d.soldiers[T],
      C = g - i * D.trail * r,
      B = h + D.depth * s,
      y = l * D.pace + D.phase;
    e.fillStyle = "rgba(190,167,120,.30)";
    for (let b = 0; b < 3; b++) {
      const Q = (l * 5 + T * 0.29 + b / 3) % 1;
      (e.beginPath(),
        e.ellipse(
          C - i * (8 + 20 * Q) * r,
          B - r * (1 + 3 * Q),
          r * (1.5 + 3 * Q),
          r * (1 + 1.6 * Q),
          0,
          0,
          Math.PI * 2,
        ),
        e.fill());
    }
    if ((W(e, C, B, n, "infantry", r, y, 0), T === 0 && d.flag)) {
      const b = B - 36 * r;
      ((e.strokeStyle = "#d8c9ad"),
        (e.lineWidth = 1.4 * r),
        e.beginPath(),
        e.moveTo(C, B - 7 * r),
        e.lineTo(C, b),
        e.stroke(),
        (e.fillStyle = v),
        e.beginPath(),
        e.moveTo(C, b),
        e.quadraticCurveTo(
          C - i * 7 * r,
          b + Math.sin(y) * 2 * r,
          C - i * 18 * r,
          b + 3 * r,
        ),
        e.lineTo(C - i * 12 * r, b + 6 * r),
        e.lineTo(C - i * 17 * r, b + 10 * r),
        e.lineTo(C, b + 8 * r),
        e.closePath(),
        e.fill());
    }
  }
  e.restore();
}

let garrisonFires = [];
function garrisonPower(notional) {
  if (notional >= 25e4) return 1.55;
  if (notional >= 5e4) return 1.2;
  if (notional >= 1e4) return 0.9;
  return 0.62;
}
function drawGarrisonShot(e, x, y, side, kind, fire, p, w, h, g) {
  const dir = side === "buy" ? 1 : -1;
  const power = garrisonPower(fire.notional);
  const tx = w * fire.targetFrac;
  const ty = y - (kind === "infantry" ? g * 8 : g * 10);
  const sx = x + dir * g * (kind === "infantry" ? 8 : kind === "super" ? 28 : kind === "heavy" ? 22 : 16);
  const sy = y - g * (kind === "infantry" ? 10 : kind === "super" ? 18 : 12);
  e.save();
  if (p < 0.18) {
    const flash = (1 - p / 0.18) * power;
    e.fillStyle = kind === "infantry" ? "rgba(255,220,120," + (0.85 * flash) + ")" : "rgba(255,186,72," + (0.9 * flash) + ")";
    e.beginPath();
    e.arc(sx, sy, (kind === "super" ? 9 : kind === "heavy" ? 7 : kind === "artillery" ? 6 : 4) * flash * 2, 0, Math.PI * 2);
    e.fill();
  }
  const travel = Math.min(1, p / 0.72);
  const bx = sx + (tx - sx) * travel;
  const arc = kind === "artillery" || kind === "super" ? 28 * power : kind === "heavy" ? 16 * power : 4;
  const by = sy + (ty - sy) * travel - 4 * arc * travel * (1 - travel);
  if (p < 0.78) {
    e.strokeStyle = kind === "infantry" ? "rgba(255,230,150,.9)" : kind === "armor" ? "rgba(180,230,255,.95)" : "rgba(255,196,90,.95)";
    e.lineWidth = (kind === "infantry" ? 1.2 : kind === "armor" ? 2 : kind === "artillery" ? 3 : kind === "heavy" ? 3.4 : 4.2) * power * 2;
    e.beginPath();
    e.moveTo(sx, sy);
    e.lineTo(bx, by);
    e.stroke();
    if (kind === "heavy" || kind === "super") {
      e.beginPath();
      e.moveTo(sx, sy + 4);
      e.lineTo(bx, by + 4);
      e.stroke();
    }
    e.fillStyle = kind === "armor" ? "#d7f4ff" : "#ffe7a8";
    e.beginPath();
    e.arc(bx, by, (kind === "infantry" ? 1.6 : 2.6) * power * 2, 0, Math.PI * 2);
    e.fill();
    if (kind === "artillery" || kind === "super") {
      e.fillStyle = "rgba(220,210,190,.45)";
      e.beginPath();
      e.arc(sx - dir * 6, sy - 4, 5 * power * 2, 0, Math.PI * 2);
      e.fill();
    }
  } else {
    const hit = (p - 0.78) / 0.22;
    e.strokeStyle = "rgba(255,170,70," + (1 - hit) + ")";
    e.lineWidth = 1.6 * power * 2;
    e.beginPath();
    e.arc(tx, ty, (6 + 16 * hit) * power * 2, 0, Math.PI * 2);
    e.stroke();
  }
  e.restore();
}

function At(e, a, s, t, n, o, d, i, r) {
  /* r = book columns (or legacy garrison). n = midFrac (現價). */
  const l = s * ve(t),
    L = a <= 500,
    g = R(a / 760, L ? 0.76 : 0.65, 1.24) * (0.76 + t * 0.11);
  if (!r || !r.length) return;
  // book columns mode: each item has xFrac/side/soldierCount
  if (r[0] && typeof r[0].xFrac === 'number') {
    const cols = r.filter((c) => (c.index % be) === t && c.soldierCount > 0);
    for (const y of cols) {
      const h = y.side;
      const x0 = a * R(y.xFrac, 0.03, 0.97);
      const depthY = l + s * (0.008 * ((y.index % 3) - 1));
      const fire = garrisonFires.find((f) => f.index === y.index && i - f.start >= 0 && i - f.start < 900);
      const fireP = fire ? (i - fire.start) / 900 : 0;
      if (y.hasVehicle) {
        const kind = y.superheavy ? 'super' : y.heavy ? 'heavy' : y.artillery ? 'artillery' : 'armor';
        const mult = ze.garrison[h][kind === 'armor' ? 'armor' : 'artillery'];
        const hover = h === 'buy';
        const lift = hover ? s * 0.045 * 3 : 0;
        W(
          e,
          x0,
          depthY - lift,
          h,
          kind,
          g * 0.88 * mult,
          o + t,
          0,
          hover,
          lift,
        );
        if (fire && fire.kind !== 'infantry') {
          drawGarrisonShot(e, x0, depthY - lift, h, kind, fire, fireP, a, s, g);
        }
      }
      const nSold = y.soldierCount;
      for (let si = 0; si < nSold; si++) {
        const spread = ((si + 0.5) / nSold - 0.5) * 0.018;
        const q = o * (0.9 + (si % 5) * 0.07) + si;
        const qx = a * R(y.xFrac + spread, 0.02, 0.98);
        const E = depthY + s * (0.01 + ((si % 3) - 1) * 0.012);
        W(e, qx, E, h, 'infantry', g * (0.82 + (si % 4) * 0.04), q * 2.1, 0);
      }
      if (fire && !y.hasVehicle) {
        drawGarrisonShot(e, x0, depthY, h, 'infantry', fire, fireP, a, s, g);
      }
    }
    return;
  }
  // legacy decorative garrison fallback
  const f = Oe(n, t);
  for (const h of pe) {
    const v = h === 'buy' ? 1 : -1,
      T = v > 0 ? 0.083 : 0.917,
      D = f - v * (0.027 + 0.007 * Math.sin(t * 2.4));
    let C = 0;
    for (const b of d) {
      if (b.lane !== t || b.trade.side === h) continue;
      const Q = (i - b.start) / Me[b.kind];
      C = Math.max(C, Math.max(0, 1 - Math.abs(Q - 0.68) * 5));
    }
    const B = D - T,
      y = r[h][t];
    if (!y) continue;
    W(
      e,
      a * (T + B * y.vehicle),
      l,
      h,
      y.artillery ? 'artillery' : 'armor',
      g * 0.88 * ze.garrison[h][y.artillery ? 'artillery' : 'armor'],
      o + t,
      0,
    );
    for (const b of y.soldiers) {
      const Q = o * b.pace + b.stride,
        M = Math.sin(Q) * 0.012 * (1 - C * 0.55),
        q = a * (T + B * (b.post + M)),
        E = l + s * (0.01 + b.depth);
      W(e, q, E, h, 'infantry', g * b.scale, Q * (b.patrol ? 4.8 : 2.1), 0);
    }
  }
}
function Ie(e, a, s, t, n, o, d, i) {
  var Q;
  const r = R((d - o.start) / Me[o.kind], 0, 1),
    l = o.trade.side,
    f = l === "buy" ? 1 : -1,
    L = Oe(t, o.lane),
    g = s * ve(o.lane);
  o.kind === "grenade" && r >= 0.24 && (o.throwLine ?? (o.throwLine = (o.targetFrac ?? L)));
  const h = o.throwLine ?? o.targetFrac ?? L,
    v = R(a / 715, 0.56, 1.34) * (0.85 + 0.09 * o.lane),
    T = 1 - (1 - Math.min(1, r / 0.46)) ** 2,
    D = h - f * 0.022,
    C =
      o.kind === "grenade"
        ? (r - 0.24) / 0.72
        : o.kind === "air"
          ? (r - 0.4) / 0.55
          : (r - 0.27) / 0.64;
  o.kind !== "infantry" &&
    !o.hit &&
    C >= He[o.kind] &&
    ((o.hit = {
      trade: o.trade,
      x: h + f * 0.06,
      y: (g - (o.kind === "air" ? 0 : v * 4)) / s,
      until: d + 1550,
    }),
    i(o.hit));
  const B = a * (((Q = o.hit) == null ? void 0 : Q.x) ?? h + f * 0.06),
    y = o.hit ? s * o.hit.y : g - (o.kind === "air" ? 0 : v * 4),
    b = R(r * 13, 0, 1) * R((1 - r) * 6, 0, 1);
  if ((e.save(), (e.globalAlpha = b), o.kind === "infantry"))
    for (const M of o.soldiers) {
      const q = r - M.wait;
      if (q < 0) continue;
      const E = R(q / M.pace, 0, 1),
        O = 1 - (1 - E) ** 2,
        X = a * (D - f * (M.spacing + M.approach * (1 - O))),
        G = g + s * (0.02 + M.depth + M.curve * Math.sin(E * Math.PI)),
        J = (q - M.fire) / 0.53;
      (W(
        e,
        X,
        G,
        l,
        "infantry",
        v * M.scale,
        n * (11 * M.scale) + M.phase,
        J >= 0 && J < 0.32 ? 1 : 0,
      ),
        ie(
          e,
          X + f * v * 10,
          G - v * 13,
          B + f * v * M.spacing * 60,
          g - v * 8 + M.depth * s,
          l,
          o.kind,
          J,
          v,
          M.second,
        ));
    }
  else if (o.kind === "grenade") {
    const M = Math.max(0.8, v),
      q = R(1 - r / 0.18, 0, 1),
      E = a * (h - f * (0.072 + 0.065 * q)),
      O = g + s * 0.02,
      X = R((r - 0.13) / 0.11, 0, 1);
    (W(e, E, O, l, "grenade", M, 0, X),
      ie(e, E + f * 11 * M, O - 27 * M, B, y, l, "grenade", C, M));
  } else if (o.kind === "air") {
    const M = f > 0 ? r : 1 - r,
      q = a * (-0.13 + 1.26 * M),
      E = s * (0.17 + 0.07 * Math.sin(Math.PI * r));
    W(e, q, E, l, "air", v * 1.18, n, 0);
    const O = a * (l === "buy" ? 0.4 : 0.6);
    ie(e, O, s * 0.22, B, y, l, "air", C, v * 1.25);
  } else {
    const M = o.kind === "armor",
      q = f > 0 ? 0.095 : 0.905,
      E = a * (q + (h - q) * ((M ? 0.39 : 0.12) + (M ? 0.24 : 0.09) * T));
    (W(
      e,
      E,
      g + s * 0.035,
      l,
      o.kind,
      v * 1.12 * ze.deployed[l][o.kind],
      n * 5,
      r > 0.28 && r < 0.5 ? 1 : 0,
    ),
      ie(
        e,
        E + f * v * 22,
        g + s * 0.035 - v * 19,
        B,
        y,
        l,
        o.kind,
        C,
        v * 1.2,
      ));
  }
  // 出擊單位各自加一個跟呢筆成交金額嘅動作，唔改原本彈道
  if (o.kind === "armor" && r > 0.28 && r < 0.62) {
    const power = garrisonPower(o.trade.notional);
    e.fillStyle = "rgba(190,230,255," + (0.55 * (1 - (r - 0.28) / 0.34)) + ")";
    e.beginPath();
    e.arc(a * (f > 0 ? 0.12 : 0.88), g + s * 0.02, 5 * power, 0, Math.PI * 2);
    e.fill();
  } else if (o.kind === "artillery" && r > 0.24 && r < 0.7) {
    const power = garrisonPower(o.trade.notional);
    e.fillStyle = "rgba(210,200,180," + (0.4 * (1 - (r - 0.24) / 0.46)) + ")";
    e.beginPath();
    e.arc(a * (f > 0 ? 0.1 : 0.9), g - v * 8, 8 * power, 0, Math.PI * 2);
    e.fill();
  } else if (o.kind === "grenade" && r > 0.2 && r < 0.5) {
    e.strokeStyle = "rgba(255,220,140,.7)";
    e.lineWidth = 1.4;
    e.beginPath();
    e.arc(a * (h - f * 0.05), g, 7, 0, Math.PI * 2);
    e.stroke();
  }
  e.restore();
}
function Xe(e) {
  e.classList.add("army-stage");
  const a = document.createElement("canvas");
  (a.setAttribute("data-battle-field", ""),
    a.setAttribute("role", "img"),
    a.setAttribute("aria-label", "多方綠軍與空方紅軍在四條戰線交鋒"));
  const s = document.createElement("div");
  s.className = "army-impacts";
  const t = document.createElement("div");
  t.className = "army-charge-slot";
  const n = document.createElement("div");
  ((n.className = "army-hud"),
    (n.innerHTML =
      '<div class="army-name army-green"><i aria-hidden="true"></i>綠軍 · 多方</div><div class="army-name army-red">空方 · 紅軍<i aria-hidden="true"></i></div>'));
  const o = document.createElement("div");
  ((o.className = "army-readouts"),
    (o.innerHTML =
      '<div class="army-readout" data-side="buy"><span>多軍買入</span><strong>—</strong></div><div class="army-readout" data-side="sell"><span>空軍賣出</span><strong>—</strong></div>'));
  // 戰場全螢幕：右下角掣 + double click 切換（標準 Fullscreen API）
    {
      const fsBtn = document.createElement("button");
      fsBtn.type = "button";
      fsBtn.className = "army-fs-btn";
      const icoEnter = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
      const icoExit = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
      const isFs = () => document.fullscreenElement === e;
      const syncFs = () => {
        const on = isFs();
        fsBtn.innerHTML = on ? icoExit : icoEnter;
        fsBtn.setAttribute("aria-label", on ? "離開全螢幕" : "全螢幕");
        fsBtn.title = on ? "離開全螢幕" : "全螢幕";
        fsBtn.dataset.fs = on ? "true" : "false";
      };
      let lastFsToggle = 0;
      const toggleFs = () => {
        const now = performance.now();
        if (now - lastFsToggle < 350) return;
        lastFsToggle = now;
        if (isFs()) document.exitFullscreen?.().catch(() => {});
        else if (e.requestFullscreen) e.requestFullscreen().catch(() => {});
      };
      fsBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleFs();
      });
      fsBtn.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      const dnBtn = document.createElement("button");
      dnBtn.type = "button";
      dnBtn.className = "army-fs-btn army-daynight-btn";
      const icoMoon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5A7.5 7.5 0 1 0 19.5 16 6 6 0 0 1 15 4.5z"/></svg>';
      const icoSun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.1 5.1l1.6 1.6M17.3 17.3l1.6 1.6M18.9 5.1l-1.6 1.6M6.7 17.3l-1.6 1.6"/></svg>';
      const syncDn = () => {
        const night = isNightScene();
        dnBtn.innerHTML = night ? icoMoon : icoSun;
        dnBtn.setAttribute("aria-label", night ? "夜間，撳一下轉日間" : "日間，撳一下轉夜間");
        dnBtn.title = night ? "夜間，撳一下轉日間" : "日間，撳一下轉夜間";
        dnBtn.dataset.scene = night ? "night" : "day";
      };
      dnBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setNightScene(!isNightScene());
        syncDn();
      });
      dnBtn.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      e.addEventListener("dblclick", (ev) => {
        if (fsBtn.contains(ev.target) || dnBtn.contains(ev.target)) return;
        ev.preventDefault();
        toggleFs();
      });
      document.addEventListener("fullscreenchange", syncFs);
      syncFs();
      syncDn();
      e.replaceChildren(a, s, t, n, o, dnBtn, fsBtn);
  }
  const d = a.getContext("2d");
  let i = 0,
    r = 0,
    l = 0,
    f = 0.5,
    L = 0.5,
    g = 0,
    h = 0,
    v = 0,
    T = (Math.random() * 4294967295) >>> 0,
    D = [],
    C = [],
    B = new Set(),
    y = [],
    b = null,
    Q = null,
    M = null,
    q = !0,
    E = 0;
  let bookCols = [];
  let priceLo = 0;
  let priceHi = 0;
  let midPrice = 0;
  // 現價標籤只顯示最後一筆成交價（setLiveMid），唔跟掛單簿中價
  let lastTradePrice = 0;
  let lastTradeDir = 0; // 1 = 高過 24 小時前（綠）, -1 = 低過（紅）, 0 = 未有 24 小時參考（深金）
  let ref24h = 0; // 24 小時前價格（Binance 24hr ticker openPrice）；0 = 未有
  function apply24hColor() {
    if (!(ref24h > 0) || !(lastTradePrice > 0)) return;
    if (lastTradePrice > ref24h) lastTradeDir = 1;
    else if (lastTradePrice < ref24h) lastTradeDir = -1;
    // 相等：保留上一個顏色
  }
  let midFrac = 0.5;
  let levelsSR = { resistance: [], support: [] };
  let bookOk = false;
  let trendOk = false;
  let fieldFail = '';
  const G = (m) => m.toLocaleString("zh-HK", { maximumFractionDigits: 2 });
  function rebuildCols() {
    if (!bookOk || !trendOk || !(priceHi > priceLo) || !midPrice || i <= 0) {
      bookCols = [];
      return;
    }
    // lastSpotBook kept on closure via setSpotBook
    if (!lastSpotBook) {
      bookCols = [];
      return;
    }
    bookCols = buildColumns(
      lastSpotBook.bids,
      lastSpotBook.asks,
      priceLo,
      priceHi,
      midPrice,
      i,
    );
  }
  let lastSpotBook = null;
  function refreshFail() {
    if (!trendOk) fieldFail = '走勢讀取失敗';
    else if (!bookOk) fieldFail = '掛單讀取失敗';
    else fieldFail = '';
  }
  function J(m) {
    for (const N of pe) {
      const P = o.querySelector('[data-side="' + N + '"]'),
        k = m[N],
        U = k && Fe(k.notional),
        V = N === "buy" ? "多軍買入" : "空軍賣出";
      ((P.querySelector("span").textContent = U ? V + " · " + U.zh : V),
        (P.querySelector("strong").textContent = k
          ? G(k.notional) + " USDT"
          : "—"));
    }
  }
  function je(m) {
    ((y = y.filter((N) => m < N.until)),
      s.replaceChildren(
        ...y.map((N) => {
          const P = document.createElement("span");
          return (
            (P.className = "army-impact"),
            (P.dataset.side = N.trade.side),
            (P.style.left = N.x * 100 + "%"),
            (P.style.top = N.y * 100 + "%"),
            (P.innerHTML = G(N.trade.notional) + " <small>USDT</small>"),
            P
          );
        }),
      ));
  }
  function Ze() {
    if ((t.replaceChildren(), !b)) return;
    const m = document.createElement("div");
    (m.setAttribute("role", "status"),
      (m.className = "army-charge"),
      (m.dataset.side = b.side));
    const N = document.createElement("b");
    N.textContent = b.side === "buy" ? "多軍衝鋒" : "空軍衝鋒";
    const P = document.createElement("span");
    ((P.textContent =
      "淨主動成交 " +
      b.notional.toLocaleString("zh-HK", { maximumFractionDigits: 0 }) +
      " USDT"),
      m.append(N, P),
      t.append(m));
  }
  function Qe(m) {
    y.push(m);
  }
  function drawLevels(ctx, w, h) {
    if (!trendOk || !(priceHi > priceLo)) return;
    const top = h * se;
    const bot = h * 0.96;
    for (const p of levelsSR.resistance) {
      const x = priceToFrac(p, priceLo, priceHi) * w;
      ctx.save();
      ctx.strokeStyle = "rgba(255,116,108,.72)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bot);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of levelsSR.support) {
      const x = priceToFrac(p, priceLo, priceHi) * w;
      ctx.save();
      ctx.strokeStyle = "rgba(79,220,139,.72)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bot);
      ctx.stroke();
      ctx.restore();
    }
  }
  let priceLabels = [];
  const fmtPrice = (p) => String(Math.round(p)); // 整數、唔要千位逗號
  const LIVE_COLOR = { 1: "#0b7a40", "-1": "#b3261e", 0: "#7a5200" };
  // 價位數字：畫喺山腳／沙地交界上面嘅天空（交界約 0.36h；se 係士兵起步線，再低就係沙地）
  const SKY_BASE = 0.355;
  function drawPriceLabels(ctx, w, h) {
    priceLabels = [];
    if (!trendOk || !(priceHi > priceLo) || !(midPrice > 0)) return;
    const size = w <= 500 ? 12 : 14;
    const rowH = size + 4;
    const pad = 5;
    const baseY = h * SKY_BASE;
    ctx.save();
    ctx.font = `700 ${size}px "Segoe UI","PingFang TC","Noto Sans TC",system-ui,sans-serif`;
    ctx.textBaseline = "bottom";
    ctx.lineJoin = "round";
    const put = (kind, price, x, align, row, color, fontPx = size, yOff = 0) => {
      ctx.font = `${kind === "mid" ? 900 : 700} ${fontPx}px "Segoe UI","PingFang TC","Noto Sans TC",system-ui,sans-serif`;
      const text = fmtPrice(price);
      const tw = ctx.measureText(text).width;
      let left = align === "left" ? x : align === "right" ? x - tw : x - tw / 2;
      left = Math.min(Math.max(left, 3), w - tw - 3);
      const y = baseY + row * rowH + yOff;
      ctx.lineWidth = kind === "mid" ? 6 : 3;
      ctx.strokeStyle = "rgba(236,245,250,.9)";
      if (kind === "mid") ctx.globalAlpha = 0.8;
      ctx.strokeText(text, left, y);
      ctx.fillStyle = color;
      ctx.fillText(text, left, y);
      if (kind === "mid") ctx.globalAlpha = 1;
      const box = { kind, price, text, left, right: left + tw, center: left + tw / 2, anchorX: x, top: y - fontPx, bottom: y, row, fontPx };
      priceLabels.push(box);
      return box;
    };
    const anchors = [
      put("lo", priceLo, pad, "left", 0, "#13283a"),
      put("hi", priceHi, w - pad, "right", 0, "#13283a"),
    ];
    const hits = (a, b) =>
      a.left < b.right + 3 && b.left < a.right + 3 && a.top < b.bottom + 2 && b.top < a.bottom + 2;
    const sr = [
      ...levelsSR.resistance.map((p) => ({ kind: "resistance", p, color: "#b3261e" })),
      ...levelsSR.support.map((p) => ({ kind: "support", p, color: "#0b7a40" })),
    ];
    const placed = [];
    for (const lv of sr) {
      if (!Number.isFinite(lv.p)) continue;
      const x = priceToFrac(lv.p, priceLo, priceHi) * w;
      const text = fmtPrice(lv.p);
      const tw = ctx.measureText(text).width;
      // 對正直線左右置中；貼邊時夾返入畫面
      const lx = x;
      const align = "center";
      let left = lx - tw / 2;
      left = Math.min(Math.max(left, 3), w - tw - 3);
      let row = 0;
      for (; row < 3; row++) {
        const probe = { left, right: left + tw, top: baseY + row * rowH - size, bottom: baseY + row * rowH };
        if (!anchors.some((b) => hits(probe, b)) && !placed.some((b) => hits(probe, b))) break;
      }
      placed.push(put(lv.kind, lv.p, lx, align, row, lv.color));
    }
    // 現價數字同品種字最後先畫，蓋喺左右端、支持、壓力字上面（重疊照留）
    const midX = f * w;
    const shownMid = lastTradePrice > 0 ? lastTradePrice : midPrice;
    const midSize = w <= 500 ? 64 : 72;
    // v0.2.19 本機預覽：現價數字加大至桌面 72px／手機 64px；現價數字連上面品種字成組向上移 8px（同 v0.2.18）
    const midBox = put("mid", shownMid, midX, "center", 0, LIVE_COLOR[lastTradeDir], midSize, -8);
    // 現價數字上面一行品種字（細楷 btc／xaut），同色、同淺色描邊，同數字一齊置中
    {
      const symText = String(ne || "BTC").toLowerCase();
      const symSize = size;
      ctx.font = `900 ${symSize}px "Segoe UI","PingFang TC","Noto Sans TC",system-ui,sans-serif`;
      const sw = ctx.measureText(symText).width;
      let sLeft = midBox.center - sw / 2;
      sLeft = Math.min(Math.max(sLeft, 3), w - sw - 3);
      const symBottom = midBox.top - 1;
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(236,245,250,.9)";
      ctx.globalAlpha = 0.8;
      ctx.strokeText(symText, sLeft, symBottom);
      ctx.fillStyle = LIVE_COLOR[lastTradeDir];
      ctx.fillText(symText, sLeft, symBottom);
      ctx.globalAlpha = 1;
      // 避讓計算連品種字一齊計
      midBox.top = symBottom - symSize;
      midBox.left = Math.min(midBox.left, sLeft);
      midBox.right = Math.max(midBox.right, sLeft + sw);
      priceLabels.push({ kind: "sym", price: shownMid, text: symText, left: sLeft, right: sLeft + sw, center: sLeft + sw / 2, anchorX: midX, top: symBottom - symSize, bottom: symBottom, row: 0, fontPx: symSize });
    }
    ctx.restore();
  }
  // v0.2.23 本機預覽：戰場動畫入面最底加一排淺白半透明價格刻度，每 500 一刻（250 嘅整數倍價位），
  // x 位置同企兵／支持壓力線用同一套 priceToFrac(price, priceLo, priceHi)
  let axisTicks = [];
  const AXIS_STEP = 500;
  function drawPriceScale(ctx, w, h) {
    axisTicks = [];
    if (!trendOk || !(priceHi > priceLo)) return;
    const size = w <= 500 ? 9 : 10;
    const tickH = 4;
    const tickBottom = h - 1;
    const textBottom = tickBottom - tickH - 1;
    ctx.save();
    ctx.font = '500 ' + size + 'px "Segoe UI","PingFang TC","Noto Sans TC",system-ui,sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(0,0,0,1)";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.lineWidth = 1;
    const first = Math.ceil(priceLo / AXIS_STEP - 1e-9) * AXIS_STEP;
    for (let p = first; p <= priceHi + 1e-6; p += AXIS_STEP) {
      const raw = (p - priceLo) / (priceHi - priceLo);
      const frac = priceToFrac(p, priceLo, priceHi);
      const x = frac * w;
      const text = fmtPrice(p);
      const tw = ctx.measureText(text).width;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, tickBottom);
      ctx.lineTo(Math.round(x) + 0.5, tickBottom - tickH);
      ctx.stroke();
      ctx.fillText(text, x, textBottom);
      axisTicks.push({ price: p, text, x, frac, raw, clamped: Math.abs(frac - raw) > 1e-9, left: x - tw / 2, right: x + tw / 2, top: textBottom - size, bottom: textBottom });
    }
    ctx.restore();
  }
  function drawFail(ctx, w, h) {
    if (!fieldFail) return;
    ctx.save();
    ctx.fillStyle = "rgba(12,14,18,.55)";
    ctx.fillRect(0, h * 0.28, w, h * 0.22);
    ctx.fillStyle = "#ffb0a6";
    ctx.font = '600 15px "Segoe UI","PingFang TC","Noto Sans TC",system-ui,sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fieldFail, w / 2, h * 0.39);
    ctx.restore();
  }
  function Ae(m) {
    if (i <= 0 || r <= 0) return;
    const N = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // L / f = 現價喺價位軸上嘅位置（唔再跟買賣百分比）
    const targetFrac = trendOk && priceHi > priceLo && midPrice
      ? priceToFrac(midPrice, priceLo, priceHi)
      : 0.5;
    L = targetFrac;
    midFrac = targetFrac;
    if (!N && q) {
      const k = g ? R(m - g, 0, 100) / 1e3 : 0;
      ((l += k), (f += (L - f) * (1 - Math.exp(-k * 2.9))));
    } else f = L;
    if (
      ((g = m),
      (D = D.filter((k) => m - k.start < Me[k.kind])),
      (garrisonFires = garrisonFires.filter((f) => m - f.start < 900)),
      q && !N && C.length && m - h >= 160)
    ) {
      const k = C.shift(),
        U = k.tier ?? Pe(k.notional),
        V = Mt(T, k.id, U, i <= 500);
      let tf = f;
      if (Number.isFinite(k.price) && trendOk && priceHi > priceLo) {
        tf = priceToFrac(k.price, priceLo, priceHi);
      } else if (k.side === "buy") {
        tf = Math.min(0.97, f + 0.05);
      } else {
        tf = Math.max(0.03, f - 0.05);
      }
      (D.push({ trade: k, kind: U, start: m, targetFrac: tf, ...V }),
        v++,
        (h = m),
        (e.dataset.battleDeployments = String(v)),
        (e.dataset.battleEvent = k.id),
        (e.dataset.battleSide = k.side),
        (e.dataset.battleTier = U));
      // 企喺價位：被呢筆成交打到嗰邊嘅掛單先反應。買方成交打賣方掛單，賣方成交打買方掛單。
      if (bookCols.length && Number.isFinite(k.price)) {
        const hitSide = k.side === "buy" ? "sell" : "buy";
        let best = null;
        for (const col of bookCols) {
          if (col.side !== hitSide || !(col.soldierCount > 0)) continue;
          const dist = k.price < col.lo ? col.lo - k.price : k.price > col.hi ? k.price - col.hi : 0;
          if (!best || dist < best.dist) best = { col, dist };
        }
        if (best) {
          const kind = best.col.hasVehicle
            ? best.col.superheavy ? "super" : best.col.heavy ? "heavy" : best.col.artillery ? "artillery" : "armor"
            : "infantry";
          garrisonFires.push({
            index: best.col.index,
            side: best.col.side,
            kind,
            start: m,
            notional: k.notional,
            targetFrac: tf,
          });
        }
      }
    }
    (Q && m - Q.start >= he && ((Q = null), (b = null), Ze()),
      (d.imageSmoothingEnabled = !0),
      yt(d, i, r, l, f),
      drawLevels(d, i, r));
    // 現價標線（加粗，顏色跟現價數字：升綠／跌紅／未有升跌深金）
    if (trendOk && priceHi > priceLo) {
      d.save();
      d.strokeStyle = LIVE_COLOR[lastTradeDir];
      d.lineWidth = 3;
      d.setLineDash([3, 4]);
      d.beginPath();
      d.moveTo(i * f, r * se);
      d.lineTo(i * f, r * 0.96);
      d.stroke();
      d.restore();
    }
    Q &&
      (d.save(),
      (d.strokeStyle = "#fff3ca99"),
      (d.lineWidth = 1.5),
      d.setLineDash([4, 8]),
      d.beginPath(),
      d.moveTo(i * f, r * 0.34),
      d.lineTo(i * f, r * 0.94),
      d.stroke(),
      d.restore());
    const P = bookOk && trendOk ? bookCols : [];
    for (let k = 0; k < be; k++) {
      (At(d, i, r, k, f, l, D, m, P),
        Q &&
          m >= Q.start &&
          m - Q.start < he &&
          Qt(d, i, r, k, Q.side, (m - Q.start) / he, Q.lanes[k]));
      for (const U of D)
        U.lane === k && U.kind !== "air" && Ie(d, i, r, f, l, U, m, Qe);
    }
    for (const k of D) k.kind === "air" && Ie(d, i, r, f, l, k, m, Qe);
    drawPriceLabels(d, i, r);
    drawPriceScale(d, i, r);
    drawFail(d, i, r);
    (je(m), (e.dataset.battleActiveAttacks = String(D.length)));
    e.dataset.battleBookCols = String(bookCols.filter((c) => c.soldierCount > 0).length);
    e.dataset.battleMidFrac = String(f.toFixed(4));
  }
  function ke() {
    const m = e.getBoundingClientRect();
    if (
      ((i = Math.round(m.width)), (r = Math.round(m.height)), i <= 0 || r <= 0)
    )
      return;
    const N = Math.min(window.devicePixelRatio || 1, 2);
    ((a.width = Math.round(i * N)),
      (a.height = Math.round(r * N)),
      d.setTransform(a.width / i, 0, 0, a.height / r, 0, 0),
      rebuildCols(),
      (e.dataset.battleBuyUnits = String(bookCols.filter((c) => c.side === "buy" && c.soldierCount > 0).length)),
      (e.dataset.battleSellUnits = String(bookCols.filter((c) => c.side === "sell" && c.soldierCount > 0).length)),
      Ae(performance.now()));
  }
  function Ce(m) {
    (!document.hidden && m - g >= 1e3 / 30 && Ae(m),
      (E = requestAnimationFrame(Ce)));
  }
  const we = new ResizeObserver(ke);
  return (
    we.observe(e),
    ke(),
    (E = requestAnimationFrame(Ce)),
    {
      setShare(m) {
        /* 下面百分比條仍用；戰場分界線改跟現價，唔再跟 share */
      },
      setPriceAxis(range, mid, levels) {
        if (!range || !(range.high > range.low) || !Number.isFinite(mid)) {
          trendOk = false;
          priceLo = priceHi = midPrice = 0;
          levelsSR = { resistance: [], support: [] };
          bookCols = [];
          refreshFail();
          return;
        }
        // 價走出範圍就重新定闊度（呼叫端應已用最新 K 線 range）
        priceLo = range.low;
        priceHi = range.high;
        midPrice = mid;
        levelsSR = levels || { resistance: [], support: [] };
        trendOk = true;
        refreshFail();
        rebuildCols();
      },
      resetLivePrice() {
        lastTradePrice = 0;
        lastTradeDir = 0;
        ref24h = 0;
      },
      setRef24h(p) {
        if (!Number.isFinite(p) || p <= 0) return;
        ref24h = p;
        apply24hColor();
      },
      clearPriceAxis() {
        trendOk = false;
        priceLo = priceHi = midPrice = 0;
        levelsSR = { resistance: [], support: [] };
        bookCols = [];
        refreshFail();
      },
      setLiveMid(p) {
        if (!Number.isFinite(p) || p <= 0) return;
        // 現價顏色唔再逐筆比較，改為同 24 小時前比較（apply24hColor）
        lastTradePrice = p;
        apply24hColor();
        midPrice = p;
        if (trendOk && priceHi > priceLo) {
          if (p < priceLo) {
            const pad = (priceHi - p) * 0.06;
            priceLo = p - pad;
          } else if (p > priceHi) {
            const pad = (p - priceLo) * 0.06;
            priceHi = p + pad;
          }
          rebuildCols();
        }
      },
      setSpotBook(snap) {
        if (!snap || !bookOk) {
          lastSpotBook = null;
          bookCols = [];
          return;
        }
        lastSpotBook = snap;
        if (Number.isFinite(snap.mid) && snap.mid > 0) midPrice = snap.mid;
        rebuildCols();
      },
      setBookOk(ok) {
        bookOk = !!ok;
        if (!bookOk) {
          lastSpotBook = null;
          bookCols = [];
        }
        refreshFail();
      },
      pushEvents(m) {
        const N = [];
        for (const z of m) B.has(z.id) || (B.add(z.id), q && N.push(z));
        if ((B.size > 2400 && (B = new Set([...B].slice(-1200))), !N.length))
          return;
        const P = C.concat(N),
          k = P.filter((z) => z.heavy)
            .sort((z, j) => j.notional - z.notional)
            .slice(0, 6),
          U = P.filter((z) => !z.heavy),
          V = pe
            .map((z) => {
              for (let j = U.length - 1; j >= 0; j--)
                if (U[j].side === z) return U[j];
            })
            .filter((z) => !!z);
        C = [...k, ...V];
      },
      setFills(m) {
        J(m);
      },
      setCharge(m) {
        !m ||
          m.id === M ||
          ((M = m.id),
          (b = m),
          (Q = {
            side: m.side,
            start: performance.now(),
            lanes: vt(T, m.id, i <= 500),
          }),
          Ze());
      },
      setActive(m) {
        ((q = m), m || ((C = []), (D = [])));
      },
      debugField() {
        return {
          priceLo,
          priceHi,
          midPrice,
          midFrac: f,
          bookOk,
          trendOk,
          fieldFail,
          levels: levelsSR,
          priceLabels,
          axisTicks,
          lastTradePrice,
          lastTradeDir,
          lastTradeColor: LIVE_COLOR[lastTradeDir],
          ref24h,
          cols: bookCols.length,
          armed: bookCols.filter((c) => c.soldierCount > 0).length,
          vehicles: bookCols.filter((c) => c.hasVehicle).length,
          thresholds: { VEHICLE_RATIO, ARTILLERY_RATIO, MIN_RATIO },
        };
      },
      destroy() {
        (cancelAnimationFrame(E), we.disconnect(), e.replaceChildren());
      },
    }
  );
}
const _e = document.querySelector("#app");
_e.innerHTML = "";
const I = document.createElement("div");
I.className = "app-shell";
I.innerHTML = [
  '<div class="panel panel-battle-top">',
  '  <div class="panel-head"><h1 class="top-title">⚔豬髀實時大戰<span class="version">v' + De + '</span></h1><span class="status-line" data-status>準備連線…</span></div>',
  '  <div class="fail-box hidden" data-fail></div>',
  '  <div class="arena-col" data-arena-col>',
  '    <div data-trend></div>',
  "    <div data-arena></div>",
  '  </div>',
  '</div>',
  '<div class="toolbar">',
  '  <div class="symbol-switch" role="group" aria-label="標的">',
  '    <button type="button" data-symbol="BTC" aria-pressed="true">BTC</button>',
  '    <button type="button" data-symbol="XAUT" aria-pressed="false">XAUT 黃金</button>',
  "  </div>",
  '  <span class="chip" data-venue data-live="false">未連線</span>',
  '<div class="sound-ctl">',
  '  <button type="button" class="sound" data-sound aria-pressed="false" aria-label="音效">音效</button>',
  '  <label class="vol"><input type="range" min="0" max="100" step="0.5" value="67.5" data-volume aria-label="聲量"></label>',
  '</div>',
  "</div>",
  '<div class="panel panel-flow">',
  '  <div class="flow-block hidden" data-flow>',
  '    <div class="battle-duel">',
  '      <div class="battle-buy"><span>↗ 買方</span><b data-buy-pct>—<em>%</em></b><small data-buy-amt>—</small></div>',
  '      <div class="battle-sell"><span>賣方 ↘</span><b data-sell-pct>—<em>%</em></b><small data-sell-amt>—</small></div>',
  "    </div>",
  '    <div class="battle-frontline" aria-hidden="true"><i data-front-bar></i><b data-front-knob>⚔</b></div>',
  '    <p class="battle-caption" data-caption></p>',
  '    <div class="battle-buckets" data-buckets></div>',
  '    <p class="battle-print" data-largest></p>',
  "  </div>",
  '  <p class="foot-note">畫面規則移植自 Apache-2.0 開源「趨勢判斷工作台」多空之戰視覺；本頁獨立接公開現貨成交、期貨深度同期貨清算，唔讀其他工具數據。加到主畫面後，圖示可能被系統快取；更新後若圖示未變，可移除再加一次。音效受瀏覽器限制，要你親自撳「音效」先會響。</p>',
  "</div>",
  '<div class="panel">',
  '  <div class="panel-head"><h2>深度 · 清算 · 分歧</h2><span class="status-line" data-x-status>—</span></div>',
  '  <div class="x-grid">',
  '    <div class="x-card"><div class="x-title">期貨深度（近牆 ±0.3%）</div>',
  '      <div class="x-row"><span>買牆</span><b class="g" data-x-bid>—</b></div>',
  '      <div class="x-row"><span>賣牆</span><b class="r" data-x-ask>—</b></div>',
  '      <div class="x-bar"><i data-x-bid-bar></i><b data-x-ask-bar></b></div></div>',
  '    <div class="x-card"><div class="x-title">現貨遠牆（±3.4%）</div>',
  '      <div class="x-row"><span>買</span><b class="g" data-x-far-bid>—</b></div>',
  '      <div class="x-row"><span>賣</span><b class="r" data-x-far-ask>—</b></div>',
  '      <div class="x-bar"><i data-x-far-bid-bar></i><b data-x-far-ask-bar></b></div></div>',
  '    <div class="x-card"><div class="x-title">清算（期貨）</div>',
  '      <div class="x-row"><span>多單被平</span><b class="r" data-x-liq-long>—</b></div>',
  '      <div class="x-row"><span>空單被平</span><b class="g" data-x-liq-short>—</b></div>',
  '      <div class="x-row"><span>最大一擊</span><b data-x-liq-big>—</b></div>',
  '      <div class="x-note" data-x-liq-note>—</div></div>',
  '    <div class="x-card"><div class="x-title">金額 vs 筆數（60 秒）</div>',
  '      <div class="x-row"><span>金額流向</span><b data-x-taker>—</b></div>',
  '      <div class="x-row"><span>筆數流向</span><b data-x-retail>—</b></div>',
  '      <div class="x-note" data-x-div>—</div></div>',
  '  </div>',
  '</div>',
].join(`
`);
_e.append(I);
const A = {
    venue: I.querySelector("[data-venue]"),
    status: I.querySelector("[data-status]"),
    fail: I.querySelector("[data-fail]"),
    flow: I.querySelector("[data-flow]"),
    buyPct: I.querySelector("[data-buy-pct]"),
    sellPct: I.querySelector("[data-sell-pct]"),
    buyAmt: I.querySelector("[data-buy-amt]"),
    sellAmt: I.querySelector("[data-sell-amt]"),
    frontBar: I.querySelector("[data-front-bar]"),
    frontKnob: I.querySelector("[data-front-knob]"),
    caption: I.querySelector("[data-caption]"),
    buckets: I.querySelector("[data-buckets]"),
    largest: I.querySelector("[data-largest]"),
    soundBtn: I.querySelector("[data-sound]"),
    volumeSlider: I.querySelector("[data-volume]"),
    arenaHost: I.querySelector("[data-arena]"),
  },
  te = new StarWarsAudio(),
  ee = new Flow(),
  Ke = new Je();
let ne = "BTC",
  de = null,
  _ = Xe(A.arenaHost),
  Te = 0,
  fe = !1;
function me(e) {
  return e >= 1e6
    ? (e / 1e6).toFixed(2) + "M"
    : e >= 1e3
      ? (e / 1e3).toFixed(1) + "K"
      : e.toLocaleString("zh-HK", { maximumFractionDigits: 0 });
}
function We(e) {
  return e >= 1e3
    ? e.toLocaleString("zh-HK", { maximumFractionDigits: 2 })
    : e.toLocaleString("zh-HK", { maximumFractionDigits: 4 });
}
function kt(e) {
  return new Date(e * 1e3).toLocaleTimeString("zh-HK", {
    hour12: !1,
    timeZone: "Asia/Shanghai",
  });
}
function $(e) {
  if (!e) {
    (A.fail.classList.add("hidden"), (A.fail.textContent = ""));
    return;
  }
  (A.fail.classList.remove("hidden"),
    (A.fail.textContent = e),
    A.flow.classList.add("hidden"),
    _.setActive(!1));
}
function K(e, a = !1) {
  ((A.status.textContent = e), A.status.classList.toggle("error", a));
}
let lastFlow = null;
/**
 * 前線同買賣百分比用同一個混合值：
 * 70% 現貨 60 秒主動成交方向 + 30% 期貨近牆買賣掛單失衡。
 * 期貨深度未同步／失效時只用現貨，並喺說明標出。
 */
function blendShare(e) {
  const spot = Ue(e.buy, e.sell);
  if (spot === null) return null;
  const taker = (e.buy - e.sell) / (e.buy + e.sell);
  const d = depthUsable();
  let blended = taker;
  let depthImb = null;
  if (d) {
    const tot = d.bidUsd + d.askUsd;
    depthImb = tot > 0 ? (d.bidUsd - d.askUsd) / tot : 0;
    blended = 0.7 * taker + 0.3 * depthImb;
  }
  const buy = Math.min(100, Math.max(0, 50 + 50 * blended));
  return { buy, mode: d ? "mixed" : "spot", taker, depthImb };
}
function depthUsable() {
  if (!depthOk || !lastDepth) return null;
  return lastDepth;
}
function Ct(e) {
  lastFlow = e;
  const bs = blendShare(e);
  if (bs === null) {
    A.flow.classList.add("hidden");
    return;
  }
  const a = Math.round(bs.buy * 10) / 10;
  A.flow.dataset.frontMode = bs.mode;
  A.flow.dataset.frontBuy = a.toFixed(1);
  (A.flow.classList.remove("hidden"),
    (A.buyPct.innerHTML = a.toFixed(1) + "<em>%</em>"),
    (A.sellPct.innerHTML = (100 - a).toFixed(1) + "<em>%</em>"),
    (A.buyAmt.textContent = me(e.buy) + " USDT"),
    (A.sellAmt.textContent = me(e.sell) + " USDT"),
    (A.frontBar.style.width = a + "%"),
    (A.frontKnob.style.left = a + "%"),
    (A.caption.textContent =
      (bs.mode === "mixed"
        ? "近60秒 · 百分比同前線 = 70% 現貨主動成交方向 + 30% 期貨近牆（±0.3%）掛單失衡 · 下面金額係現貨主動成交額"
        : "近60秒 · 百分比同前線 = 只用現貨主動成交方向（期貨近牆未同步或失效） · 下面金額係現貨主動成交額") +
      (bs.mode === "mixed" && lastDepth && !lastDepth.covered
        ? " · 期貨本地簿未覆蓋足 ±0.3%"
        : "") +
      " · " +
      e.count +
      " 秒有成交 · 交易所 " +
      (de ?? "—")));
  const s = Math.max(...e.buckets.flatMap((t) => [t.buy, t.sell]), 1);
  if (
    (A.buckets.replaceChildren(
      ...e.buckets.map((t) => {
        const n = document.createElement("div"),
          o = document.createElement("div");
        o.className = "battle-bars";
        const d = document.createElement("i");
        d.style.height = (100 * t.buy) / s + "%";
        const i = document.createElement("b");
        ((i.style.height = (100 * t.sell) / s + "%"), o.append(d, i));
        const r = document.createElement("small");
        return ((r.textContent = kt(t.start).slice(-5)), n.append(o, r), n);
      }),
    ),
    e.largest)
  ) {
    const t = e.largest.side === "buy" ? "主動買入" : "主動賣出";
    A.largest.innerHTML =
      '<b>樣本內最大成交</b> <span class="' +
      (e.largest.side === "buy" ? "battle-buy" : "battle-sell") +
      '">' +
      t +
      "</span> <strong>" +
      me(e.largest.amount) +
      " USDT</strong> @ " +
      We(e.largest.price);
  } else A.largest.textContent = "";
  _.setShare(a);
}
const legacyHandlers = {
  onStatus(e, a, s) {
    de = a;
    const t = e === "live";
    if (
      ((A.venue.dataset.live = t ? "true" : "false"),
      (A.venue.textContent = a
        ? (t ? "即時 · " : e === "retrying" ? "重連 · " : "連線中 · ") + a
        : e === "offline"
          ? "離線"
          : "未連線"),
      e === "live")
    ) {
      ($(null), K("逐筆實時 · " + oe[ne].label), _.setActive(!0));
      return;
    }
    if (e === "offline") {
      ($("網絡已斷線。恢復後會自動重連；斷線期間唔會顯示舊快照當實時。"),
        K("離線", !0));
      return;
    }
    if (e === "error") {
      ($(s ?? "成交流讀取失敗。呢頁唔會用舊數據頂住。"),
        K(s ?? "連線失敗", !0));
      return;
    }
    if (e === "retrying") {
      K(s ?? "推送重連中…", !0);
      return;
    }
    K("連接逐筆推送…");
  },
  onTrades(e, a) {
    ((de = a), (fe = !0), (Te += e.length));
    const s = Date.now() / 1e3,
      { events: t, deltas: n, flow: o } = ee.ingest(e, s);
    (ee.lastTrade &&
      (_.setLiveMid && _.setLiveMid(ee.lastTrade.price)),
      Ct(o),
      _.pushEvents(t),
      _.setFills(ee.fills()));
    const d = Ue(o.buy, o.sell),
      i = Ke.update(
        d,
        n.map((r) => ({ side: r.side, notional: r.notional, at: r.at })),
        Date.now(),
      );
    if (i) {
      const r = {
        id: a + "/" + i.side + "/" + Date.now(),
        side: i.side,
        notional: i.notional,
      };
      (_.setCharge(r), te.charge(i.side));
    }
    for (const r of t) te.strike(r.side, r.notional);
  },
};

let myFeeds = null;
let tradeBuf = [];
let lastDepth = null;
let lastFar = null;
let lastSpotBook = null;
let depthOk = false;
let spotBookOk = false;
function startFeeds(sym) {
  if (myFeeds) myFeeds.stop();
  tradeBuf = [];
  lastDepth = null;
  lastFar = null;
  lastSpotBook = null;
  depthOk = false;
  spotBookOk = false;
  _.setBookOk(false);
  _.setSpotBook(null);
  myFeeds = new Feeds(sym, {
    onTrade: (t) => {
      tradeBuf.push({ id: t.id, side: t.side, notional: t.notional, time: t.time / 1000, price: t.price });
    },
    onLiq: (l) => {
      ee.ingestLiq(l.side, l.notional);
      if (l.notional >= LIQ_MIN_VISUAL) {
        te.boom(l.notional / 25e4);
        // 多單被平（l.side = buy）= 強制賣出 → 由右邊空軍出；空單被平 → 由左邊多軍出。面板計數照用 l.side。
        _.pushEvents([{ id: 'L/' + l.id, side: l.side === 'buy' ? 'sell' : 'buy', notional: l.notional, heavy: true, tier: tierOf(l.notional), price: l.price }]);
      }
    },
    onDepth: (d) => { lastDepth = d; depthOk = true; },
    onDepthState: (ok) => {
      depthOk = ok;
      if (!ok) lastDepth = null; // 唔用上一份深度頂住
    },
    onSpotBook: (d) => {
      lastSpotBook = d;
      if (spotBookOk) _.setSpotBook(d);
    },
    onSpotBookState: (ok) => {
      spotBookOk = ok;
      _.setBookOk(ok);
      if (!ok) {
        lastSpotBook = null;
        _.setSpotBook(null);
      } else if (lastSpotBook) {
        _.setSpotBook(lastSpotBook);
      }
      if (X && X.status) {
        X.status.textContent = myFeeds
          ? '掛單 ' + (ok ? 'OK' : '未同步') + ' · 深度 ' + (lastDepth ? (lastDepth.covered ? 'OK' : 'OK（未覆蓋足 ±0.3%）') : depthOk ? '…' : '未同步') + ' · 遠牆 ' + (lastFar ? 'OK' : '…')
          : '未連線';
      }
    },
    onFarDepth: (d) => { lastFar = d; },
    onStatus: (st) => { legacyHandlers.onStatus(st.trades, st.venue, null); },
  });
  myFeeds.start();
}
const X = {
  status: I.querySelector('[data-x-status]'),
  bid: I.querySelector('[data-x-bid]'),
  ask: I.querySelector('[data-x-ask]'),
  bidBar: I.querySelector('[data-x-bid-bar]'),
  askBar: I.querySelector('[data-x-ask-bar]'),
  farBid: I.querySelector('[data-x-far-bid]'),
  farAsk: I.querySelector('[data-x-far-ask]'),
  farBidBar: I.querySelector('[data-x-far-bid-bar]'),
  farAskBar: I.querySelector('[data-x-far-ask-bar]'),
  liqLong: I.querySelector('[data-x-liq-long]'),
  liqShort: I.querySelector('[data-x-liq-short]'),
  liqBig: I.querySelector('[data-x-liq-big]'),
  liqNote: I.querySelector('[data-x-liq-note]'),
  taker: I.querySelector('[data-x-taker]'),
  retail: I.querySelector('[data-x-retail]'),
  div: I.querySelector('[data-x-div]'),
};
function xUsd(n) {
  return n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n));
}
function xBars(i, b, buy, sell) {
  const tot = buy + sell || 1;
  i.style.width = ((100 * buy) / tot).toFixed(1) + '%';
  b.style.width = ((100 * sell) / tot).toFixed(1) + '%';
}
function updateExtras() {
  if (!lastDepth) {
    X.bid.textContent = '—';
    X.ask.textContent = '—';
    xBars(X.bidBar, X.askBar, 0, 0);
  }
  if (lastDepth) {
    X.bid.textContent = '$' + xUsd(lastDepth.bidUsd);
    X.ask.textContent = '$' + xUsd(lastDepth.askUsd);
    xBars(X.bidBar, X.askBar, lastDepth.bidUsd, lastDepth.askUsd);
  }
  if (lastFar) {
    X.farBid.textContent = '$' + xUsd(lastFar.bidUsd);
    X.farAsk.textContent = '$' + xUsd(lastFar.askUsd);
    xBars(X.farBidBar, X.farAskBar, lastFar.bidUsd, lastFar.askUsd);
  }
  X.liqLong.textContent = '$' + xUsd(ee.liq.longUsd);
  X.liqShort.textContent = '$' + xUsd(ee.liq.shortUsd);
  X.liqBig.textContent = '$' + xUsd(ee.liq.biggest);
  X.liqNote.textContent = '事件 ' + ee.liq.events + ' 單 · 視覺下限 $' + LIQ_MIN_VISUAL.toLocaleString('zh-HK');
  const ex = ee.extras;
  if (ex.samples < DIVERGENCE_MIN_SAMPLES) {
    X.taker.textContent = '—';
    X.retail.textContent = '—';
    X.div.textContent = '數據不足（' + ex.samples + '/' + DIVERGENCE_MIN_SAMPLES + ' 筆）';
  } else {
    X.taker.textContent = (ex.takerFlow * 100).toFixed(0) + '%';
    X.retail.textContent = (ex.retailFlow * 100).toFixed(0) + '%';
    const d = ex.divergence;
    const tag = Math.abs(d) < 0.25 ? '一致' : d > 0 ? '金額偏買／筆數偏賣' : '金額偏賣／筆數偏買';
    X.div.textContent = '分歧 ' + (d >= 0 ? '+' : '') + d.toFixed(2) + '（範圍 ±2）· ' + tag;
  }
  const bookLive = spotBookOk === true; const st = myFeeds ? '掛單 ' + (bookLive ? 'OK' : '未同步') + ' · 深度 ' + (lastDepth ? (lastDepth.covered ? 'OK' : 'OK（未覆蓋足 ±0.3%）') : depthOk ? '…' : '未同步') + ' · 遠牆 ' + (lastFar ? 'OK' : '…') : '未連線';
  X.status.textContent = st;
}
window.setInterval(updateExtras, 250);
window.setInterval(() => {
  if (lastFlow && fe) Ct(ee.snapshot(Date.now() / 1e3));
}, 1000);

window.setInterval(() => {
  if (!tradeBuf.length) return;
  const batch = tradeBuf;
  tradeBuf = [];
  legacyHandlers.onTrades(batch, de ?? 'Binance');
}, 120);

function Se(e) {
  if (!(e === ne && fe)) {
    ((ne = e),
      (fe = !1),
      (Te = 0),
      ee.reset(),
      (lastFlow = null),
      Ke.reset(),
      _.destroy(),
      (_ = Xe(A.arenaHost)));
    for (const a of I.querySelectorAll("[data-symbol]"))
      a.setAttribute("aria-pressed", a.dataset.symbol === e ? "true" : "false");
    (      A.flow.classList.add("hidden"),
      $(null),
      K("切換至 " + oe[e].label + "…"),
      startFeeds(oe[e]));
    _.clearPriceAxis();
    _.resetLivePrice && _.resetLivePrice();
    resetRef24h();
    loadRef24h(e);
    trend.start(oe[e].binance);
  }
}
for (const e of I.querySelectorAll("[data-symbol]"))
  e.addEventListener("click", () => Se(e.dataset.symbol));
// 聲量：0–100 對應內部 0–1；預設 67.5（內部 0.675，即舊預設 0.45 加大 50%）
const VOL_KEY = "star-battle-volume";
const VOL_DEFAULT = 67.5;
function readSavedVolume() {
  try {
    const raw = localStorage.getItem(VOL_KEY);
    if (raw === null) return VOL_DEFAULT;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : VOL_DEFAULT;
  } catch {
    return VOL_DEFAULT;
  }
}
function applyVolume(v, save) {
  const n = Math.min(100, Math.max(0, Number(v)));
  te.setVolume(n);
  A.volumeSlider.value = String(n);
  A.volumeSlider.style.setProperty("--vol", n + "%");
  if (save) {
    try {
      localStorage.setItem(VOL_KEY, String(n));
    } catch {}
  }
}
applyVolume(readSavedVolume(), false);
A.volumeSlider.addEventListener("input", () => {
  // 只改聲量，唔會因為拉桿而自動開聲
  applyVolume(A.volumeSlider.value, true);
});
function paintSound(on, failed) {
  A.soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
  A.soundBtn.textContent = "音效";
  if (failed) {
    A.soundBtn.dataset.failed = "true";
    A.soundBtn.title = "音效無法啟動";
    A.soundBtn.setAttribute("aria-label", "音效（無法啟動）");
  } else {
    delete A.soundBtn.dataset.failed;
    A.soundBtn.removeAttribute("title");
    A.soundBtn.setAttribute("aria-label", on ? "音效（開）" : "音效（關）");
  }
}
A.soundBtn.addEventListener("click", async () => {
  if (te.isEnabled) {
    te.disable();
    paintSound(false, false);
    return;
  }
  const e = await te.enable();
  paintSound(e, !e);
});
window.addEventListener("offline", () => {
  ($("網絡已斷線。恢復後會自動重連；斷線期間唔會顯示舊快照當實時。"),
    K("離線", !0),
    (A.venue.dataset.live = "false"),
    (A.venue.textContent = "離線"),
    _.setActive(!1));
});
window.addEventListener("online", () => {
  ($(null), Se(ne));
});
"serviceWorker" in navigator &&
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
const trend = new TrendStrip(I.querySelector('[data-trend]'));
trend.onChange((snap) => {
  if (snap.state === 'ok' && snap.range) {
    _.setPriceAxis(snap.range, snap.range.last, snap.levels);
  } else {
    _.clearPriceAxis();
  }
});
// 現價顏色：同滾動 24 小時前比較。參考價用本頁同一批 Binance 現貨 host 嘅 24hr ticker openPrice
//（openTime = 而家減 24 小時）。讀唔到就保留深金或上一個有效 24 小時顏色，唔會退返逐筆顏色。
const REF24_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];
const REF24_REFRESH_MS = 60_000;
let ref24Seq = 0;
const ref24State = { symbol: null, price: 0, openTime: 0, at: 0, host: null, error: null };
async function loadRef24h(symKey) {
  const seq = ++ref24Seq;
  let got = null, err = null;
  for (const host of REF24_HOSTS) {
    try {
      const r = await fetch(host + "/api/v3/ticker/24hr?symbol=" + oe[symKey].binance, { cache: "no-store" });
      if (!r.ok) throw new Error("ticker24h " + r.status);
      const j = await r.json();
      const open = Number(j.openPrice);
      if (!Number.isFinite(open) || open <= 0) throw new Error("ticker24h bad openPrice");
      got = { price: open, openTime: Number(j.openTime), host };
      break;
    } catch (e) {
      err = e;
    }
  }
  if (seq !== ref24Seq || symKey !== ne) return; // 已切換品種或有更新請求，丟棄
  if (got) {
    Object.assign(ref24State, { symbol: symKey, price: got.price, openTime: got.openTime, at: Date.now(), host: got.host, error: null });
    _.setRef24h && _.setRef24h(got.price);
  } else {
    ref24State.error = String(err && err.message ? err.message : err);
    // 讀唔到：唔改顏色（深金或上一個有效 24 小時顏色）
  }
}
function resetRef24h() {
  ref24Seq++;
  Object.assign(ref24State, { symbol: null, price: 0, openTime: 0, at: 0, host: null, error: null });
}
setInterval(() => loadRef24h(ne), REF24_REFRESH_MS);
trend.start(oe.BTC.binance);
startFeeds(oe.BTC);
loadRef24h(ne);
window.__battleLive = {
  get symbol() {
    return ne;
  },
  get venue() {
    return de;
  },
  get tradeCount() {
    return Te;
  },
  get gotLive() {
    return fe;
  },
  get version() {
    return De;
  },
  switchSymbol: Se,
  trend: () => trend.debug(),
  field: () => _.debugField(),
  ref24h: () => ({ ...ref24State }),
  spotBook: () => lastSpotBook ? { mid: lastSpotBook.mid, bids: lastSpotBook.bids.length, asks: lastSpotBook.asks.length, ok: spotBookOk } : { ok: spotBookOk },
  testSetBookOk: (ok) => { spotBookOk = !!ok; _.setBookOk(!!ok); if (!ok) { lastSpotBook = null; _.setSpotBook(null); } },
  testClearTrend: () => _.clearPriceAxis(),
  testRestoreTrend: () => { const s = trend.snapshot(); if (s.state === 'ok' && s.range) _.setPriceAxis(s.range, s.range.last, s.levels); },
  front: () => ({
    mode: A.flow.dataset.frontMode ?? null,
    buy: A.flow.dataset.frontBuy ?? null,
    caption: A.caption.textContent,
    depthOk,
    depth: lastDepth ? { bidUsd: lastDepth.bidUsd, askUsd: lastDepth.askUsd, mid: lastDepth.mid, covered: lastDepth.covered, bids: lastDepth.bids.length, asks: lastDepth.asks.length, time: lastDepth.time } : null,
    spot: lastFlow ? { buy: lastFlow.buy, sell: lastFlow.sell } : null,
  }),
};

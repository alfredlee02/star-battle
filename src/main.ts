import './ui/hud.css';
import { Synth } from './audio/synth';
import { Feeds } from './data/feeds';
import type { DepthSnapshot, FarDepth, FeedState, SymbolSpec } from './data/types';
import { Renderer } from './render/canvas2d';
import { LIQ_MIN_VISUAL, Sim } from './sim/sim';
import { Hud } from './ui/hud';

const SYMBOLS: SymbolSpec[] = [
  { key: 'BTC', label: 'BTC / USDT', binance: 'BTCUSDT', okx: 'BTC-USDT' },
  { key: 'XAUT', label: 'XAUT / USDT（黃金）', binance: 'XAUTUSDT', okx: 'XAUT-USDT' },
];

const app = document.getElementById('app') as HTMLElement;
app.innerHTML = '<canvas id="stage"></canvas><div id="hud"></div>';
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;

const renderer = new Renderer(canvas);
const synth = new Synth();
let sim = new Sim();
let sym = SYMBOLS[0];
let feeds: Feeds | null = null;
let feedState: FeedState | null = null;
let depth: DepthSnapshot | null = null;
let far: FarDepth | null = null;
let lastHud = 0;
const lastSound: Record<string, number> = {};

function sound(name: 'blaster' | 'boom' | 'bigboom' | 'chime', intensity: number, minGapMs: number): void {
  const now = Date.now();
  if (now - (lastSound[name] ?? 0) < minGapMs) return;
  lastSound[name] = now;
  synth.play(name, intensity);
}

const hud = new Hud(hudRoot, SYMBOLS, {
  onSymbol: (key) => {
    const next = SYMBOLS.find((s) => s.key === key);
    if (!next || next.key === sym.key) return;
    sym = next;
    start();
    hud.setSymbol(sym.key);
  },
  onSound: () => {
    void synth.toggle().then((on) => hud.setSound(on));
  },
});

function start(): void {
  feeds?.stop();
  sim = new Sim();
  depth = null;
  far = null;
  feeds = new Feeds(sym, {
    onTrade: (t) => {
      sim.ingestTrade(t);
      if (t.notional >= 25e4) sound('boom', t.notional / 25e4, 180);
      else if (t.notional >= 1e4) sound('blaster', t.notional / 1e4, 70);
    },
    onLiq: (l) => {
      sim.ingestLiq(l);
      if (l.notional < LIQ_MIN_VISUAL) return; // 細單只加累計，唔出效果
      if (l.notional >= 25e4) {
        sound('bigboom', l.notional / 25e4, 400);
        hud.banner(`清算 $${Math.round(l.notional).toLocaleString('zh-HK')} · ${l.side === 'buy' ? '多單被平' : '空單被平'}`);
      } else {
        sound('boom', l.notional / 25e4, 200);
      }
    },
    onDepth: (d) => {
      depth = d;
      sim.ingestDepth(d);
    },
    onFarDepth: (d) => {
      far = d;
    },
    onStatus: (s) => {
      feedState = s;
    },
  });
  feeds.start();
}

function frame(): void {
  const now = Date.now();
  const snap = sim.tick(now);
  renderer.draw(snap, depth, far, now);
  if (now - lastHud > 200) {
    lastHud = now;
    hud.update(snap, feedState, now);
  }
  window.requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js');
  });
}
hud.setSymbol(sym.key);
start();
window.requestAnimationFrame(frame);

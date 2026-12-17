import type { DepthSnapshot, FarDepth } from '../data/types.js';
import type { Explosion, SimSnapshot, Tier } from '../sim/sim.js';
import { drawSprite, PALETTES, type Faction, type SpriteKind } from '../theme/sprites.js';

interface Star {
  x: number;
  y: number;
  z: number;
  r: number;
}

interface Unit {
  id: number;
  side: 'buy' | 'sell';
  kind: SpriteKind;
  seed: number;
  seed2: number;
  phase: number;
}

const KINDS: SpriteKind[] = [
  'trooper',
  'trooper',
  'trooper',
  'trooper',
  'trooper',
  'apc',
  'apc',
  'walker',
  'turret',
  'fighter',
  'gunship',
];

const TIER_SIZE: Record<Tier, number> = {
  infantry: 8,
  grenade: 18,
  cannon: 34,
  heavy: 60,
  air: 100,
};

export class Renderer {
  private readonly c: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private stars: Star[] = [];
  private units: Unit[] = [];
  private nextId = 1;
  private shake = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    this.c = ctx;
    this.resize();
    this.stars = [];
    for (let i = 0; i < 240; i++) {
      const z = Math.random();
      this.stars.push({ x: Math.random(), y: Math.random() * 0.78, z, r: 0.4 + z * 1.1 });
    }
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
  }

  private syncUnits(snap: SimSnapshot): void {
    const want = { buy: snap.buyUnits, sell: snap.sellUnits };
    for (const side of ['buy', 'sell'] as const) {
      const have = this.units.filter((u) => u.side === side).length;
      if (have < want[side]) {
        for (let i = have; i < want[side]; i++) {
          this.units.push({
            id: this.nextId++,
            side,
            kind: KINDS[Math.floor(Math.random() * KINDS.length)],
            seed: Math.random(),
            seed2: Math.random(),
            phase: Math.random() * Math.PI * 2,
          });
        }
      } else if (have > want[side]) {
        let drop = have - want[side];
        this.units = this.units.filter((u) => {
          if (u.side === side && drop > 0) {
            drop--;
            return false;
          }
          return true;
        });
      }
    }
  }

  draw(snap: SimSnapshot, depth: DepthSnapshot | null, far: FarDepth | null, now: number): void {
    const c = this.c;
    this.syncUnits(snap);
    c.save();
    c.scale(this.dpr, this.dpr);
    if (this.shake > 0.2) {
      c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    }
    const groundY = this.h * 0.74;
    const frontX = snap.frontline * this.w;
    this.drawSky(c, snap, now);
    this.drawGround(c, groundY);
    this.drawFarWalls(c, far, frontX, groundY);
    this.drawWalls(c, depth, frontX, groundY);
    this.drawBases(c, frontX, groundY, now);
    this.drawUnits(c, frontX, groundY, now);
    this.drawFrontline(c, frontX, groundY, now, snap);
    this.drawExplosions(c, snap.explosions, frontX, groundY, now);
    c.restore();
  }

  private drawSky(c: CanvasRenderingContext2D, snap: SimSnapshot, now: number): void {
    const g = c.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, '#03040a');
    g.addColorStop(0.7, '#0a0d1c');
    g.addColorStop(1, '#111633');
    c.fillStyle = g;
    c.fillRect(0, 0, this.w, this.h);
    const pan = (snap.frontline - 0.5) * this.w * 0.06;
    for (const s of this.stars) {
      const x = (((s.x * this.w + pan * (0.3 + s.z) - now * 0.004 * (0.2 + s.z)) % this.w) + this.w) % this.w;
      const tw = 0.55 + 0.45 * Math.sin(now / 700 + s.x * 40);
      c.fillStyle = `rgba(210,225,255,${(0.25 + s.z * 0.55) * tw})`;
      c.beginPath();
      c.arc(x, s.y * this.h, s.r, 0, Math.PI * 2);
      c.fill();
    }
  }

  private drawGround(c: CanvasRenderingContext2D, groundY: number): void {
    const g = c.createLinearGradient(0, groundY - 20, 0, this.h);
    g.addColorStop(0, 'rgba(30,36,70,0)');
    g.addColorStop(0.25, 'rgba(22,26,54,0.9)');
    g.addColorStop(1, '#05060d');
    c.fillStyle = g;
    c.fillRect(0, groundY - 20, this.w, this.h - groundY + 20);
  }

  /** 遠牆：現貨 ±3.4% 累積深度，淡色底層 */
  private drawFarWalls(
    c: CanvasRenderingContext2D,
    far: FarDepth | null,
    frontX: number,
    groundY: number,
  ): void {
    if (!far || !far.bids.length || !far.asks.length || !(far.mid > 0)) return;
    const span = this.w * 0.46;
    const pctMax = 3.5;
    const hMax = this.h * 0.42;
    const maxUsd = Math.max(far.bidUsd, far.askUsd, 1);
    const side = (rows: { price: number; cumUsd: number }[], dir: -1 | 1, color: string): void => {
      c.beginPath();
      c.moveTo(frontX, groundY);
      for (const r of rows) {
        const off = Math.abs(r.price - far.mid) / far.mid / (pctMax / 100);
        if (off > 1) break;
        c.lineTo(frontX + dir * off * span, groundY - (r.cumUsd / maxUsd) * hMax);
      }
      c.lineTo(frontX + dir * span, groundY);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    };
    side(far.bids, -1, 'rgba(74,222,128,0.09)');
    side(far.asks, 1, 'rgba(248,113,113,0.09)');
  }

  private drawWalls(
    c: CanvasRenderingContext2D,
    depth: DepthSnapshot | null,
    frontX: number,
    groundY: number,
  ): void {
    if (!depth || !depth.bids.length || !depth.asks.length || !(depth.mid > 0)) return;
    const span = this.w * 0.34;
    const pctMax = 0.3;
    const hMax = this.h * 0.32;
    const cum = (levels: { price: number; qty: number }[]): number[] => {
      const out: number[] = [];
      let acc = 0;
      for (const l of levels) {
        acc += l.price * l.qty;
        out.push(acc);
      }
      return out;
    };
    const cb = cum(depth.bids);
    const ca = cum(depth.asks);
    const maxUsd = Math.max(cb[cb.length - 1] ?? 0, ca[ca.length - 1] ?? 0, 1);
    const side = (
      levels: { price: number; qty: number }[],
      acc: number[],
      dir: -1 | 1,
      color: string,
    ): void => {
      c.beginPath();
      c.moveTo(frontX, groundY);
      for (let i = 0; i < levels.length; i++) {
        const off = (Math.abs(levels[i].price - depth.mid) / depth.mid) / (pctMax / 100);
        if (off > 1) break;
        c.lineTo(frontX + dir * off * span, groundY - (acc[i] / maxUsd) * hMax);
      }
      c.lineTo(frontX + dir * span, groundY);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    };
    side(depth.bids, cb, -1, 'rgba(74,222,128,0.20)');
    side(depth.asks, ca, 1, 'rgba(248,113,113,0.20)');
  }

  private drawBases(c: CanvasRenderingContext2D, frontX: number, groundY: number, now: number): void {
    const base = (x: number, f: Faction): void => {
      const p = PALETTES[f];
      const w = this.w * 0.07;
      const h = this.h * 0.16;
      c.fillStyle = p.dark;
      c.beginPath();
      c.moveTo(x - w / 2, groundY);
      c.lineTo(x - w * 0.3, groundY - h);
      c.lineTo(x + w * 0.3, groundY - h);
      c.lineTo(x + w / 2, groundY);
      c.closePath();
      c.fill();
      c.fillStyle = p.main;
      c.fillRect(x - w * 0.12, groundY - h * 1.25, w * 0.24, h * 0.25);
      const pulse = 0.5 + 0.5 * Math.sin(now / 500);
      c.fillStyle = p.glow;
      c.beginPath();
      c.arc(x, groundY - h * 1.3, w * 0.1 * (0.8 + pulse * 0.4), 0, Math.PI * 2);
      c.fill();
    };
    base(Math.max(this.w * 0.05, frontX - this.w * 0.42), 'rebel');
    base(Math.min(this.w * 0.95, frontX + this.w * 0.42), 'empire');
  }

  private drawUnits(c: CanvasRenderingContext2D, frontX: number, groundY: number, now: number): void {
    const list = this.units.slice().sort((a, b) => a.seed2 - b.seed2);
    for (const u of list) {
      const dir = u.side === 'buy' ? -1 : 1;
      const air = u.kind === 'fighter' || u.kind === 'gunship';
      const x = frontX + dir * (0.05 + u.seed * 0.34) * this.w;
      const y = air
        ? groundY - this.h * (0.16 + u.seed2 * 0.22)
        : groundY + (u.seed2 - 0.5) * this.h * 0.1;
      const size = air ? 26 + u.seed2 * 10 : 18 + (u.seed2 + 0.5) * 16;
      const bob = Math.sin(now / 600 + u.phase) * (air ? 4 : 1.5);
      const faction: Faction = u.side === 'buy' ? 'rebel' : 'empire';
      c.save();
      c.translate(x, y + bob);
      if (u.side === 'sell') c.scale(-1, 1);
      drawSprite(c, u.kind, faction, size);
      c.restore();
    }
  }

  private drawFrontline(
    c: CanvasRenderingContext2D,
    frontX: number,
    groundY: number,
    now: number,
    snap: SimSnapshot,
  ): void {
    const g = c.createLinearGradient(frontX - 24, 0, frontX + 24, 0);
    const a = 0.35 + 0.25 * Math.sin(now / 320);
    g.addColorStop(0, 'rgba(74,222,128,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(248,113,113,0)');
    c.fillStyle = g;
    c.fillRect(frontX - 24, groundY - this.h * 0.5, 48, this.h * 0.5 + 20);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(frontX - 1, groundY - this.h * 0.5, 2, this.h * 0.5 + 20);
    if (snap.pressure !== 0) {
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.font = '600 12px ui-monospace,monospace';
      c.textAlign = 'center';
      c.fillText(
        `${snap.pressure > 0 ? '▶' : '◀'} ${(snap.pressure * 100).toFixed(0)}%`,
        frontX,
        groundY - this.h * 0.5 - 8,
      );
    }
  }

  private drawExplosions(
    c: CanvasRenderingContext2D,
    explosions: Explosion[],
    frontX: number,
    groundY: number,
    now: number,
  ): void {
    for (const e of explosions) {
      const age = (now - e.time) / 2500;
      if (age < 0 || age > 1) continue;
      // 成交炸彈打向對面；清算炸彈打喺被平倉嗰一邊
      const dir = e.kind === 'trade' ? (e.side === 'buy' ? 1 : -1) : e.side === 'buy' ? -1 : 1;
      const x = frontX + dir * (this.w * 0.02 + ((e.id * 37) % 23) * 0.004 * this.w);
      const y = groundY - this.h * 0.05 - ((e.id * 13) % 9) * 6;
      const base = TIER_SIZE[e.tier];
      const size = base * (0.7 + age * 0.9);
      const alpha = 1 - age;
      const g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`);
      g.addColorStop(0.35, `rgba(255,200,90,${alpha * 0.9})`);
      g.addColorStop(1, 'rgba(255,80,40,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, size, 0, Math.PI * 2);
      c.fill();
      if (e.kind === 'liq') {
        c.strokeStyle = `rgba(255,220,160,${alpha * 0.8})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x, groundY, size * 2.2 * (0.4 + age), 0, Math.PI * 2);
        c.stroke();
        if (e.notional >= 75_000) this.shake = Math.max(this.shake, Math.min(18, e.notional / 20_000));
      }
    }
  }
}

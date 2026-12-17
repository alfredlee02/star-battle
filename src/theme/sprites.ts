export type SpriteKind = 'trooper' | 'apc' | 'walker' | 'turret' | 'fighter' | 'gunship';
export type Faction = 'rebel' | 'empire';

export interface Palette {
  main: string;
  dark: string;
  light: string;
  glow: string;
}

export const PALETTES: Record<Faction, Palette> = {
  rebel: { main: '#4ade80', dark: '#14532d', light: '#bbf7d0', glow: 'rgba(74,222,128,0.55)' },
  empire: { main: '#f87171', dark: '#7f1d1d', light: '#fecaca', glow: 'rgba(248,113,113,0.55)' },
};

function trooper(c: CanvasRenderingContext2D, f: Faction, s: number, p: Palette): void {
  if (f === 'rebel') {
    c.fillStyle = p.main;
    c.beginPath();
    c.arc(0, -s * 0.3, s * 0.15, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = p.light;
    c.beginPath();
    c.moveTo(-s * 0.16, -s * 0.42);
    c.lineTo(s * 0.16, -s * 0.42);
    c.lineTo(s * 0.2, -s * 0.2);
    c.lineTo(-s * 0.2, -s * 0.2);
    c.closePath();
    c.fill();
  }
  c.fillStyle = p.dark;
  c.fillRect(-s * 0.14, -s * 0.18, s * 0.28, s * 0.3);
  c.fillStyle = p.main;
  c.fillRect(-s * 0.13, s * 0.12, s * 0.1, s * 0.2);
  c.fillRect(s * 0.03, s * 0.12, s * 0.1, s * 0.2);
  c.strokeStyle = p.light;
  c.lineWidth = Math.max(1, s * 0.05);
  c.beginPath();
  c.moveTo(s * 0.1, -s * 0.05);
  c.lineTo(s * 0.38, -s * 0.12);
  c.stroke();
}

function apc(c: CanvasRenderingContext2D, s: number, p: Palette): void {
  c.fillStyle = p.dark;
  c.beginPath();
  c.roundRect(-s * 0.42, -s * 0.16, s * 0.84, s * 0.3, s * 0.08);
  c.fill();
  c.fillStyle = p.main;
  c.beginPath();
  c.arc(s * 0.08, -s * 0.24, s * 0.11, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = p.light;
  c.lineWidth = Math.max(1, s * 0.05);
  c.beginPath();
  c.moveTo(s * 0.08, -s * 0.24);
  c.lineTo(s * 0.46, -s * 0.28);
  c.stroke();
  c.fillStyle = p.light;
  for (const x of [-0.28, 0, 0.28]) {
    c.beginPath();
    c.arc(s * x, s * 0.18, s * 0.07, 0, Math.PI * 2);
    c.fill();
  }
}

function walker(c: CanvasRenderingContext2D, s: number, p: Palette): void {
  c.fillStyle = p.main;
  c.fillRect(-s * 0.2, -s * 0.5, s * 0.4, s * 0.24);
  c.fillStyle = p.light;
  c.fillRect(-s * 0.26, -s * 0.44, s * 0.08, s * 0.1);
  c.strokeStyle = p.dark;
  c.lineWidth = Math.max(1.5, s * 0.07);
  c.beginPath();
  c.moveTo(-s * 0.1, -s * 0.26);
  c.lineTo(-s * 0.2, s * 0.1);
  c.lineTo(-s * 0.12, s * 0.3);
  c.moveTo(s * 0.1, -s * 0.26);
  c.lineTo(s * 0.2, s * 0.1);
  c.lineTo(s * 0.12, s * 0.3);
  c.stroke();
  c.fillStyle = p.main;
  c.fillRect(-s * 0.22, s * 0.28, s * 0.18, s * 0.06);
  c.fillRect(s * 0.04, s * 0.28, s * 0.18, s * 0.06);
}

function turret(c: CanvasRenderingContext2D, s: number, p: Palette): void {
  c.fillStyle = p.dark;
  c.fillRect(-s * 0.26, s * 0.1, s * 0.52, s * 0.12);
  c.fillStyle = p.main;
  c.beginPath();
  c.arc(0, s * 0.1, s * 0.22, Math.PI, 0);
  c.fill();
  c.strokeStyle = p.light;
  c.lineWidth = Math.max(1.5, s * 0.07);
  c.beginPath();
  c.moveTo(0, -s * 0.02);
  c.lineTo(s * 0.42, -s * 0.14);
  c.stroke();
}

function fighter(c: CanvasRenderingContext2D, f: Faction, s: number, p: Palette): void {
  if (f === 'rebel') {
    c.strokeStyle = p.main;
    c.lineWidth = Math.max(1.5, s * 0.06);
    c.beginPath();
    c.moveTo(-s * 0.34, -s * 0.2);
    c.lineTo(s * 0.34, s * 0.2);
    c.moveTo(-s * 0.34, s * 0.2);
    c.lineTo(s * 0.34, -s * 0.2);
    c.stroke();
    c.fillStyle = p.light;
    c.fillRect(-s * 0.46, -s * 0.05, s * 0.92, s * 0.1);
  } else {
    c.fillStyle = p.light;
    c.beginPath();
    c.moveTo(-s * 0.12, -s * 0.16);
    c.lineTo(s * 0.12, -s * 0.16);
    c.lineTo(s * 0.2, 0);
    c.lineTo(s * 0.12, s * 0.16);
    c.lineTo(-s * 0.12, s * 0.16);
    c.lineTo(-s * 0.2, 0);
    c.closePath();
    c.fill();
    c.fillStyle = p.dark;
    c.fillRect(-s * 0.46, -s * 0.3, s * 0.08, s * 0.6);
    c.fillRect(s * 0.38, -s * 0.3, s * 0.08, s * 0.6);
    c.strokeStyle = p.main;
    c.lineWidth = Math.max(1, s * 0.04);
    c.beginPath();
    c.moveTo(-s * 0.38, 0);
    c.lineTo(-s * 0.2, 0);
    c.moveTo(s * 0.2, 0);
    c.lineTo(s * 0.38, 0);
    c.stroke();
  }
}

function gunship(c: CanvasRenderingContext2D, s: number, p: Palette): void {
  c.fillStyle = p.dark;
  c.beginPath();
  c.ellipse(0, 0, s * 0.42, s * 0.14, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = p.light;
  c.lineWidth = Math.max(1, s * 0.04);
  c.beginPath();
  c.ellipse(-s * 0.22, -s * 0.2, s * 0.26, s * 0.05, 0, 0, Math.PI * 2);
  c.ellipse(s * 0.22, -s * 0.2, s * 0.26, s * 0.05, 0, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = p.main;
  c.fillRect(-s * 0.5, -s * 0.03, s * 0.12, s * 0.06);
}

export function drawSprite(
  c: CanvasRenderingContext2D,
  kind: SpriteKind,
  faction: Faction,
  size: number,
): void {
  const p = PALETTES[faction];
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  switch (kind) {
    case 'trooper':
      trooper(c, faction, size, p);
      break;
    case 'apc':
      apc(c, size, p);
      break;
    case 'walker':
      walker(c, size, p);
      break;
    case 'turret':
      turret(c, size, p);
      break;
    case 'fighter':
      fighter(c, faction, size, p);
      break;
    case 'gunship':
      gunship(c, size, p);
      break;
  }
  c.restore();
}

// Q 版星戰 sprite（用戶批准嘅 chibi-style/sprites-transparent 套圖，已去背、裁邊、縮到最長邊 320）
const KINDS = ['infantry', 'grenade', 'armor', 'artillery', 'heavy', 'super', 'air', 'hq'];
const IMG = {};
const BASE = import.meta.env.BASE_URL || './';
let pending = 16;
const waiters = [];
for (const side of ['buy', 'sell']) {
  for (const kind of KINDS) {
    const key = side + '-' + kind;
    const im = new Image();
    im.decoding = 'async';
    im.onload = im.onerror = () => {
      pending--;
      if (pending <= 0) waiters.splice(0).forEach((f) => f());
    };
    im.src = BASE + 'chibi/' + key + '.png';
    IMG[key] = im;
  }
}
export function onChibiReady(f) {
  if (pending <= 0) f();
  else waiters.push(f);
}


// 日夜場景。預設夜間；日間用返原本 sprite。選擇記喺呢部機。
const SCENE_KEY = 'star-battle-scene';
let nightScene = true;
try {
  const saved = localStorage.getItem(SCENE_KEY);
  if (saved === 'day') nightScene = false;
  else if (saved === 'night') nightScene = true;
} catch {}
export function isNightScene() {
  return nightScene;
}
export function setNightScene(on) {
  nightScene = !!on;
  try {
    localStorage.setItem(SCENE_KEY, nightScene ? 'night' : 'day');
  } catch {}
}

// 夜間版：現有圖壓暗，再乘一層冷藍。v0.2.36 將上一版夜間色再壓暗一半。黑邊同陣營色保留。
const NIGHT = new Map();
function nightSprite(im) {
  const hit = NIGHT.get(im);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#626973';
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(im, 0, 0);
  NIGHT.set(im, c);
  return c;
}

function sceneSprite(im) {
  return nightScene ? nightSprite(im) : im;
}

// 目標高度（css px，scale = 1），對齊之前 Q 版戰場合成預覽 compose.py
const H = {
  'buy-infantry': 33.7,
  'sell-infantry': 33.7,
  'buy-grenade': 33.7 * 0.95,
  'sell-grenade': 33.7 * 0.95,
  'buy-armor': 13.5,
  'buy-artillery': 19.7,
  'sell-armor': 32.5,
  'sell-artillery': 25.309,
  'buy-heavy': 25.966,
  'buy-super': 38.930,
  'sell-heavy': 30.823,
  'sell-super': 46.066,
};
// 腳底中心（sprite 底部 8% 範圍嘅水平中心 / 闊度）
const FOOT_X = {
  'buy-infantry': 247 / 704,
  'buy-grenade': 292 / 676,
  'sell-infantry': 416 / 647,
  'sell-grenade': 324 / 621,
  'buy-armor': 552 / 923,
  'buy-artillery': 484 / 921,
  'sell-armor': 386 / 646,
  'sell-artillery': 500 / 805,
  'buy-heavy': 0.498,
  'buy-super': 0.499,
  'sell-heavy': 0.498,
  'sell-super': 0.508,
  'buy-hq': 447 / 895,
  'sell-hq': 379 / 759,
};

function ready(im) {
  return im && im.complete && im.naturalWidth > 0;
}

// 同 W() 一樣嘅參數：(ctx, x, y, side, kind, scale, walk, phase)
export function drawChibiUnit(e, a, s, side, kind, o = 1, d = 0, i = 0, hover = false, lift = 0) {
  const key = side + '-' + kind;
  const im = IMG[key];
  if (!ready(im)) return;
  const dir = side === 'buy' ? 1 : -1;
  let w, h, bob = 0, dx = 0, rot = 0;
  if (kind === 'air') {
    // 高度跟返舊平面空襲嘅高度
    h = (side === 'buy' ? 34 : 26.7) * o;
    w = (h * im.naturalWidth) / im.naturalHeight;
    bob = Math.sin(d * 2.2) * 1.6 * o;
  } else {
    h = H[key] * o;
    w = (h * im.naturalWidth) / im.naturalHeight;
    if (kind === 'infantry') {
      // 行路：成個圖上下彈
      bob = -Math.abs(Math.sin(d)) * 1.8 * o;
    } else if (kind === 'armor' || kind === 'artillery' || kind === 'heavy' || kind === 'super') {
      // 帝國軍車型載具貼地，唔向上郁。反抗軍飛行載具保留浮起後嘅微微上下飄。
      if (side === 'sell') bob = 0;
      else bob = hover ? Math.sin(d * 1.1) * 1.1 * o : -Math.abs(Math.sin(d * 1.5)) * 0.7 * o;
    }
    const empireVehicle = side === 'sell' && (kind === 'armor' || kind === 'artillery' || kind === 'heavy' || kind === 'super');
    if (i > 0 && !empireVehicle) {
      // 開火／掟彈：向前一衝再彈返。帝國軍車型載具唔做呢下。
      const k = Math.sin(Math.min(1, i) * Math.PI);
      dx = dir * k * (kind === 'grenade' ? 1.2 : 2.4) * o;
      bob -= k * 1.2 * o;
      rot = -dir * k * (kind === 'grenade' ? 0.12 : 0.05);
    }
  }
  e.save();
  e.translate(a + dx, s + bob);
  if (kind !== 'air') {
    const g =
      kind === 'infantry' || kind === 'grenade'
        ? w * 0.42
        : w * 0.4;
    const sh = Math.max(1.2, g * 0.17);
    if (hover) {
      // 浮起嘅買方載具：影留喺地面，比貼地嗰個淺
      e.fillStyle = 'rgba(10,26,37,0.09)';
      e.beginPath();
      e.ellipse(0, lift - bob - 0.4, g * 0.92, sh, 0, 0, Math.PI * 2);
      e.fill();
    } else {
      e.fillStyle = '#0a1a2566';
      e.beginPath();
      e.ellipse(0, -0.4 - bob * 0.3, g, sh, 0, 0, Math.PI * 2);
      e.fill();
    }
  }
  if (rot) e.rotate(rot);
  e.imageSmoothingEnabled = true;
  e.imageSmoothingQuality = 'high';
  // sprite 本身已經面向正確方向（買方向右、賣方向左），唔再水平翻轉
  if (kind === 'air') {
    e.drawImage(sceneSprite(im), -w / 2, -h / 2, w, h);
  } else {
    const fx = FOOT_X[key] ?? 0.5;
    e.drawImage(sceneSprite(im), -fx * w, -h, w, h);
  }
  e.restore();
}

// HQ：高度 58 * scale，對齊之前 Q 版合成預覽
export function drawChibiHQ(e, a, s, t, side) {
  const key = side + '-hq';
  const im = IMG[key];
  if (!ready(im)) return;
  const h = 58 * t;
  const w = (h * im.naturalWidth) / im.naturalHeight;
  e.save();
  e.translate(a, s);
  e.fillStyle = '#10202870';
  e.beginPath();
  e.ellipse(0, 1.5 * t, w * 0.46, 4.5 * t, 0, 0, Math.PI * 2);
  e.fill();
  e.imageSmoothingEnabled = true;
  e.imageSmoothingQuality = 'high';
  const fx = FOOT_X[key] ?? 0.5;
  e.drawImage(sceneSprite(im), -fx * w, 1.5 * t - h, w, h);
  e.restore();
}

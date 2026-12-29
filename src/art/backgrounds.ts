import type Phaser from 'phaser';
import { css, FONT, H, W } from '../config/constants';
import type { Decor, LevelDef } from '../config/levels';

type Ctx = CanvasRenderingContext2D;

const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const WALL_TOP = 64;
const FLOOR_Y = 556;

function rect(c: Ctx, x: number, y: number, w: number, h: number, f: string | CanvasGradient) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function box(c: Ctx, x: number, y: number, w: number, h: number, f: string, line = '#0b0a14', lw = 5) { rect(c, x, y, w, h, f); c.strokeStyle = line; c.lineWidth = lw; c.strokeRect(x, y, w, h); }
function vgrad(c: Ctx, y0: number, y1: number, a: string, b: string) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function glow(c: Ctx, x: number, y: number, r: number, color: string, a = 0.35) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'transparent');
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
export function neonText(c: Ctx, s: string, x: number, y: number, size: number, color: string) {
  c.save(); c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = color; c.shadowBlur = 26; c.strokeStyle = color; c.lineWidth = size / 8; c.strokeText(s, x, y);
  c.shadowBlur = 8; c.fillStyle = '#fff'; c.fillText(s, x, y); c.restore();
}

function skyline(c: Ctx, x: number, y: number, w: number, h: number, sky: [string, string], neon: string, seed: number) {
  const r = rng(seed);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  rect(c, x, y, w, h, vgrad(c, y, y + h, ...sky));
  c.fillStyle = '#ffffff'; for (let i = 0; i < w / 14; i++) { c.globalAlpha = 0.2 + r() * 0.5; c.fillRect(x + r() * w, y + r() * h * 0.5, 2, 2); }
  c.globalAlpha = 1;
  for (let bx = x - 20; bx < x + w;) {
    const bw = 40 + r() * 70, bh = h * (0.25 + r() * 0.5);
    rect(c, bx, y + h - bh, bw, bh, '#0c0a18');
    for (let wy = y + h - bh + 8; wy < y + h - 8; wy += 15) for (let wx = bx + 6; wx < bx + bw - 8; wx += 13) if (r() > 0.62) rect(c, wx, wy, 6, 8, r() > 0.7 ? neon : '#ffcf6b');
    bx += bw + 4;
  }
  c.restore();
}

/** Общие элементы подъезда: дверь с номером квартиры, окно, щиток */
function door(c: Ctx, x: number, num: string, color: string, neon: string) {
  box(c, x - 58, 296, 116, FLOOR_Y - 296, color, '#0b0a14', 8);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - 58, 296, 26, FLOOR_Y - 296);
  c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 3; c.strokeRect(x - 40, 318, 80, 92); c.strokeRect(x - 40, 426, 80, 108);
  box(c, x - 20, 334, 40, 24, '#d8c27a', '#0b0a14', 3);
  c.fillStyle = '#1a1208'; c.font = `17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, x, 347);
  c.fillStyle = neon; c.beginPath(); c.arc(x + 42, 436, 6, 0, 7); c.fill();
}
function windowAt(c: Ctx, x: number, neon: string, seed: number) {
  skyline(c, x - 84, 176, 168, 176, ['#1b1140', '#a0306a'], neon, seed);
  c.strokeStyle = '#0b0a14'; c.lineWidth = 12; c.strokeRect(x - 84, 176, 168, 176);
  c.strokeStyle = '#c9c4b4'; c.lineWidth = 6; c.strokeRect(x - 84, 176, 168, 176);
  c.beginPath(); c.moveTo(x, 176); c.lineTo(x, 352); c.moveTo(x - 84, 232); c.lineTo(x + 84, 232); c.stroke();
  // чугунная батарея
  for (let i = 0; i < 8; i++) box(c, x - 62 + i * 16, 428, 11, 88, '#8d93a3', '#0b0a14', 3);
}

type Prop = (c: Ctx, x: number, r: () => number, n: [string, string]) => void;

const PROPS: Record<Decor, Prop[]> = {
  grill: [
    (c, x, r, n) => { // мангал
      glow(c, x, 440, 190, n[0], 0.55);
      box(c, x - 96, 452, 192, 40, '#2a2430'); rect(c, x - 88, 448, 176, 8, '#ff5a1a');
      for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#ffb03a' : '#ff4a12'; c.beginPath(); c.arc(x - 82 + i * 13, 450, 5 + r() * 4, 0, 7); c.fill(); }
      for (let i = 0; i < 6; i++) { rect(c, x - 104 + i * 6, 434 - i, 200, 0, '#fff'); box(c, x - 74 + i * 28, 420, 13, 22, i % 2 ? '#a5502a' : '#c43a2a', '#0b0a14', 3); }
      rect(c, x - 104, 430, 208, 3, '#d8dde8'); box(c, x - 86, 492, 12, 66, '#1c1822'); box(c, x + 74, 492, 12, 66, '#1c1822');
      c.fillStyle = 'rgba(200,190,210,.09)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - 40 + r() * 80, 400 - i * 46, 26 + i * 9, 0, 7); c.fill(); }
    },
    (c, x) => { // столик со скатертью
      box(c, x - 80, 470, 160, 88, '#a32a2a'); c.fillStyle = '#f2ede0'; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(x - 78 + i * 20, 474 + j * 21, 19, 20);
      box(c, x - 40, 446, 70, 20, '#d9b36c', '#0b0a14', 4); box(c, x + 40, 428, 18, 40, '#c42a1a', '#0b0a14', 4);
    },
  ],
  holi: [
    (c, x, r) => { // брызги краски и мешки
      const cols = ['#ff0099', '#ffd700', '#00ffcc', '#ff7700', '#a64dff'];
      for (let i = 0; i < 9; i++) { const px = x - 130 + r() * 260, py = 150 + r() * 330, s = 14 + r() * 46; c.fillStyle = cols[Math.floor(r() * 5)]; c.globalAlpha = 0.55; c.beginPath(); c.arc(px, py, s, 0, 7); c.fill(); for (let j = 0; j < 9; j++) { const a = r() * 7; c.beginPath(); c.arc(px + Math.cos(a) * s * 1.6, py + Math.sin(a) * s * 1.6, 3 + r() * 6, 0, 7); c.fill(); } c.fillRect(px - 3, py, 6, s * 2.2); c.globalAlpha = 1; }
      for (let i = 0; i < 4; i++) { c.fillStyle = cols[i]; c.strokeStyle = '#0b0a14'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 100 + i * 52, 512); c.lineTo(x - 77 + i * 52, 478); c.lineTo(x - 54 + i * 52, 512); c.closePath(); c.stroke(); c.fill(); box(c, x - 101 + i * 52, 512, 48, 46, '#b98a4a'); }
    },
    (c, x) => { // гирлянда
      const cols = ['#ff7700', '#ffd700', '#ff0099']; c.lineWidth = 5; c.strokeStyle = '#0b0a14';
      for (let i = 0; i < 22; i++) { const px = x - 170 + i * 16, py = 96 + Math.sin((i / 21) * Math.PI) * 74; c.fillStyle = cols[i % 3]; c.beginPath(); c.arc(px, py, 10, 0, 7); c.stroke(); c.fill(); }
    },
  ],
  club: [
    (c, x, _r, n) => { // колонки
      glow(c, x, 430, 200, n[1], 0.35);
      for (const dx of [-62, 12]) { box(c, x + dx, 330, 66, 228, '#17151f'); for (const [y, s] of [[376, 18], [440, 26], [514, 26]]) { c.fillStyle = '#0b0a14'; c.beginPath(); c.arc(x + dx + 33, y, s, 0, 7); c.fill(); c.strokeStyle = n[1]; c.lineWidth = 3; c.stroke(); c.fillStyle = '#3a3550'; c.beginPath(); c.arc(x + dx + 33, y, s * 0.4, 0, 7); c.fill(); } }
    },
    (c, x, r, n) => { // бар
      glow(c, x, 330, 210, n[0], 0.35);
      for (let s = 0; s < 3; s++) { rect(c, x - 130, 262 + s * 62, 260, 6, n[0]); for (let i = 0; i < 11; i++) { const h = 26 + r() * 20; box(c, x - 124 + i * 23, 262 + s * 62 - h, 13, h, ['#2f8a4a', '#b5651d', '#7a1f4a', '#2a6f9a'][Math.floor(r() * 4)], '#0b0a14', 3); } }
      box(c, x - 150, 462, 300, 96, '#2a1838'); rect(c, x - 156, 452, 312, 14, '#5a3a6a'); rect(c, x - 146, 486, 292, 4, n[1]);
    },
  ],
  casino: [
    (c, x, r, n) => { // автоматы
      glow(c, x, 420, 200, n[0], 0.4);
      for (const dx of [-116, -36, 44]) { box(c, x + dx, 336, 72, 222, '#7a1550'); box(c, x + dx + 6, 344, 60, 26, n[0], '#0b0a14', 3); box(c, x + dx + 8, 384, 56, 44, '#f8f4e8', '#0b0a14', 4); c.fillStyle = '#c4142a'; c.font = `24px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['777', '7★7', '★★7'][Math.floor(r() * 3)], x + dx + 36, 408); box(c, x + dx + 12, 444, 48, 14, '#3a0a28', '#0b0a14', 3); c.fillStyle = n[1]; c.beginPath(); c.arc(x + dx + 76, 392, 8, 0, 7); c.fill(); }
    },
    (c, x, _r, n) => { // спираль
      c.save(); c.shadowColor = n[1]; c.shadowBlur = 16; for (const [o, col] of [[0, n[1]], [Math.PI, n[0]]] as [number, string][]) { c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); for (let a = 0; a < 19; a += 0.15) c.lineTo(x + Math.cos(a + o) * a * 5.4, 266 + Math.sin(a + o) * a * 5.4); c.stroke(); } c.restore();
    },
  ],
  yurt: [
    (c, x) => { // ковёр
      box(c, x - 110, 170, 220, 250, '#8a1c24', '#0b0a14', 8); c.strokeStyle = '#e0a840'; c.lineWidth = 6; c.strokeRect(x - 96, 184, 192, 222);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const px = x - 46 + i * 92, py = 226 + j * 68; c.fillStyle = '#e0a840'; c.beginPath(); c.moveTo(px, py - 28); c.lineTo(px + 34, py); c.lineTo(px, py + 28); c.lineTo(px - 34, py); c.fill(); c.fillStyle = '#1a3a5a'; c.beginPath(); c.arc(px, py, 11, 0, 7); c.fill(); }
      for (let i = 0; i < 22; i++) rect(c, x - 106 + i * 10, 422, 4, 16, '#e0a840');
    },
    (c, x, _r, n) => { // решётка юрты и очаг
      c.strokeStyle = '#8a5a2a'; c.lineWidth = 7; for (let i = -4; i < 5; i++) { c.beginPath(); c.moveTo(x + i * 36 - 70, 210); c.lineTo(x + i * 36 + 70, 440); c.moveTo(x + i * 36 + 70, 210); c.lineTo(x + i * 36 - 70, 440); c.stroke(); }
      glow(c, x, 480, 170, n[0], 0.7); box(c, x - 50, 486, 100, 40, '#2a2028'); c.fillStyle = '#ff9a2a'; c.beginPath(); c.moveTo(x - 32, 486); c.quadraticCurveTo(x - 20, 440, x, 418); c.quadraticCurveTo(x + 24, 446, x + 32, 486); c.fill();
    },
  ],
  yard: [
    (c, x) => { // гараж-ракушка
      box(c, x - 130, 356, 260, 202, '#3a4a5c', '#0b0a14', 8); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 4; for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(x - 126, 356 + i * 22); c.lineTo(x + 126, 356 + i * 22); c.stroke(); }
      c.save(); c.translate(x, 460); c.rotate(-0.08); c.fillStyle = '#00ffcc'; c.font = `30px ${FONT}`; c.textAlign = 'center'; c.fillText('ТУТ БЫЛ САШКА', 0, 0); c.restore();
    },
    (c, x) => { // фонарь и лавка
      glow(c, x, 186, 230, '#ffd98a', 0.6); rect(c, x - 5, 176, 10, 382, '#11131c'); box(c, x - 30, 162, 60, 18, '#ffe9b0', '#0b0a14', 5);
      box(c, x + 40, 486, 140, 14, '#6a4a2a'); box(c, x + 40, 456, 140, 12, '#6a4a2a'); rect(c, x + 54, 500, 9, 58, '#11131c'); rect(c, x + 158, 500, 9, 58, '#11131c');
    },
  ],
  server: [
    (c, x, r, n) => { // стойки
      glow(c, x, 380, 220, n[1], 0.35);
      for (const dx of [-128, -40, 48]) { box(c, x + dx, 220, 80, 338, '#0e141c'); for (let j = 0; j < 14; j++) { rect(c, x + dx + 7, 230 + j * 23, 66, 17, '#1c2733'); for (let i = 0; i < 6; i++) rect(c, x + dx + 12 + i * 9, 236 + j * 23, 5, 5, r() > 0.55 ? (r() > 0.2 ? n[0] : '#ff3344') : '#26343f'); } }
    },
    (c, x, r) => { // кабели
      const cols = ['#0099ff', '#ff7700', '#00ffcc', '#ffd700']; for (let i = 0; i < 9; i++) { c.strokeStyle = '#0b0a14'; const a = x - 150 + r() * 300, b = x - 150 + r() * 300, m = 260 + r() * 200; for (const [w, col] of [[9, '#0b0a14'], [5, cols[i % 4]]] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(a, WALL_TOP); c.bezierCurveTo(a, m, b, m, b, WALL_TOP); c.stroke(); } }
    },
  ],
  octagon: [],
};

function corridor(c: Ctx, len: number, lv: LevelDef) {
  const r = rng(lv.floor * 977);
  const n: [string, string] = [css(lv.neon[0]), css(lv.neon[1])];
  rect(c, 0, 0, len, H, vgrad(c, WALL_TOP, FLOOR_Y, ...lv.wall));
  // масляная краска до середины стены
  rect(c, 0, 372, len, FLOOR_Y - 372, vgrad(c, 372, FLOOR_Y, lv.paint, '#0b0a14'));
  rect(c, 0, 368, len, 5, 'rgba(255,255,255,.22)');
  for (let i = 0; i < len / 60; i++) { c.fillStyle = 'rgba(0,0,0,.13)'; const x = r() * len, y = 90 + r() * 430; c.fillRect(x, y, 20 + r() * 110, 3 + r() * 13); }
  const step = 320, doors = ['#6a3a22', '#4a3a5a', '#2f4a52', '#5a2230'];
  for (let i = 0, x = 190; x < len - 120; i++, x += step) {
    const kind = i % 4;
    const props = PROPS[lv.decor];
    if (kind === 0) props[0](c, x, r, n);
    else if (kind === 1) { door(c, x, `${lv.floor}${(i % 10) + 1}`, doors[i % 4], n[0]); neonText(c, lv.signs[Math.floor(i / 2) % lv.signs.length], x, 224, 42, n[Math.floor(i / 2) % 2]); }
    else if (kind === 2) props[1](c, x, r, n);
    else windowAt(c, x, n[1], i * 31 + lv.floor);
  }
  // потолок, трубы и лампы дневного света
  rect(c, 0, 0, len, WALL_TOP, '#0b0a14'); rect(c, 0, WALL_TOP - 14, len, 14, '#1c1830');
  for (const [y, col] of [[26, '#4a3a44'], [44, '#3a4454']] as [number, string][]) { rect(c, 0, y, len, 9, col); rect(c, 0, y, len, 2, 'rgba(255,255,255,.25)'); }
  for (let x = 320; x < len; x += 640) { rect(c, x - 70, WALL_TOP, 140, 9, '#eafff8'); glow(c, x, WALL_TOP + 6, 230, i2(n, x), 0.3); }
  floor(c, len, lv.ground, n);
}
const i2 = (n: [string, string], x: number) => n[Math.floor(x / 640) % 2];

function floor(c: Ctx, len: number, col: string, n: [string, string]) {
  rect(c, 0, FLOOR_Y, len, H - FLOOR_Y, vgrad(c, FLOOR_Y, H, col, '#06050c'));
  rect(c, 0, FLOOR_Y - 6, len, 6, '#0b0a14'); rect(c, 0, FLOOR_Y, len, 3, n[0]);
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 2;
  for (const y of [574, 602, 644]) { c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke(); }
  for (let x = -200; x < len + 200; x += 90) { c.beginPath(); c.moveTo(x, FLOOR_Y); c.lineTo(x - 46, H); c.stroke(); }
}

function octagon(c: Ctx, len: number, lv: LevelDef) {
  const n: [string, string] = [css(lv.neon[0]), css(lv.neon[1])];
  skyline(c, 0, 0, len, 500, ['#1a0a38', '#ff4a80'], n[1], 88);
  glow(c, len / 2, 250, 330, '#ffb35c', 0.6);
  // ворота, в которые Пайшанбе ни разу не попал
  for (const x of [96, len - 96]) { c.strokeStyle = '#0b0a14'; c.lineWidth = 16; c.strokeRect(x - 80, 380, 160, 180); c.strokeStyle = '#f4f4ff'; c.lineWidth = 8; c.strokeRect(x - 80, 380, 160, 180); c.lineWidth = 1.5; c.globalAlpha = 0.5; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(x - 80 + i * 16, 380); c.lineTo(x - 80 + i * 16, 560); c.moveTo(x - 80, 380 + i * 18); c.lineTo(x + 80, 380 + i * 18); c.stroke(); } c.globalAlpha = 1; }
  // сетка октагона
  c.strokeStyle = 'rgba(0,229,255,.22)'; c.lineWidth = 2; for (let x = -500; x < len + 500; x += 34) { c.beginPath(); c.moveTo(x, 140); c.lineTo(x + 420, 560); c.moveTo(x + 420, 140); c.lineTo(x, 560); c.stroke(); }
  for (let x = 0; x <= len; x += len / 5) { rect(c, x - 9, 120, 18, 440, '#15101f'); rect(c, x - 3, 120, 5, 440, n[0]); }
  rect(c, 0, 116, len, 14, '#15101f'); rect(c, 0, 122, len, 4, n[1]);
  neonText(c, 'ОКТАГОН', len / 2, 200, 74, n[0]); neonText(c, 'CTRL+C', 340, 270, 34, n[1]); neonText(c, 'CTRL+V', len - 340, 270, 34, n[1]);
  // трава
  for (let i = 0; i < len / 90; i++) rect(c, i * 90, FLOOR_Y, 90, H - FLOOR_Y, i % 2 ? '#14522a' : '#1a6634');
  rect(c, 0, FLOOR_Y - 5, len, 5, '#0b0a14'); rect(c, 0, FLOOR_Y + 12, len, 5, '#e8fff0');
  c.strokeStyle = '#e8fff0'; c.lineWidth = 5; c.beginPath(); c.ellipse(len / 2, 650, 250, 60, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(len / 2, FLOOR_Y + 14); c.lineTo(len / 2, H); c.stroke();
  rect(c, 0, FLOOR_Y, len, H - FLOOR_Y, vgrad(c, FLOOR_Y, H, 'transparent', 'rgba(5,4,12,.75)'));
}

/** Бетонная колонна: закрывает стык двух соседних экранов этажа */
function pillar(scene: Phaser.Scene, lv: LevelDef) {
  const key = `gen_pillar_${lv.floor}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, 150, H)!, c = t.getContext(), r = rng(lv.floor * 131);
  const side = (w: string, x: number, bw: number) => { rect(c, x, 0, bw, 592, w); };
  side('#5d5a52', 27, 96);
  c.save(); c.globalAlpha = 0.28; rect(c, 27, 330, 96, 262, lv.paint); c.restore();
  const g = c.createLinearGradient(27, 0, 123, 0); g.addColorStop(0, 'rgba(8,6,16,.75)'); g.addColorStop(0.35, 'rgba(8,6,16,.12)'); g.addColorStop(0.7, 'rgba(8,6,16,.3)'); g.addColorStop(1, 'rgba(8,6,16,.8)');
  for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? 'rgba(15,12,20,.22)' : 'rgba(225,215,190,.10)'; c.fillRect(29 + r() * 76, r() * 570, 4 + r() * 16, 5 + r() * 34); }
  c.strokeStyle = 'rgba(12,10,16,.75)'; c.lineWidth = 2;
  for (let i = 0; i < 6; i++) { let x = 38 + r() * 74, y = r() * 520; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x = Math.min(118, Math.max(32, x + r() * 22 - 11)); y += 7 + r() * 15; c.lineTo(x, y); } c.stroke(); }
  rect(c, 27, 0, 96, 592, g); rect(c, 27, 0, 96, 592, vgrad(c, 0, 260, 'rgba(6,4,12,.7)', 'rgba(6,4,12,0)'));
  c.strokeStyle = '#0d0b12'; c.lineWidth = 4; c.strokeRect(27, -6, 96, 598);
  box(c, 17, 566, 116, 30, '#3b3833', '#0d0b12', 4); rect(c, 19, 568, 112, 4, 'rgba(255,240,210,.16)');
  c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(75, 600, 74, 9, 0, 0, 7); c.fill(); rect(c, 19, 584, 112, 11, '#2c2a27');
  t.refresh();
  return key;
}

/** Запекает фон этажа в текстуры по 1280 px. Если есть картинка bg_<этаж> — берёт её. */
export function buildBackground(scene: Phaser.Scene, lv: LevelDef, len: number) {
  const custom = `bg_${lv.floor}`;
  if (scene.textures.exists(custom)) {
    const src = scene.textures.get(custom).getSourceImage();
    const w = Math.round((src.width * H) / src.height);
    for (let x = 0; x < len; x += w) {
      scene.add.image(x, 0, custom).setOrigin(0).setDisplaySize(w, H).setDepth(-100);
      if (x) scene.add.image(x, 0, pillar(scene, lv)).setOrigin(0.5, 0).setDepth(-99);
    }
    return;
  }
  for (let i = 0; i * W < len; i++) {
    const key = `gen_bg_${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const t = scene.textures.createCanvas(key, W, H)!;
    const c = t.getContext();
    c.translate(-i * W, 0);
    if (lv.decor === 'octagon') octagon(c, len, lv); else corridor(c, len, lv);
    t.refresh();
    scene.add.image(i * W, 0, key).setOrigin(0).setDepth(-100);
  }
}

/** Советская лестничная клетка. Возвращает true, если взята готовая картинка (у неё своя расстановка предметов) */
export function buildStairwell(scene: Phaser.Scene, from: number, to: number): boolean {
  if (scene.textures.exists('img_stairwell')) {
    scene.add.image(0, 0, 'img_stairwell').setOrigin(0).setDisplaySize(W, H).setDepth(-100);
    // номер следующего этажа в надписи «ЭТАЖ … ↑» у верхней двери
    scene.add.text(1096, 195, String(to), { fontFamily: FONT, fontSize: '22px', color: '#5a3a26' }).setOrigin(0.5).setScale(0.62, 1).setAngle(-6).setDepth(-99);
    if (scene.textures.exists('img_stairwell_rail')) scene.add.image(0, 0, 'img_stairwell_rail').setOrigin(0).setDisplaySize(W, H).setDepth(45);
    return true;
  }
  const key = 'gen_stairs';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, W, H)!;
  const c = t.getContext();
  rect(c, 0, 0, W, H, vgrad(c, 0, 330, '#cfd6cf', '#a9b8b4'));
  rect(c, 0, 330, W, FLOOR_Y - 330, vgrad(c, 330, FLOOR_Y, '#3f9a93', '#256b70'));
  rect(c, 0, 326, W, 6, '#1f5a5a');
  const r = rng(from * 41 + 5);
  for (let i = 0; i < 46; i++) { c.fillStyle = i % 3 ? 'rgba(0,30,30,.10)' : 'rgba(255,255,255,.12)'; c.fillRect(r() * W, r() * 540, 14 + r() * 90, 3 + r() * 12); }
  // лестничный марш вверх, за перилами
  for (let i = 0; i < 9; i++) box(c, 560 + i * 44, 520 - i * 34, 460, 40, i % 2 ? '#8f9692' : '#9da49f', '#20302f', 4);
  c.fillStyle = 'rgba(5,20,25,.35)'; c.beginPath(); c.moveTo(556, 560); c.lineTo(960, 246); c.lineTo(1050, 246); c.lineTo(1050, 560); c.fill();
  c.strokeStyle = '#14302f'; c.lineWidth = 6; for (let i = 0; i < 10; i++) { const x = 566 + i * 43, y = 516 - i * 34; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 88); c.stroke(); }
  c.lineCap = 'round'; for (const [w, col] of [[18, '#14202a'], [11, '#a3482a']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(552, 438); c.lineTo(966, 112); c.stroke(); }
  // окно
  skyline(c, 372, 92, 150, 190, ['#1b1140', '#c0407a'], '#00ffcc', from * 7); c.strokeStyle = '#efeee6'; c.lineWidth = 10; c.strokeRect(372, 92, 150, 190); c.beginPath(); c.moveTo(447, 92); c.lineTo(447, 282); c.stroke();
  // табличка этажа
  box(c, 590, 60, 170, 130, '#f4f1e2', '#14202a', 7); c.fillStyle = '#b01f2a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `84px ${FONT}`; c.fillText(String(from), 675, 118); c.font = `20px ${FONT}`; c.fillStyle = '#14202a'; c.fillText('ЭТАЖ', 675, 172);
  // почтовые ящики
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) box(c, 40 + i * 0 + i * 36, 120 + j * 48, 34, 44, '#3a6a9a', '#14202a', 3);
  c.fillStyle = 'rgba(20,20,40,.75)'; c.font = `22px ${FONT}`; c.save(); c.translate(140, 296); c.rotate(-0.05); c.fillText('ЛИФТА НЕТ И НЕ БУДЕТ', 0, 0); c.restore();
  // автомат с газировкой
  box(c, 160, 336, 130, 222, '#c22a2f', '#14202a', 7); box(c, 174, 350, 102, 40, '#f4f1e2', '#14202a', 4); c.fillStyle = '#c22a2f'; c.font = `16px ${FONT}`; c.fillText('ГАЗИРОВКА', 225, 371); box(c, 184, 420, 82, 70, '#1c2a34', '#14202a', 5); box(c, 214, 452, 22, 34, '#9ff0ff', '#14202a', 3); glow(c, 225, 450, 90, '#00ffcc', 0.5);
  // шкафчик
  box(c, 412, 326, 126, 232, '#6b7f8a', '#14202a', 7); rect(c, 473, 330, 4, 224, '#14202a'); for (let i = 0; i < 3; i++) { rect(c, 424, 346 + i * 10, 36, 4, '#2a3a44'); rect(c, 488, 346 + i * 10, 36, 4, '#2a3a44'); } c.fillStyle = '#ff0099'; c.font = `17px ${FONT}`; c.fillText('ШМОТ', 475, 412);
  // дверь наверх
  box(c, 1070, 286, 146, 272, '#4a2a52', '#14202a', 9); glow(c, 1143, 420, 190, '#ff0099', 0.4); neonText(c, `${to}`, 1143, 380, 70, '#ff0099'); neonText(c, 'ЭТАЖ', 1143, 436, 22, '#00ffcc');
  // плитка
  rect(c, 0, FLOOR_Y, W, H - FLOOR_Y, '#8d8574'); for (let j = 0; j < 5; j++) for (let i = -2; i < 34; i++) if ((i + j) % 2) { c.fillStyle = '#6a4238'; const y0 = FLOOR_Y + j * 34; c.beginPath(); c.moveTo(i * 44 - j * 10, y0); c.lineTo(i * 44 + 44 - j * 10, y0); c.lineTo(i * 44 + 34 - j * 10, y0 + 34); c.lineTo(i * 44 - 10 - j * 10, y0 + 34); c.fill(); }
  rect(c, 0, FLOOR_Y - 5, W, 6, '#14202a'); rect(c, 0, FLOOR_Y, W, H - FLOOR_Y, vgrad(c, FLOOR_Y, H, 'rgba(10,10,25,.15)', 'rgba(5,4,12,.85)'));
  const v = c.createRadialGradient(W / 2, 330, 260, W / 2, 330, 820); v.addColorStop(0, 'rgba(10,5,30,.1)'); v.addColorStop(1, 'rgba(10,5,30,.8)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  t.refresh();
  scene.add.image(0, 0, key).setOrigin(0).setDepth(-100);
  return false;
}

/** Фон меню: закатный город, октагон и силуэт 8-этажки */
export function buildMenuBackground(scene: Phaser.Scene) {
  const key = 'gen_menu';
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, W, H)!;
    const c = t.getContext();
    skyline(c, 0, 0, W, H, ['#120630', '#ff2a78'], '#00ffcc', 21);
    const g = c.createLinearGradient(0, 180, 0, 520); g.addColorStop(0, '#ffd34d'); g.addColorStop(1, '#ff0099');
    c.save(); c.globalAlpha = 0.9; c.fillStyle = g; c.beginPath(); c.arc(900, 370, 230, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#5a1250'; for (let i = 0; i < 9; i++) c.fillRect(660, 380 + i * 24, 480, 3 + i * 1.4);
    // 8 этажей без лифта
    rect(c, 690, 120, 420, 600, '#0d0a1a'); const r = rng(8);
    for (let f = 0; f < 8; f++) for (let i = 0; i < 8; i++) { const on = r() > 0.45; rect(c, 712 + i * 49, 144 + f * 66, 32, 38, on ? (r() > 0.5 ? '#ffb84d' : '#ff4aa5') : '#1d1833'); }
    rect(c, 0, 590, W, 130, vgrad(c, 590, 720, '#1a0830', '#05040a')); rect(c, 0, 588, W, 4, '#ff0099');
    c.strokeStyle = 'rgba(0,255,204,.35)'; c.lineWidth = 2; for (let x = -1200; x < 2500; x += 110) { c.beginPath(); c.moveTo(640 + (x - 640) * 0.35, 592); c.lineTo(x, 720); c.stroke(); } for (const y of [604, 624, 654, 694]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const s = c.createLinearGradient(0, 0, 720, 0); s.addColorStop(0, 'rgba(8,4,22,.92)'); s.addColorStop(1, 'rgba(8,4,22,0)'); c.fillStyle = s; c.fillRect(0, 0, 720, H);
    t.refresh();
  }
  scene.add.image(0, 0, key).setOrigin(0).setDepth(-100);
}

/** Маленькие общие текстуры для частиц и постобработки */
export function buildCommonTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, f: (c: Ctx) => void) => { const t = scene.textures.createCanvas(key, w, h)!; f(t.getContext()); t.refresh(); };
  make('glow', 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  make('dot', 16, 16, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(8, 8, 7, 0, 7); c.fill(); });
  make('shard', 22, 8, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 4); c.lineTo(16, 0); c.lineTo(22, 4); c.lineTo(16, 8); c.fill(); });
  make('bill', 30, 16, (c) => { box(c, 1, 1, 28, 14, '#7ad68a', '#1d5a34', 2); c.fillStyle = '#1d5a34'; c.beginPath(); c.arc(15, 8, 4, 0, 7); c.fill(); });
  make('screen', W, H, (c) => {
    c.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.5);
    const v = c.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 800); v.addColorStop(0, 'rgba(8,2,24,0)'); v.addColorStop(1, 'rgba(8,2,24,.62)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  });
}


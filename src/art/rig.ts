import type Phaser from 'phaser';
import { C, clamp, lerp, shade } from '../config/constants';

type G = Phaser.GameObjects.Graphics;

export type Head = 'hair' | 'bald' | 'cap' | 'turban' | 'chef' | 'fedora' | 'beanie' | 'mohawk' | 'furhat' | 'helmet' | 'messy';
export type Body = 'suit' | 'track' | 'guard' | 'tutu' | 'apron' | 'waiter' | 'kurta' | 'vest' | 'tee' | 'tank' | 'coat' | 'jersey';
export type WeaponShape =
  | 'none' | 'batons' | 'bat' | 'machete' | 'cable' | 'tray' | 'cleaver' | 'skewer' | 'club' | 'bottle' | 'fan' | 'cards'
  | 'spear' | 'belt' | 'whip' | 'lan' | 'mug' | 'keyboard' | 'cannon';

/** Внешность бойца: по ней риг рисует силуэт, пока нет спрайт-шита */
export interface Look {
  skin: number; hair: number; top: number; pants: number;
  body: Body; head: Head; weapon: WeaponShape;
  scale?: number; bulk?: number; accent?: number; glow?: number;
  glasses?: boolean; beard?: boolean; blood?: boolean;
}

/** Поза в градусах. 0° — вниз, +90° — вперёд (по направлению взгляда) */
export interface Pose {
  lean: number; head: number; rot: number; wep: number;
  afs: number; afe: number; abs: number; abe: number;
  lfh: number; lfk: number; lbh: number; lbk: number;
}

const P = (lean: number, af: [number, number], ab: [number, number], lf: [number, number], lb: [number, number], wep = 60, head = 0, rot = 0): Pose => ({
  lean, head, rot, wep, afs: af[0], afe: af[1], abs: ab[0], abe: ab[1], lfh: lf[0], lfk: lf[1], lbh: lb[0], lbk: lb[1],
});

/**
 * Ключевые позы. k — прогресс действия 0..1, t — время в секундах.
 * Имена поз совпадают с именами анимаций в manifest.json.
 */
export function poseFor(anim: string, k: number, t: number): Pose {
  const s = Math.sin(t * 5);
  switch (anim) {
    case 'run': {
      const p = t * 13;
      const leg = (a: number): [number, number] => [44 * Math.sin(a), -14 - 62 * Math.max(0, Math.cos(a))];
      return P(17, [-38 * Math.sin(p), 85], [38 * Math.sin(p), 80], leg(p), leg(p + Math.PI), 60);
    }
    case 'jump': return P(10, [105, 40], [-50, 60], [66, -92], [6, -58], 50);
    case 'fall': return P(4, [130, 20], [-80, 40], [38, -46], [-16, -34], 40);
    case 'dash': return P(44, [-60, 24], [-76, 30], [66, -34], [-62, -14], 20, 10);
    case 'a1': return k < 0.22 ? P(-4, [-55, 80], [50, 80], [12, -14], [-22, -10], 60) : P(22, [98, -6], [-34, 70], [42, -30], [-38, -4], 2);
    case 'a2': return k < 0.22 ? P(6, [165, 60], [20, 90], [20, -20], [-24, -10], 40) : P(26, [70, 4], [-46, 60], [46, -36], [-38, -4], -8);
    case 'a3': return k < 0.26 ? P(-12, [200, 40], [150, 60], [10, -20], [-26, -14], 30) : P(32, [74, 0], [84, 0], [54, -48], [-44, -4], 0);
    case 'heavy': return k < 0.42 ? P(-16, [205, 46], [190, 50], [16, -24], [-28, -16], 30) : P(38, [62, 0], [56, 0], [60, -58], [-46, -4], 4);
    case 'launch': return k < 0.3 ? P(30, [-40, 20], [30, 60], [70, -104], [0, -76], 40) : P(-8, [166, 0], [-30, 40], [16, -10], [-22, -8], 0);
    case 'air': return k < 0.2 ? P(-6, [160, 40], [30, 70], [58, -86], [4, -60], 40) : P(26, [84, 0], [-50, 50], [50, -80], [-24, -50], 0);
    case 'slam': return P(40, [54, 0], [50, 0], [74, -108], [20, -92], 0);
    case 'windup': return P(-14 + Math.sin(t * 60) * 1.2, [190, 50], [40, 90], [12, -20], [-28, -12], 40);
    case 'strike': return P(30, [82, 0], [-40, 60], [50, -42], [-40, -4], 0);
    case 'aim': return P(-6, [88, 0], [70, 30], [16, -14], [-26, -8], 0);
    case 'throw': return k < 0.45 ? P(-14, [200, 56], [60, 30], [6, -10], [-26, -10], 30) : P(26, [86, 0], [-50, 40], [44, -34], [-34, -6], 0);
    case 'block': return P(-3, [78, 66], [60, 80], [22, -30], [-24, -20], 40);
    case 'hurt': return P(-24, [60, 30], [-34, 20], [26, -16], [-10, -24], 80, -22);
    case 'launched': return P(-60, [120, 20], [150, 10], [70, -40], [30, -60], 60, -30);
    case 'dizzy': return P(8 + Math.sin(t * 4) * 9, [14 + s * 6, 24], [-8 + s * 6, 20], [20, -30], [-14, -26], 90, Math.sin(t * 4) * 26);
    case 'dead': return P(4, [150, 10], [100, 30], [16, -20], [-6, -10], 80, 0, -90);
    case 'spin': return P(0, [92, 0], [-92, 0], [14, -34], [-8, 0], 0);
    case 'cast': return P(-6 + s * 3, [140 + s * 10, 20], [120 - s * 10, 30], [18, -14], [-22, -8], 10);
    case 'dance': return P(8 * Math.sin(t * 9), [150 + 30 * Math.sin(t * 9), 30], [150 - 30 * Math.sin(t * 9), 30], [30 * Math.max(0, Math.sin(t * 9)), -40 * Math.max(0, Math.sin(t * 9))], [-20, -10], 40);
    /** ульта: присед с раскачкой, волны рисует FX */
    case 'twerk': {
      const b = Math.sin(t * 30);
      return P(40 + b * 7, [70, 40], [60, 50], [72 + b * 9, -112 - b * 12], [44 + b * 9, -100 - b * 12], 60, 14);
    }
    case 'finish': return k < 0.4 ? P(-18, [212, 40], [196, 40], [40, -60], [-30, -10], 20) : P(48, [44, 0], [40, 0], [72, -84], [-50, -6], 0);
    case 'sleep': return P(26 + Math.sin(t * 2) * 4, [10, 10], [2, 12], [8, -12], [-6, -8], 80, 34);
    case 'dummy': return P(Math.sin(t * 3) * 3, [92, 0], [-92, 0], [4, 0], [-4, 0], 0);
    default: return P(6 + s * 0.8, [32 + s * 2, 82], [12 - s * 2, 98], [18, -16], [-20, -12], 48);
  }
}

export function blendPose(a: Pose, b: Pose, k: number) {
  for (const key of Object.keys(b) as (keyof Pose)[]) a[key] = lerp(a[key], b[key], k);
}

const R = Math.PI / 180;
const LEG = 34, ARM = 27, TORSO = 50, HEAD = 19;

/** Почти чёрную одежду приподнимаем по яркости, чтобы силуэт читался на тёмном фоне */
const lift = (c: number) => {
  const r = c >> 16, g = (c >> 8) & 255, b = c & 255;
  return r + g + b < 170 ? ((r + 22) << 16) | ((g + 24) << 8) | (b + 44) : c;
};

interface DrawOpts { flat?: number; time: number }

/** Рисует бойца: (0,0) — точка между ступнями, взгляд вправо */
export function drawRig(g: G, src: Look, p: Pose, o: DrawOpts) {
  const look: Look = { ...src, top: lift(src.top), pants: lift(src.pants) };
  const S = look.scale ?? 1;
  const B = look.bulk ?? 1;
  const flat = o.flat;
  const col = (c: number) => flat ?? c;
  const ink = flat ?? C.ink;
  const accent = look.accent ?? C.white;
  const rot = p.rot * R;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  // Лежащее тело приподнимаем на половину толщины
  const raise = Math.abs(sr) * 13 * B;
  const X = (x: number, y: number) => (x * cr - y * sr) * S;
  const Y = (x: number, y: number) => (x * sr + y * cr - raise) * S;

  const circle = (x: number, y: number, r: number, c: number) => { g.fillStyle(col(c)); g.fillCircle(X(x, y), Y(x, y), r * S); };
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, c: number) => {
    g.lineStyle(w * S, col(c)); g.lineBetween(X(x0, y0), Y(x0, y0), X(x1, y1), Y(x1, y1));
  };
  const poly = (pts: number[], c: number, outline = true) => {
    const v = [];
    for (let i = 0; i < pts.length; i += 2) v.push({ x: X(pts[i], pts[i + 1]), y: Y(pts[i], pts[i + 1]) });
    if (outline) { g.lineStyle(6 * S, ink); g.strokePoints(v as Phaser.Math.Vector2[], true, true); }
    g.fillStyle(col(c)); g.fillPoints(v as Phaser.Math.Vector2[], true);
  };
  const limb = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, c: number, c2 = c) => {
    line(x0, y0, x1, y1, w + 6, C.ink); line(x1, y1, x2, y2, w + 5, C.ink);
    circle(x0, y0, w / 2 + 3, C.ink); circle(x1, y1, w / 2 + 3, C.ink); circle(x2, y2, w / 2 + 2.5, C.ink);
    line(x0, y0, x1, y1, w, c); line(x1, y1, x2, y2, w - 1, c2);
    circle(x0, y0, w / 2, c); circle(x1, y1, w / 2, c2); circle(x2, y2, w / 2 - 0.5, c2);
  };

  // --- скелет ---
  const seg = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a * R) * l, y + Math.cos(a * R) * l];
  const down = (h: number, k: number) => Math.cos(h * R) * LEG + Math.cos((h + k) * R) * LEG;
  const hy = -Math.max(20, down(p.lfh, p.lfk), down(p.lbh, p.lbk)) - 5;
  const hx = 0;
  const ux = Math.sin(p.lean * R), uy = -Math.cos(p.lean * R);
  const sx = hx + ux * TORSO, sy = hy + uy * TORSO;
  const nx = -uy, ny = ux; // «вперёд» относительно торса
  const at = (up: number, fwd: number): [number, number] => [hx + ux * up + nx * fwd, hy + uy * up + ny * fwd];

  const legW = 14 * (0.8 + B * 0.2), armW = 12 * (0.72 + B * 0.28);
  const leg = (h: number, k: number, off: number, c: number) => {
    const [kx, ky] = seg(hx + off, hy, h, LEG);
    const [fx, fy] = seg(kx, ky, h + k, LEG);
    limb(hx + off, hy, kx, ky, fx, fy, legW, c);
    const shoe = look.body === 'track' || look.body === 'tee' || look.body === 'tutu' ? 0xf2f2f2 : 0x26222e;
    poly([fx - 7, fy - 5, fx + 6, fy - 6, fx + 17, fy + 1, fx + 17, fy + 5, fx - 7, fy + 5], shoe);
  };
  const bare = look.body === 'tank' || look.body === 'tutu' || look.body === 'vest';
  const shortSleeve = look.body === 'tee' || look.body === 'jersey';
  const sleeve = look.body === 'waiter' || look.body === 'apron' ? 0xf0ece2 : look.body === 'vest' ? shade(look.accent ?? look.top, 0.75) : look.top;
  const upperC = look.body === 'tank' || look.body === 'tutu' ? look.skin : sleeve;
  const lowerC = (bare && look.body !== 'vest') || shortSleeve ? look.skin : sleeve;
  const arm = (a: number, e: number, fwd: number, k: number): [number, number, number] => {
    const [ax, ay] = at(TORSO - 5, fwd);
    const [ex, ey] = seg(ax, ay, a, ARM);
    const [wx, wy] = seg(ex, ey, a + e, ARM);
    limb(ax, ay, ex, ey, wx, wy, armW, shade(upperC, k), shade(lowerC, k));
    circle(wx, wy, armW / 2 + 4, C.ink);
    circle(wx, wy, armW / 2 + 1.5, shade(look.skin, k));
    return [wx, wy, a + e];
  };

  // --- задние конечности ---
  const back = arm(p.abs, p.abe, -7 * B, 0.68);
  if (look.weapon === 'batons') drawWeapon('batons', back);
  leg(p.lbh, p.lbk, -4 * B, shade(look.pants, 0.62));
  leg(p.lfh, p.lfk, 4 * B, look.pants);

  // --- торс ---
  const hipW = 12.5 * B, shW = 18 * (0.55 + B * 0.45), belly = B > 1.3 ? 22 * (B - 0.5) : 15 * B;
  const T = (pts: [number, number][]) => pts.flatMap(([u, f]) => at(u, f));
  if (look.body === 'coat') poly(T([[4, -hipW - 3], [4, hipW + 2], [-26, hipW + 6], [-30, -hipW - 12]]), shade(look.top, 0.8));
  if (look.body === 'kurta') poly(T([[6, -hipW - 1], [6, hipW + 1], [-28, hipW + 5], [-28, -hipW - 6]]), shade(look.top, 0.9));
  poly(T([[-3, -hipW], [-3, hipW], [20, belly], [TORSO - 6, shW], [TORSO + 2, 7], [TORSO + 2, -7], [TORSO - 6, -shW], [20, -belly * 0.82]]), look.top);
  if (flat === undefined) {
    // тень на спине — «комиксовая» плоская заливка
    poly(T([[-3, -hipW], [-3, -hipW * 0.25], [22, -belly * 0.2], [TORSO - 4, -shW * 0.3], [TORSO + 1, -7], [TORSO - 6, -shW], [20, -belly * 0.82]]), shade(look.top, 0.62), false);
    torsoDetail();
    if (look.glow) {
      g.lineStyle(2.5 * S, look.glow, 0.95);
      const a = at(2, -hipW - 1), b = at(20, -belly * 0.82 - 1), c = at(TORSO - 6, -shW - 1);
      g.beginPath(); g.moveTo(X(a[0], a[1]), Y(a[0], a[1])); g.lineTo(X(b[0], b[1]), Y(b[0], b[1])); g.lineTo(X(c[0], c[1]), Y(c[0], c[1])); g.strokePath();
    }
  }
  if (look.body === 'tutu') {
    const wob = Math.sin(o.time * 12) * 3;
    for (let i = 0; i < 3; i++) {
      const w = (34 - i * 5) * B * 0.86;
      poly(T([[6 + i * 4, -w], [13 + i * 3, 0], [6 + i * 4, w], [-3 + i * 3 + wob, w * 0.72], [-9 + i * 3, w * 0.3], [-3 + i * 3 - wob, 0], [-9 + i * 3, -w * 0.3], [-3 + i * 3 + wob, -w * 0.72]]), shade(accent, 0.75 + i * 0.16), i === 0);
    }
  }

  drawHead();
  const [fx, fy, fa] = [...frontHand()] as [number, number, number];
  drawWeapon(look.weapon, [fx, fy, fa]);
  arm(p.afs, p.afe, 5 * B, 1);

  function frontHand(): [number, number, number] {
    const [ax, ay] = at(TORSO - 5, 5 * B);
    const [ex, ey] = seg(ax, ay, p.afs, ARM);
    const [wx, wy] = seg(ex, ey, p.afs + p.afe, ARM);
    return [wx, wy, p.afs + p.afe];
  }

  function torsoDetail() {
    const tp = (pts: [number, number][], c: number) => poly(T(pts), c, false);
    const tl = (u0: number, f0: number, u1: number, f1: number, w: number, c: number) => { const a = at(u0, f0), b = at(u1, f1); line(a[0], a[1], b[0], b[1], w, c); };
    switch (look.body) {
      case 'suit':
        tp([[TORSO + 1, 1], [TORSO + 1, 11], [TORSO - 8, shW * 0.72], [16, 8 * B]], 0xf4f1ea);
        tl(TORSO - 1, 7, 22, 8 * B, 5, look.accent ?? 0x15151d);
        break;
      case 'track':
        tl(TORSO, 6, 0, 6 * B, 2.5, accent); tl(TORSO - 12, -shW * 0.7, 4, -hipW * 0.6, 3, accent); tl(TORSO - 10, -shW * 0.35, 4, -hipW * 0.2, 3, accent);
        break;
      case 'guard':
        tl(27, -belly * 0.8, 27, belly, 7, accent); tl(TORSO, 7, 0, 7 * B, 2, C.ink); tp([[42, 6], [42, 14], [35, 14], [35, 6]], C.gold);
        break;
      case 'tutu':
        tl(TORSO, -9, 14, 14 * B, 6, accent); tl(TORSO, 11, 14, -10 * B, 6, accent);
        break;
      case 'apron':
        tp([[38, 0], [38, shW * 0.9], [16, belly], [-4, hipW], [-16, hipW + 2], [-16, -2]], 0xf3efe6);
        tp([[14, 6], [16, 14], [6, 13], [4, 7]], 0xb03028);
        break;
      case 'waiter':
        tp([[TORSO + 1, 0], [TORSO + 1, 10], [TORSO - 7, shW * 0.8], [22, 7]], 0xf4f1ea);
        tp([[TORSO, 4], [TORSO - 7, 12], [TORSO, 14], [TORSO - 7, 4]], look.accent ?? 0x991b1b);
        break;
      case 'kurta':
        tl(TORSO, -8, -20, 11 * B, 8, accent); tl(8, -hipW, 8, hipW, 6, shade(accent, 0.8));
        break;
      case 'vest':
        tp([[TORSO, 2], [TORSO, 11], [TORSO - 8, shW * 0.8], [0, 10 * B], [0, 3]], shade(accent, 0.9)); tl(4, -hipW, 4, hipW, 5, shade(look.top, 0.4));
        break;
      case 'tee':
        tp([[34, 4], [40, 9], [34, 14], [38, 9], [26, 9]], accent); tl(24, 0, 24, 13 * B, 3, accent);
        break;
      case 'coat':
        tp([[TORSO + 1, 2], [TORSO + 1, 11], [TORSO - 8, shW * 0.75], [0, 12 * B], [0, 4]], 0xe9e6e0); tl(6, 0, 6, hipW, 5, accent);
        break;
      case 'jersey':
        tl(18, 6, 38, 6, 4, accent); poly(T([[19, 11], [38, 11], [38, 17], [19, 17]]), accent, false); tl(24, 14, 33, 14, 3, look.top);
        break;
      default: break;
    }
    if (look.blood) for (const [u, f, r] of [[30, 12, 3.5], [22, 5, 2.5], [38, -4, 3], [12, 10, 4], [16, -8, 2.5], [42, 10, 2]]) { const a = at(u, f); circle(a[0], a[1], r, 0xb3122a); }
  }

  function drawHead() {
    const a = (p.lean * 0.5 + p.head) * R;
    const cx = sx + Math.sin(a) * (HEAD + 7) + 2, cy = sy - Math.cos(a) * (HEAD + 7) + 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const h = (x: number, y: number): [number, number] => [cx + x * ca - y * sa, cy + x * sa + y * ca];
    const hp = (pts: number[], c: number, out = false) => { const v: number[] = []; for (let i = 0; i < pts.length; i += 2) v.push(...h(pts[i], pts[i + 1])); poly(v, c, out); };
    const hl = (x0: number, y0: number, x1: number, y1: number, w: number, c: number) => line(...h(x0, y0), ...h(x1, y1), w, c);
    const hc = (x: number, y: number, r: number, c: number) => { const q = h(x, y); circle(q[0], q[1], r, c); };
    line(sx, sy + 4, cx, cy, 13, shade(look.skin, 0.75));
    hc(0, 0, HEAD + 3, C.ink); hc(4, 7, HEAD - 3, C.ink);
    hc(0, 0, HEAD, look.skin); hc(4, 6, HEAD - 6, look.skin);
    if (flat !== undefined) { hat(); return; }
    hc(-6, 3, HEAD - 8, shade(look.skin, 0.84));
    if (look.beard) { hp([-3, 8, 5, 7, 17, 9, 14, 19, 5, 21, -3, 16], look.hair); hl(8, 12, 15, 11, 2, 0x8a3a3a); }
    else hl(8, 12, 15, 10, 2.4, 0x5a2020);
    hc(1 - 6, 2, 4, shade(look.skin, 0.72)); // ухо
    hc(8, 0, 3.4, C.white); hc(15, 0, 3, C.white); hc(9.4, 0.4, 1.7, C.ink); hc(16, 0.4, 1.6, C.ink);
    hl(3, -7, 11, -3.5, 3, look.head === 'bald' ? C.ink : shade(look.hair, 0.7)); hl(13, -3.5, 18, -6, 3, look.head === 'bald' ? C.ink : shade(look.hair, 0.7));
    if (look.glasses) {
      const gl = look.body === 'suit' && look.head === 'bald' ? 0x101018 : -1;
      if (gl >= 0) { hp([2, -5, 12, -5, 11, 4, 3, 4], gl); hp([13, -5, 19, -5, 18, 4, 13, 4], gl); }
      const fr = 0x101018;
      hl(2, -5, 12, -5, 2.5, fr); hl(2, 5, 11, 5, 2.5, fr); hl(2, -5, 2, 5, 2.5, fr); hl(12, -5, 12, 5, 2.5, fr); hl(12, -1, 19, -1, 2, fr); hl(19, -5, 19, 5, 2, fr); hl(12, 5, 19, 5, 2, fr); hl(12, -5, 19, -5, 2, fr); hl(-8, -2, 2, -3, 2.5, fr);
      hl(4, -3, 7, 3, 1.5, C.cyan);
    }
    hat();

    function hat() {
      const H = look.hair;
      const cap = (c: number) => hp([-20, 0, -19, -10, -12, -19, 0, -22, 12, -19, 18, -9, 19, -5, -6, -7, -10, 2, -16, 8], c, true);
      switch (look.head) {
        case 'hair': cap(H); hp([6, -20, 18, -15, 20, -7, 10, -9], H); hl(-10, -14, 8, -18, 2, shade(H, 2.4)); break;
        case 'messy': cap(H); for (const [x, y] of [[-14, -20], [-4, -27], [7, -25], [16, -18]]) hp([x - 6, y + 8, x, y, x + 6, y + 8], H); break;
        case 'mohawk': for (let i = 0; i < 5; i++) hp([-16 + i * 6, -16 - i, -13 + i * 7, -36 + Math.abs(i - 2) * 3, -6 + i * 6, -17], H, true); break;
        case 'bald': hl(-6, -14, 4, -17, 3, shade(look.skin, 1.2)); break;
        case 'cap': cap(look.accent !== undefined && look.body !== 'track' ? shade(accent, 0.8) : shade(look.top, 1.25)); hp([8, -12, 32, -8, 32, -4, 8, -6], C.ink, true); break;
        case 'beanie': cap(shade(accent, 0.75)); hl(-19, -5, 19, -7, 6, shade(accent, 0.55)); break;
        case 'chef': hp([-17, -8, 18, -10, 19, -20, 25, -32, 14, -42, 0, -44, -15, -40, -23, -30, -17, -19], 0xffffff, true); hl(-16, -12, 18, -14, 3, 0xc9c9d6); break;
        case 'turban': hp([-22, -3, -21, -17, -10, -29, 4, -31, 18, -23, 21, -7, 8, -11], accent, true); hl(-18, -8, 14, -26, 3, shade(accent, 0.65)); hl(-10, -5, 19, -17, 3, shade(accent, 0.65)); hc(13, -16, 3.5, C.cyan); break;
        case 'fedora': hp([-28, -7, 30, -11, 30, -7, -28, -2], C.ink, true); hp([-16, -8, -13, -27, 0, -24, 12, -29, 17, -10], shade(look.top, 1.5), true); hl(-15, -10, 17, -13, 5, accent); break;
        case 'furhat': hp([-24, 2, -25, -13, -12, -29, 8, -31, 23, -17, 22, -5, -4, -5, -12, 9], 0x5a3a20, true); hl(-22, -8, 21, -11, 6, 0x8a6238); break;
        case 'helmet': cap(look.top); hl(-20, -4, 24, -7, 5, shade(look.top, 0.7)); hc(8, -17, 4, C.white); break;
      }
    }
  }

  function drawWeapon(shape: WeaponShape, [x, y, a]: [number, number, number]) {
    if (shape === 'none') return;
    const d = a + p.wep;
    const w = (l0: number, l1: number, side0 = 0, side1 = side0): [number, number, number, number] => {
      const dx = Math.sin(d * R), dy = Math.cos(d * R);
      return [x + dx * l0 + dy * side0, y + dy * l0 - dx * side0, x + dx * l1 + dy * side1, y + dy * l1 - dx * side1];
    };
    const bar = (l0: number, l1: number, th: number, c: number, side = 0) => { line(...w(l0 - 2, l1 + 2, side), th + 6, C.ink); line(...w(l0, l1, side), th, c); };
    const blade = (pts: [number, number][], c: number) => { const v: number[] = []; for (const [l, sd] of pts) { const q = w(l, l, sd); v.push(q[0], q[1]); } poly(v, c); };
    const cord = (len: number, c: number, th = 4) => {
      let px = x, py = y;
      const wave = p.wep < 20 ? 0.25 : 1;
      for (let i = 1; i <= 8; i++) {
        const dd = (d + Math.sin(o.time * 10 + i * 0.9) * 24 * wave + (wave === 1 ? -i * 9 : 0)) * R;
        const qx = px + Math.sin(dd) * (len / 8), qy = Math.min(-2, py + Math.cos(dd) * (len / 8));
        line(px, py, qx, qy, th + 4, C.ink); line(px, py, qx, qy, th, c); px = qx; py = qy;
      }
      return [px, py];
    };
    switch (shape) {
      case 'batons': bar(-8, 14, 7, 0x2a2a34); bar(14, 34, 5, 0x9aa4b8); bar(34, 50, 3.5, 0xdfe8f5); break;
      case 'bat': bar(-8, 14, 6, 0x3a2a20); bar(14, 34, 9, 0xb9752f); bar(34, 62, 13, 0xd98f3e); line(...w(38, 58, 3), 3, 0xf6c47e); break;
      case 'machete': bar(-8, 8, 7, 0x3a2418); blade([[8, -5], [58, -7], [70, 2], [58, 8], [8, 5]], 0xc9d3e0); line(...w(12, 60, 5), 2.5, C.white); break;
      case 'cable': { bar(-10, 34, 6, 0x4a5568); const e = cord(76, C.blue, 4); circle(e[0], e[1], 6, 0xdfe8f5); break; }
      case 'lan': { const e = cord(74, C.blue, 4); circle(e[0], e[1], 6, C.cyan); break; }
      case 'whip': bar(-6, 14, 7, 0x4a2a14); cord(84, 0xc5803a, 4); break;
      case 'belt': { const e = cord(64, 0x5a3018, 7); circle(e[0], e[1], 7, C.gold); break; }
      case 'tray': line(...w(8, 8, -24, 24), 9, C.ink); line(...w(8, 8, -22, 22), 5, 0xc8d2e0); break;
      case 'cleaver': bar(-8, 8, 7, 0x3a2418); blade([[8, -5], [40, -5], [40, 18], [10, 18]], 0xc9d3e0); circle(...(w(34, 34, 12).slice(0, 2) as [number, number]), 2.5, C.ink); break;
      case 'skewer': bar(-8, 74, 3.5, 0xd8dde8); for (let i = 0; i < 4; i++) { const q = w(24 + i * 12, 24 + i * 12); circle(q[0], q[1], 8, C.ink); circle(q[0], q[1], 6, i % 2 ? 0xd2452a : 0x9a4a22); } break;
      case 'club': bar(-6, 20, 8, 0x3a2a20); bar(20, 52, 14, 0x5a4636); break;
      case 'bottle': bar(4, 26, 11, 0x2f8a4a); bar(26, 38, 5, 0x2f8a4a); break;
      case 'fan': {
        const q = w(22, 22); circle(q[0], q[1], 30, C.ink); circle(q[0], q[1], 27, 0x2a3a40);
        const s = o.time * 14; for (let i = 0; i < 4; i++) { const b = s + i * Math.PI / 2; line(q[0], q[1], q[0] + Math.cos(b) * 22, q[1] + Math.sin(b) * 22, 10, C.green); }
        circle(q[0], q[1], 7, 0xdfe8f5); break;
      }
      case 'cards': for (let i = -1; i <= 1; i++) blade([[4, i * 9 - 5], [24, i * 13 - 6], [25, i * 13 + 6], [4, i * 9 + 4]], i ? 0xffffff : 0xffd9ef); break;
      case 'spear': bar(-34, 66, 5, 0x7a5230); blade([[66, -8], [90, 0], [66, 8]], 0xdfe8f5); break;
      case 'mug': bar(2, 18, 15, 0xf2f2f2); break;
      case 'keyboard': bar(2, 54, 15, 0x2c313d); line(...w(6, 50, 3), 3, C.cyan); line(...w(6, 50, -3), 3, 0x9aa4b8); break;
      case 'cannon': bar(-22, 34, 17, 0xb07a28); bar(34, 46, 22, 0xe0a840); bar(-10, -4, 19, 0xffd97a); break;
    }
  }
}

/** Лёгкая деформация «желе» при попадании */
export const squash = (flash: number) => 1 + clamp(flash, 0, 0.12) * 0.9;

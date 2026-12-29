import type Phaser from 'phaser';
import { C, GROUND } from '../config/constants';
import type { ProjKind } from '../config/levels';
import type { LevelScene } from '../scenes/LevelScene';
import { sfx } from '../utils/sound';
import type { Dir } from './Fighter';

type G = Phaser.GameObjects.Graphics;

export interface ProjOpts { vx: number; vy?: number; g?: number; dmg: number; r?: number; life?: number; color?: number }

/** Готовые картинки снарядов: ключ, масштаб, вращается ли */
const ART: Partial<Record<ProjKind, [string, number, boolean]>> = { elephant: ['img_elephants', 1.1, false], tornado: ['img_tornado', 0.8, false], router: ['img_router', 0.8, true] };

const PAINTS = [C.pink, C.cyan, C.gold, C.orange, C.violet];

/** Летящий предмет. Мелкие можно сбить ударом. */
export class Projectile {
  alive = true;
  vx: number; vy: number;
  readonly r: number;
  readonly dmg: number;
  private g: number;
  private life: number;
  private t = Math.random() * 3;
  private color: number;
  private hitCd = 0;
  private img?: Phaser.GameObjects.Image;

  constructor(private lv: LevelScene, readonly kind: ProjKind, public x: number, public y: number, o: ProjOpts) {
    this.vx = o.vx; this.vy = o.vy ?? 0; this.g = o.g ?? 0; this.dmg = o.dmg; this.r = o.r ?? 14; this.life = o.life ?? 3.5;
    this.color = o.color ?? PAINTS[Math.floor(Math.random() * PAINTS.length)];
    const art = ART[kind];
    if (art && lv.textures.exists(art[0])) this.img = lv.add.image(x, y, art[0]).setScale(art[1]).setDepth(35).setOrigin(0.5, art[2] ? 0.5 : 1);
  }

  get breakable() { return !['elephant', 'tornado', 'hypno'].includes(this.kind); }

  update(dt: number) {
    const lv = this.lv;
    this.t += dt; this.life -= dt; this.hitCd -= dt;
    this.vy += this.g * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.kind === 'tornado') { this.vx += Math.sign(lv.player.x - this.x) * 260 * dt; if (Math.random() < 0.12) lv.fx.bolt(this.x - 30, this.y - 40, this.x + 30, this.y + 60, C.cyan, 0.1, 3); }
    if (this.life <= 0 || this.x < lv.minX - 400 || this.x > lv.maxX + 400) { this.alive = false; return; }
    if (this.y >= GROUND - this.r * 0.4 && this.g > 0) {
      if (this.kind === 'ball') { this.y = GROUND - this.r * 0.4; this.vy = -Math.abs(this.vy) * 0.8; sfx.jump(); }
      else { this.land(); return; }
    }
    if (this.kind === 'ball' && ((this.x < lv.minX + 20 && this.vx < 0) || (this.x > lv.maxX - 20 && this.vx > 0))) this.vx *= -1;
    const p = lv.player;
    if (this.hitCd <= 0 && Math.abs(p.x - this.x) < p.hw + this.r * 0.8 && this.y > p.y - p.h - this.r * 0.4 && this.y - this.r * 0.8 < p.y) {
      const dir = (Math.sign(this.vx) || 1) as Dir;
      const big = this.kind === 'elephant' || this.kind === 'tornado';
      const hit = p.takeHit({ dmg: this.dmg, dir, kb: big ? 520 : 240, lift: big ? -430 : undefined, heavy: big });
      this.hitCd = 0.4;
      if (hit) {
        if (this.kind === 'hypno') p.invertT = Math.max(p.invertT, 1.6);
        if (this.kind === 'powder') p.slowT = 1.6;
      }
      if (hit && !big) this.pop();
    }
  }

  dispose() { this.img?.destroy(); }

  pop() { this.alive = false; this.lv.fx.hit(this.x, this.y, 0, this.color, false, false); }

  private land() {
    this.alive = false;
    const fx = this.lv.fx;
    if (this.kind === 'coal') { this.lv.hazard('fire', this.x, 90, 2.2, 4); sfx.fire(); }
    else if (this.kind === 'whiskey' || this.kind === 'bottle') { this.lv.hazard('puddle', this.x, 130, 4.5, 0); sfx.clang(); fx.hit(this.x, GROUND - 8, 0, C.green, false, false); }
    else if (this.kind === 'powder') { this.lv.hazard('powder', this.x, 140, 1.8, 3); fx.dust(this.x, GROUND - 30, this.color, 14); }
    else fx.hit(this.x, GROUND - 8, 0, this.color, false, false);
  }

  draw(g: G) {
    const { x, y, r, t } = this;
    const spin = t * 14, dir = Math.sign(this.vx) || 1;
    if (this.img) {
      const [, k, turns] = ART[this.kind]!;
      if (turns) this.img.setPosition(x, y).setRotation(spin * 0.6);
      else if (this.kind === 'tornado') this.img.setPosition(x + Math.sin(t * 16) * 6, GROUND + 4).setScale((Math.floor(t * 12) % 2 ? 1 : -1) * k, k);
      else this.img.setPosition(x, GROUND + 6 - Math.abs(Math.sin(t * 9)) * 10).setScale(dir * k, k);
      return;
    }
    const rect = (w: number, h: number, a: number, c: number) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const pts = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([px, py]) => ({ x: x + px * ca - py * sa, y: y + px * sa + py * ca })) as Phaser.Math.Vector2[];
      g.lineStyle(5, C.ink); g.strokePoints(pts, true, true); g.fillStyle(c); g.fillPoints(pts, true);
    };
    switch (this.kind) {
      case 'coal': g.fillStyle(C.orange, 0.35); g.fillCircle(x, y, r * 1.9); g.fillStyle(C.ink); g.fillCircle(x, y, r); g.fillStyle(0xff4a12); g.fillCircle(x, y, r * 0.75); g.fillStyle(0xffe08a); g.fillCircle(x - 3, y - 3, r * 0.3); break;
      case 'powder': for (let i = 0; i < 4; i++) { g.fillStyle(this.color, 0.4); g.fillCircle(x + Math.cos(t * 6 + i * 1.6) * 9, y + Math.sin(t * 6 + i * 1.6) * 9, r); } break;
      case 'whiskey': rect(6, 13, spin, 0xc8761c); break;
      case 'bottle': rect(6, 15, spin, 0x2f8a4a); break;
      case 'card': rect(9, 13, spin, C.white); g.fillStyle(C.pink); g.fillCircle(x, y, 4); break;
      case 'coin': g.fillStyle(C.ink); g.fillEllipse(x, y, 25, 25); g.fillStyle(C.gold); g.fillEllipse(x, y, 5 + 14 * Math.abs(Math.cos(spin)), 19); break;
      case 'keyboard': case 'router': rect(24, 9, spin * 0.7, 0x2c313d); g.fillStyle(C.cyan); g.fillCircle(x, y, 4); break;
      case 'hypno': for (let i = 0; i < 4; i++) { g.lineStyle(4, i % 2 ? C.pink : C.violet, 0.95); g.beginPath(); g.arc(x, y, r * (0.35 + i * 0.24), t * 9 + i, t * 9 + i + 4.4); g.strokePath(); } break;
      case 'paint': g.fillStyle(this.color, 0.4); for (let i = 1; i < 6; i++) g.fillCircle(x - dir * i * 15, y + Math.sin(t * 20 + i) * 4, r * (1 - i * 0.14)); g.fillStyle(C.ink); g.fillCircle(x, y, r + 3); g.fillStyle(this.color); g.fillCircle(x, y, r); g.fillStyle(C.white, 0.7); g.fillCircle(x + 4, y - 5, r * 0.28); break;
      case 'ball': g.fillStyle(C.orange, 0.3); for (let i = 1; i < 5; i++) g.fillCircle(x - dir * i * 12, y - (this.vy * i) / 90, r * (1 - i * 0.16)); g.fillStyle(C.ink); g.fillCircle(x, y, r + 3); g.fillStyle(C.white); g.fillCircle(x, y, r); g.fillStyle(C.ink); g.fillCircle(x, y, r * 0.32); for (let i = 0; i < 5; i++) g.fillCircle(x + Math.cos(spin * 0.5 + i * 1.26) * r * 0.78, y + Math.sin(spin * 0.5 + i * 1.26) * r * 0.78, r * 0.2); break;
      case 'tornado': case 'wave':
        for (let i = 0; i < 7; i++) { const w = 26 + i * 15; g.lineStyle(6, i % 2 ? C.cyan : C.blue, 0.85); g.strokeEllipse(x + Math.sin(t * 16 + i) * 9, GROUND - 6 - i * 21, w, 14); }
        break;
      case 'elephant': {
        const b = Math.sin(t * 13) * 6, c = this.color, by = GROUND - 92 + b;
        for (const [k, col] of [[8, C.ink], [0, c]] as [number, number][]) {
          g.fillStyle(col);
          g.fillEllipse(x, by, 168 + k, 112 + k); g.fillEllipse(x + dir * 88, by - 24, 84 + k, 78 + k);
          for (let i = 0; i < 4; i++) g.fillRoundedRect(x - 64 + i * 36 + Math.sin(t * 13 + i * 2) * 13 - k / 2, by + 28, 26 + k, 66 - b + k / 2, 8);
          g.lineStyle(17 + k, col); g.beginPath(); g.moveTo(x + dir * 118, by - 18); g.lineTo(x + dir * 140, by + 18); g.lineTo(x + dir * (150 + b), by + 46); g.strokePath();
        }
        g.fillStyle(0x000000, 0.25); g.fillEllipse(x + dir * 62, by - 24, 48, 66); g.fillStyle(C.white); g.fillCircle(x + dir * 100, by - 36, 6); g.fillTriangle(x + dir * 104, by + 2, x + dir * 118, by + 4, x + dir * 134, by + 24);
        break;
      }
    }
  }
}

export type HazardKind = 'fire' | 'puddle' | 'powder' | 'shock';

/** Опасная зона на полу. delay — время предупреждения */
export class Hazard {
  alive = true;
  private t = 0;
  private tick = 0;
  constructor(private lv: LevelScene, readonly kind: HazardKind, readonly x: number, readonly w: number, private life: number, private dmg: number, private delay = 0) {}

  update(dt: number) {
    this.t += dt; this.tick -= dt;
    if (this.t < this.delay) return;
    if (this.kind === 'shock' && this.tick < -90) return;
    if (this.t > this.delay + this.life) { this.alive = false; return; }
    const p = this.lv.player;
    if (Math.abs(p.x - this.x) > this.w / 2 + 6 || p.y < GROUND - (this.kind === 'shock' ? 120 : 24)) return;
    if (this.kind === 'puddle') { p.slowT = Math.max(p.slowT, 0.15); return; }
    if (this.tick > 0) return;
    this.tick = 0.5;
    if (this.kind === 'shock') p.takeHit({ dmg: this.dmg, dir: p.x > this.x ? 1 : -1, kb: 200, lift: -380 });
    else if (!p.invulnerable) p.damage(this.dmg);
    if (this.kind === 'powder') p.slowT = 0.6;
  }

  draw(g: G) {
    const { x, w, t } = this;
    if (t < this.delay) { const k = t / this.delay; g.fillStyle(C.red, 0.16 + 0.2 * Math.abs(Math.sin(t * 16))); g.fillRect(x - w / 2, GROUND - 4, w, 12); g.lineStyle(3, C.red, 0.9); g.strokeRect(x - w / 2, GROUND - 4, w * k, 12); return; }
    const fade = Math.min(1, (this.delay + this.life - t) * 3);
    switch (this.kind) {
      case 'fire': for (let i = 0; i < 7; i++) { const fx = x - w / 2 + (i + 0.5) * (w / 7), h = (24 + 15 * Math.sin(t * 15 + i * 2)) * fade; g.fillStyle(C.orange, 0.85); g.fillTriangle(fx - 10, GROUND + 4, fx + 10, GROUND + 4, fx + Math.sin(t * 9 + i) * 6, GROUND - h); g.fillStyle(C.gold); g.fillTriangle(fx - 5, GROUND + 4, fx + 5, GROUND + 4, fx, GROUND - h * 0.5); } break;
      case 'puddle': g.fillStyle(0xc8861c, 0.55 * fade); g.fillEllipse(x, GROUND + 6, w, 20); g.fillStyle(C.white, 0.3 * fade); g.fillEllipse(x - w * 0.15, GROUND + 3, w * 0.3, 5); break;
      case 'powder': for (let i = 0; i < 8; i++) { g.fillStyle(PAINTS[i % 5], 0.22 * fade); g.fillCircle(x + Math.sin(i * 2.4 + t) * w * 0.42, GROUND - 24 - (i % 3) * 20, 32); } break;
      case 'shock': for (let k = 0; k < 3; k++) { let px = x - w / 2 + Math.random() * w, py = GROUND; g.lineStyle(k ? 3 : 7, k ? C.white : C.cyan, fade); for (let i = 1; i < 6; i++) { const nx = px + (Math.random() - 0.5) * 40, ny = GROUND - i * 26; g.lineBetween(px, py, nx, ny); px = nx; py = ny; } } break;
    }
  }
}

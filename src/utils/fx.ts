import Phaser from 'phaser';
import { C, css, FONT, rnd } from '../config/constants';

interface Shape { t: number; life: number; draw: (g: Phaser.GameObjects.Graphics, k: number) => void }

/** Вся «сочность»: дуги ударов, волны, молнии, частицы, цифры урона */
export class Fx {
  private g: Phaser.GameObjects.Graphics;
  private add: Phaser.GameObjects.Graphics;
  private shapes: (Shape & { glow: boolean })[] = [];
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private blood: Phaser.GameObjects.Particles.ParticleEmitter;
  private bills: Phaser.GameObjects.Particles.ParticleEmitter;
  private puffs: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(60);
    this.add = scene.add.graphics().setDepth(61).setBlendMode(Phaser.BlendModes.ADD);
    const base = { emitting: false } as const;
    this.sparks = scene.add.particles(0, 0, 'shard', { ...base, lifespan: { min: 160, max: 380 }, speed: { min: 200, max: 760 }, scaleX: { start: 1.5, end: 0.2 }, scaleY: { start: 1, end: 0 }, rotate: { onEmit: (p) => (p ? Phaser.Math.RadToDeg(Math.atan2(p.velocityY, p.velocityX)) : 0) }, blendMode: 'ADD' }).setDepth(62);
    this.blood = scene.add.particles(0, 0, 'dot', { ...base, lifespan: { min: 300, max: 620 }, speed: { min: 80, max: 430 }, gravityY: 1300, scale: { start: 0.75, end: 0.1 }, tint: [0xc4102c, 0x8a0a22, 0xff2a4a] }).setDepth(58);
    this.bills = scene.add.particles(0, 0, 'bill', { ...base, lifespan: 1300, speed: { min: 140, max: 480 }, angle: { min: 210, max: 330 }, gravityY: 520, rotate: { min: 0, max: 360 }, scaleX: { start: 1, end: 0.3 }, alpha: { start: 1, end: 0 } }).setDepth(59);
    this.puffs = scene.add.particles(0, 0, 'glow', { ...base, lifespan: { min: 260, max: 560 }, speed: { min: 20, max: 130 }, scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.45, end: 0 } }).setDepth(20);
  }

  shape(life: number, draw: Shape['draw'], glow = true) { this.shapes.push({ t: 0, life, draw, glow }); }

  update(dt: number) {
    this.g.clear(); this.add.clear();
    this.shapes = this.shapes.filter((s) => {
      s.t += dt;
      if (s.t >= s.life) return false;
      s.draw(s.glow ? this.add : this.g, s.t / s.life);
      return true;
    });
  }

  hit(x: number, y: number, dir: number, color: number, big = false, gore = true) {
    this.sparks.setParticleTint(color);
    this.sparks.emitParticleAt(x, y, big ? 16 : 8);
    if (gore) this.blood.emitParticleAt(x, y, big ? 12 : 5);
    this.shape(big ? 0.16 : 0.1, (g, k) => {
      const r = (big ? 74 : 44) * (0.5 + k * 0.6);
      g.fillStyle(C.white, 1 - k);
      const pts = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + dir; const q = i % 2 ? r * 0.28 : r; return new Phaser.Math.Vector2(x + Math.cos(a) * q, y + Math.sin(a) * q); });
      g.fillPoints(pts, true);
    });
  }

  /** Серп удара: a0→a1 в градусах, 0 — вперёд */
  slash(x: number, y: number, dir: number, r: number, a0: number, a1: number, color: number, w = 26) {
    this.shape(0.16, (g, k) => {
      const end = Phaser.Math.Linear(a0, a1, Math.min(1, k * 2.4));
      const start = Phaser.Math.Linear(a0, a1, Math.max(0, k * 1.6 - 0.6));
      for (const [mul, c, al] of [[1, color, 0.85], [0.42, C.white, 1]]) {
        const out: Phaser.Math.Vector2[] = [], inn: Phaser.Math.Vector2[] = [];
        for (let i = 0; i <= 12; i++) {
          const q = i / 12, a = Phaser.Math.DegToRad(Phaser.Math.Linear(start, end, q)), th = Math.sin(q * Math.PI) * w * mul * (1 - k * 0.6);
          out.push(new Phaser.Math.Vector2(x + Math.cos(a) * r * dir, y + Math.sin(a) * r * 0.8));
          inn.push(new Phaser.Math.Vector2(x + Math.cos(a) * (r - th) * dir, y + Math.sin(a) * (r - th) * 0.8));
        }
        g.fillStyle(c, al * (1 - k)); g.fillPoints([...out, ...inn.reverse()], true);
      }
    });
  }

  ring(x: number, y: number, r0: number, r1: number, color: number, life = 0.4, w = 14, flat = 1) {
    this.shape(life, (g, k) => {
      const r = Phaser.Math.Linear(r0, r1, 1 - (1 - k) * (1 - k));
      g.lineStyle(w * (1 - k) + 1, color, 1 - k); g.strokeEllipse(x, y, r * 2, r * 2 * flat, 40);
      g.lineStyle(w * 0.35 * (1 - k) + 1, C.white, 1 - k); g.strokeEllipse(x, y, r * 2, r * 2 * flat, 40);
    });
  }

  bolt(x0: number, y0: number, x1: number, y1: number, color: number, life = 0.18, w = 7) {
    const n = 9;
    this.shape(life, (g, k) => {
      const pts = Array.from({ length: n + 1 }, (_, i) => new Phaser.Math.Vector2(Phaser.Math.Linear(x0, x1, i / n), Phaser.Math.Linear(y0, y1, i / n) + (i && i < n ? rnd(-13, 13) : 0)));
      g.lineStyle(w * (1 - k) + 2, color, 0.9); g.strokePoints(pts); g.lineStyle(2, C.white, 1); g.strokePoints(pts);
    });
  }

  /** Волна хлыста от руки к точке */
  lash(x0: number, y0: number, x1: number, y1: number, color: number) {
    this.shape(0.2, (g, k) => {
      const pts = Array.from({ length: 15 }, (_, i) => { const q = i / 14; return new Phaser.Math.Vector2(Phaser.Math.Linear(x0, x1, q), Phaser.Math.Linear(y0, y1, q) - Math.sin(q * Math.PI * 1.5 + k * 5) * 26 * (1 - q * 0.6)); });
      g.lineStyle(11 * (1 - k) + 2, color, 1 - k); g.strokePoints(pts); g.lineStyle(3, C.white, 1 - k); g.strokePoints(pts);
    });
  }

  /** Розово-бирюзовая волна ульты: дуга летит по направлению удара */
  wave(x: number, y: number, dir: number, dist: number) {
    this.shape(0.42, (g, k) => {
      for (const [lag, color, w] of [[0, C.pink, 20], [0.12, C.cyan, 13], [0.22, C.white, 5]]) {
        const q = Math.max(0, k - lag), r = 40 + q * 120, cx = x + dir * q * dist;
        const pts = Array.from({ length: 17 }, (_, i) => { const a = Phaser.Math.DegToRad(-75 + (i * 150) / 16); return new Phaser.Math.Vector2(cx + Math.cos(a) * r * 0.55 * dir, y + Math.sin(a) * r); });
        g.lineStyle(w * (1 - k) + 1, color, 1 - k); g.strokePoints(pts);
      }
    });
  }

  money(x: number, y: number, n: number) { this.bills.emitParticleAt(x, y, n); }
  dust(x: number, y: number, color = 0xb8b0d0, n = 4) { this.puffs.setParticleTint(color); this.puffs.emitParticleAt(x, y, n); }

  text(x: number, y: number, s: string, color: number = C.white, size = 24, life = 650) {
    const t = this.scene.add.text(x + rnd(-10, 10), y, s, { fontFamily: FONT, fontSize: `${size}px`, color: css(color), stroke: '#0b0a14', strokeThickness: 7 }).setOrigin(0.5).setDepth(70);
    this.scene.tweens.add({ targets: t, y: y - 54, scale: { from: 1.35, to: 1 }, alpha: { from: 1, to: 0, ease: 'Expo.easeIn' }, duration: life, onComplete: () => t.destroy() });
  }
}

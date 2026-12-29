import Phaser from 'phaser';
import { buildBackground, neonText } from '../art/backgrounds';
import { C, GROUND, H, pick, rnd, W } from '../config/constants';
import { getLevel, type EnemyDef, type LevelDef, type ProjKind } from '../config/levels';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { Fighter, type Dir, type Hit } from '../entities/Fighter';
import { Player } from '../entities/Player';
import { Hazard, Projectile, type HazardKind, type ProjOpts } from '../entities/Projectile';
import { audioUrls, queueBackground, queueSheets, registerSheets } from '../utils/assets';
import { controls, touch } from '../utils/controls';
import { Fx } from '../utils/fx';
import { sfx } from '../utils/sound';
import { floorCleared, run } from '../utils/state';
import { label } from '../ui/widgets';
import type { UIScene } from './UIScene';

export interface Platform { x: number; y: number; w: number }
interface Pickup { x: number; y: number; t: number }

/** Этаж: коридор с волнами → арена босса → дверь на лестницу */
export class LevelScene extends Phaser.Scene {
  level!: LevelDef;
  player!: Player;
  enemies: Enemy[] = [];
  boss: Boss | null = null;
  platforms: Platform[] = [];
  fx!: Fx;
  ui: UIScene | null = null;
  minX = 0;
  maxX = W;
  /** горизонтальное ускорение, которое создаёт вентилятор Спайсера */
  wind = 0;
  readonly groundY = GROUND;
  /** заморозка на диалог, паузу и финальные экраны */
  frozen = true;
  stats = { time: 0, kills: 0, damage: 0, perfects: 0, deaths: 0 };

  private len = W;
  private zone = 0;
  private fighting = false;
  private queue: EnemyDef[] = [];
  private spawnT = 0;
  private side = 1;
  private phase: 'corridor' | 'boss' | 'cleared' | 'dead' | 'won' = 'corridor';
  private projs: Projectile[] = [];
  private hazards: Hazard[] = [];
  private pickups: Pickup[] = [];
  private objG!: Phaser.GameObjects.Graphics;
  private lightG!: Phaser.GameObjects.Graphics;
  private stopT = 0;
  private slowT = 0;
  private flash!: Phaser.GameObjects.Rectangle;
  private exitX = 0;
  private exitT = 0;
  private clock = 0;
  private lastId = '';

  constructor() { super('Level'); }

  init(d: { floor?: number }) { this.level = getLevel(d.floor ?? 1); }

  /** Лист босса, его эмоции и фон грузятся перед этажом. Не загрузились — рисуется процедурная фигура */
  preload() {
    queueSheets(this, this.level.boss.id); queueBackground(this, this.level.floor);
    if (!this.load.list.size) return;
    const t = label(this, W / 2, H / 2, `ЭТАЖ ${this.level.floor}: ЗАГРУЗКА…`, 28, C.pink).setOrigin(0.5);
    this.load.once('complete', () => t.destroy());
  }

  /** Музыка этажа: трек из манифеста floor_N, иначе встроенный синтезатор */
  private tune(bpm: number, hard = false) {
    const url = audioUrls[`floor_${this.level.floor}`];
    const synth = () => sfx.music(this.level.key, this.level.bpm + bpm, hard);
    if (url) sfx.playTrack(url, synth); else synth();
  }

  create() {
    registerSheets(this);
    const lv = this.level, waves = lv.waves.length;
    Object.assign(this, { enemies: [], boss: null, platforms: [], ui: null, wind: 0, frozen: true, zone: 0, fighting: false, queue: [], spawnT: 0, phase: 'corridor', projs: [], hazards: [], pickups: [], stopT: 0, slowT: 0, clock: 0 });
    this.stats = { time: 0, kills: 0, damage: 0, perfects: 0, deaths: this.lastId === `f${lv.floor}` ? this.stats.deaths : 0 };
    this.lastId = `f${lv.floor}`;
    this.len = waves ? (waves + 1) * W : 1600;
    this.minX = 0; this.maxX = this.len;
    buildBackground(this, lv, this.len);

    // платформы: одна в последней волне коридора, две на арене босса
    const arena = waves * W, aw = this.len - arena, py = GROUND - 152;
    if (waves) this.platforms.push({ x: (waves - 1) * W + 700, y: py, w: 270 });
    this.platforms.push({ x: arena + aw * 0.25, y: py, w: 250 }, { x: arena + aw * 0.75, y: py, w: 250 });
    const pg = this.add.graphics().setDepth(-20);
    for (const p of this.platforms) {
      const l = p.x - p.w / 2;
      pg.fillStyle(C.ink).fillRect(l - 5, p.y - 5, p.w + 10, 28); pg.fillStyle(0x3a3450).fillRect(l, p.y, p.w, 18); pg.fillStyle(lv.neon[0]).fillRect(l, p.y, p.w, 4);
      for (const q of [l + 22, p.x + p.w / 2 - 22]) { pg.lineStyle(9, C.ink).lineBetween(q, p.y + 18, q, GROUND - 48); pg.lineStyle(4, 0x4a4468).lineBetween(q, p.y + 18, q, GROUND - 48); }
      this.add.image(p.x, p.y + 30, 'glow').setScale(p.w / 110, 0.8).setTint(lv.neon[0]).setBlendMode('ADD').setAlpha(0.28).setDepth(-21);
    }
    this.exitX = this.len - 110;
    this.add.particles(0, 0, 'glow', { x: { min: 0, max: this.len }, y: { min: 90, max: GROUND }, lifespan: 3600, speedY: { min: -46, max: -12 }, speedX: { min: -22, max: 22 }, scale: { min: 0.03, max: 0.12 }, alpha: { start: 0.75, end: 0 }, tint: [...lv.neon], blendMode: 'ADD', frequency: 26, advance: 3000 }).setDepth(5);
    this.lightG = this.add.graphics().setDepth(4).setBlendMode('ADD');
    this.objG = this.add.graphics().setDepth(35);
    this.fx = new Fx(this);
    this.flash = this.add.rectangle(0, 0, W, H, C.red).setOrigin(0).setScrollFactor(0).setDepth(99).setAlpha(0);

    this.player = new Player(this, 130, GROUND, run.weapon, run.outfit);
    this.player.hp = Math.max(1, Math.round(this.player.maxHp * run.hp)); this.player.hype = run.hype;
    this.cameras.main.setBounds(0, 0, this.len, H).fadeIn(300, 11, 10, 20); this.cameras.main.scrollX = 0;

    // мышь: ЛКМ — лёгкая, ПКМ — тяжёлая. Касания обрабатывает TouchPad
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.frozen || p.wasTouch || touch.active) return; controls.press(p.rightButtonDown() ? 'heavy' : 'light'); });
    this.scene.launch('UI');
    this.events.once('shutdown', () => { this.scene.stop('UI'); this.ui = null; });
    this.tune(0);
  }

  /** Вызывает UIScene, когда готова */
  attachUI(ui: UIScene) {
    this.ui = ui; this.frozen = false;
    ui.banner(`ЭТАЖ ${this.level.floor}`, this.level.name);
    if (!this.level.waves.length) this.time.delayedCall(1300, () => this.startBoss());
  }

  update(_t: number, ms: number) {
    if (this.frozen) return;
    let dt = Math.min(ms, 34) / 1000;
    this.clock += dt;
    if (this.phase === 'corridor' || this.phase === 'boss') this.stats.time += dt;
    if (this.stopT > 0) { this.stopT -= dt; dt = 0.0001; }
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.28; }

    this.player.update(dt);
    this.boss?.update(dt);
    for (const e of [...this.enemies]) e.update(dt);
    this.enemies = this.enemies.filter((e) => { if (e.gone) e.destroy(); return !e.gone; });
    this.projs.forEach((p) => p.update(dt)); this.projs = this.projs.filter((p) => { if (!p.alive) p.dispose(); return p.alive; });
    this.hazards.forEach((h) => h.update(dt)); this.hazards = this.hazards.filter((h) => h.alive);
    this.updatePickups(dt);
    this.flow(dt);
    this.fx.update(dt);
    this.drawObjects(); this.drawLights();

    const cam = this.cameras.main;
    const want = Phaser.Math.Clamp(this.player.x - W / 2 + this.player.facing * 60, this.minX, Math.max(this.minX, this.maxX - W));
    cam.scrollX += (want - cam.scrollX) * (1 - Math.exp(-Math.min(ms, 34) / 1000 * 6));
  }

  // ---------- ход этажа ----------
  private flow(dt: number) {
    const lv = this.level;
    if (this.phase === 'corridor') {
      if (!this.fighting) {
        this.minX = Math.max(this.minX, Math.min(this.cameras.main.scrollX, this.zone * W));
        if (this.player.x > this.zone * W + (this.zone < lv.waves.length ? 430 : 330) && lv.waves.length) {
          this.minX = this.zone * W; this.maxX = this.minX + W; this.ui?.go(false);
          if (this.zone < lv.waves.length) { this.fighting = true; this.queue = lv.waves[this.zone].map((i) => lv.enemies[i]); this.spawnT = 0; }
          else this.startBoss();
        }
        return;
      }
      const alive = this.enemies.filter((e) => !e.dead).length;
      this.spawnT -= dt;
      if (this.queue.length && this.spawnT <= 0 && alive < (lv.floor >= 5 ? 5 : 4)) {
        this.side *= -1;
        this.spawn(this.queue.shift()!, this.side > 0 ? this.maxX + 60 : this.minX - 60, GROUND, 1.25 + (lv.floor - 1) * 0.07);
        this.spawnT = 0.7;
      } else if (!this.queue.length && !alive) {
        this.fighting = false; this.zone++; this.maxX = this.len; this.ui?.go(true); sfx.confirm();
      }
    } else if (this.phase === 'cleared') {
      this.exitT += dt;
      if (this.player.x > this.exitX - 70) { this.ui?.hint(touch.active ? 'E / F — на лестницу' : 'F — на лестницу'); if (controls.pressed('interact')) this.exit(); }
      else this.ui?.hint('');
    }
  }

  private startBoss() {
    if (this.phase !== 'corridor') return;
    this.phase = 'boss';
    this.minX = this.zone * W; this.maxX = this.len;
    const b = (this.boss = new Boss(this, this.level.boss, this.len - 260));
    b.update(0.016);
    this.frozen = true;
    this.player.vx = 0;
    sfx.stopMusic(); sfx.bossIn();
    this.ui!.dialog(this.level.boss, () => {
      this.frozen = false; b.active = true;
      this.ui!.banner(this.level.boss.name, this.level.boss.title);
      this.tune(14, true);
    });
  }

  private exit() {
    if (this.frozen) return;
    this.frozen = true; sfx.confirm();
    this.cameras.main.fadeOut(300, 11, 10, 20);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Stairwell', { from: this.level.floor }));
  }

  onBossDead(b: Boss) {
    this.phase = this.level.floor === 8 ? 'won' : 'cleared';
    this.stats.kills++; this.wind = 0;
    this.slowmo(1.1); this.shake(0.02, 600); sfx.finisher(); sfx.stopMusic();
    this.fx.ring(b.x, b.cy, 30, 620, this.level.boss.color, 0.9, 40); this.fx.money(b.x, b.cy, 26); this.fx.hit(b.x, b.cy, 0, C.gold, true);
    this.fx.text(b.x, b.y - 240, this.level.boss.outro, C.white, 26, 2600);
    this.projs.forEach((p) => p.pop()); this.hazards = [];
    this.enemies.forEach((e) => { if (!e.dead) e.die(1, 200); });
    floorCleared(this.level.floor, this.player.hp / this.player.maxHp, this.player.hype);
    this.time.delayedCall(1700, () => {
      sfx.win();
      if (this.phase === 'won') { this.frozen = true; this.ui?.victory(this.stats, this.player.maxCombo); }
      else { this.ui?.banner('ЭТАЖ ЗАЧИЩЕН', `Время ${this.stats.time.toFixed(0)} с, комбо x${this.player.maxCombo}`); this.ui?.go(true); this.buildExit(); this.tune(-20); }
    });
  }

  private buildExit() {
    if (!this.textures.exists('gen_exit')) { const t = this.textures.createCanvas('gen_exit', 200, 330)!, c = t.getContext(); c.fillStyle = '#0b0a14'; c.fillRect(30, 60, 140, 270); c.fillStyle = '#2f7f7b'; c.fillRect(40, 70, 120, 260); c.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 6; i++) c.fillRect(40 + i * 20, 300 - i * 34, 120 - i * 20, 34); neonText(c, 'ЛЕСТНИЦА', 100, 34, 24, '#00ffcc'); t.refresh(); }
    const im = this.add.image(this.exitX, GROUND - 44, 'gen_exit').setOrigin(0.5, 1).setDepth(-15).setAlpha(0);
    this.tweens.add({ targets: im, alpha: 1, duration: 400 });
  }

  onPlayerDead() {
    if (this.phase === 'dead') return;
    this.phase = 'dead'; this.wind = 0; this.stats.deaths++;
    this.slowmo(0.9); sfx.stopMusic(); sfx.lose();
    this.time.delayedCall(1300, () => { this.frozen = true; this.ui?.gameOver(); });
  }

  /** Мгновенный рестарт этажа */
  retry() { run.hp = 1; run.hype = Math.min(run.hype, 50); this.scene.restart({ floor: this.level.floor }); }
  quit() { this.scene.start('Menu'); }

  // ---------- мир для бойцов ----------
  spawn(def: EnemyDef, x: number, y: number, hpMul = 1) { const e = new Enemy(this, def, x, y, hpMul); this.enemies.push(e); return e; }
  shoot(kind: ProjKind, x: number, y: number, o: ProjOpts) { this.projs.push(new Projectile(this, kind, x, y, o)); }
  hazard(kind: HazardKind, x: number, w: number, life: number, dmg: number, delay = 0) { this.hazards.push(new Hazard(this, kind, x, w, life, dmg, delay)); }

  floorBelow(x: number, y: number) { let f = GROUND; for (const p of this.platforms) if (Math.abs(x - p.x) < p.w / 2 + 8 && y <= p.y + 2) f = Math.min(f, p.y); return f; }

  private foes(): (Enemy | Boss)[] { const a: (Enemy | Boss)[] = this.enemies.filter((e) => !e.dead); if (this.boss && !this.boss.dead && this.boss.active) a.push(this.boss); return a; }

  nearestFoe(x: number, r: number): Fighter | null {
    let best: Fighter | null = null, d = r;
    for (const f of this.foes()) { const q = Math.abs(f.x - x) - f.hw; if (q < d) { d = q; best = f; } }
    return best;
  }

  /** Не больше трёх-четырёх нападающих сразу, остальные кружат */
  canAttack(self: Enemy) { let n = 0; for (const e of this.enemies) if (e !== self && !e.dead && e.attacking) n++; return n < (this.level.floor >= 4 ? 4 : 3); }

  separation(self: Enemy) { let s = 0; for (const e of this.enemies) if (e !== self && !e.dead) { const d = self.x - e.x; if (Math.abs(d) < 58) s += (d >= 0 ? 1 : -1) * 0.5 * (1 - Math.abs(d) / 58) + (d === 0 ? rnd(-0.2, 0.2) : 0); } return s; }

  playerStrike(range: number, both: boolean, h: Hit) {
    const p = this.player; let n = 0;
    for (const f of this.foes()) {
      const d = (f.x - p.x) * p.facing;
      if (both ? Math.abs(d) > range + f.hw : d < -f.hw - 14 || d > range + f.hw * 0.7) continue;
      if (f.y < p.y - p.h - 30 || f.y - f.h > p.y + 20) continue;
      if (f.takeHit(both ? { ...h, dir: f.x >= p.x ? 1 : -1 } : h)) { n++; p.countHit(); }
    }
    for (const q of this.projs) if (q.breakable && (both ? Math.abs(q.x - p.x) < range : (q.x - p.x) * p.facing > -20 && (q.x - p.x) * p.facing < range + 20) && q.y > p.y - p.h - 40 && q.y < p.y + 20) { q.pop(); sfx.clang(); p.addHype(1); }
    return n;
  }

  ultPulse(x: number, r: number, dmg: number) {
    for (const f of this.foes()) if (Math.abs(f.x - x) < r + f.hw) { f.takeHit({ dmg, dir: f.x >= x ? 1 : -1, kb: 130, lift: -170, stun: 5, brk: true, heavy: true, pierce: true }); this.player.countHit(); }
    for (const q of this.projs) if (Math.abs(q.x - x) < r) q.pop();
  }

  /** Удар врага: полоса range перед ним (или в обе стороны) */
  foeStrike(f: Fighter, range: number, h: Hit, both = false): boolean {
    const p = this.player, d = (p.x - f.x) * f.facing;
    if (both ? Math.abs(d) > range + p.hw : d < -p.hw - 10 || d > range + p.hw) return false;
    if (p.y < f.y - f.h - 10 || p.y - p.h > f.y) return false;
    return p.takeHit(both ? { ...h, dir: p.x >= f.x ? 1 : -1 } : h);
  }

  imminentThreat() {
    const p = this.player;
    return this.foes().some((f) => f.threatT < 0.3 && Math.abs(f.x - p.x) < f.threatR + p.hw)
      || this.projs.some((q) => { const d = p.x - q.x; return Math.sign(d) === Math.sign(q.vx) && Math.abs(d) < Math.abs(q.vx) * 0.2 + 30 && Math.abs(q.y - p.cy) < p.h * 0.6 + q.r; });
  }

  finishTarget(): (Enemy | Boss) | null {
    const p = this.player;
    let best: Enemy | Boss | null = null, d = 150;
    for (const f of this.foes()) { if (f.dizzyT <= 0 || (f instanceof Boss && f.finished) || Math.abs(f.y - p.y) > 70) continue; const q = Math.abs(f.x - p.x) - f.hw; if (q < d) { d = q; best = f; } }
    return best;
  }

  finisher(f: Fighter, dir: Dir) {
    sfx.finisher(); this.shake(0.018, 260); this.hitstop(0.13);
    this.fx.hit(f.x, f.cy, 0, C.gold, true); this.fx.ring(f.x, f.cy, 20, 230, C.pink, 0.45, 24); this.fx.money(f.x, f.cy, 9);
    this.fx.text(f.x, f.y - 200, pick(['ДОБИТ!', 'КРЕДИТ ЗАКРЫТ!', 'СЛЕДУЮЩИЙ!', 'НОКАУТ!']), C.gold, 34, 1100);
    if (f instanceof Boss) { f.finished = true; f.takeHit({ dmg: 38 + f.maxHp * 0.045, dir, pierce: true, heavy: true }); }
    else f.takeHit({ dmg: 9999, dir, kb: 620, lift: -420, pierce: true, heavy: true });
    this.player.countHit(3);
  }

  onFoeHurt(f: Fighter, h: Hit) {
    this.stats.damage += Math.min(h.dmg, 999);
    this.fx.hit(f.x - h.dir * f.hw * 0.4, f.cy + rnd(-16, 16), rnd(0, 1), this.player.weapon.color, h.heavy, f.id !== 'clone' && f.id !== 'effigy');
    if (h.dmg < 999) this.fx.text(f.x, f.y - f.h - 12, String(Math.round(h.dmg)), h.heavy ? C.gold : C.white, h.heavy ? 30 : 22);
  }

  onDizzy(f: Fighter) { sfx.dizzy(); this.fx.text(f.x, f.y - f.h - 40, 'ОГЛУШЁН', C.cyan, 22, 900); }

  onEnemyDead(e: Enemy) {
    if (e.id === 'effigy') return;
    this.stats.kills++; this.player.addHype(5); this.fx.money(e.x, e.cy, 5);
    if (e.id !== 'clone' && Math.random() < 0.15) this.pickups.push({ x: Phaser.Math.Clamp(e.x, this.minX + 40, this.maxX - 40), y: GROUND - 60, t: 0 });
  }

  /** Предупреждающая вспышка перед атакой */
  warn(f: Fighter) { this.fx.ring(f.x, f.y - f.h - 6, 4, 34, C.red, 0.3, 9); this.fx.text(f.x, f.y - f.h - 30, '!', C.red, 34, 420); }

  hitstop(s: number) { this.stopT = Math.max(this.stopT, s); }
  slowmo(s: number) { this.slowT = Math.max(this.slowT, s); }
  shake(i: number, ms: number) { this.cameras.main.shake(ms, i); }
  hurtFlash() { this.flash.setFillStyle(C.red).setAlpha(0.3); this.tweens.add({ targets: this.flash, alpha: 0, duration: 260 }); }
  ultFlash() { this.flash.setFillStyle(C.pink).setAlpha(0.55); this.tweens.add({ targets: this.flash, alpha: 0, duration: 700 }); }

  // ---------- отрисовка мелочей ----------
  private updatePickups(dt: number) {
    const p = this.player;
    this.pickups = this.pickups.filter((q) => { q.t += dt; q.y = Math.min(GROUND - 16, q.y + 160 * dt); if (!p.dead && Math.abs(p.x - q.x) < 46 && p.y > GROUND - 70) { p.heal(p.maxHp * 0.15); sfx.heal(); return false; } return q.t < 14; });
  }

  private drawObjects() {
    const g = this.objG.clear();
    this.hazards.forEach((h) => h.draw(g)); this.projs.forEach((p) => p.draw(g));
    for (const q of this.pickups) { // шаурма
      if (q.t > 11 && Math.floor(q.t * 8) % 2) continue;
      const y = q.y + Math.sin(q.t * 5) * 4; g.fillStyle(C.green, 0.25).fillCircle(q.x, y, 30); g.fillStyle(C.ink).fillRoundedRect(q.x - 12, y - 24, 24, 42, 9); g.fillStyle(0xe8c48a).fillRoundedRect(q.x - 9, y - 21, 18, 36, 7); g.fillStyle(0x6abf4a).fillCircle(q.x - 4, y - 19, 5); g.fillStyle(0xd2452a).fillCircle(q.x + 4, y - 20, 5); g.fillStyle(C.white).fillRect(q.x - 9, y, 18, 15);
    }
    // звёздочки оглушения и полоски HP врагов
    for (const f of this.foes()) {
      const top = f.y - f.h - 22;
      if (f.dizzyT > 0 && !(f instanceof Boss && f.view.hasSprite)) for (let i = 0; i < 4; i++) { const a = this.clock * 6 + i * 1.57; g.fillStyle(C.ink).fillCircle(f.x + Math.cos(a) * 34, top + 12 + Math.sin(a) * 9, 7); g.fillStyle(C.gold).fillCircle(f.x + Math.cos(a) * 34, top + 12 + Math.sin(a) * 9, 4.5); }
      if (f instanceof Boss || f.hp >= f.maxHp) continue;
      g.fillStyle(C.ink).fillRect(f.x - 30, top + 9, 60, 9); g.fillStyle(C.red).fillRect(f.x - 28, top + 11, 56 * Math.max(0, f.hp / f.maxHp), 5);
    }
    const ft = this.finishTarget();
    this.ui?.prompt(ft && this.player.state === 'free' ? { x: ft.x - this.cameras.main.scrollX, y: ft.y - ft.h - 62 } : null);
    if (this.phase === 'cleared' && this.exitT > 1.7) { const y = GROUND - 400 + Math.sin(this.clock * 5) * 8; g.fillStyle(C.cyan).fillTriangle(this.exitX - 20, y, this.exitX + 20, y, this.exitX, y + 26); }
  }

  private drawLights() {
    const g = this.lightG.clear();
    if (!['club', 'octagon', 'casino'].includes(this.level.decor)) return;
    const sx = this.cameras.main.scrollX;
    for (let i = 0; i < 5; i++) { const x = sx + 130 + i * 255, t = x + Math.sin(this.clock * (0.7 + i * 0.13) + i * 2) * 330; g.fillStyle([C.pink, this.level.neon[0], C.cyan, C.violet, this.level.neon[1]][i], 0.1); g.fillTriangle(x, 50, t - 90, GROUND + 60, t + 90, GROUND + 60); }
  }
}

import { C, clamp, GROUND, rnd } from '../config/constants';
import { EFFIGY, LEVELS, type BossDef, type BossId } from '../config/levels';
import type { LevelScene } from '../scenes/LevelScene';
import { cheats } from '../utils/cheats';
import { sfx } from '../utils/sound';
import { Enemy } from './Enemy';
import { Fighter, type Dir, type Hit } from './Fighter';

/** Паттерн атаки — генератор: каждый yield ждёт следующий кадр и получает dt */
type Act = Generator<void, void, number>;

function* wait(sec: number): Act { while (sec > 0) sec -= yield; }

export class Boss extends Fighter {
  private act: Act | null = null;
  private last = '';
  private rest = 1;
  private poise = 0;
  private poiseMax = 130;
  private armor = false;
  private bleedT = 0;
  private bleedDps = 0;
  private bleedTick = 0;
  private deadT = 0;
  private highT = 0;
  private flavor = 0;
  /** дизориентирован: одно добивание за оглушение */
  finished = false;
  active = false;
  phase = 1;

  constructor(lv: LevelScene, readonly def: BossDef, x: number) {
    super(lv, def.id, def.id === 'payshanbe' ? { ...def.look, weapon: lv.player.weapon.shape } : def.look, x, GROUND, def.hp, undefined, 32);
    this.facing = -1;
  }

  private get p() { return this.lv.player; }
  private get dist() { return Math.abs(this.p.x - this.x); }
  private get rage() { return this.phase === 2 ? 0.78 : 1; }
  private face() { this.facing = this.p.x >= this.x ? 1 : -1; }

  update(dt: number) {
    if (this.dead) {
      this.deadT += dt; this.anim = this.grounded && this.deadT > 0.15 ? 'dead' : 'launched';
      this.vx *= Math.exp(-dt * 3); this.physics(dt); this.clampX(this.lv.minX, this.lv.maxX); this.render(dt); return;
    }
    this.bleed(dt);
    if (this.dead) return;
    if (!this.active) { this.anim = 'idle'; this.face(); this.physics(dt); this.render(dt); return; }

    if (this.dizzyT > 0) {
      this.dizzyT -= dt; this.anim = 'dizzy'; this.vx *= Math.exp(-dt * 8);
      if (this.dizzyT <= 0) { this.dizzyT = 0; this.rest = 0.3; }
    } else if (this.act) {
      if (this.act.next(dt).done) { this.stopAct(); this.rest = rnd(0.45, 0.85) * this.rage; }
    } else this.stroll(dt);
    this.physics(dt);
    this.clampX(this.lv.minX, this.lv.maxX);
    this.render(dt);
  }

  private stopAct() { this.act = null; this.armor = false; this.threatT = Infinity; this.lv.wind = 0; this.view.setAlpha(1); }

  /** Пауза между атаками: держит удобную дистанцию */
  private stroll(dt: number) {
    this.rest -= dt; this.face();
    if (this.p.dead) { this.anim = 'taunt'; this.vx *= Math.exp(-dt * 9); return; }
    this.highT = this.p.y < this.y - 90 ? this.highT + dt : 0;
    const ideal = ({ toha: 120, ulahann: 380, spicer: 300, kazantip: 340, baurinho: 280, sashka: 260, aido: 260, payshanbe: 120 } as Record<BossId, number>)[this.def.id];
    const want = this.dist > ideal + 50 ? this.facing : this.dist < ideal - 70 ? -this.facing * 0.7 : 0;
    this.vx += (want * this.def.speed * (this.phase === 2 ? 1.2 : 1) - this.vx) * (1 - Math.exp(-dt * 9));
    this.anim = Math.abs(this.vx) > 26 ? 'run' : 'idle';
    if (this.rest <= 0 && !this.p.dead) { this.vx = 0; this.act = this.highT > 1.1 ? this.leap() : this.choose(); }
  }

  private choose(): Act {
    const near = this.dist < 190;
    const two = this.phase === 2;
    const o: [string, number, () => Act][] = [];
    switch (this.def.id) {
      case 'toha':
        o.push(['swing', near ? 3 : 0.3, () => this.combo(two ? 3 : 2, 150)], ['thrust', near ? 1 : 3, () => this.thrust()], ['tornado', 2.2, () => this.tornado()]); break;
      case 'ulahann':
        o.push(['swing', near ? 3 : 0, () => this.combo(1, 140)], ['cannon', near ? 1 : 3, () => this.cannon()], ['elephants', 2, () => this.elephants()]); break;
      case 'spicer':
        o.push(['swing', near ? 2 : 0, () => this.combo(2, 145)], ['fan', 2.4, () => this.fan()], ['bottles', 2.4, () => this.bottles()]); break;
      case 'kazantip':
        o.push(['cards', 3, () => this.cards()], ['hypno', this.p.invertT > 0 ? 0 : 2, () => this.hypno()], ['trick', near ? 3 : 1.6, () => this.trick()]); if (two) o.push(['rain', 2, () => this.rain('card')]); break;
      case 'baurinho':
        o.push(['lash', 3.4, () => this.lash(two ? 3 : 2, 430, C.pink)], ['thrust', near ? 1.4 : 0.8, () => this.thrust()], ['tornado', two ? 2.2 : 1.4, () => this.tornado()], ['effigy', this.lv.enemies.some((e) => e.id === 'effigy') ? 0 : 2, () => this.effigy()]); break;
      case 'sashka':
        o.push(['dashes', 3.4, () => this.dashes(two ? 5 : 3)], ['coins', 2.4, () => this.coins()]); if (two) o.push(['rain', 1.6, () => this.rain('coin')]); break;
      case 'aido':
        o.push(['lash', 3, () => this.lash(two ? 3 : 2, 400, C.cyan)], ['etornado', 2, () => this.tornadoShots()], ['storm', 1.8, () => this.storm()], ['floor', two ? 2.4 : 1.2, () => this.floorShock()]); break;
      case 'payshanbe':
        o.push(['copy', near ? 3.4 : 1, () => this.copycat()], ['kick', near ? 1 : 3, () => this.kick()], ['paste', this.lv.enemies.filter((e) => !e.dead).length ? 0 : 2.2, () => this.paste()]); if (two) o.push(['ult', 1.8, () => this.fakeUlt()]); break;
    }
    const pool = o.filter(([n, w]) => w > 0 && n !== this.last);
    let r = Math.random() * pool.reduce((s, q) => s + q[1], 0);
    const sel = pool.find((q) => (r -= q[1]) <= 0) ?? pool[0] ?? o[0];
    this.last = sel[0];
    return sel[2]();
  }

  // ---------- кирпичики ----------
  private *tele(sec: number, range: number, anim = 'windup'): Act {
    this.anim = anim; this.vx = 0; this.lv.warn(this); this.threatR = range;
    for (let t = sec * this.rage; t > 0;) { this.threatT = t; t -= yield; }
    this.threatT = Infinity;
  }

  private hitBox(range: number, dmg: number, o: Partial<Hit> = {}, both = false) {
    return this.lv.foeStrike(this, range, { dmg, dir: this.facing, kb: 340, heavy: true, ...o }, both);
  }

  private *dizzy(sec: number): Act {
    this.stopArmor(); this.makeDizzy(sec);
    yield;
  }
  private stopArmor() { this.armor = false; this.lv.wind = 0; }

  private *combo(n: number, range: number): Act {
    for (let i = 0; i < n; i++) {
      this.face();
      yield* this.tele(i ? 0.3 : 0.5, range + 60);
      this.anim = 'strike'; this.view.replay(); this.vx = this.facing * 420; sfx.swing();
      this.lv.fx.slash(this.x, this.cy, this.facing, range, i % 2 ? 60 : -90, i % 2 ? -70 : 60, this.def.color, 40);
      this.hitBox(range, this.def.damage);
      yield* wait(0.12); this.vx = 0; yield* wait(0.16);
    }
  }

  /** Выпад через пол-арены */
  private *thrust(): Act {
    this.face();
    yield* this.tele(0.6, 420, 'aim');
    this.anim = 'dash'; sfx.dash();
    let hit = false;
    for (let t = 0; t < 0.42;) { this.vx = this.facing * 980; if (!hit) hit = this.hitBox(110, this.def.damage * 1.15, { lift: -240, kb: 460 }); if (Math.random() < 0.5) this.view.ghost(this.def.look.glow ?? C.pink); t += yield; }
    this.anim = 'strike'; this.view.replay(); this.vx = 0; yield* wait(0.42);
  }

  /** Прыжок на игрока, который сидит на платформе */
  private *leap(): Act {
    this.highT = 0; this.face();
    yield* this.tele(0.4, 200);
    this.anim = 'jump'; sfx.jump(); this.vy = -1050; this.vx = clamp((this.p.x - this.x) / 0.62, -900, 900);
    yield; yield;
    for (let t = 0; !this.grounded && t < 2;) t += yield;
    this.vx = 0; this.anim = 'slam'; sfx.heavy(); this.lv.shake(0.012, 200);
    this.lv.fx.ring(this.x, this.y - 6, 20, 190, this.def.color, 0.35, 18, 0.3); this.view.burst(this.x, this.y);
    this.hitBox(170, this.def.damage, { lift: -320 }, true);
    yield* wait(0.5);
  }

  // ---------- 1. Мастер Тоха / 5. Бауриньо: торнадо ----------
  private *tornado(): Act {
    yield* this.tele(0.8, 260, 'cast');
    this.armor = true; this.anim = 'spin'; this.face();
    const toha = this.def.id === 'toha';
    let dir = this.facing as number, fx = 0, coal = 0.4;
    for (let t = 0; t < (this.phase === 2 ? 4 : 3.2);) {
      const dt = yield; t += dt; fx -= dt; coal -= dt;
      if (this.x <= this.lv.minX + this.hw + 4) dir = 1; if (this.x >= this.lv.maxX - this.hw - 4) dir = -1;
      this.vx = dir * 470; this.facing = dir as Dir;
      if (fx <= 0) { fx = 0.1; sfx.wind(); this.lv.fx.ring(this.x, this.y - rnd(20, 170), 60, 110, Math.random() < 0.5 ? C.pink : toha ? C.orange : C.cyan, 0.26, 12, 0.22); }
      if (toha && this.phase === 2 && coal <= 0) { coal = 0.55; this.lv.shoot('coal', this.x, this.y - 150, { vx: rnd(-420, 420), vy: -620, g: 1500, dmg: 7, r: 13 }); }
      this.hitBox(84, this.def.damage, { kb: 480, lift: -330 }, true);
    }
    this.vx = 0; yield* this.dizzy(2.8);
  }

  // ---------- 2. Улаханн ----------
  private *cannon(): Act {
    const n = this.phase === 2 ? 5 : 3;
    this.face(); yield* this.tele(0.55, 0, 'aim');
    for (let i = 0; i < n; i++) {
      this.face(); this.anim = 'fire'; this.view.replay(); sfx.fire(); this.vx = -this.facing * 130;
      const y = this.y - (i % 2 ? 128 : 42);
      this.lv.fx.hit(this.x + this.facing * 90, y, 0, C.gold, false, false);
      this.lv.shoot('paint', this.x + this.facing * 90, y, { vx: this.facing * 640, dmg: this.def.damage * 0.8, r: 19 });
      yield* wait(0.42 * this.rage); this.vx = 0;
    }
  }

  private *elephants(): Act {
    yield* this.tele(0.4, 0, 'cast');
    const from = Math.random() < 0.5 ? 1 : -1, n = this.phase === 2 ? 4 : 3;
    this.anim = 'release'; this.view.burst();
    this.armor = true; sfx.bossIn(); this.lv.fx.text((this.lv.minX + this.lv.maxX) / 2, 250, from > 0 ? 'СТАДО СЛЕВА  >>>' : '<<<  СТАДО СПРАВА', C.gold, 40, 1200);
    this.lv.shake(0.005, 1200);
    yield* wait(1);
    this.armor = false;
    for (let i = 0; i < n; i++) {
      this.lv.shoot('elephant', from > 0 ? this.lv.minX - 170 : this.lv.maxX + 170, GROUND - 60, { vx: from * 690, dmg: this.def.damage * 1.2, r: 74, life: 4 });
      yield* wait(0.75);
    }
    yield* wait(0.3);
  }

  // ---------- 3. Спайсер ----------
  private *fan(): Act {
    this.face(); yield* this.tele(0.55, 0, 'aim');
    this.anim = 'fire'; this.armor = true; this.lv.fx.text(this.x, this.y - 220, 'ВЕТРЯК НА ТРОЕЧКУ!', C.green, 28, 1000);
    let s = 0, b = 0.6;
    for (let t = 0; t < 2.4;) {
      const dt = yield; t += dt; s -= dt; b -= dt;
      this.face(); this.lv.wind = this.facing * 3700;
      if (s <= 0) { s = 0.13; sfx.wind(); const y = this.y - rnd(20, 150); this.lv.fx.lash(this.x + this.facing * 60, y, this.x + this.facing * rnd(420, 640), y + rnd(-20, 20), C.green); }
      if (this.phase === 2 && b <= 0) { b = 0.5; this.lv.shoot('bottle', this.x + this.facing * 50, this.y - rnd(40, 110), { vx: this.facing * 660, dmg: 9, r: 14 }); }
      this.hitBox(120, 6, { kb: 520, heavy: false });
    }
    this.lv.fx.text(this.x, this.y - 200, 'ПЕРЕГРЕВ!', C.orange, 26, 900);
    yield* this.dizzy(2.2);
  }

  private *lob(kind: 'bottle' | 'coal', n: number, spread: number): Act {
    for (let i = 0; i < n; i++) {
      this.face(); this.anim = 'throw'; this.animK = 0; yield* wait(0.16); this.animK = 1; sfx.throwing();
      const T = 0.8, g = 1500, y = this.y - 140, tx = this.p.x + this.p.vx * 0.25 + rnd(-spread, spread);
      this.lv.shoot(kind, this.x, y, { vx: (tx - this.x) / T, vy: (GROUND - 30 - y) / T - (g * T) / 2, g, dmg: this.def.damage * 0.8, r: 15 });
      yield* wait(0.2 * this.rage);
    }
  }
  private *bottles(): Act { yield* this.tele(0.4, 0); yield* this.lob('bottle', this.phase === 2 ? 6 : 4, 90); yield* wait(0.3); }

  // ---------- 4. Казантип ----------
  private *cards(): Act {
    for (let v = 0; v < (this.phase === 2 ? 3 : 2); v++) {
      this.face(); yield* this.tele(0.42, 0); this.anim = 'throw'; this.animK = 1; sfx.throwing();
      for (let i = -2; i <= 2; i++) this.lv.shoot('card', this.x + this.facing * 40, this.y - 100, { vx: this.facing * 570, vy: i * 85 + 10, dmg: this.def.damage * 0.65, r: 13 });
      yield* wait(0.28);
    }
  }

  /** Гипноволна: путает управление, если не пройти её рывком */
  private *hypno(): Act {
    yield* this.tele(0.85, 0, 'cast'); this.anim = 'release'; sfx.dizzy();
    let hit = false; const ox = this.x, oy = this.cy;
    this.lv.fx.ring(ox, oy, 0, 760, C.violet, 1.15, 34, 0.7); this.lv.fx.ring(ox, oy, 0, 660, C.pink, 1.15, 16, 0.7);
    for (let t = 0; t < 1.15;) {
      const k = t / 1.15, r = 760 * (1 - (1 - k) * (1 - k));
      if (!hit && Math.abs(Math.abs(this.p.x - ox) - r) < 42) {
        if (this.p.takeHit({ dmg: 5, dir: this.p.x > ox ? 1 : -1, kb: 120 })) { hit = true; this.p.invertT = 2.6; this.lv.fx.text(this.p.x, this.p.y - 200, 'ЛЕВО ↔ ПРАВО!', C.violet, 30, 1300); }
      }
      t += yield;
    }
  }

  /** Фокус с исчезновением: появляется за спиной */
  private *trick(): Act {
    sfx.confirm(); this.lv.fx.dust(this.x, this.y - 70, C.violet, 22); this.armor = true; this.view.setAlpha(0.08);
    yield* wait(0.45);
    const side = this.p.facing > 0 ? -1 : 1;
    this.x = clamp(this.p.x + side * 110, this.lv.minX + 60, this.lv.maxX - 60);
    this.view.setAlpha(1); this.view.burst(this.x); this.armor = false; this.lv.fx.dust(this.x, this.y - 70, C.gold, 22);
    yield* this.combo(this.phase === 2 ? 2 : 1, 150);
  }

  private *rain(kind: 'card' | 'coin'): Act {
    yield* this.tele(0.6, 0, 'cast'); this.anim = 'channel';
    for (let i = 0; i < 14; i++) {
      const x = i % 3 === 0 ? this.p.x : rnd(this.lv.minX + 40, this.lv.maxX - 40);
      this.lv.shoot(kind, x, 40, { vx: rnd(-30, 30), vy: 180, g: 700, dmg: this.def.damage * 0.6, r: 13 }); if (i % 2) sfx.throwing();
      yield* wait(0.13);
    }
  }

  // ---------- 5. Бауриньо / 7. Айдо: дальний хлыст ----------
  private *lash(n: number, range: number, color: number): Act {
    for (let i = 0; i < n; i++) {
      this.face(); yield* this.tele(i ? 0.36 : 0.6, range + 30);
      this.anim = 'strike'; this.view.replay(); const x1 = this.x + this.facing * range;
      this.lv.fx.lash(this.x + this.facing * 40, this.cy, x1, GROUND - 24, color); sfx.swing();
      if (this.def.id === 'aido') { sfx.zap(); this.lv.fx.bolt(this.x + this.facing * 40, this.cy, x1, GROUND - 20, C.blue); if (this.phase === 2) this.lv.hazard('shock', clamp(x1, this.lv.minX, this.lv.maxX), 90, 0.5, 8, 0.25); }
      // хлыст бьёт понизу: можно перепрыгнуть
      if (this.p.y > GROUND - 88) this.hitBox(range, this.def.damage, { kb: 300 });
      yield* wait(0.3);
    }
  }

  /** Чучело Димикса: пока цело, удары по нему ранят игрока */
  private *effigy(): Act {
    yield* this.tele(0.6, 0, 'cast');
    const x = clamp(this.x + this.facing * 120, this.lv.minX + 80, this.lv.maxX - 80);
    const doll = this.lv.spawn(EFFIGY, x, GROUND, 1 + (this.phase - 1) * 0.35);
    this.lv.fx.dust(x, GROUND - 60, C.pink, 20); this.lv.fx.text(x, GROUND - 220, 'РАЗБЕЙ ЧУЧЕЛО!', C.pink, 30, 1500);
    for (let i = 0; i < 5; i++) {
      for (let t = 0; t < 1 * this.rage;) { t += yield; this.facing = doll.x > this.x ? 1 : -1; this.anim = t > 0.45 ? 'windup' : 'strike'; if (doll.dead) { this.lv.fx.text(this.x, this.y - 210, 'НЕЕЕТ!', C.gold, 30, 1000); yield* this.dizzy(2.8); return; } }
      sfx.zap(); this.lv.fx.lash(this.x + this.facing * 30, this.cy, doll.x, doll.cy, C.pink); doll.view.flash = 0.1;
      this.lv.fx.bolt(doll.x, doll.cy, this.p.x, this.p.cy, C.pink, 0.25, 5); this.p.damage(6);
    }
    doll.die(1, 100);
  }

  // ---------- 6. Сашка ----------
  private *dashes(n: number): Act {
    for (let i = 0; i < n; i++) {
      this.face(); yield* this.tele(i ? 0.24 : 0.45, 520, 'aim');
      this.anim = 'dash'; sfx.dash(); let hit = false; const dir = this.facing;
      const goal = clamp(this.p.x + dir * 170, this.lv.minX + 40, this.lv.maxX - 40);
      for (let t = 0; t < 0.6 && (goal - this.x) * dir > 0;) { this.vx = dir * 1350; this.view.ghost(C.cyan, 200); if (!hit) hit = this.hitBox(70, this.def.damage, { kb: 300 }, true); t += yield; }
      this.vx = 0; this.anim = 'strike'; this.view.replay(); yield* wait(0.12);
    }
    this.lv.fx.text(this.x, this.y - 190, 'ОДЫШКА…', C.gold, 24, 900);
    yield* this.dizzy(1.7);
  }

  private *coins(): Act {
    const n = this.phase === 2 ? 4 : 3;
    for (let v = 0; v < n; v++) {
      this.face(); yield* this.tele(0.28, 0); this.anim = 'throw'; this.animK = 1; sfx.throwing(); sfx.clang();
      for (let i = 0; i < 3; i++) this.lv.shoot('coin', this.x + this.facing * 30, this.y - 96 + i * 28, { vx: this.facing * (640 + i * 60), dmg: this.def.damage * 0.55, r: 12 });
      this.vx = -this.facing * 420; yield* wait(0.16); this.vx = 0;
    }
  }

  // ---------- 7. Айдо ----------
  private *tornadoShots(): Act {
    this.face(); yield* this.tele(0.65, 0, 'cast'); sfx.zap(); this.anim = 'throw'; this.animK = 1;
    const n = this.phase === 2 ? 2 : 1;
    for (let i = 0; i < n; i++) { this.lv.shoot('tornado', this.x + this.facing * (i ? -90 : 90), GROUND - 60, { vx: this.facing * (i ? -260 : 260), dmg: this.def.damage * 0.9, r: 36, life: 3.6 }); }
    yield* wait(0.4);
  }

  private *storm(): Act {
    yield* this.tele(0.8, 260, 'cast'); this.armor = true; this.anim = 'spin'; let fx = 0;
    for (let t = 0; t < 3;) {
      const dt = yield; t += dt; fx -= dt;
      this.vx += (clamp((this.p.x - this.x) * 4, -430, 430) - this.vx) * (1 - Math.exp(-dt * 2.6));
      if (fx <= 0) { fx = 0.1; sfx.zap(); this.lv.fx.ring(this.x, this.y - rnd(20, 160), 50, 125, C.cyan, 0.24, 10, 0.22); this.lv.fx.bolt(this.x, this.y - 170, this.x + rnd(-140, 140), GROUND, C.blue, 0.12, 5); }
      this.hitBox(92, this.def.damage, { kb: 460, lift: -330 }, true);
    }
    this.vx = 0; this.lv.fx.text(this.x, this.y - 200, 'ПЕРЕЗАГРУЗКА…', C.cyan, 26, 1000); yield* this.dizzy(2.6);
  }

  private *floorShock(): Act {
    yield* this.tele(0.4, 0, 'cast'); this.anim = 'channel';
    for (let v = 0; v < 2; v++) {
      const px = this.p.x;
      this.lv.hazard('shock', this.p.x, 130, 0.45, this.def.damage * 0.8, 0.75);
      for (let i = 0; i < 3; i++) this.lv.hazard('shock', rnd(this.lv.minX + 90, this.lv.maxX - 90), 130, 0.45, this.def.damage * 0.8, 0.75);
      yield* wait(0.75); sfx.zap(); this.view.burst(px); this.lv.shake(0.006, 160); yield* wait(0.35);
    }
  }

  // ---------- 8. Пайшанбе ----------
  /** Повторяет комбо игрока его же оружием */
  private *copycat(): Act {
    const w = this.p.weapon;
    this.lv.fx.text(this.x, this.y - 210, `CTRL+C: ${w.name.toUpperCase()}`, C.cyan, 22, 900);
    for (let i = 0; i < 3; i++) {
      const last = i === 2;
      this.face(); yield* this.tele((i ? 0.24 : 0.46) / w.speed, 180);
      this.anim = last ? 'heavy' : 'a1'; this.animK = 1; this.vx = this.facing * 440; sfx.swing();
      const R = 135 * w.range;
      this.lv.fx.slash(this.x, this.cy, this.facing, R, i % 2 ? 60 : -90, i % 2 ? -70 : 60, w.color, 38); if (w.id === 'cable') this.lv.fx.lash(this.x, this.cy, this.x + this.facing * R, this.cy, C.blue);
      this.hitBox(R, this.def.damage * w.damage * (last ? 1.1 : 0.75), { kb: (last ? 420 : 200) * w.knockback });
      yield* wait(0.12); this.vx = 0; yield* wait(last ? 0.35 : 0.1);
    }
  }

  private *kick(): Act {
    const n = this.phase === 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      this.face(); yield* this.tele(0.55, 0, 'windup'); this.anim = 'slam';
      if (Math.random() < 0.24) { // не имеет успехов в футболе
        sfx.jump(); this.lv.fx.text(this.x, this.y - 210, 'МИМО МЯЧА!', C.gold, 32, 1200); this.vx = this.facing * 260; yield* wait(0.25); yield* this.dizzy(2.2); return;
      }
      sfx.heavy(); this.lv.shoot('ball', this.x + this.facing * 50, this.y - 40, { vx: this.facing * rnd(560, 720), vy: rnd(-520, -120), g: 1300, dmg: this.def.damage * 0.8, r: 20, life: 3.4 });
      yield* wait(0.3);
    }
  }

  private *paste(): Act {
    yield* this.tele(0.7, 0, 'cast'); sfx.zap();
    this.lv.fx.text(this.x, this.y - 220, 'CTRL+C', C.pink, 40, 900); yield* wait(0.35); this.lv.fx.text(this.x, this.y - 220, 'CTRL+V  CTRL+V', C.cyan, 40, 1100);
    const def = LEVELS[7].enemies[0], n = this.phase === 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = clamp(this.x + (i % 2 ? -1 : 1) * (110 + i * 50), this.lv.minX + 50, this.lv.maxX - 50);
      const look = { ...def.look, weapon: this.p.weapon.shape };
      const e: Enemy = this.lv.spawn({ ...def, look, range: def.range * this.p.weapon.range }, x, GROUND); e.view.ghost(C.cyan, 500);
      this.lv.fx.ring(x, GROUND - 70, 10, 110, i % 2 ? C.pink : C.cyan, 0.4); yield* wait(0.18);
    }
    yield* wait(0.3);
  }

  /** Копия чужой ульты: двойники, волны вокруг и залпы мячей */
  private *fakeUlt(): Act {
    this.lv.fx.text(this.x, this.y - 220, 'COPYCAT BLITZ!', C.cyan, 30, 1400); sfx.ultStart();
    yield* this.tele(1, 280, 'cast'); this.armor = true; this.anim = 'twerk';
    this.view.burst(this.x);
    for (let i = 0; i < 6; i++) {
      this.face();
      if (i % 2) for (const vy of [-420, -160]) this.lv.shoot('ball', this.x + this.facing * 60, this.y - 70, { vx: this.facing * 640, vy, g: 1100, dmg: this.def.damage * 0.5, r: 18, life: 1.6 });
      this.lv.fx.ring(this.x, this.y - 60, 30, 270, C.blue, 0.4, 24, 0.72); sfx.ultPulse(); this.lv.shake(0.008, 160); this.view.ghost(C.blue, 300);
      this.hitBox(255, this.def.damage * 0.8, { kb: 520, lift: -260 }, true);
      yield* wait(0.3);
    }
    yield* this.dizzy(2.4);
  }

  // ---------- урон ----------
  private makeDizzy(sec: number) {
    this.stopAct(); this.dizzyT = sec; this.poise = 0; this.finished = false; this.vx = 0; this.anim = 'dizzy';
    sfx.dizzy(); this.lv.onDizzy(this);
  }

  private bleed(dt: number) {
    if (this.bleedT <= 0) return;
    this.bleedT -= dt; this.bleedTick -= dt;
    if (this.bleedTick <= 0) { this.bleedTick = 0.5; this.lv.fx.hit(this.x, this.cy, 0, C.red); this.lose(this.bleedDps * 0.5, this.facing); }
  }

  private lose(n: number, dir: number) {
    this.hp -= n;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.stopAct(); this.dizzyT = 0; this.vx = dir * 380; this.vy = -520; this.grounded = false; this.lv.onBossDead(this); return;
    }
    if (this.phase === 1 && this.hp < this.maxHp * 0.5) {
      this.phase = 2; this.poiseMax += 40;
      this.lv.fx.ring(this.x, this.cy, 30, 420, this.def.color, 0.6, 30); this.lv.fx.text(this.x, this.y - 230, 'ВТОРАЯ ФАЗА', this.def.color, 34, 1400); sfx.bossIn(); this.lv.shake(0.012, 350);
    }
  }

  takeHit(h: Hit): boolean {
    if (this.dead || !this.active) return false;
    if (cheats.oneHit) h = { ...h, dmg: Math.max(h.dmg, this.hp), brk: true, pierce: true };
    const free = !this.act && this.dizzyT <= 0;
    // Пайшанбе копирует и увороты
    if (this.def.id === 'payshanbe' && free && !h.pierce && Math.random() < 0.22 && this.grounded) {
      this.act = this.copyDodge(); return false;
    }
    const mul = this.dizzyT > 0 ? 1.35 : this.armor && !h.pierce ? 0.45 : 1;
    this.view.flash = 0.09;
    this.lv.onFoeHurt(this, { ...h, dmg: h.dmg * mul });
    if (this.armor && !h.pierce && (this.flavor = (this.flavor + 1) % 5) === 0) this.lv.fx.text(this.x, this.y - 200, 'БРОНЯ', 0xaab4d0, 20, 500);
    if (h.bleed) { this.bleedT = 3; this.bleedDps = h.bleed; }
    this.lose(h.dmg * mul, h.dir);
    if (this.dead) return true;
    if (this.dizzyT <= 0 && !this.armor) {
      this.poise += h.stun ?? 0;
      if (this.poise >= this.poiseMax) { this.poiseMax += 25; this.lv.fx.text(this.x, this.y - 210, 'СТОЙКА СБИТА!', C.orange, 28, 1000); this.makeDizzy(2.3); return true; }
      if (free) this.vx = h.dir * (h.kb ?? 0) * 0.3;
    }
    return true;
  }

  private *copyDodge(): Act {
    this.anim = 'dash'; sfx.dash(); this.lv.fx.text(this.x, this.y - 200, 'CTRL+C: РЫВОК', C.cyan, 20, 700);
    const d = -this.facing; for (let t = 0; t < 0.2;) { this.vx = d * 950; this.view.ghost(C.blue); t += yield; } this.vx = 0;
  }
}

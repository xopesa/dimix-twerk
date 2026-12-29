import { C, clamp, GROUND, rnd } from '../config/constants';
import type { EnemyDef } from '../config/levels';
import type { LevelScene } from '../scenes/LevelScene';
import { cheats } from '../utils/cheats';
import { sfx } from '../utils/sound';
import { Fighter, type Dir, type Hit } from './Fighter';

type State = 'move' | 'windup' | 'strike' | 'rush' | 'blink' | 'recover' | 'hurt' | 'air' | 'dizzy' | 'sleep' | 'dead';

export class Enemy extends Fighter {
  private state: State = 'move';
  private t = 0;
  private cd = rnd(0.2, 0.8);
  private stunAcc = 0;
  private bleedT = 0;
  private bleedDps = 0;
  private bleedTick = 0;
  private hitDone = false;
  private seed = Math.random() * 10;
  private jumpCd = 1;
  gone = false;

  constructor(lv: LevelScene, readonly def: EnemyDef, x: number, y: number, hpMul = 1) {
    super(lv, def.id, def.look, x, y, Math.round(def.hp * hpMul), def.name);
    this.facing = x > lv.player.x ? -1 : 1;
    if (def.ai === 'sleepy') this.set('sleep');
    if (def.id === 'clone') this.view.tintColor = null;
  }

  get attacking() { return this.state === 'windup' || this.state === 'strike' || this.state === 'rush' || this.state === 'blink'; }

  private set(s: State) { this.state = s; this.t = 0; if (s !== 'windup') { this.threatT = Infinity; } }

  update(dt: number) {
    this.t += dt; this.cd -= dt; this.jumpCd -= dt;
    const p = this.lv.player;
    const dx = p.x - this.x, dist = Math.abs(dx);
    this.bleed(dt);

    switch (this.state) {
      case 'dead':
        this.anim = this.grounded && this.t > 0.12 ? 'dead' : 'launched';
        this.vx *= Math.exp(-dt * (this.grounded ? 7 : 1));
        this.view.setAlpha(clamp(1.5 - this.t, 0, 1));
        if (this.t > 1.5) this.gone = true;
        break;
      case 'sleep':
        this.anim = 'sleep'; this.vx = 0;
        if (Math.floor(this.t * 1.2) !== Math.floor((this.t - dt) * 1.2)) this.lv.fx.text(this.x + 20, this.y - 170, 'Zzz', C.blue, 20, 900);
        if (dist < 135 && Math.abs(p.y - this.y) < 80) this.wake();
        break;
      case 'dizzy':
        this.dizzyT -= dt; this.anim = 'dizzy'; this.vx *= Math.exp(-dt * 8);
        if (this.dizzyT <= 0) { this.dizzyT = 0; this.set('move'); }
        break;
      case 'hurt':
        this.anim = 'hurt'; this.vx *= Math.exp(-dt * 7);
        if (this.t > 0.32) this.set('move');
        break;
      case 'air':
        this.anim = 'launched'; this.vx *= Math.exp(-dt * 0.8);
        if (this.grounded && this.t > 0.08) { this.lv.fx.dust(this.x, this.y, 0xb8b0d0, 5); this.vx *= 0.3; if (this.stunAcc >= this.stunMax) this.makeDizzy(); else { this.set('recover'); this.anim = 'hurt'; this.cd = 0.5; } }
        break;
      case 'recover':
        this.vx *= Math.exp(-dt * 9);
        if (this.t > 0.42) { this.anim = 'idle'; this.set('move'); }
        break;
      case 'move': this.move(dt, dx, dist); break;
      case 'windup': this.windup(dt, dist); break;
      case 'strike': this.strike(dt); break;
      case 'rush': this.rush(); break;
      case 'blink': this.blink(dt); break;
    }
    this.physics(dt);
    if (this.state !== 'dead') this.clampX(this.lv.minX - (this.t < 3 && this.state === 'move' ? 110 : 0), this.lv.maxX + (this.t < 3 && this.state === 'move' ? 110 : 0));
    this.render(dt);
  }

  private get stunMax() { return 34 + this.maxHp * 0.25; }

  private wake() {
    this.lv.fx.text(this.x, this.y - 180, 'КТО РАЗБУДИЛ?!', C.red, 22, 900);
    this.cd = 0.15; this.set('move');
  }

  private move(dt: number, dx: number, dist: number) {
    const d = this.def, p = this.lv.player;
    if (d.ai === 'dummy') { this.anim = 'dummy'; this.vx = 0; return; }
    this.facing = dx >= 0 ? 1 : -1;
    const ready = this.cd <= 0 && !p.dead && this.lv.canAttack(this) && this.x > this.lv.minX && this.x < this.lv.maxX;
    const level = Math.abs(p.y - this.y) < 90;
    // игрок на платформе — запрыгиваем следом
    if (!level && p.y < this.y - 90 && dist < 190 && this.grounded && this.jumpCd <= 0 && d.ai !== 'throw') { this.vy = -900; this.jumpCd = rnd(1.4, 2.4); }

    let want = 0;
    const ranged = d.ai === 'throw';
    const reach = ranged ? d.range : d.ai === 'charge' ? d.range : d.ai === 'backstab' ? 400 : d.range * 0.9;
    if (ranged) { if (dist < 230) want = -this.facing; else if (dist > d.range) want = this.facing; }
    else if (ready || this.def.ai === 'dancer') want = dist > d.range * 0.72 ? this.facing : 0;
    else { const hold = d.range + 70 + Math.sin(this.seed) * 40; want = dist > hold + 24 ? this.facing : dist < hold - 34 ? -this.facing * 0.6 : 0; }
    // прижатый к краю стрелок не дрожит на месте
    if (ranged && ((this.x < this.lv.minX + 50 && want < 0) || (this.x > this.lv.maxX - 50 && want > 0))) want = 0;
    let sp = d.speed;
    if (d.ai === 'dancer') sp *= 0.55 + 0.9 * Math.abs(Math.sin(this.t * 3.4 + this.seed));
    want += this.lv.separation(this);
    this.vx += (clamp(want, -1, 1) * sp + this.lv.wind * 0.1 - this.vx) * (1 - Math.exp(-dt * 10));
    this.anim = !this.grounded ? 'jump' : Math.abs(this.vx) > 26 ? 'run' : d.ai === 'dancer' ? 'dance' : d.ai === 'block' ? 'block' : 'idle';

    if (ready && dist < reach && (level || ranged) && this.grounded) {
      if (d.ai === 'backstab' && dist > 90) { this.set('blink'); sfx.dash(); return; }
      this.set('windup'); this.vx = 0; this.hitDone = false;
    }
  }

  private windup(dt: number, dist: number) {
    const d = this.def;
    this.vx *= Math.exp(-dt * 12);
    this.anim = d.ai === 'charge' ? 'aim' : 'windup';
    this.threatT = d.windup - this.t; this.threatR = d.ai === 'throw' ? 0 : d.range + 40;
    if (this.t - dt <= 0) this.lv.warn(this);
    if (this.t < d.windup) return;
    if (d.ai === 'charge') { this.set('rush'); sfx.dash(); return; }
    this.set('strike'); this.hitDone = false;
    if (d.ai === 'throw') { this.launchProj(dist); this.hitDone = true; }
  }

  private launchProj(dist: number) {
    const d = this.def, k = d.proj!, x = this.x + this.facing * 34, y = this.y - 108;
    sfx.throwing();
    if (k === 'coal' || k === 'powder' || k === 'whiskey') {
      const T = 0.85, g = 1500, vy = (GROUND - 40 - y) / T - (g * T) / 2;
      this.lv.shoot(k, x, y, { vx: (this.facing * dist) / T, vy, g, dmg: d.damage, r: 13 });
    } else if (k === 'hypno') this.lv.shoot(k, x, y + 30, { vx: this.facing * 250, dmg: d.damage, r: 30, life: 3 });
    else if (k === 'keyboard' || k === 'router') this.lv.shoot(k, x, y + 14, { vx: this.facing * 430, dmg: d.damage, r: 20 });
    else this.lv.shoot(k, x, y + 26, { vx: this.facing * (k === 'coin' ? 640 : 540), dmg: d.damage, r: 12 });
  }

  private strike(dt: number) {
    const d = this.def;
    this.anim = d.ai === 'throw' ? 'throw' : d.ai === 'dancer' ? 'spin' : 'strike'; this.animK = d.ai === 'throw' ? 1 : clamp(this.t / 0.3, 0, 1);
    this.vx *= Math.exp(-dt * 8);
    if (!this.hitDone) {
      this.hitDone = true;
      const col = d.look.glow ?? C.white;
      if (d.ai === 'whip') this.lv.fx.lash(this.x + this.facing * 26, this.cy, this.x + this.facing * d.range, this.cy + 20, col);
      else { this.vx = this.facing * 230; this.lv.fx.slash(this.x, this.cy, this.facing, d.range, -80, 60, col, 22); }
      sfx.swing();
      this.lv.foeStrike(this, d.range, { dmg: d.damage, dir: this.facing, kb: 270, heavy: d.damage >= 11 });
    }
    if (this.t > 0.34) { this.cd = rnd(0.7, 1.5); this.set('recover'); if (d.ai === 'sleepy' && Math.random() < 0.3) this.set('sleep'); }
  }

  private rush() {
    this.anim = 'dash';
    this.vx = this.facing * 600;
    if (Math.floor(this.t * 20) % 2 === 0) this.lv.fx.dust(this.x, this.y, this.def.look.glow, 1);
    if (!this.hitDone && this.lv.foeStrike(this, this.hw + 34, { dmg: this.def.damage, dir: this.facing, kb: 420, lift: -260, heavy: true }, true)) this.hitDone = true;
    if (this.t > 0.6 || this.x <= this.lv.minX + this.hw || this.x >= this.lv.maxX - this.hw) { this.cd = rnd(1, 1.8); this.set('recover'); }
  }

  /** Рывок за спину игрока */
  private blink(dt: number) {
    this.anim = 'dash';
    const p = this.lv.player;
    this.vx = this.facing * 880;
    if (Math.floor(this.t * 30) !== Math.floor((this.t - dt) * 30)) this.view.ghost(this.def.look.glow ?? C.cyan, 200);
    const passed = this.facing > 0 ? this.x > p.x + 66 : this.x < p.x - 66;
    if (passed || this.t > 0.6) { this.vx = 0; this.facing = p.x >= this.x ? 1 : -1; this.hitDone = false; this.set('windup'); }
  }

  private bleed(dt: number) {
    if (this.bleedT <= 0 || this.state === 'dead') return;
    this.bleedT -= dt; this.bleedTick -= dt;
    if (this.bleedTick <= 0) {
      this.bleedTick = 0.5; this.hp -= this.bleedDps * 0.5;
      this.lv.fx.hit(this.x, this.cy, 0, C.red); this.lv.fx.text(this.x, this.y - 150, String(Math.round(this.bleedDps * 0.5)), C.red, 18);
      if (this.hp <= 0) this.die(-this.facing as Dir, 160);
    }
  }

  private makeDizzy() {
    if (this.def.ai === 'dummy') return;
    this.stunAcc = 0; this.dizzyT = 2.8; this.set('dizzy');
    this.lv.onDizzy(this);
  }

  takeHit(h: Hit): boolean {
    if (this.state === 'dead') return false;
    if (cheats.oneHit) h = { ...h, dmg: Math.max(h.dmg, this.hp), brk: true, pierce: true };
    const front = h.dir === -this.facing;
    // блок держит лёгкие удары спереди, тяжёлые его ломают
    if (this.def.ai === 'block' && front && !h.pierce && (this.state === 'move' || this.state === 'recover')) {
      if (!h.brk) { sfx.clang(); this.vx = h.dir * 90; this.lv.fx.hit(this.x + this.facing * 26, this.cy, 0, C.white, false, false); this.lv.fx.text(this.x, this.y - 165, 'БЛОК', 0xaab4d0, 18, 450); return false; }
      this.lv.fx.text(this.x, this.y - 180, 'БЛОК ПРОБИТ!', C.orange, 24, 800); h = { ...h, stun: (h.stun ?? 0) + 24 };
    }
    if (this.state === 'sleep') this.wake();
    this.hp -= h.dmg; this.stunAcc += h.stun ?? 0; this.view.flash = 0.1;
    this.lv.onFoeHurt(this, h);
    if (h.bleed) { this.bleedT = 3; this.bleedDps = h.bleed; }
    if (this.hp <= 0) { this.die(h.dir, h.kb ?? 200, h.lift); return true; }
    if (this.def.ai === 'dummy') return true;
    if (this.state === 'dizzy') { this.vx = h.dir * (h.kb ?? 0) * 0.35; return true; }
    // тяжёлые враги не сбиваются лёгкими ударами во время разгона
    if (this.state === 'rush' && !h.heavy) return true;
    // занёс руку — лёгкий удар уже не остановит: уворачивайся или бей тяжёлой
    if (this.state === 'windup' && !h.heavy && this.t > this.def.windup * 0.45 && this.stunAcc < this.stunMax) return true;
    const heavyBody = (this.def.look.bulk ?? 1) >= 1.45;
    this.vx = h.dir * (h.kb ?? 0) * (heavyBody ? 0.6 : 1);
    if (h.lift || !this.grounded) { this.vy = (h.lift ?? -230) * (heavyBody ? 0.85 : 1); this.grounded = false; this.set('air'); }
    else if (this.stunAcc >= this.stunMax) this.makeDizzy();
    else this.set('hurt');
    return true;
  }

  die(dir: Dir, kb: number, lift = -300) {
    this.dead = true; this.dizzyT = 0; this.hp = 0;
    this.vx = dir * Math.max(kb, 220) * 1.1; this.vy = Math.min(lift, -260); this.grounded = false; this.facing = -dir as Dir;
    this.set('dead'); this.view.label?.setVisible(false);
    this.lv.onEnemyDead(this);
  }
}

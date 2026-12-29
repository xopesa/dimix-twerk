import { C, clamp } from '../config/constants';
import { OUTFITS, WEAPONS, type OutfitDef, type OutfitId, type WeaponDef, type WeaponId } from '../config/weapons';
import type { Look } from '../art/rig';
import type { LevelScene } from '../scenes/LevelScene';
import { cheats } from '../utils/cheats';
import { controls } from '../utils/controls';
import { sfx } from '../utils/sound';
import { Fighter, type Hit } from './Fighter';

type AttackId = 'a1' | 'a2' | 'a3' | 'heavy' | 'launch' | 'air' | 'slam';
interface Attack { dur: number; hit: number; dmg: number; range: number; kb: number; stun: number; lift?: number; heavy?: boolean; arc: [number, number] }

const ATTACKS: Record<AttackId, Attack> = {
  a1: { dur: 0.27, hit: 0.08, dmg: 8, range: 104, kb: 110, stun: 7, arc: [-70, 50] },
  a2: { dur: 0.27, hit: 0.08, dmg: 8, range: 108, kb: 120, stun: 7, arc: [60, -60] },
  a3: { dur: 0.4, hit: 0.12, dmg: 14, range: 118, kb: 330, stun: 14, arc: [-110, 60] },
  heavy: { dur: 0.58, hit: 0.25, dmg: 23, range: 126, kb: 470, stun: 26, lift: -210, heavy: true, arc: [-130, 70] },
  launch: { dur: 0.46, hit: 0.14, dmg: 17, range: 112, kb: 70, stun: 16, lift: -860, heavy: true, arc: [80, -110] },
  air: { dur: 0.27, hit: 0.07, dmg: 9, range: 106, kb: 60, stun: 6, lift: -260, arc: [-80, 60] },
  slam: { dur: 9, hit: 9, dmg: 24, range: 130, kb: 320, stun: 26, lift: -320, heavy: true, arc: [-90, 90] },
};

const OUTFIT_LOOK: Record<OutfitId, Partial<Look>> = {
  suit: { body: 'suit', top: 0x1b1c22, pants: 0x1b1c22, accent: 0x15151d, blood: true },
  track: { body: 'track', top: 0x1f56c4, pants: 0x1a2a5a, accent: 0xffffff },
  guard: { body: 'guard', top: 0x2a333a, pants: 0x181c22, accent: 0xffd700, bulk: 1.12 },
};

export const dimixLook = (weapon: WeaponId, outfit: OutfitId): Look => ({
  skin: 0xf5d5c5, hair: 0x1b1c22, top: 0x1b1c22, pants: 0x1b1c22, body: 'suit', head: 'hair', glasses: true, glow: C.pink,
  weapon: WEAPONS[weapon].shape, ...OUTFIT_LOOK[outfit],
});

const RUN = 330, JUMP = -870, DASH = 900, DASH_T = 0.22;

export class Player extends Fighter {
  readonly weapon: WeaponDef;
  readonly outfit: OutfitDef;
  hype = 0;
  combo = 0;
  maxCombo = 0;
  invertT = 0;
  slowT = 0;
  state: 'free' | 'attack' | 'dash' | 'hurt' | 'ult' | 'finish' | 'dead' = 'free';
  private t = 0;
  private atk: AttackId = 'a1';
  private chain = 0;
  private chainT = 0;
  private struck = false;
  private buffer: { a: 'light' | 'heavy' | 'jump' | 'dash'; t: number } | null = null;
  private invT = 0;
  private dashCd = 0;
  private dashDir = 1;
  private perfected = false;
  private jumps = 0;
  private coyote = 0;
  private dropT = 0;
  private comboT = 0;
  private pulse = 0;
  private ghostT = 0;
  private target: Fighter | null = null;

  constructor(lv: LevelScene, x: number, y: number, weapon: WeaponId, outfit: OutfitId) {
    super(lv, 'dimix', dimixLook(weapon, outfit), x, y, OUTFITS[outfit].hp, undefined, 40);
    this.weapon = WEAPONS[weapon];
    this.outfit = OUTFITS[outfit];
  }

  get invulnerable() { return this.invT > 0 || this.state === 'ult' || this.state === 'finish' || this.dead; }

  addHype(n: number) {
    const was = this.hype;
    this.hype = clamp(this.hype + n, 0, 100);
    if (was < 100 && this.hype >= 100) { sfx.perfect(); this.lv.fx.text(this.x, this.y - 190, 'ХАЙП 100%! ЖМИ Q', C.pink, 28, 1100); }
  }

  heal(n: number) { this.hp = Math.min(this.maxHp, this.hp + n); this.lv.fx.text(this.x, this.y - 170, `+${Math.round(n)}`, C.green, 26); }

  private setState(s: Player['state']) { this.state = s; this.t = 0; }

  update(dt: number) {
    this.t += dt;
    for (const k of ['invT', 'dashCd', 'invertT', 'slowT', 'chainT', 'comboT', 'dropT', 'coyote'] as const) this[k] = Math.max(0, this[k] - dt);
    if (this.comboT === 0) this.combo = 0;
    if (this.chainT === 0 && this.state !== 'attack') this.chain = 0;
    if (this.buffer && (this.buffer.t -= dt) <= 0) this.buffer = null;
    if (this.dead) { this.vx *= Math.exp(-dt * 5); this.physics(dt); this.anim = 'dead'; this.render(dt); return; }

    if (controls.pressed('light')) this.buffer = { a: 'light', t: 0.2 };
    if (controls.pressed('heavy')) this.buffer = { a: 'heavy', t: 0.2 };
    if (controls.pressed('jump')) this.buffer = { a: 'jump', t: 0.14 };
    if (controls.pressed('dash')) this.buffer = { a: 'dash', t: 0.16 };

    let move = (controls.held('right') ? 1 : 0) - (controls.held('left') ? 1 : 0);
    if (this.invertT > 0) move = -move;
    if (this.grounded) { this.jumps = 0; this.coyote = 0.09; }

    if (this.state === 'free' || this.state === 'attack' || this.state === 'dash') {
      if (controls.pressed('ult') && this.hype >= 100) this.startUlt();
      else if (controls.pressed('finish') || (controls.pressed('interact') && this.lv.finishTarget())) this.startFinish();
    }

    switch (this.state) {
      case 'free': this.free(dt, move); break;
      case 'attack': this.attack(dt, move); break;
      case 'dash': this.dash(dt); break;
      case 'ult': this.ult(dt, move); break;
      case 'finish': this.finish(); break;
      case 'hurt':
        this.vx *= Math.exp(-dt * 6); this.anim = 'hurt';
        if (this.t > 0.26) this.setState('free');
        break;
    }
    this.vx += this.lv.wind * dt * (this.state === 'ult' ? 0 : 1);
    this.physics(dt, this.dropT > 0);
    this.clampX(this.lv.minX, this.lv.maxX);
    this.view.setAlpha(this.invT > 0 && this.state === 'free' ? 0.55 + 0.4 * Math.sin(this.t * 50) : 1);
    this.view.tintColor = this.invertT > 0 && Math.sin(this.t * 22) > 0.55 ? C.violet : null;
    this.render(dt);
  }

  private free(dt: number, move: number) {
    const speed = RUN * this.outfit.speed * (this.slowT > 0 ? 0.55 : 1);
    this.vx += (move * speed - this.vx) * (1 - Math.exp(-dt * (this.grounded ? 18 : 9)));
    if (move) this.facing = move > 0 ? 1 : -1;
    this.anim = this.grounded ? (move ? 'run' : 'idle') : this.vy < 0 ? 'jump' : 'fall';
    const b = this.buffer?.a;
    if (b === 'jump') this.tryJump();
    else if (b === 'dash') this.tryDash(move);
    else if (b) this.nextAttack(move);
  }

  private tryJump() {
    if (controls.held('down') && this.grounded && this.y < this.lv.groundY - 5) { this.dropT = 0.2; this.buffer = null; return; }
    if (this.coyote <= 0 && this.jumps >= 2) return;
    if (this.coyote <= 0 && this.jumps === 0) this.jumps = 1;
    this.vy = JUMP * (this.jumps ? 0.86 : 1);
    this.jumps++; this.coyote = 0; this.grounded = false; this.buffer = null;
    sfx.jump(); this.lv.fx.dust(this.x, this.y, 0xb8b0d0, 5);
    this.setState('free');
  }

  private tryDash(move: number) {
    if (this.dashCd > 0) return;
    this.buffer = null;
    this.dashDir = move || this.facing;
    this.facing = this.dashDir > 0 ? 1 : -1;
    this.invT = Math.max(this.invT, 0.28);
    this.dashCd = 0.46;
    this.perfected = false;
    this.setState('dash');
    sfx.dash(); this.lv.fx.dust(this.x, this.y, C.cyan, 6);
    if (this.lv.imminentThreat()) this.perfect();
  }

  /** Идеальный уворот: +15% хайпа и микрослоумо на 0.4 сек */
  private perfect() {
    if (this.perfected) return;
    this.perfected = true;
    this.addHype(15);
    this.lv.slowmo(0.4);
    this.invT = Math.max(this.invT, 0.35);
    sfx.perfect();
    this.lv.fx.ring(this.x, this.cy, 20, 190, C.cyan, 0.45);
    this.lv.fx.text(this.x, this.y - 180, 'ИДЕАЛЬНО! +15%', C.cyan, 28, 900);
    this.lv.stats.perfects++;
  }

  private dash(dt: number) {
    this.anim = 'dash';
    this.vx = this.dashDir * DASH * this.outfit.dash * (this.slowT > 0 ? 0.7 : 1);
    this.vy = Math.min(this.vy, 0);
    if ((this.ghostT -= dt) <= 0) { this.ghostT = 0.035; this.view.ghost(this.perfected ? C.cyan : C.pink); }
    if (this.t >= DASH_T) { this.vx *= 0.35; this.setState('free'); }
  }

  private nextAttack(move: number) {
    const heavy = this.buffer!.a === 'heavy';
    this.buffer = null;
    if (!this.grounded) this.atk = heavy ? 'slam' : 'air';
    else if (heavy) { this.atk = this.chain === 2 ? 'launch' : 'heavy'; this.chain = 0; }
    else { this.chain = this.chain >= 3 ? 1 : this.chain + 1; this.atk = (['a1', 'a2', 'a3'] as const)[this.chain - 1]; }
    if (move) this.facing = move > 0 ? 1 : -1;
    else { const n = this.lv.nearestFoe(this.x, 170); if (n) this.facing = n.x >= this.x ? 1 : -1; }
    this.struck = false;
    this.setState('attack');
    if (this.atk === 'slam') this.vy = Math.max(this.vy, -120);
    if (ATTACKS[this.atk].heavy) sfx.wind(); else sfx.swing();
  }

  private attack(dt: number, move: number) {
    const A = ATTACKS[this.atk];
    const sp = this.weapon.speed;
    const dur = A.dur / sp, at = A.hit / sp;
    this.anim = this.atk; this.animK = clamp(this.t / dur, 0, 1);

    if (this.atk === 'slam') {
      this.vx *= Math.exp(-dt * 4);
      this.vy += 3600 * dt;
      if (this.grounded) {
        this.strike(A); this.lv.shake(0.011, 180); sfx.heavy();
        this.lv.fx.ring(this.x, this.y - 6, 20, 190, this.weapon.color, 0.35, 16, 0.25); this.lv.fx.dust(this.x, this.y, 0xb8b0d0, 12);
        this.setState('free'); this.vx = 0;
      }
      return;
    }
    const nudge = this.atk === 'a3' || this.atk === 'heavy' ? 330 : 190;
    this.vx = this.grounded ? (this.t < at + 0.05 ? this.facing * nudge : this.vx * Math.exp(-dt * 14)) : this.vx * Math.exp(-dt * 2);
    if (!this.struck && this.t >= at) {
      this.struck = true;
      const reach = A.range * this.weapon.range;
      this.lv.fx.slash(this.x + this.facing * 12, this.cy, this.facing, reach * 0.92, A.arc[0], A.arc[1], this.weapon.color, A.heavy ? 44 : 28);
      if (this.weapon.id === 'cable') this.lv.fx.lash(this.x + this.facing * 20, this.cy, this.x + this.facing * reach, this.cy + 6, C.blue);
      const n = this.strike(A);
      if (n && !this.grounded) this.vy = -210; // зависаем в воздухе, пока бьём
    }
    if (this.buffer && this.t > at + 0.05) {
      if (this.buffer.a === 'dash') { this.tryDash(move); return; }
      if (this.buffer.a === 'jump' && this.struck) { this.tryJump(); return; }
      if ((this.buffer.a === 'light' || this.buffer.a === 'heavy') && this.t > dur * 0.72) { this.nextAttack(move); return; }
    } else if (this.buffer?.a === 'dash') { this.tryDash(move); return; }
    if (this.t >= dur) { this.chainT = 0.32; this.setState('free'); }
  }

  private strike(A: Attack) {
    const w = this.weapon;
    const boost = 1 + Math.min(0.3, this.combo * 0.01);
    const n = this.lv.playerStrike(A.range * w.range, this.atk === 'slam', {
      dmg: A.dmg * w.damage * boost, dir: this.facing, kb: A.kb * w.knockback, lift: A.lift, stun: A.stun * w.stun, brk: A.heavy, heavy: A.heavy,
      bleed: this.atk === 'heavy' ? w.bleed : 0,
    });
    if (n) {
      this.lv.hitstop(A.heavy ? 0.085 : 0.04);
      this.lv.shake(A.heavy ? 0.008 : 0.0028, A.heavy ? 150 : 70);
      if (A.heavy) sfx.heavy(); else sfx.hit();
      this.addHype((A.heavy ? 3.5 : 1.8) * Math.min(3, n));
    }
    return n;
  }

  countHit(n = 1) { this.combo += n; this.comboT = 2.6; this.maxCombo = Math.max(this.maxCombo, this.combo); }

  // --- ульта «Смертельный Тверк» ---
  private startUlt() {
    this.hype = 0; this.pulse = 0; this.vx = 0;
    this.setState('ult');
    sfx.ultStart();
    this.lv.ultFlash();
    this.lv.fx.text(this.x, this.y - 210, 'СМЕРТЕЛЬНЫЙ ТВЕРК!', C.pink, 44, 1500);
    this.lv.fx.money(this.x, this.cy, 14);
  }

  private ult(dt: number, move: number) {
    this.anim = 'twerk';
    // 5 кадров: разворот, раскачка, выброс, волна, стойка. Выброс совпадает с каждой волной урона
    this.animK = this.t < 0.18 ? 0 : this.t < 0.35 ? 0.2 : this.t > 2.26 ? 0.8 : this.pulse > 0.15 ? 0.4 : this.pulse > 0.05 ? 0.6 : 0.2;
    this.vx = move * 120;
    if ((this.ghostT -= dt) <= 0) { this.ghostT = 0.07; this.view.ghost(C.pink, 340); }
    if (this.t > 0.35 && this.t < 2.26 && (this.pulse -= dt) <= 0) {
      this.pulse = 0.24;
      this.lv.fx.ring(this.x, this.y - 60, 40, 390, C.pink, 0.5, 30, 0.72);
      this.lv.fx.ring(this.x, this.y - 60, 20, 300, C.cyan, 0.38, 12, 0.72);
      this.lv.fx.wave(this.x + this.facing * 60, this.y - 74, this.facing, 420);
      this.lv.fx.money(this.x + this.facing * 70, this.y - 74, 6);
      this.lv.shake(0.013, 220); sfx.ultPulse();
      this.lv.ultPulse(this.x, 370, 15 * this.weapon.damage);
    }
    if (this.t > 2.5) { this.invT = 0.5; this.setState('free'); }
  }

  // --- добивание ---
  private startFinish() {
    const f = this.lv.finishTarget();
    if (!f) return;
    this.target = f; this.struck = false;
    this.facing = f.x >= this.x ? 1 : -1;
    this.x = f.x - this.facing * (f.hw + 46); this.y = f.y; this.vx = 0; this.vy = 0;
    this.setState('finish');
    this.lv.slowmo(0.22);
  }

  private finish() {
    this.anim = 'finish'; this.animK = clamp(this.t / 0.46, 0, 1); this.vx = 0; this.vy = 0;
    if (!this.struck && this.t > 0.2) {
      this.struck = true;
      if (this.target && !this.target.dead) {
        this.lv.finisher(this.target, this.facing);
        this.heal(this.maxHp * 0.08); this.addHype(20);
      }
    }
    if (this.t > 0.46) { this.target = null; this.invT = 0.3; this.setState('free'); }
  }

  // --- получение урона ---
  takeHit(h: Hit): boolean {
    if (this.dead) return false;
    if (this.state === 'dash' && this.t < 0.24) { this.perfect(); return false; }
    if (this.invulnerable || cheats.god) return false;
    this.damage(h.dmg);
    if (this.dead) return true;
    this.facing = h.dir > 0 ? -1 : 1;
    this.vx = h.dir * (h.kb ?? 260); if (h.lift) this.vy = h.lift;
    this.invT = 0.62; this.chain = 0; this.combo = 0; this.buffer = null;
    this.setState('hurt');
    this.lv.fx.hit(this.x, this.cy, 0, C.red, !!h.heavy);
    this.lv.hitstop(h.heavy ? 0.09 : 0.05); this.lv.shake(h.heavy ? 0.013 : 0.007, 170); this.lv.hurtFlash();
    return true;
  }

  /** Прямой урон без отбрасывания и мимо неуязвимости (проклятие чучела, огонь) */
  damage(n: number) {
    if (this.dead || cheats.god || this.state === 'ult') return;
    this.hp = Math.max(0, this.hp - n);
    this.view.flash = 0.12; sfx.hurt(); this.addHype(2);
    this.lv.fx.text(this.x, this.y - 165, `-${Math.round(n)}`, C.red, 26);
    if (this.hp <= 0) { this.dead = true; this.setState('dead'); this.vx = -this.facing * 260; this.vy = -330; this.lv.onPlayerDead(); }
  }
}

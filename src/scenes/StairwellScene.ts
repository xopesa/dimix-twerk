import Phaser from 'phaser';
import { buildStairwell } from '../art/backgrounds';
import { C, GROUND, H, W } from '../config/constants';
import { getLevel } from '../config/levels';
import { OUTFITS, OUTFIT_IDS, WEAPONS, WEAPON_IDS } from '../config/weapons';
import { CharacterView } from '../entities/CharacterView';
import { dimixLook } from '../entities/Player';
import { label, muteButton, skew, skewLine } from '../ui/widgets';
import { audioUrls, queueBackground, queueSheets } from '../utils/assets';
import { controls, touch } from '../utils/controls';
import { sfx } from '../utils/sound';
import { run, save, weaponUnlocked } from '../utils/state';

interface Station { x: number; y?: number; hint: string; act: () => void }

/** Чекпоинт: газировка (хил), шкафчик (оружие и одежда), дверь на следующий этаж */
export class StairwellScene extends Phaser.Scene {
  private from = 1;
  private hero!: CharacterView;
  private x = 60;
  private vx = 0;
  private face = 1;
  private goal: Station | null = null;
  private stations: Station[] = [];
  private hint!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private locker: Phaser.GameObjects.Container | null = null;
  private row = 0;
  private leaving = false;
  /** нарисованный подъезд: герой поднимается по ступенькам к верхней двери */
  private art = false;
  private drank = false;

  constructor() { super('Stairwell'); }

  init(d: { from?: number }) { this.from = d.from ?? 1; }

  create() {
    this.x = 60; this.vx = 0; this.goal = null; this.locker = null; this.row = 0; this.leaving = false; this.drank = false; this.face = 1;
    const next = getLevel(this.from + 1);
    this.art = buildStairwell(this, this.from, next.floor);
    this.add.image(0, 0, 'screen').setOrigin(0).setDepth(100).setAlpha(0.7);
    this.cameras.main.fadeIn(300, 11, 10, 20);
    if (this.art) this.x = 130;
    this.stations = this.art ? [
      { x: 305, y: 480, hint: 'F — выпить газировки (полное HP)', act: () => this.drink() },
      { x: 470, y: 480, hint: 'F — тайник в почтовых ящиках: оружие и одежда', act: () => this.openLocker() },
      { x: 1163, y: 250, hint: `F — на ${next.floor} этаж: ${next.name}`, act: () => this.leave() },
    ] : [
      { x: 225, hint: 'F — выпить газировки (полное HP)', act: () => this.drink() },
      { x: 475, hint: 'F — открыть шкафчик: оружие и одежда', act: () => this.openLocker() },
      { x: 1143, hint: `F — на ${next.floor} этаж: ${next.name}`, act: () => this.leave() },
    ];
    this.stations.forEach((s) => this.add.zone(s.x, s.y ?? 440, 150, 260).setInteractive({ useHandCursor: true }).on('pointerdown', () => { if (!this.locker) this.goal = s; }));
    this.hero = new CharacterView(this, 'dimix', this.look(), undefined, 40);
    this.hint = label(this, W / 2, 656, '', 24, C.gold).setOrigin(0.5).setDepth(110);
    this.hpText = label(this, 24, 20, '', 20, C.white).setDepth(110);
    label(this, W / 2, 26, `ЧЕКПОИНТ. ДАЛЬШЕ: ${next.boss.name}`, 24, C.pink).setOrigin(0.5, 0).setDepth(110);
    if (touch.active) label(this, W / 2, 694, 'Нажимай на предметы', 16, 0xb8b0d0, 4).setOrigin(0.5).setDepth(110);
    muteButton(this, W - 24, 20);
    sfx.playTrack(audioUrls[`stairwell_${this.from % 2 ? 1 : 2}`], () => sfx.music(-5, 84));
    // пока игрок отдыхает, подгружаем следующего босса
    queueSheets(this, next.boss.id); queueBackground(this, next.floor); this.load.start();
    save();
  }

  private drink() {
    if (this.drank && run.hp >= 1) return;
    this.drank = true; run.hp = 1; sfx.heal();
    const t = label(this, this.art ? 305 : 225, this.art ? 340 : 300, 'ПШШШ! HP 100%', 26, C.green).setOrigin(0.5).setDepth(110);
    this.tweens.add({ targets: t, y: '-=60', alpha: 0, duration: 1300, onComplete: () => t.destroy() });
  }

  private leave() {
    if (this.leaving) return;
    this.leaving = true; sfx.confirm(); save();
    this.cameras.main.fade(300, 11, 10, 20, true); // force: перебивает ещё идущее проявление
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Level', { floor: this.from + 1 }));
  }

  // ---------- шкафчик ----------
  private openLocker() { sfx.confirm(); this.row = 0; this.drawLocker(); }
  private closeLocker() { this.locker?.destroy(); this.locker = null; save(); sfx.ui(); }

  /** Внизу герой ближе к зрителю и крупнее, на верхней площадке — дальше */
  private look() { return { ...dimixLook(run.weapon, run.outfit), scale: this.art ? 1 + 0.2 * Phaser.Math.Clamp((this.floorAt(this.x) - 364) / 258, 0, 1) : 1 }; }
  private equip() { this.hero.look = this.look(); }
  private floorAt(x: number) { return this.art ? Phaser.Math.Interpolation.Linear([622, 633], Phaser.Math.Clamp((x - 520) / 47, 0, 1)) - 269 * Phaser.Math.Clamp((x - 567) / 453, 0, 1) : GROUND; }

  private pickCard(row: number, i: number) {
    this.row = row;
    if (row === 0) { const id = WEAPON_IDS[i]; if (!id || !weaponUnlocked(id)) { sfx.clang(); return; } run.weapon = id; }
    else { const id = OUTFIT_IDS[i]; if (!id) return; run.outfit = id; }
    sfx.confirm(); this.equip(); this.drawLocker();
  }

  private drawLocker() {
    this.locker?.destroy();
    const c = (this.locker = this.add.container(0, 0).setDepth(150));
    const g = this.add.graphics();
    const block = this.add.zone(0, 0, W, H).setOrigin(0).setInteractive();
    g.fillStyle(0x05040a, 0.86).fillRect(0, 0, W, H);
    c.add([block, g, label(this, W / 2, 34, 'ШКАФЧИК СО ШМОТОМ', 38, C.pink).setOrigin(0.5, 0)]);
    const card = (row: number, i: number, n: number, w: number, y: number, h: number, name: string, desc: string, stats: [string, number][], color: number, on: boolean, locked: string) => {
      const x = W / 2 - (n * (w + 16) - 16) / 2 + i * (w + 16);
      if (on) skew(g, x - 6, y + 7, w, h, 8, color, 0.9);
      skew(g, x, y, w, h, 8, locked ? 0x14121f : 0x1b1730); skewLine(g, x, y, w, h, 8, on ? C.white : locked ? 0x3a3654 : color, on ? 4 : 2);
      const tx = label(this, x + 20, y + 14, name, 17, locked ? 0x77739a : color, 0).setWordWrapWidth(w - 34);
      const td = label(this, x + 18, y + 62, locked || desc, 14, 0xd8d4ea, 0).setWordWrapWidth(w - 34);
      c.add([tx, td]);
      if (!locked) stats.forEach(([s, v], k) => { const yy = y + 112 + k * 24; c.add(label(this, x + 16, yy, s, 13, 0xa8a3c4, 0)); g.fillStyle(0x3a3654).fillRect(x + 92, yy + 4, w - 116, 8); g.fillStyle(color).fillRect(x + 92, yy + 4, (w - 116) * Math.min(1, v), 8); });
      const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }); z.on('pointerdown', () => this.pickCard(row, i)); c.add(z);
    };
    c.add(label(this, 80, 100, `${this.row === 0 ? '> ' : ''}ОРУЖИЕ`, 22, this.row === 0 ? C.gold : 0xa8a3c4));
    WEAPON_IDS.forEach((id, i) => { const w = WEAPONS[id]; card(0, i, 4, 270, 138, 214, w.name, w.desc, [['Урон', w.damage / 1.4], ['Темп', w.speed / 1.35], ['Хват', w.range / 1.8], ['Отброс', w.knockback / 1.9]], w.color, run.weapon === id, weaponUnlocked(id) ? '' : `Откроется после ${w.unlockAfter} этажа`); });
    c.add(label(this, 80, 378, `${this.row === 1 ? '> ' : ''}ОДЕЖДА`, 22, this.row === 1 ? C.gold : 0xa8a3c4));
    OUTFIT_IDS.forEach((id, i) => { const o = OUTFITS[id]; card(1, i, 3, 330, 416, 194, o.name, o.desc, [['HP', o.hp / 145], ['Бег', o.speed / 1.25], ['Рывок', o.dash / 1.25]], [C.pink, C.blue, C.gold][i], run.outfit === id, ''); });
    const ok = label(this, W / 2, 636, touch.active ? '[ ГОТОВО ]' : 'Стрелки — выбор,  F / Enter — [ ГОТОВО ]', 24, C.cyan).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
    ok.on('pointerdown', () => this.closeLocker()); c.add(ok);
  }

  private lockerInput() {
    if (controls.take('confirm') || controls.take('interact') || controls.take('pause')) { this.closeLocker(); return; }
    if (controls.pressed('up') || controls.pressed('down')) { this.row = 1 - this.row; sfx.ui(); this.drawLocker(); return; }
    const d = (controls.pressed('right') ? 1 : 0) - (controls.pressed('left') ? 1 : 0);
    if (!d) return;
    const ids = this.row === 0 ? WEAPON_IDS.filter(weaponUnlocked) : OUTFIT_IDS;
    const cur = (ids as string[]).indexOf(this.row === 0 ? run.weapon : run.outfit);
    const next = ids[(cur + d + ids.length) % ids.length];
    this.pickCard(this.row, (this.row === 0 ? (WEAPON_IDS as string[]) : (OUTFIT_IDS as string[])).indexOf(next));
  }

  update(_t: number, ms: number) {
    const dt = Math.min(ms, 40) / 1000;
    if (this.locker) this.lockerInput();
    else if (!this.leaving) {
      let m = (controls.held('right') ? 1 : 0) - (controls.held('left') ? 1 : 0);
      if (m) this.goal = null;
      if (this.goal) { const d = this.goal.x - this.x; if (Math.abs(d) < 14) { const g = this.goal; this.goal = null; g.act(); } else m = Math.sign(d); }
      this.vx += (m * 340 * OUTFITS[run.outfit].speed - this.vx) * (1 - Math.exp(-dt * 16));
      if (m) this.face = m;
      this.x = Phaser.Math.Clamp(this.x + this.vx * dt, 40, W - 40);
      const s = this.stations.find((q) => Math.abs(q.x - this.x) < 85);
      this.hint.setText(s && !this.locker ? s.hint : '');
      if (s && (controls.take('interact') || controls.take('confirm'))) { this.vx = 0; s.act(); }
      if (controls.pressed('pause')) this.scene.start('Menu');
    }
    this.hpText.setText(`HP ${Math.round(run.hp * 100)}%   ХАЙП ${Math.round(run.hype)}%\n${WEAPONS[run.weapon].name}`);
    const y = this.floorAt(this.x);
    if (this.art) this.hero.look.scale = this.look().scale;
    this.hero.update(dt, this.x, y, this.face, Math.abs(this.vx) > 40 && !this.locker ? 'run' : 'idle', 0, y);
  }
}

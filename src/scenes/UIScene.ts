import Phaser from 'phaser';
import { C, css, H, lerp, W } from '../config/constants';
import type { BossDef } from '../config/levels';
import { dimixLook } from '../entities/Player';
import { TouchPad } from '../ui/touch';
import { ButtonList, label, muteButton, portrait, skew, skewLine } from '../ui/widgets';
import type { Mood } from '../utils/assets';
import { controls, touch } from '../utils/controls';
import { sfx } from '../utils/sound';
import { run } from '../utils/state';
import type { LevelScene } from './LevelScene';

type Txt = Phaser.GameObjects.Text;

/** HUD поверх этажа: HP, хайп, комбо, босс, диалоги, пауза, победа и поражение */
export class UIScene extends Phaser.Scene {
  private lv!: LevelScene;
  private g!: Phaser.GameObjects.Graphics;
  private pad!: TouchPad;
  private hpT!: Txt; private hypeT!: Txt; private wepT!: Txt; private comboT!: Txt; private comboS!: Txt;
  private bossT!: Txt; private goT!: Txt; private hintT!: Txt; private promptT!: Txt;
  private shownHp = 1; private shownBoss = 1; private lastCombo = 0;
  private dlg: { boss: BossDef; i: number; typed: number; done: () => void; box: Phaser.GameObjects.Container; body: Txt } | null = null;
  private list: ButtonList | null = null;
  private modal: Phaser.GameObjects.GameObject[] = [];
  private paused = false;
  private goOn = false;
  private face: { mood: Mood; c: Phaser.GameObjects.Container } | null = null;

  constructor() { super('UI'); }

  create() {
    this.lv = this.scene.get('Level') as LevelScene;
    this.dlg = null; this.list = null; this.modal = []; this.paused = false; this.goOn = false; this.shownBoss = 1; this.lastCombo = 0;
    this.shownHp = this.lv.player.hp / this.lv.player.maxHp;
    this.add.image(0, 0, 'screen').setOrigin(0);
    this.g = this.add.graphics().setDepth(1);
    this.face = null; this.setFace('calm');
    this.hpT = label(this, 138, 27, '', 17, C.white, 4).setDepth(3);
    this.hypeT = label(this, 134, 62, '', 13, C.white, 4).setDepth(3);
    this.wepT = label(this, 122, 88, this.lv.player.weapon.name, 15, this.lv.player.weapon.color, 4).setDepth(3);
    label(this, W / 2, 18, `ЭТАЖ ${this.lv.level.floor} / 8`, 18, 0xd8d4ea, 5).setOrigin(0.5, 0).setDepth(3);
    this.comboT = label(this, W - 40, 150, '', 64, C.gold, 10).setOrigin(1, 0.5).setAngle(-5).setDepth(3);
    this.comboS = label(this, W - 40, 196, '', 20, C.pink, 6).setOrigin(1, 0.5).setAngle(-5).setDepth(3);
    this.bossT = label(this, W / 2, 634, '', 20, C.white, 6).setOrigin(0.5).setDepth(3);
    this.goT = label(this, W - 60, 330, 'ВПЕРЁД >>>', 40, C.cyan, 9).setOrigin(1, 0.5).setDepth(3).setVisible(false);
    this.hintT = label(this, W / 2, 560, '', 28, C.gold, 8).setOrigin(0.5).setDepth(3);
    this.promptT = label(this, 0, 0, 'E  ДОБИТЬ', 26, C.gold, 8).setOrigin(0.5).setDepth(3).setVisible(false);
    this.pad = new TouchPad(this);
    muteButton(this, W - 24, 18);
    label(this, W - 24, 46, 'ПАУЗА', 18, 0xd8d4ea, 5).setOrigin(1, 0).setDepth(200).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.togglePause());
    this.input.on('pointerdown', () => { if (this.dlg) this.nextLine(); });
    this.lv.attachUI(this);
  }

  /** Портрет в HUD: спокойный, побитый при низком HP, кричащий в ульте */
  private setFace(mood: Mood) {
    if (this.face?.mood === mood) return;
    this.face?.c.destroy();
    this.face = { mood, c: portrait(this, 'dimix', dimixLook(run.weapon, run.outfit), 24, 22, 84, C.pink, false, mood).setDepth(2) };
  }
  private get beaten() { return this.lv.player.hp < this.lv.player.maxHp * 0.35; }

  // ---------- вызовы от этажа ----------
  go(on: boolean) { this.goOn = on; }
  hint(s: string) { if (this.hintT.text !== s) this.hintT.setText(s); }
  prompt(p: { x: number; y: number } | null) { this.promptT.setVisible(!!p); if (p) this.promptT.setPosition(p.x, p.y); }

  banner(title: string, sub: string) {
    const c = this.add.container(0, 124).setDepth(20), g = this.add.graphics();
    skew(g, -60, 0, W + 160, 120, 30, C.ink, 0.88); skew(g, -60, 0, W + 160, 5, 2, C.pink); skew(g, -60, 115, W + 160, 5, 2, C.cyan);
    c.add([g, label(this, W / 2, 46, title, 54, C.white, 8).setOrigin(0.5), label(this, W / 2, 94, sub, 24, C.gold, 5).setOrigin(0.5)]);
    c.x = -W;
    this.tweens.chain({ targets: c, tweens: [{ x: 0, duration: 260, ease: 'Expo.easeOut' }, { x: 0, duration: 1000 }, { x: W * 1.2, duration: 260, ease: 'Expo.easeIn' }], onComplete: () => c.destroy() });
  }

  dialog(boss: BossDef, done: () => void) {
    const box = this.add.container(0, 0).setDepth(30);
    this.dlg = { boss, i: -1, typed: 0, done, box, body: null as unknown as Txt };
    this.nextLine();
  }

  private nextLine() {
    const d = this.dlg!;
    const cur = d.boss.lines[d.i];
    if (cur && d.typed < cur.text.length) { d.typed = cur.text.length; d.body.setText(cur.text); return; }
    d.i++; d.typed = 0; d.box.removeAll(true);
    const l = d.boss.lines[d.i];
    if (!l) { this.dlg = null; d.box.destroy(); d.done(); return; }
    const me = l.who === 'dimix', color = me ? C.cyan : d.boss.color, g = this.add.graphics();
    g.fillStyle(0x05040a, 0.5).fillRect(0, 0, W, H);
    skew(g, 60, 470, 1150, 190, 16, C.ink, 0.95); skewLine(g, 60, 470, 1150, 190, 16, color, 4);
    const px = me ? 90 : 1020;
    d.body = label(this, me ? 290 : 104, 536, '', 25, C.white, 0).setWordWrapWidth(870).setLineSpacing(6);
    const face = portrait(this, me ? 'dimix' : d.boss.id, me ? dimixLook(run.weapon, run.outfit) : d.boss.look, px, 440, 170, color, !me, me && this.beaten ? 'hurt' : l.mood);
    d.box.add([g, face,
      label(this, me ? 290 : 104, 490, me ? 'ДИМИКС' : d.boss.name, 26, color, 0), d.body,
      label(this, me ? 1180 : 990, 622, touch.active ? 'Нажми, чтобы продолжить' : '[ENTER] / Пропустить', 16, 0xb8b0d0, 0).setOrigin(1, 0)]);
    // портрет выезжает со своей стороны экрана
    face.x = me ? -300 : 300;
    this.tweens.add({ targets: face, x: 0, duration: 260, ease: 'Back.easeOut' });
    sfx.ui();
  }

  gameOver() {
    this.panel('КРЕДИТ ОТКЛОНЁН', C.red, `Димикс прилёг на ${this.lv.level.floor} этаже`, [
      { text: 'ЕЩЁ РАЗ', cb: () => this.lv.retry() },
      { text: 'В МЕНЮ', cb: () => this.lv.quit() },
    ]);
  }

  victory(s: LevelScene['stats'], combo: number) {
    this.panel('ПУТЬ ТВЕРКА ПРОЙДЕН', C.gold, `Пайшанбе повержен.  Бой: ${s.time.toFixed(0)} с   Макс. комбо: x${combo}   Идеальных уворотов: ${s.perfects}`, [
      { text: 'В МЕНЮ', cb: () => this.lv.quit() },
      { text: 'РЕВАНШ', cb: () => this.lv.retry() },
    ]);
    this.modal.push(this.add.particles(0, 0, 'bill', { x: { min: 0, max: W }, y: -20, lifespan: 5000, speedY: { min: 120, max: 260 }, speedX: { min: -50, max: 50 }, rotate: { min: 0, max: 360 }, frequency: 60 }).setDepth(41));
  }

  private togglePause() {
    if (this.dlg || (this.list && !this.paused) || (this.lv.frozen && !this.paused)) return;
    if (this.paused) { this.paused = false; this.closePanel(); this.lv.frozen = false; return; }
    this.paused = true; this.lv.frozen = true;
    this.panel('ПАУЗА', C.cyan, 'Перекур на лестнице', [
      { text: 'ПРОДОЛЖИТЬ', cb: () => this.togglePause() },
      { text: 'ЗАНОВО ЭТАЖ', cb: () => this.lv.retry() },
      { text: 'В МЕНЮ', cb: () => this.lv.quit() },
    ]);
  }

  private panel(title: string, color: number, sub: string, entries: { text: string; cb: () => void }[]) {
    this.closePanel(); controls.clear();
    const g = this.add.graphics().setDepth(40);
    g.fillStyle(0x05040a, 0.82).fillRect(0, 0, W, H); skew(g, -40, 170, W + 120, 150, 40, C.ink, 0.95); skew(g, -40, 170, W + 120, 5, 2, color); skew(g, -40, 315, W + 120, 5, 2, color);
    const t = label(this, W / 2, 225, title, 70, color, 10).setOrigin(0.5).setDepth(42).setShadow(0, 0, css(color), 22, true, false);
    this.tweens.add({ targets: t, scale: { from: 1.6, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    this.modal = [g, t, label(this, W / 2, 288, sub, 21, C.white, 4).setOrigin(0.5).setDepth(42)];
    this.list = new ButtonList(this, entries, W / 2 - 170, 370, 330, 58, 1, 18, 25, 43);
  }

  private closePanel() { this.list?.destroy(); this.list = null; this.modal.forEach((o) => o.destroy()); this.modal = []; }

  // ---------- кадр ----------
  update(_t: number, ms: number) {
    const dt = Math.min(ms, 40) / 1000, p = this.lv.player;
    if (!p) return;
    if (this.dlg) {
      const l = this.dlg.boss.lines[this.dlg.i];
      if (this.dlg.typed < l.text.length) { this.dlg.typed = Math.min(l.text.length, this.dlg.typed + dt * 48); this.dlg.body.setText(l.text.slice(0, Math.floor(this.dlg.typed))); }
      if (controls.take('confirm')) this.nextLine();
    } else if (controls.take('pause')) this.togglePause();
    this.list?.update();

    this.setFace(p.state === 'ult' ? 'shout' : this.beaten ? 'hurt' : 'calm');
    const g = this.g.clear();
    const hp = p.hp / p.maxHp; this.shownHp = lerp(this.shownHp, hp, 1 - Math.exp(-dt * 4));
    skew(g, 116, 24, 350, 28, 10, C.ink, 0.92); skew(g, 120, 28, 340 * Math.max(0, this.shownHp), 20, 7, C.white);
    skew(g, 120, 28, 340 * hp, 20, 7, hp < 0.3 && Math.sin(this.time.now / 90) > 0 ? 0xff8a94 : C.red); skewLine(g, 116, 24, 350, 28, 10, C.white, 2);
    const full = p.hype >= 100, hc = full && Math.sin(this.time.now / 70) > 0 ? C.white : C.pink;
    skew(g, 116, 60, 280, 20, 7, C.ink, 0.92); skew(g, 119, 63, 274 * (p.hype / 100), 14, 5, hc); skewLine(g, 116, 60, 280, 20, 7, full ? C.cyan : C.pink, 2);
    this.hpT.setText(`HP ${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.hypeT.setText(full ? 'ХАЙП 100%   Q — ТВЕРК!' : `ХАЙП ${Math.floor(p.hype)}%`);
    if (p.invertT > 0 || p.slowT > 0) this.wepT.setText(p.invertT > 0 ? 'УПРАВЛЕНИЕ ПЕРЕПУТАНО!' : 'ЗАМЕДЛЕН').setColor(css(C.violet)); else this.wepT.setText(p.weapon.name).setColor(css(p.weapon.color));

    if (p.combo !== this.lastCombo) { this.lastCombo = p.combo; this.comboT.setText(p.combo > 1 ? `x${p.combo}` : ''); this.comboS.setText(p.combo < 2 ? '' : p.combo < 10 ? 'КОМБО' : p.combo < 20 ? 'ЖАРКО!' : p.combo < 40 ? 'БЕЗУМИЕ!' : 'ЛЕГЕНДА!'); this.comboT.setScale(1.3); }
    this.comboT.setScale(lerp(this.comboT.scale, 1, 1 - Math.exp(-dt * 12)));

    const b = this.lv.boss;
    this.bossT.setVisible(!!b?.active);
    if (b?.active) {
      const w = touch.active ? 460 : 760, x = W / 2 - w / 2 + (touch.active ? -40 : 0), k = Math.max(0, b.hp / b.maxHp); this.shownBoss = lerp(this.shownBoss, k, 1 - Math.exp(-dt * 3));
      skew(g, x - 5, 652, w + 10, 32, 10, C.ink, 0.94); skew(g, x, 657, w * this.shownBoss, 22, 7, C.white); skew(g, x, 657, w * k, 22, 7, b.def.color); skewLine(g, x - 5, 652, w + 10, 32, 10, C.white, 2);
      g.fillStyle(C.ink).fillRect(x + w / 2 + 2, 657, 3, 22);
      this.bossT.setText(`${b.def.name}  •  ${b.def.title}`).setX(x + w / 2);
    }
    this.goT.setVisible(this.goOn && Math.sin(this.time.now / 130) > -0.5);
    this.pad.visible = !this.dlg && !this.list;
    this.pad.update(p.hype);
  }
}

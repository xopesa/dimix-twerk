import Phaser from 'phaser';
import { buildMenuBackground } from '../art/backgrounds';
import { C, css, FONT, H, W } from '../config/constants';
import { LEVELS } from '../config/levels';
import { CharacterView } from '../entities/CharacterView';
import { dimixLook } from '../entities/Player';
import { ButtonList, label, muteButton } from '../ui/widgets';
import { audioUrls, spriteOf } from '../utils/assets';
import { controls, touch } from '../utils/controls';
import { sfx } from '../utils/sound';
import { newRun, run } from '../utils/state';

const HELP: [string, string][] = [
  ['A / D или стрелки', 'движение'],
  ['Space', 'прыжок и двойной прыжок (S + Space — спрыгнуть)'],
  ['J / ЛКМ', 'лёгкая атака, комбо J J J'],
  ['K / ПКМ', 'тяжёлая: пробивает блок. J J K — подброс'],
  ['Shift / L', 'рывок. Перед самым ударом: +15% хайпа'],
  ['E', 'добить оглушённого: лечит, +20% хайпа'],
  ['Q / U', '«Смертельный Тверк» при 100% хайпа'],
  ['F', 'взаимодействие на лестнице'],
  ['Esc / P,  M', 'пауза, звук'],
  ['Геймпад', 'X, Y — удары, A — прыжок, B — рывок, LB — добить, RB — ульта'],
];

export class MenuScene extends Phaser.Scene {
  private list?: ButtonList;
  private hero: CharacterView | null = null;
  /** есть ли готовая обложка: на ней уже нарисованы логотип и Димикс */
  private art = false;
  private panel: Phaser.GameObjects.GameObject[] = [];
  private pose = 0;

  constructor() { super('Menu'); }

  create() {
    this.panel = []; this.pose = 0;
    this.art = this.textures.exists('img_main_menu');
    if (this.art) this.buildCover(); else this.buildProcedural();
    label(this, 310, H - 36, 'Enter — выбрать, стрелки — перемещение', 15, 0xb8b0d0, 4).setDepth(20).setVisible(!touch.active);
    muteButton(this, W - 24, 20);
    this.main();
    sfx.playTrack(audioUrls.main_menu, () => sfx.music(0, 112));
  }

  private buildCover() {
    // живой Димикс в стойке idle рядом с кнопками (на самой обложке он нарисован)
    this.hero = spriteOf.dimix ? new CharacterView(this, 'dimix', { ...dimixLook(run.weapon, run.outfit), scale: 1.2 }, undefined, 5) : null;
    this.add.image(W / 2, H / 2, 'img_main_menu').setDisplaySize(W, H).setDepth(-100);
    // лёгкое затемнение слева под кнопки
    this.add.graphics().setDepth(-90).fillGradientStyle(0x05040a, 0x05040a, 0x05040a, 0x05040a, 0, 0, 0.8, 0).fillRect(0, 300, 640, H - 300);
  }

  /** Запасной вариант, если обложка не загрузилась */
  private buildProcedural() {
    buildMenuBackground(this);
    this.add.image(0, 0, 'screen').setOrigin(0).setDepth(100);
    const g1 = this.add.image(900, 560, 'glow').setScale(5, 1.4).setTint(C.pink).setBlendMode('ADD').setAlpha(0.6);
    this.tweens.add({ targets: g1, alpha: 0.25, duration: 900, yoyo: true, repeat: -1 });
    this.hero = new CharacterView(this, 'dimix', { ...dimixLook(run.weapon, run.outfit), scale: 2.75 }, undefined, 5);
    this.add.particles(0, 0, 'bill', { x: { min: 500, max: W }, y: -20, lifespan: 7000, speedY: { min: 60, max: 130 }, speedX: { min: -40, max: 40 }, rotate: { min: 0, max: 360 }, scale: { min: 0.6, max: 1.2 }, alpha: 0.75, frequency: 420 }).setDepth(4);

    const title = (s: string, y: number, size: number, color: string, edge: string) => {
      const t = this.add.text(64, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: edge, strokeThickness: 12 }).setShadow(0, 0, edge, 26, true, false).setAngle(-2).setDepth(20);
      return t;
    };
    const t1 = title('DIMIX', 66, 132, '#ffffff', css(C.pink));
    const grad = t1.context.createLinearGradient(0, 0, 0, t1.height); grad.addColorStop(0.2, '#fff3b0'); grad.addColorStop(0.55, '#ffb020'); grad.addColorStop(0.8, '#ff2a78'); t1.setFill(grad);
    title('ПУТЬ ТВЕРКА', 214, 54, css(C.cyan), '#0b0a14');
    label(this, 70, 40, 'ИНДИ-АРКАДА  •  18+  •  8 ЭТАЖЕЙ БЕЗ ЛИФТА', 17, C.gold).setDepth(20);
  }

  private show(list: ButtonList) { this.list?.destroy(); this.panel.forEach((o) => o.destroy()); this.panel = []; this.list = list; }

  private go(floor: number) {
    newRun();
    if (touch.active && !this.scale.isFullscreen) { try { this.scale.startFullscreen(); } catch { /* iOS не поддерживает */ } }
    this.list!.enabled = false;
    this.cameras.main.fadeOut(260, 11, 10, 20);
    this.cameras.main.once('camerafadeoutcomplete', () => { if (floor === 1) this.scene.start('Level', { floor }); else this.scene.start('Stairwell', { from: floor - 1 }); });
  }

  private main() {
    this.hero?.setAlpha(1);
    this.show(new ButtonList(this, [
      { text: 'НАЧАТЬ ИГРУ', cb: () => this.go(1) },
      { text: 'ВЫБОР ЭТАЖА', cb: () => this.floors() },
      { text: 'УПРАВЛЕНИЕ', cb: () => this.help() },
    ], 72, 362, 360, 60, 1, 18, 26, 20));
  }

  private back(y: number) { return { text: '< НАЗАД', cb: () => this.main(), y }; }

  private floors() {
    if (this.art) this.hero?.setAlpha(0);
    this.show(new ButtonList(this, [
      ...LEVELS.map((l) => ({ text: l.floor <= run.unlocked ? `${l.floor}. ${l.name}` : `${l.floor}. ЗАКРЫТО`, enabled: l.floor <= run.unlocked, cb: () => this.go(l.floor) })),
      this.back(0),
    ], 72, 340, 350, 50, 2, 12, 17, 20));
  }

  private help() {
    if (this.art) this.hero?.setAlpha(0);
    this.show(new ButtonList(this, [this.back(0)], 72, 660, 200, 44, 1, 10, 20, 32));
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(C.ink, 0.93).fillRect(56, 328, 800, 322); g.lineStyle(3, C.cyan).strokeRect(56, 328, 800, 322);
    this.panel.push(g);
    HELP.forEach(([k, d], i) => this.panel.push(label(this, 76, 336 + i * 31, k, 16, C.gold, 0).setDepth(31), label(this, 270, 336 + i * 31, d, 16, C.white, 0).setDepth(31)));
  }

  update(_t: number, ms: number) {
    const dt = Math.min(ms, 40) / 1000;
    this.pose += dt;
    if (this.art) { this.hero?.update(dt, 556, 664, 1, 'idle', 0, 664); this.list?.update(); if (controls.pressed('pause')) this.main(); return; }
    const seq = ['idle', 'idle', 'a1', 'a2', 'a3', 'idle', 'cast', 'heavy'];
    const p = (this.pose / 0.55) % seq.length;
    this.hero?.update(dt, 900, 668, -1, seq[Math.floor(p)], p % 1, 668);
    this.list?.update();
    if (controls.pressed('pause')) this.main();
  }
}

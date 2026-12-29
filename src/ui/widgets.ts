import Phaser from 'phaser';
import { drawRig, poseFor, type Look } from '../art/rig';
import { C, css, FONT } from '../config/constants';
import { BOSS_MOODS, MOODS, type BossMood, type Mood } from '../utils/assets';
import { controls } from '../utils/controls';
import { sfx } from '../utils/sound';

export function label(scene: Phaser.Scene, x: number, y: number, s: string, size = 20, color: number = C.white, stroke = 6) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color: css(color), stroke: '#0b0a14', strokeThickness: stroke });
}

/** Скошенная плашка в духе комикса */
export function skew(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, k: number, color: number, alpha = 1) {
  if (w < 1) return; // вырожденный многоугольник рисуется с артефактами
  g.fillStyle(color, alpha);
  g.fillPoints([new Phaser.Math.Vector2(x + k, y), new Phaser.Math.Vector2(x + w + k, y), new Phaser.Math.Vector2(x + w, y + h), new Phaser.Math.Vector2(x, y + h)], true);
}
export function skewLine(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, k: number, color: number, lw = 3) {
  g.lineStyle(lw, color);
  g.strokePoints([new Phaser.Math.Vector2(x + k, y), new Phaser.Math.Vector2(x + w + k, y), new Phaser.Math.Vector2(x + w, y + h), new Phaser.Math.Vector2(x, y + h)], true, true);
}

export interface Entry { text: string; cb: () => void; enabled?: boolean }

/** Вертикальный или сеточный список кнопок: мышь, тач, клавиатура, геймпад */
export class ButtonList {
  private items: { g: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone; e: Entry; x: number; y: number }[] = [];
  private sel = 0;
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  enabled = true;

  constructor(scene: Phaser.Scene, entries: Entry[], x: number, y: number, private w = 340, private h = 54, private cols = 1, gap = 14, size = 24, depth = 0) {
    entries.forEach((e, i) => {
      const bx = x + (i % cols) * (w + gap + 10), by = y + Math.floor(i / cols) * (h + gap);
      const g = scene.add.graphics().setDepth(depth);
      const t = label(scene, bx + w / 2 + 6, by + h / 2, e.text, size, e.enabled === false ? 0x6a6685 : C.white, 4).setOrigin(0.5).setDepth(depth + 1);
      const zone = scene.add.zone(bx, by, w + 12, h).setOrigin(0).setDepth(depth + 2).setInteractive({ useHandCursor: e.enabled !== false });
      zone.on('pointerover', () => { if (this.enabled && e.enabled !== false) this.select(i); });
      zone.on('pointerdown', () => { if (this.enabled) { this.select(i); this.fire(); } });
      this.items.push({ g, t, zone, e, x: bx, y: by });
      this.objects.push(g, t, zone);
    });
    this.sel = Math.max(0, entries.findIndex((e) => e.enabled !== false));
    this.redraw();
  }

  private select(i: number) {
    if (i === this.sel || !this.items[i] || this.items[i].e.enabled === false) return;
    this.sel = i; sfx.ui(); this.redraw();
  }
  private fire() { const it = this.items[this.sel]; if (it.e.enabled !== false) { sfx.confirm(); it.e.cb(); } }

  update() {
    if (!this.enabled) return;
    if (controls.pressed('down')) this.select(this.sel + this.cols);
    if (controls.pressed('up')) this.select(this.sel - this.cols);
    if (controls.pressed('right') && this.cols > 1) this.select(this.sel + 1);
    if (controls.pressed('left') && this.cols > 1) this.select(this.sel - 1);
    if (controls.take('confirm')) this.fire();
  }

  setText(i: number, s: string, color: number = C.white) { this.items[i]?.t.setText(s).setColor(css(color)); }

  private redraw() {
    this.items.forEach(({ g, t, x, y, e }, i) => {
      const on = i === this.sel, off = e.enabled === false;
      g.clear();
      if (on) skew(g, x - 6, y + 6, this.w, this.h, 14, C.cyan, 0.9);
      skew(g, x, y, this.w, this.h, 14, off ? 0x1a1728 : on ? C.pink : C.panel, 0.94);
      skewLine(g, x, y, this.w, this.h, 14, off ? 0x3a3654 : on ? C.white : C.pink, 3);
      t.setScale(on ? 1.06 : 1);
    });
  }

  destroy() { this.objects.forEach((o) => o.destroy()); this.items = []; this.enabled = false; }
}

/** Портрет: эмоция из листа emo_<id>, картинка portrait_<id> из манифеста или голова процедурного рига */
export function portrait(scene: Phaser.Scene, id: string, look: Look, x: number, y: number, size: number, color: number, flip = false, mood: Mood | BossMood = 'calm') {
  const c = scene.add.container(0, 0);
  const bg = scene.add.graphics();
  bg.fillStyle(C.ink); bg.fillRect(x - 5, y - 5, size + 10, size + 10);
  bg.fillGradientStyle(color, color, C.panel, C.panel, 0.75); bg.fillRect(x, y, size, size);
  c.add(bg);
  if (scene.textures.exists(`emo_${id}`)) c.add(scene.add.image(x, y, `emo_${id}`, (id === 'dimix' ? MOODS : BOSS_MOODS as Record<string, number>)[mood as Mood] ?? 0).setOrigin(0).setDisplaySize(size, size));
  else if (scene.textures.exists(`portrait_${id}`)) c.add(scene.add.image(x, y, `portrait_${id}`).setOrigin(0).setDisplaySize(size, size));
  else {
    const g = scene.add.graphics();
    const k = size / 74;
    drawRig(g, { ...look, scale: 1, bulk: Math.min(1.3, look.bulk ?? 1), weapon: 'none' }, poseFor('idle', 0, 0), { time: 0 });
    g.setPosition(x + size / 2 - (flip ? -14 : 14) * k, y + size / 2 + 148 * k).setScale(flip ? -k : k, k);
    const m = scene.make.graphics({}, false); m.fillStyle(0xffffff); m.fillRect(x, y, size, size);
    g.setMask(m.createGeometryMask());
    c.add(g);
    c.once('destroy', () => m.destroy());
  }
  const fr = scene.add.graphics(); fr.lineStyle(4, color); fr.strokeRect(x, y, size, size);
  c.add(fr);
  return c;
}

/** Кнопка звука, одинаковая на всех экранах */
export function muteButton(scene: Phaser.Scene, x: number, y: number) {
  const t = label(scene, x, y, '', 18, C.cyan, 5).setOrigin(1, 0).setDepth(200).setInteractive({ useHandCursor: true });
  const sync = () => t.setText(sfx.muted ? 'ЗВУК: ВЫКЛ' : 'ЗВУК: ВКЛ').setColor(css(sfx.muted ? 0x8a86a5 : C.cyan));
  t.on('pointerdown', () => { sfx.toggleMute(); sync(); });
  const upd = () => { if (controls.take('mute')) { sfx.toggleMute(); sync(); } };
  scene.events.on('update', upd);
  scene.events.once('shutdown', () => scene.events.off('update', upd));
  sync();
  return t;
}

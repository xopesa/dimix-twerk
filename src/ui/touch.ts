import Phaser from 'phaser';
import { C, FONT } from '../config/constants';
import { controls, touch, type Action } from '../utils/controls';

interface Btn { x: number; y: number; r: number; text: string; acts: Action[]; color: number; label: Phaser.GameObjects.Text; down: boolean }

/** Экранные кнопки. Опрашиваем все касания каждый кадр: палец можно вести с кнопки на кнопку */
export class TouchPad {
  private g: Phaser.GameObjects.Graphics;
  private btns: Btn[] = [];
  visible = true;

  constructor(private scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(90);
    const add = (x: number, y: number, r: number, text: string, acts: Action[], color: number, size = 24) =>
      this.btns.push({ x, y, r, text, acts, color, down: false, label: scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color: '#ffffff' }).setOrigin(0.5).setDepth(91).setAlpha(0.9) });
    add(92, 610, 62, '◀', ['left'], C.cyan, 34);
    add(238, 610, 62, '▶', ['right'], C.cyan, 34);
    add(165, 500, 38, '▼', ['down'], C.cyan, 22);
    add(1050, 622, 60, 'УДАР', ['light'], C.pink, 22);
    add(1186, 584, 58, 'СИЛА', ['heavy'], C.orange, 22);
    add(930, 646, 48, 'РЫВОК', ['dash'], C.cyan, 16);
    add(1074, 494, 50, 'ПРЫГ', ['jump'], C.green, 19);
    add(1200, 452, 46, 'E / F', ['finish', 'interact'], C.gold, 19);
    add(962, 532, 42, 'УЛЬТА', ['ult'], C.violet, 15);
    // Быстрый тап короче кадра тоже должен сработать
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.on && p.wasTouch) this.hit(p)?.acts.forEach((a) => controls.press(a)); });
    scene.events.once('shutdown', () => controls.virtual.clear());
  }

  private get on() { return touch.active && this.visible; }
  private hit(p: Phaser.Input.Pointer) { return this.btns.find((b) => Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) < b.r * 1.18); }

  update(hype: number) {
    this.g.clear(); controls.virtual.clear();
    const on = this.on;
    const active = new Set<Btn>();
    if (on) for (const p of this.scene.input.manager.pointers) if (p.isDown && p.wasTouch) { const b = this.hit(p); if (b) active.add(b); }
    for (const b of this.btns) {
      b.label.setVisible(on);
      if (!on) { b.down = false; continue; }
      const d = active.has(b);
      if (d) b.acts.forEach((a) => controls.virtual.add(a));
      b.down = d;
      const ready = b.acts[0] !== 'ult' || hype >= 100;
      this.g.fillStyle(d ? b.color : C.ink, d ? 0.55 : 0.4).fillCircle(b.x, b.y, b.r);
      this.g.lineStyle(4, b.color, ready ? 0.95 : 0.3).strokeCircle(b.x, b.y, b.r);
      b.label.setAlpha(ready ? 0.95 : 0.35);
    }
  }
}

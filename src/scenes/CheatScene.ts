import Phaser from 'phaser';
import { C, H, W } from '../config/constants';
import { ButtonList, label, skew, skewLine } from '../ui/widgets';
import { cheats } from '../utils/cheats';
import { controls } from '../utils/controls';
import { sfx } from '../utils/sound';

const PW = 520, PH = 330, PX = (W - PW) / 2, PY = (H - PH) / 2;

/** Чит-панель поверх любого экрана: Shift + P. Пока открыта, остальные сцены стоят на паузе */
export class CheatScene extends Phaser.Scene {
  private list: ButtonList | null = null;
  private box: Phaser.GameObjects.GameObject[] = [];
  private stopped: string[] = [];
  private badge!: Phaser.GameObjects.Text;

  constructor() { super('Cheats'); }

  create() {
    this.badge = label(this, 20, H - 12, '', 15, C.gold, 5).setOrigin(0, 1).setAlpha(0.85);
    this.sync();
  }

  private texts() { return [`УБИТЬ С 1 УДАРА: ${cheats.oneHit ? 'ВКЛ' : 'ВЫКЛ'}`, `БЕССМЕРТИЕ: ${cheats.god ? 'ВКЛ' : 'ВЫКЛ'}`]; }

  private sync() {
    this.texts().forEach((s, i) => this.list?.setText(i, s, (i ? cheats.god : cheats.oneHit) ? C.gold : C.white));
    const on = [cheats.oneHit && '1 УДАР', cheats.god && 'БЕССМЕРТИЕ'].filter(Boolean);
    this.badge.setText(on.length ? `ЧИТЫ: ${on.join(' + ')}` : '');
  }

  private open() {
    this.stopped = this.scene.manager.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cheats');
    this.stopped.forEach((k) => this.scene.pause(k));
    this.scene.bringToTop();
    controls.clear(); sfx.confirm();
    const g = this.add.graphics();
    g.fillStyle(0x05040a, 0.72).fillRect(0, 0, W, H);
    skew(g, PX + 8, PY + 10, PW, PH, 18, C.pink, 0.9); skew(g, PX, PY, PW, PH, 18, C.ink, 0.98); skewLine(g, PX, PY, PW, PH, 18, C.cyan, 4);
    const close = label(this, W / 2, PY + PH - 34, 'SHIFT + P — ЗАКРЫТЬ', 18, 0xb8b0d0, 4).setOrigin(0.5).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.close());
    this.box = [g, label(this, W / 2, PY + 46, 'ЧИТ-ПАНЕЛЬ', 38, C.cyan, 7).setOrigin(0.5), close];
    const [hit, god] = this.texts();
    this.list = new ButtonList(this, [
      { text: hit, cb: () => { cheats.oneHit = !cheats.oneHit; this.sync(); } },
      { text: god, cb: () => { cheats.god = !cheats.god; this.sync(); } },
    ], W / 2 - 216, PY + 92, 420, 62, 1, 18, 24, 2);
    this.sync();
  }

  private close() {
    this.list?.destroy(); this.list = null;
    this.box.forEach((o) => o.destroy()); this.box = [];
    this.stopped.forEach((k) => this.scene.resume(k)); this.stopped = [];
    controls.clear(); sfx.ui();
  }

  update() {
    const toggle = controls.take('cheat');
    if (!this.list) { if (toggle) this.open(); return; }
    if (toggle || controls.take('pause')) { this.close(); return; }
    this.list.update();
  }
}

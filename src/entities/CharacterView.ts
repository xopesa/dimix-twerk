import Phaser from 'phaser';
import { blendPose, drawRig, poseFor, squash, type Look, type Pose } from '../art/rig';
import { C, FONT, GROUND } from '../config/constants';
import { spriteMeta } from '../utils/assets';

/** Если в манифесте нет нужной анимации, берём ближайшую по смыслу */
const FALLBACK: Record<string, string[]> = {
  a1: ['attack'], a2: ['a1', 'attack'], a3: ['a1', 'attack'], heavy: ['a3', 'attack'], launch: ['heavy', 'attack'], air: ['a1', 'attack'], slam: ['heavy', 'attack'],
  windup: ['idle'], strike: ['attack'], throw: ['attack'], aim: ['windup', 'idle'], cast: ['ult', 'attack'], spin: ['ult', 'attack'], twerk: ['ult'], finish: ['heavy', 'attack'],
  launched: ['hurt'], fall: ['jump'], dash: ['run'], dance: ['run'], block: ['idle'], sleep: ['dizzy', 'idle'], dummy: ['idle'], dizzy: ['hurt'],
};

/**
 * Действия, где кадр зависит от прогресса k (0..1), а не от времени: удар на спрайте
 * совпадает с моментом урона при любой скорости оружия.
 * Запись: [анимация листа, [с какого k, номер кадра в ней], ...]
 */
const TIMED: Record<string, [string, ...[number, number][]]> = {
  a1: ['attack_light', [0, 0], [0.22, 1]],
  a2: ['attack_light', [0, 3], [0.22, 2]],
  a3: ['attack_light', [0, 0], [0.26, 2], [0.5, 1]],
  air: ['attack_light', [0, 0], [0.2, 1]],
  heavy: ['attack_heavy', [0, 0], [0.18, 1], [0.42, 2], [0.8, 3]],
  launch: ['attack_heavy', [0, 3], [0.3, 1]],
  slam: ['attack_heavy', [0, 1]],
  finish: ['attack_heavy', [0, 1], [0.4, 2], [0.85, 3]],
  jump: ['run', [0, 1]],
  fall: ['run', [0, 0]],
  dash: ['run', [0, 3]],
  dizzy: ['hurt', [0, 1]],
  twerk: ['ult_twerk', [0, 0], [0.2, 1], [0.4, 2], [0.6, 3], [0.8, 4]],
};

/**
 * Внешний вид бойца. Рисует процедурный риг, а если в public/assets/manifest.json
 * описан спрайт-шит с этим id — играет его. Геймплейный код разницы не видит.
 */
export class CharacterView {
  readonly root: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.Graphics;
  private sprite?: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private playing = '';
  private pose: Pose;
  private time = Math.random() * 5;
  label?: Phaser.GameObjects.Text;
  flash = 0;
  tintColor: number | null = null;

  constructor(private scene: Phaser.Scene, readonly id: string, public look: Look, name?: string, depth = 30) {
    const s = look.scale ?? 1;
    this.shadow = scene.add.ellipse(0, 0, 74 * s * Math.sqrt(look.bulk ?? 1), 15, 0x000000, 0.45).setDepth(10);
    this.body = scene.add.graphics();
    this.root = scene.add.container(0, 0, [this.body]).setDepth(depth);
    if (scene.textures.exists(`spr_${id}`)) {
      this.sprite = scene.add.sprite(0, 0, `spr_${id}`);
      this.fit(this.sprite);
      this.root.add(this.sprite);
    }
    if (name) this.label = scene.add.text(0, 0, name, { fontFamily: FONT, fontSize: '13px', color: '#ffffff', stroke: '#0b0a14', strokeThickness: 5 }).setOrigin(0.5, 1).setAlpha(0.85).setDepth(depth + 1);
    this.pose = poseFor('idle', 0, 0);
  }

  get height() { return 158 * (this.look.scale ?? 1); }

  update(dt: number, x: number, y: number, facing: number, anim: string, k: number, floorY = GROUND) {
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt);
    const fast = ['a1', 'a2', 'a3', 'heavy', 'launch', 'air', 'slam', 'strike', 'throw', 'finish', 'dash', 'twerk', 'run', 'hurt'].includes(anim);
    blendPose(this.pose, poseFor(anim, k, this.time), 1 - Math.exp(-dt * (fast ? 34 : 15)));
    const sq = squash(this.flash);
    const spin = anim === 'spin' ? Math.cos(this.time * 24) || 0.1 : 1;
    this.root.setPosition(x, y).setScale(facing * spin * sq, 2 - sq);
    this.shadow.setPosition(x, floorY + 3).setScale(Phaser.Math.Clamp(1 - (floorY - y) / 420, 0.35, 1), 1);
    this.label?.setPosition(x, y - this.height - 14);
    if (this.sprite) { this.playSprite(anim, k, dt); return; }
    this.body.clear();
    drawRig(this.body, this.look, this.pose, { flat: this.flash > 0.05 ? C.white : this.tintColor ?? undefined, time: this.time });
  }

  /** Ставит ступни на пол и приводит кадр к росту персонажа в игре */
  private fit(s: Phaser.GameObjects.Sprite) {
    const m = spriteMeta[s.texture.key] ?? { originY: 1, scale: 1 };
    s.setOrigin(0.5, m.originY).setScale(m.scale * (this.look.scale ?? 1));
  }

  private playSprite(anim: string, k: number, dt: number) {
    const s = this.sprite!;
    const timed = TIMED[anim];
    const strip = timed && this.scene.anims.get(`${this.id}:${timed[0]}`);
    if (strip) {
      const [, ...cuts] = timed;
      const n = (cuts as [number, number][]).reduce((f, [from, i]) => (k >= from - 1e-6 ? i : f), 0);
      const fr = strip.frames[Math.min(n, strip.frames.length - 1)];
      s.stop(); s.setTexture(fr.textureKey, fr.textureFrame);
      this.playing = '';
    } else for (const n of [anim, ...(FALLBACK[anim] ?? []), 'idle']) {
      const key = `${this.id}:${n}`;
      if (this.scene.anims.exists(key)) { if (this.playing !== key) { this.playing = key; s.play(key); } break; }
    }
    // в хитстопе и паузе спрайт замирает вместе с боем
    s.anims.timeScale = dt < 0.001 ? 0 : 1;
    this.fit(s);
    if (this.flash > 0.05) s.setTintFill(0xffffff); else if (this.tintColor !== null) s.setTintFill(this.tintColor); else s.clearTint();
  }

  /** Неоновый послеобраз для рывков */
  ghost(color: number, life = 260) {
    let o: Phaser.GameObjects.Graphics | Phaser.GameObjects.Sprite;
    let k = 1;
    if (this.sprite) { o = this.scene.add.sprite(0, 0, this.sprite.texture.key, this.sprite.frame.name).setTintFill(color); this.fit(o); k = this.sprite.scaleX; }
    else { o = this.scene.add.graphics(); drawRig(o, this.look, this.pose, { flat: color, time: this.time }); }
    o.setPosition(this.root.x, this.root.y).setScale(this.root.scaleX * k, this.root.scaleY * k).setDepth(25).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: o, alpha: 0, duration: life, onComplete: () => o.destroy() });
  }

  setAlpha(a: number) { this.root.setAlpha(a); this.shadow.setAlpha(a * 0.45); this.label?.setAlpha(a * 0.85); }

  destroy() { this.root.destroy(); this.shadow.destroy(); this.label?.destroy(); }
}

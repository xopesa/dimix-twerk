import Phaser from 'phaser';
import { buildCommonTextures } from '../art/backgrounds';
import { C, H, W } from '../config/constants';
import { label } from '../ui/widgets';
import { assetUrl, audioUrls, spriteMeta } from '../utils/assets';

interface SheetDef {
  url: string;
  frameWidth: number;
  frameHeight: number;
  /** линия пола внутри кадра, px от верха (по умолчанию нижний край) */
  ground?: number;
  /** масштаб в игре */
  scale?: number;
  /** чей это дополнительный лист (например, отдельный ряд ульты) */
  owner?: string;
  /** имя анимации → [первый кадр, последний кадр, fps, зациклить] */
  anims: Record<string, [number, number, number, boolean?]>;
}
interface Manifest {
  images?: Record<string, string>;
  audio?: Record<string, string>;
  sprites?: Record<string, SheetDef>;
  emotions?: Record<string, { url: string; frameWidth: number; frameHeight: number }>;
  portraits?: Record<string, string>;
  backgrounds?: Record<string, string>;
}

/**
 * Загрузка ассетов из public/assets/manifest.json.
 * Всё, чего нет в манифесте или что не загрузилось, рисуется процедурно.
 */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() { this.load.json('manifest', assetUrl('manifest.json')); }

  create() {
    buildCommonTextures(this);
    const m = (this.cache.json.get('manifest') ?? {}) as Manifest;
    const sprites = Object.entries(m.sprites ?? {});
    for (const [id, u] of Object.entries(m.images ?? {})) this.load.image(`img_${id}`, assetUrl(u));
    for (const [id, u] of Object.entries(m.audio ?? {})) audioUrls[id] = assetUrl(u);
    for (const [id, s] of sprites) this.load.spritesheet(`spr_${id}`, assetUrl(s.url), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    for (const [id, s] of Object.entries(m.emotions ?? {})) this.load.spritesheet(`emo_${id}`, assetUrl(s.url), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    for (const [id, u] of Object.entries(m.portraits ?? {})) this.load.image(`portrait_${id}`, assetUrl(u));
    for (const [id, u] of Object.entries(m.backgrounds ?? {})) this.load.image(`bg_${id}`, assetUrl(u));

    const t = label(this, W / 2, H / 2, 'ЗАГРУЗКА 0%', 28, C.pink).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => t.setText(`ЗАГРУЗКА ${Math.round(v * 100)}%`));
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (f: Phaser.Loader.File) => console.warn(`Ассет не загрузился, рисую заглушку: ${f.key}`));
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      for (const [id, s] of sprites) {
        if (!this.textures.exists(`spr_${id}`)) continue;
        spriteMeta[`spr_${id}`] = { originY: (s.ground ?? s.frameHeight) / s.frameHeight, scale: s.scale ?? 1 };
        for (const [name, [start, end, frameRate, loop]] of Object.entries(s.anims)) {
          this.anims.create({ key: `${s.owner ?? id}:${name}`, frames: this.anims.generateFrameNumbers(`spr_${id}`, { start, end }), frameRate, repeat: loop ? -1 : 0 });
        }
      }
      this.scene.start('Menu');
    });
    this.load.start();
  }
}

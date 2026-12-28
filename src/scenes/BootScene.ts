import Phaser from 'phaser';
import { buildCommonTextures } from '../art/backgrounds';

interface SheetDef {
  url: string;
  frameWidth: number;
  frameHeight: number;
  /** имя анимации → [первый кадр, последний кадр, fps, зациклить] */
  anims: Record<string, [number, number, number, boolean?]>;
}
interface Manifest {
  sprites?: Record<string, SheetDef>;
  portraits?: Record<string, string>;
  backgrounds?: Record<string, string>;
}

/**
 * Загрузка ассетов из public/assets/manifest.json.
 * Всё, чего нет в манифесте, рисуется процедурно, поэтому арт можно добавлять по одному файлу.
 */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() { this.load.json('manifest', 'assets/manifest.json'); }

  create() {
    buildCommonTextures(this);
    const m = (this.cache.json.get('manifest') ?? {}) as Manifest;
    const url = (u: string) => `assets/${u}`;
    for (const [id, s] of Object.entries(m.sprites ?? {})) this.load.spritesheet(`spr_${id}`, url(s.url), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    for (const [id, u] of Object.entries(m.portraits ?? {})) this.load.image(`portrait_${id}`, url(u));
    for (const [id, u] of Object.entries(m.backgrounds ?? {})) this.load.image(`bg_${id}`, url(u));
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      for (const [id, s] of Object.entries(m.sprites ?? {})) {
        if (!this.textures.exists(`spr_${id}`)) continue;
        for (const [name, [start, end, frameRate, loop]] of Object.entries(s.anims)) {
          this.anims.create({ key: `${id}:${name}`, frames: this.anims.generateFrameNumbers(`spr_${id}`, { start, end }), frameRate, repeat: loop ? -1 : 0 });
        }
      }
      this.scene.start('Menu');
    });
    this.load.start();
  }
}

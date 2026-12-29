import Phaser from 'phaser';
import { buildCommonTextures } from '../art/backgrounds';
import { C, H, W } from '../config/constants';
import { label } from '../ui/widgets';
import { assetUrl, audioUrls, queueSheets, registerSheets, setManifest, type Manifest } from '../utils/assets';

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
    setManifest(m);
    for (const [id, u] of Object.entries(m.images ?? {})) this.load.image(`img_${id}`, assetUrl(u));
    for (const [id, u] of Object.entries(m.audio ?? {})) audioUrls[id] = assetUrl(u);
    queueSheets(this);
    for (const [id, u] of Object.entries(m.portraits ?? {})) this.load.image(`portrait_${id}`, assetUrl(u));
    for (const [id, u] of Object.entries(m.backgrounds ?? {})) this.load.image(`bg_${id}`, assetUrl(u));

    const t = label(this, W / 2, H / 2, 'ЗАГРУЗКА 0%', 28, C.pink).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => t.setText(`ЗАГРУЗКА ${Math.round(v * 100)}%`));
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (f: Phaser.Loader.File) => console.warn(`Ассет не загрузился, рисую заглушку: ${f.key}`));
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      registerSheets(this);
      this.scene.start('Menu');
    });
    this.load.start();
  }
}

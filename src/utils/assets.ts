import type Phaser from 'phaser';

/** Путь к файлу из public/assets с учётом базового URL (GitHub Pages, Tauri, Capacitor) */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`;

/** Музыка из манифеста: id → адрес */
export const audioUrls: Record<string, string> = {};

/** [первый кадр, последний кадр, fps, зациклить] или явный список кадров */
type AnimDef = [number, number, number, boolean?] | { frames: number[]; fps: number; loop?: boolean };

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
  /** грузить не на старте, а перед этажом, где персонаж нужен */
  lazy?: boolean;
  /** кадров мало: оживлять наклоном, покачиванием и падением */
  puppet?: boolean;
  /** кадр взрыва без персонажа */
  boom?: number;
  anims?: Record<string, AnimDef>;
  /** несколько персонажей на одном листе */
  chars?: Record<string, Record<string, AnimDef>>;
}
interface EmotionDef { url: string; frameWidth: number; frameHeight: number; lazy?: boolean }
export interface Manifest {
  images?: Record<string, string>;
  audio?: Record<string, string>;
  sprites?: Record<string, SheetDef>;
  emotions?: Record<string, EmotionDef>;
  portraits?: Record<string, string>;
  backgrounds?: Record<string, string>;
}

let manifest: Manifest = {};
export const setManifest = (m: Manifest) => { manifest = m; };

/** Опорная точка и масштаб загруженных спрайт-листов: ключ текстуры → параметры */
export const spriteMeta: Record<string, { originY: number; scale: number }> = {};

/** Готовые к показу персонажи: id → лист */
export const spriteOf: Record<string, { tex: string; puppet: boolean; boom?: number }> = {};

/** Ставит в очередь листы персонажа (или все нелениво загружаемые, если id не задан) */
export function queueSheets(scene: Phaser.Scene, id?: string) {
  const want = (key: string, d: { lazy?: boolean }) => (id ? key === id : !d.lazy);
  for (const [key, d] of Object.entries(manifest.sprites ?? {})) if (want(key, d) && !scene.textures.exists(`spr_${key}`)) scene.load.spritesheet(`spr_${key}`, assetUrl(d.url), { frameWidth: d.frameWidth, frameHeight: d.frameHeight });
  for (const [key, d] of Object.entries(manifest.emotions ?? {})) if (want(key, d) && !scene.textures.exists(`emo_${key}`)) scene.load.spritesheet(`emo_${key}`, assetUrl(d.url), { frameWidth: d.frameWidth, frameHeight: d.frameHeight });
}

/** Ставит в очередь фон этажа */
export function queueBackground(scene: Phaser.Scene, floor: number) {
  const url = manifest.backgrounds?.[floor];
  if (url && !scene.textures.exists(`bg_${floor}`)) scene.load.image(`bg_${floor}`, assetUrl(url));
}

/** Создаёт анимации для всех листов, которые уже загрузились */
export function registerSheets(scene: Phaser.Scene) {
  for (const [key, d] of Object.entries(manifest.sprites ?? {})) {
    const tex = `spr_${key}`;
    if (spriteMeta[tex] || !scene.textures.exists(tex)) continue;
    spriteMeta[tex] = { originY: (d.ground ?? d.frameHeight) / d.frameHeight, scale: d.scale ?? 1 };
    const add = (id: string, anims: Record<string, AnimDef>) => {
      if (!d.owner) spriteOf[id] = { tex, puppet: !!d.puppet, boom: d.boom };
      for (const [name, a] of Object.entries(anims)) {
        const list = Array.isArray(a);
        scene.anims.create({
          key: `${id}:${name}`,
          frames: scene.anims.generateFrameNumbers(tex, list ? { start: a[0], end: a[1] } : { frames: a.frames }),
          frameRate: list ? a[2] : a.fps,
          repeat: (list ? a[3] : a.loop) ? -1 : 0,
        });
      }
    };
    if (d.chars) for (const [id, anims] of Object.entries(d.chars)) add(id, anims);
    else add(d.owner ?? key, d.anims ?? {});
  }
}

/** Кадры листа эмоций Димикса (6 в ряду, 2 ряда) */
export const MOODS = {
  calm: 0, talk: 1, angry: 2, smirk: 3, shock: 4, hurt: 5,
  shout: 6, think: 7, laugh: 8, tired: 9, threat: 10, victory: 11,
} as const;
export type Mood = keyof typeof MOODS;

/** Кадры листов эмоций боссов */
export const BOSS_MOODS = {
  calm: 0, talk: 1, angry: 2, mad: 3, shock: 4, hurt: 5,
  shout: 6, smirk: 7, laugh: 8, tired: 9, threat: 10, offended: 11,
} as const;
export type BossMood = keyof typeof BOSS_MOODS;

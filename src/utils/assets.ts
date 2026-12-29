/** Путь к файлу из public/assets с учётом базового URL (GitHub Pages, Tauri, Capacitor) */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`;

/** Музыка из манифеста: id → адрес */
export const audioUrls: Record<string, string> = {};

/** Опорная точка и масштаб загруженных спрайт-листов: ключ текстуры → параметры */
export const spriteMeta: Record<string, { originY: number; scale: number }> = {};

/** Кадры листа эмоций (6 в ряду, 2 ряда) */
export const MOODS = {
  calm: 0, talk: 1, angry: 2, smirk: 3, shock: 4, hurt: 5,
  shout: 6, think: 7, laugh: 8, tired: 9, threat: 10, victory: 11,
} as const;
export type Mood = keyof typeof MOODS;

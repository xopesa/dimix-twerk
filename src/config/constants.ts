export const W = 1280;
export const H = 720;
/** Линия пола: сюда ставятся ступни всех бойцов */
export const GROUND = 604;
export const GRAVITY = 2100;
export const FONT = '"Russo One", "Arial Black", sans-serif';

export const C = {
  ink: 0x0b0a14,
  panel: 0x120f22,
  pink: 0xff0099,
  cyan: 0x00ffcc,
  gold: 0xffd700,
  orange: 0xff7700,
  red: 0xff3344,
  blue: 0x0099ff,
  green: 0x39ff14,
  violet: 0xa64dff,
  white: 0xffffff,
};

export const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
/** Затемнить / осветлить цвет: k < 1 темнее, k > 1 светлее */
export const shade = (c: number, k: number) => {
  const f = (s: number) => clamp(Math.round(((c >> s) & 255) * k), 0, 255);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

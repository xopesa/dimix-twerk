import { OUTFITS, WEAPONS, type OutfitId, type WeaponId } from '../config/weapons';

/** Прогресс забега. Сохраняется в localStorage на каждом чекпоинте. */
export interface RunState {
  /** максимальный открытый этаж */
  unlocked: number;
  /** сколько этажей пройдено: от этого зависит открытие оружия */
  cleared: number;
  weapon: WeaponId;
  outfit: OutfitId;
  /** доля HP, перенесённая с прошлого этажа */
  hp: number;
  hype: number;
}

const KEY = 'dimix.save';
const fresh = (): RunState => ({ unlocked: 1, cleared: 0, weapon: 'batons', outfit: 'suit', hp: 1, hype: 0 });

function load(): RunState {
  const s = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<RunState>;
    if (Number.isInteger(raw.unlocked)) s.unlocked = Math.min(8, Math.max(1, raw.unlocked!));
    if (Number.isInteger(raw.cleared)) s.cleared = Math.min(8, Math.max(0, raw.cleared!));
    if (raw.weapon && raw.weapon in WEAPONS) s.weapon = raw.weapon;
    if (raw.outfit && raw.outfit in OUTFITS) s.outfit = raw.outfit;
  } catch { /* повреждённое сохранение: начинаем заново */ }
  // ?unlock в адресе открывает все этажи (удобно для проверки)
  if (new URLSearchParams(location.search).has('unlock')) { s.unlocked = 8; s.cleared = Math.max(s.cleared, 7); }
  return s;
}

export const run = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* ignore */ }
}

export const weaponUnlocked = (id: WeaponId) => run.cleared >= WEAPONS[id].unlockAfter;

/** Новый забег: оружие и этажи, открытые раньше, остаются */
export function newRun() {
  run.hp = 1;
  run.hype = 0;
  save();
}

export function floorCleared(floor: number, hpFrac: number, hype: number) {
  run.cleared = Math.max(run.cleared, floor);
  run.unlocked = Math.max(run.unlocked, Math.min(8, floor + 1));
  run.hp = hpFrac;
  run.hype = hype;
  save();
}

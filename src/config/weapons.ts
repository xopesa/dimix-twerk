import type { WeaponShape } from '../art/rig';

export type WeaponId = 'batons' | 'bat' | 'machete' | 'cable';
export type OutfitId = 'suit' | 'track' | 'guard';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  desc: string;
  shape: WeaponShape;
  /** множители к базовым параметрам атак */
  damage: number;
  speed: number;
  range: number;
  knockback: number;
  stun: number;
  /** урон в секунду от кровотечения после тяжёлой атаки (3 сек) */
  bleed: number;
  /** открывается после прохождения этого этажа (0 = сразу) */
  unlockAfter: number;
  color: number;
}

export interface OutfitDef {
  id: OutfitId;
  name: string;
  desc: string;
  hp: number;
  speed: number;
  dash: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  batons: {
    id: 'batons', name: 'Телескопические дубинки', desc: 'Очень быстрые, легко оглушают',
    shape: 'batons', damage: 0.85, speed: 1.3, range: 1, knockback: 0.8, stun: 1.8, bleed: 0, unlockAfter: 0, color: 0x00ffcc,
  },
  bat: {
    id: 'bat', name: 'Бейсбольная бита', desc: 'Средний темп, разбрасывает толпу',
    shape: 'bat', damage: 1.1, speed: 1, range: 1.15, knockback: 1.8, stun: 1.2, bleed: 0, unlockAfter: 0, color: 0xff7700,
  },
  machete: {
    id: 'machete', name: 'Мачете', desc: 'Высокий урон, K вызывает кровотечение',
    shape: 'machete', damage: 1.35, speed: 0.95, range: 1.1, knockback: 0.9, stun: 0.7, bleed: 9, unlockAfter: 0, color: 0xff3344,
  },
  cable: {
    id: 'cable', name: 'ЛАН-кабель с монтировкой', desc: 'Длинный хват, держит всех на дистанции',
    shape: 'cable', damage: 1.2, speed: 0.95, range: 1.75, knockback: 1, stun: 1.2, bleed: 0, unlockAfter: 7, color: 0x0099ff,
  },
};

export const OUTFITS: Record<OutfitId, OutfitDef> = {
  suit: { id: 'suit', name: 'Деловой костюм в крови', desc: 'Баланс', hp: 100, speed: 1, dash: 1 },
  track: { id: 'track', name: 'Олимпийка', desc: 'Быстрее бег и рывок, меньше HP', hp: 88, speed: 1.2, dash: 1.2 },
  guard: { id: 'guard', name: 'Куртка охранника', desc: 'Больше HP, чуть медленнее', hp: 140, speed: 0.9, dash: 0.92 },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];

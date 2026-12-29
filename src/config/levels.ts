import type { Look } from '../art/rig';
import type { BossMood, Mood } from '../utils/assets';

export type EnemyAI =
  | 'melee' // подошёл — ударил
  | 'block' // держит блок спереди, пробивается тяжёлой атакой
  | 'charge' // разбегается и сносит
  | 'dancer' // дёрганая танцевальная походка, удар с разворота
  | 'throw' // держит дистанцию и кидает снаряды
  | 'whip' // бьёт издалека хлыстом / ремнём / кабелем
  | 'backstab' // рывок игроку за спину
  | 'sleepy' // спит, просыпается злым
  | 'dummy'; // чучело

export type ProjKind =
  | 'coal' | 'powder' | 'whiskey' | 'card' | 'coin' | 'keyboard' | 'router' | 'hypno'
  | 'paint' | 'bottle' | 'ball' | 'elephant' | 'tornado' | 'wave';

export interface EnemyDef {
  id: string;
  name: string;
  ai: EnemyAI;
  hp: number;
  speed: number;
  damage: number;
  range: number;
  /** время замаха: чем меньше, тем опаснее */
  windup: number;
  proj?: ProjKind;
  look: Look;
}

export type BossId = 'toha' | 'ulahann' | 'spicer' | 'kazantip' | 'baurinho' | 'sashka' | 'aido' | 'payshanbe';

/** mood — кадр из листа эмоций Димикса или босса */
export interface DialogLine { who: 'dimix' | 'boss'; text: string; mood?: Mood | BossMood }

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  hp: number;
  damage: number;
  speed: number;
  color: number;
  look: Look;
  lines: DialogLine[];
  outro: string;
}

export type Decor = 'grill' | 'holi' | 'club' | 'casino' | 'yurt' | 'yard' | 'server' | 'octagon';

export interface LevelDef {
  floor: number;
  name: string;
  decor: Decor;
  /** верх стены, низ стены (масляная краска), пол */
  wall: [string, string];
  paint: string;
  ground: string;
  neon: [number, number];
  signs: string[];
  /** полутон музыки относительно ля */
  key: number;
  bpm: number;
  enemies: EnemyDef[];
  /** волны коридора: индексы из enemies. Пусто — коридора нет */
  waves: number[][];
  boss: BossDef;
}

const SKIN = 0xf0c8a8;
const TAN = 0xdda07a;
const DARK = 0x1b1c22;

export const LEVELS: LevelDef[] = [
  {
    floor: 1, name: 'Шашлычная', decor: 'grill',
    wall: ['#3a1a1f', '#1c0d18'], paint: '#5a2420', ground: '#241218',
    neon: [0xff6600, 0xff2288], signs: ['ШАШЛЫК', 'МАНГАЛ 24/7', 'ЛЮЛЯ'], key: 0, bpm: 112,
    enemies: [
      { id: 'waiter', name: 'Официант', ai: 'block', hp: 34, speed: 130, damage: 6, range: 78, windup: 0.5,
        look: { skin: SKIN, hair: 0x2a1a12, top: 0xf2f2f2, pants: DARK, body: 'waiter', head: 'hair', weapon: 'tray', glow: 0xffaa66 } },
      { id: 'cook', name: 'Повар с тесаком', ai: 'melee', hp: 46, speed: 105, damage: 9, range: 86, windup: 0.6,
        look: { skin: TAN, hair: 0x1a1210, top: 0xe8e4da, pants: 0x3b3f55, body: 'apron', head: 'chef', weapon: 'cleaver', bulk: 1.25, beard: true, glow: 0xff6600 } },
      { id: 'griller', name: 'Шашлычник', ai: 'throw', proj: 'coal', hp: 30, speed: 110, damage: 7, range: 400, windup: 0.65,
        look: { skin: TAN, hair: 0x151010, top: 0x8a2020, pants: 0x2a2430, body: 'apron', head: 'hair', weapon: 'skewer', beard: true, glow: 0xff4400 } },
    ],
    waves: [[0, 0, 1], [2, 0, 1, 0], [1, 2, 0, 2, 1]],
    boss: {
      id: 'toha', name: 'МАСТЕР ТОХА', title: 'Балерина мангала', hp: 480, damage: 11, speed: 150, color: 0xff2288,
      look: { skin: SKIN, hair: 0x18181a, top: 0x18181a, pants: 0x18181a, body: 'tutu', head: 'hair', weapon: 'skewer', bulk: 1.75, scale: 1.3, beard: true, accent: 0xff2288, glow: 0xff6600 },
      lines: [
        { who: 'boss', mood: 'offended', text: 'Это ты съел мою шаурму, Димикс? Сейчас я станцую на твоих костях!' },
        { who: 'dimix', mood: 'smirk', text: 'В пачке ты похож на зефир. А зефир я жарю на открытом огне.' },
      ],
      outro: 'Шашлык… пережарен…',
    },
  },
  {
    floor: 2, name: 'Праздник Холи', decor: 'holi',
    wall: ['#3b1d5c', '#1d1038'], paint: '#6b2b7a', ground: '#23143a',
    neon: [0xff0099, 0xffd700], signs: ['HOLI', 'ПРАЗДНИК', 'КРАСКИ'], key: 3, bpm: 122,
    enemies: [
      { id: 'dancer', name: 'Танцор Холи', ai: 'dancer', hp: 38, speed: 190, damage: 7, range: 82, windup: 0.42,
        look: { skin: 0xb97a50, hair: 0x120d0d, top: 0xffb300, pants: 0xf6efe0, body: 'kurta', head: 'hair', weapon: 'none', beard: true, accent: 0xff0099, glow: 0xffd700 } },
      { id: 'fakir', name: 'Факир с порошком', ai: 'throw', proj: 'powder', hp: 34, speed: 115, damage: 7, range: 420, windup: 0.6,
        look: { skin: 0xb97a50, hair: 0x120d0d, top: 0x14b8a6, pants: 0xf6efe0, body: 'vest', head: 'turban', weapon: 'none', beard: true, accent: 0xa64dff, glow: 0xa64dff } },
      { id: 'brute', name: 'Громила в тюрбане', ai: 'charge', hp: 72, speed: 95, damage: 12, range: 260, windup: 0.75,
        look: { skin: 0xa86c46, hair: 0x120d0d, top: 0xc83232, pants: 0xfff5e6, body: 'kurta', head: 'turban', weapon: 'club', bulk: 1.5, scale: 1.15, beard: true, accent: 0xffd700, glow: 0xff3344 } },
    ],
    waves: [[0, 0, 1], [0, 2, 1, 0], [2, 0, 1, 0, 2]],
    boss: {
      id: 'ulahann', name: 'УЛАХАНН', title: 'Повелитель красок и слонов', hp: 560, damage: 12, speed: 140, color: 0xff7700,
      look: { skin: 0xd09a70, hair: 0x15100f, top: 0xfff5e6, pants: 0xfff5e6, body: 'kurta', head: 'hair', weapon: 'cannon', bulk: 1.1, scale: 1.25, beard: true, accent: 0xc83232, glow: 0xff0099 },
      lines: [
        { who: 'boss', mood: 'shout', text: 'Твой серый пиджак оскорбляет праздник! Сейчас я тебя раскрашу.' },
        { who: 'dimix', mood: 'calm', text: 'Химчистку оплачивает проигравший. Готовь кошелёк.' },
      ],
      outro: 'Слоны… домой…',
    },
  },
  {
    floor: 3, name: 'Ночной клуб и VIP-бар', decor: 'club',
    wall: ['#141a3c', '#0b0b22'], paint: '#1d1450', ground: '#0f0d24',
    neon: [0x39ff14, 0xff0099], signs: ['VIP', 'BAR', 'ТАНЦЫ'], key: 5, bpm: 128,
    enemies: [
      { id: 'bouncer', name: 'Вышибала', ai: 'block', hp: 68, speed: 105, damage: 11, range: 82, windup: 0.6,
        look: { skin: TAN, hair: 0x111111, top: 0x17171c, pants: 0x17171c, body: 'suit', head: 'bald', weapon: 'none', bulk: 1.5, scale: 1.1, glasses: true, glow: 0x39ff14 } },
      { id: 'barman', name: 'Бармен', ai: 'throw', proj: 'whiskey', hp: 38, speed: 120, damage: 7, range: 420, windup: 0.6,
        look: { skin: SKIN, hair: 0x5a3018, top: 0xf2f2f2, pants: DARK, body: 'waiter', head: 'hair', weapon: 'bottle', beard: true, glow: 0xffaa00 } },
      { id: 'clubber', name: 'Тусовщик', ai: 'dancer', hp: 40, speed: 215, damage: 8, range: 80, windup: 0.4,
        look: { skin: SKIN, hair: 0x00e5ff, top: 0xff0099, pants: 0x2b2f6b, body: 'tee', head: 'mohawk', weapon: 'none', glasses: true, glow: 0x00ffcc } },
    ],
    waves: [[2, 2, 0], [1, 2, 0, 2], [0, 1, 2, 0, 1]],
    boss: {
      id: 'spicer', name: 'СПАЙСЕР', title: 'Человек-сквозняк', hp: 640, damage: 12, speed: 160, color: 0x39ff14,
      look: { skin: SKIN, hair: 0x15131a, top: 0x1b1c22, pants: 0x1b1c22, body: 'suit', head: 'hair', weapon: 'fan', scale: 1.25, accent: 0x39ff14, glow: 0x39ff14 },
      lines: [
        { who: 'boss', mood: 'smirk', text: 'Тут душно? Сейчас проветрим. Вместе с тобой, прямо в окно!' },
        { who: 'dimix', mood: 'smirk', text: 'Меня увольняли и посильнее. Включай на троечку.' },
      ],
      outro: 'Кто… выдернул… вилку…',
    },
  },
  {
    floor: 4, name: 'Игровые автоматы и гипноз', decor: 'casino',
    wall: ['#3a0f3f', '#16081f'], paint: '#5b1450', ground: '#1f0c26',
    neon: [0xffd700, 0xff0099], signs: ['777', 'JACKPOT', 'СТАВКИ'], key: 1, bpm: 118,
    enemies: [
      { id: 'sharper', name: 'Шулер', ai: 'throw', proj: 'card', hp: 42, speed: 150, damage: 7, range: 440, windup: 0.45,
        look: { skin: SKIN, hair: 0x1a1a1a, top: 0x5b1a78, pants: DARK, body: 'waiter', head: 'fedora', weapon: 'cards', accent: 0xffd700, glow: 0xffd700 } },
      { id: 'fanatic', name: 'Аркадный геймер', ai: 'charge', hp: 52, speed: 170, damage: 10, range: 280, windup: 0.55,
        look: { skin: TAN, hair: 0x111111, top: 0xffd700, pants: 0x2a2a44, body: 'tee', head: 'cap', weapon: 'none', accent: 0xff0099, glow: 0xff7700 } },
      { id: 'hypnotist', name: 'Гипнотизёр', ai: 'throw', proj: 'hypno', hp: 44, speed: 105, damage: 5, range: 460, windup: 0.8,
        look: { skin: 0xd8c8e0, hair: 0x222222, top: 0x2b1050, pants: 0x1b1030, body: 'coat', head: 'fedora', weapon: 'none', beard: true, accent: 0xa64dff, glow: 0xa64dff } },
    ],
    waves: [[0, 1, 0], [1, 2, 0, 1], [2, 1, 0, 1, 2]],
    boss: {
      id: 'kazantip', name: 'КАЗАНТИП', title: 'Гроссмейстер обмана', hp: 700, damage: 12, speed: 170, color: 0xffd700,
      look: { skin: SKIN, hair: 0x15131a, top: 0x1a1b22, pants: 0x1a1b22, body: 'coat', head: 'fedora', weapon: 'cards', scale: 1.25, beard: true, accent: 0xff0099, glow: 0xffd700 },
      lines: [
        { who: 'boss', mood: 'smirk', text: 'Следи за картой, Димикс. Где лево? Где право? Где твоё здоровье?' },
        { who: 'dimix', mood: 'threat', text: 'Ставлю всё на то, что ты сейчас ляжешь.' },
      ],
      outro: 'Казино… всегда… проигрывает?..',
    },
  },
  {
    floor: 5, name: 'Юрта, логово Баура', decor: 'yurt',
    wall: ['#4a2a16', '#21120c'], paint: '#7a1f24', ground: '#2a1810',
    neon: [0xffaa33, 0x00ffcc], signs: ['ЮРТА', 'КУМЫС', 'БАУР'], key: -2, bpm: 108,
    enemies: [
      { id: 'batyr', name: 'Батыр с дубиной', ai: 'charge', hp: 62, speed: 140, damage: 11, range: 290, windup: 0.6,
        look: { skin: TAN, hair: 0x120d0a, top: 0x7a3b1a, pants: 0x3a2a1c, body: 'vest', head: 'furhat', weapon: 'club', beard: true, accent: 0xc5a059, glow: 0xffaa33 } },
      { id: 'nomad', name: 'Воин с нагайкой', ai: 'whip', hp: 54, speed: 120, damage: 9, range: 200, windup: 0.55,
        look: { skin: TAN, hair: 0x120d0a, top: 0x7a2a1a, pants: 0x3a2a1c, body: 'vest', head: 'hair', weapon: 'whip', bulk: 1.45, beard: true, accent: 0xc5a059, glow: 0xff7700 } },
      { id: 'guard', name: 'Охранник', ai: 'block', hp: 76, speed: 110, damage: 11, range: 90, windup: 0.52,
        look: { skin: TAN, hair: 0x111111, top: 0x22303c, pants: 0x161c24, body: 'guard', head: 'cap', weapon: 'club', bulk: 1.3, scale: 1.06, accent: 0x00ffcc, glow: 0x00ffcc } },
    ],
    waves: [[0, 1, 0], [2, 0, 1, 0], [1, 2, 0, 1, 2]],
    boss: {
      id: 'baurinho', name: 'БАУРИНЬО', title: 'Хозяин камчи', hp: 780, damage: 13, speed: 150, color: 0xff0099,
      look: { skin: TAN, hair: 0x14100e, top: 0x2b211a, pants: 0x1c1614, body: 'vest', head: 'hair', weapon: 'whip', bulk: 1.15, scale: 1.27, accent: 0xc5a059, glow: 0xff0099 },
      lines: [
        { who: 'boss', mood: 'threat', text: 'Видишь чучело в галстуке? Угадай, кому больно, когда я его бью.' },
        { who: 'dimix', mood: 'angry', text: 'Сходство слабое. Я в жизни гораздо злее.' },
      ],
      outro: 'Камча… порвалась…',
    },
  },
  {
    floor: 6, name: 'Тёмный двор', decor: 'yard',
    wall: ['#10182c', '#080b16'], paint: '#16233a', ground: '#0c111c',
    neon: [0x00ffcc, 0xffd700], signs: ['ПРОДУКТЫ', 'РЕМОНТ', '24'], key: -4, bpm: 134,
    enemies: [
      { id: 'capkid', name: 'Пацан с битой', ai: 'melee', hp: 50, speed: 200, damage: 10, range: 92, windup: 0.44,
        look: { skin: SKIN, hair: 0x2a1a12, top: 0x1f2a44, pants: 0x1f2a44, body: 'track', head: 'cap', weapon: 'club', accent: 0xffffff, glow: 0x00ffcc } },
      { id: 'coiner', name: 'Хулиган с монетами', ai: 'throw', proj: 'coin', hp: 50, speed: 170, damage: 7, range: 430, windup: 0.4,
        look: { skin: TAN, hair: 0x111111, top: 0x3d5a2a, pants: 0x22222c, body: 'track', head: 'beanie', weapon: 'none', bulk: 1.15, accent: 0xffd700, glow: 0xffd700 } },
      { id: 'hood', name: 'Тип в капюшоне', ai: 'backstab', hp: 46, speed: 230, damage: 9, range: 78, windup: 0.36,
        look: { skin: SKIN, hair: 0x2a1a12, top: 0x1f2a44, pants: 0x14141c, body: 'track', head: 'beanie', weapon: 'cleaver', scale: 0.94, accent: 0xffffff, glow: 0x00ffcc } },
    ],
    waves: [[0, 2, 1], [2, 1, 0, 1], [0, 1, 2, 0, 1]],
    boss: {
      id: 'sashka', name: 'САШКА', title: 'Самый быстрый во дворе', hp: 760, damage: 11, speed: 330, color: 0x00ffcc,
      look: { skin: SKIN, hair: 0x2a1c14, top: 0x4a4a2c, pants: 0x1b1c22, body: 'coat', head: 'cap', weapon: 'none', scale: 1.15, accent: 0x2c5a9a, glow: 0x00ffcc },
      lines: [
        { who: 'boss', mood: 'laugh', text: 'Есть мелочь? А если найду? Ты моргнуть не успеешь!' },
        { who: 'dimix', mood: 'laugh', text: 'Сдачу оставь себе. На пластырь.' },
      ],
      outro: 'Подышать… дай…',
    },
  },
  {
    floor: 7, name: 'Серверная', decor: 'server',
    wall: ['#0c2230', '#061019'], paint: '#0d3040', ground: '#0a151d',
    neon: [0x00ffcc, 0x0099ff], signs: ['ERROR 404', 'НЕ ВЛЕЗАЙ', 'ПИНГ 999'], key: 2, bpm: 126,
    enemies: [
      { id: 'sleeper', name: 'Сонный эникейщик', ai: 'sleepy', hp: 66, speed: 165, damage: 12, range: 80, windup: 0.45,
        look: { skin: 0xe8d8cc, hair: 0x3a2a20, top: 0x5a5f6a, pants: 0x4a4f5a, body: 'tee', head: 'messy', weapon: 'keyboard', glasses: true, accent: 0x00ffcc, glow: 0x0099ff } },
      { id: 'support', name: 'Монтажник с роутером', ai: 'throw', proj: 'router', hp: 56, speed: 140, damage: 9, range: 380, windup: 0.5,
        look: { skin: SKIN, hair: 0x1a1a1a, top: 0xff7700, pants: 0x2b3a55, body: 'vest', head: 'helmet', weapon: 'none', accent: 0xffff66, glow: 0x00ffcc } },
      { id: 'cabler', name: 'Монтажник с кабелем', ai: 'whip', hp: 66, speed: 130, damage: 10, range: 230, windup: 0.52,
        look: { skin: TAN, hair: 0x111111, top: 0xff7700, pants: 0x2b3a55, body: 'vest', head: 'helmet', weapon: 'lan', bulk: 1.2, beard: true, accent: 0xffff66, glow: 0x0099ff } },
    ],
    waves: [[0, 1, 0], [2, 0, 1, 2], [1, 2, 0, 2, 1]],
    boss: {
      id: 'aido', name: 'АЙДО', title: 'Системный администратор боли', hp: 900, damage: 13, speed: 175, color: 0x0099ff,
      look: { skin: SKIN, hair: 0x1c1614, top: 0x3a3d2d, pants: 0x14151c, body: 'coat', head: 'hair', weapon: 'lan', scale: 1.25, accent: 0x0099ff, glow: 0x00ffcc },
      lines: [
        { who: 'boss', mood: 'threat', text: 'Я пробовал выключить тебя и включить. Остался только первый шаг.' },
        { who: 'dimix', mood: 'shout', text: 'Заявка принята. Срок исполнения: сейчас.' },
      ],
      outro: 'Соединение… потеряно…',
    },
  },
  {
    floor: 8, name: 'Октагон на крыше', decor: 'octagon',
    wall: ['#2a0f45', '#ff3d7a'], paint: '#1a1030', ground: '#12381f',
    neon: [0xff0099, 0x00e5ff], signs: ['ФИНАЛ', 'CTRL+C', 'CTRL+V'], key: 0, bpm: 138,
    enemies: [
      { id: 'clone', name: 'CTRL+V', ai: 'melee', hp: 26, speed: 210, damage: 7, range: 88, windup: 0.5,
        look: { skin: 0x00e5ff, hair: 0x0088aa, top: 0x0a4a66, pants: 0x0a4a66, body: 'jersey', head: 'bald', weapon: 'none', accent: 0xff0099, glow: 0x00e5ff } },
    ],
    waves: [],
    boss: {
      id: 'payshanbe', name: 'ПАЙШАНБЕ', title: 'Вечный запасной, №10', hp: 1800, damage: 15, speed: 225, color: 0x00e5ff,
      look: { skin: 0xd4a373, hair: 0x2a1c14, top: 0x1e1f24, pants: 0x1e1f24, body: 'jersey', head: 'bald', weapon: 'none', scale: 1.22, beard: true, glasses: true, accent: 0xd4a373, glow: 0x00e5ff },
      lines: [
        { who: 'boss', mood: 'smirk', text: 'Зачем учиться самому? CTRL+C. CTRL+V. Теперь твой стиль мой.' },
        { who: 'dimix', mood: 'smirk', text: 'Ты и в футболе всё копировал. Гола так и не забил.' },
        { who: 'boss', mood: 'offended', text: 'Ой, всё! Свисток!' },
      ],
      outro: 'CTRL+Z… CTRL+Z…',
    },
  },
];

/** Чучело Димикса, которое ставит Бауриньо */
export const EFFIGY: EnemyDef = {
  id: 'effigy', name: 'Чучело Димикса', ai: 'dummy', hp: 60, speed: 0, damage: 0, range: 0, windup: 1,
  look: { skin: 0xd8b56a, hair: 0x8a6a2a, top: 0x6b5a3a, pants: 0x8a6a2a, body: 'suit', head: 'hair', weapon: 'none', glasses: true, glow: 0xff0099 },
};

export const getLevel = (floor: number): LevelDef => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, floor - 1))];

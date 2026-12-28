import type { Look } from '../art/rig';
import { GRAVITY, GROUND } from '../config/constants';
import type { LevelScene } from '../scenes/LevelScene';
import { CharacterView } from './CharacterView';

export type Dir = 1 | -1;

export interface Hit {
  dmg: number;
  dir: Dir;
  kb?: number;
  /** подброс вверх, px/s */
  lift?: number;
  stun?: number;
  /** пробивает блок */
  brk?: boolean;
  bleed?: number;
  heavy?: boolean;
  /** добивание / ульта: проходит через броню */
  pierce?: boolean;
}

/** База для игрока, врагов и боссов: простая физика без тяжёлых зависимостей */
export abstract class Fighter {
  vx = 0;
  vy = 0;
  facing: Dir = 1;
  hp: number;
  hw: number;
  h: number;
  grounded = true;
  dead = false;
  anim = 'idle';
  animK = 0;
  /** оглушён: доступно добивание на E */
  dizzyT = 0;
  /** через сколько секунд прилетит удар и как далеко он достаёт (для идеального уворота) */
  threatT = Infinity;
  threatR = 0;
  readonly view: CharacterView;

  constructor(readonly lv: LevelScene, readonly id: string, look: Look, public x: number, public y: number, public maxHp: number, name?: string, depth?: number) {
    this.hp = maxHp;
    const s = look.scale ?? 1;
    this.hw = 24 * s * Math.sqrt(look.bulk ?? 1);
    this.h = 140 * s;
    this.view = new CharacterView(lv, id, look, name, depth);
  }

  abstract update(dt: number): void;
  abstract takeHit(h: Hit): boolean;

  get cx() { return this.x; }
  get cy() { return this.y - this.h * 0.55; }

  protected physics(dt: number, drop = false) {
    const py = this.y;
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.grounded = false;
    if (this.vy >= 0) {
      if (!drop) for (const p of this.lv.platforms) {
        if (py <= p.y + 1 && this.y >= p.y && Math.abs(this.x - p.x) < p.w / 2 + 8) { this.y = p.y; this.vy = 0; this.grounded = true; }
      }
      if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.grounded = true; }
    }
  }

  protected clampX(min: number, max: number) { this.x = Math.max(min + this.hw, Math.min(max - this.hw, this.x)); }

  protected render(dt: number) { this.view.update(dt, this.x, this.y, this.facing, this.anim, this.animK, this.lv.floorBelow(this.x, this.y)); }

  destroy() { this.view.destroy(); }
}

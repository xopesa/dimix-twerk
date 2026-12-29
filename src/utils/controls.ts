/**
 * Единый слой ввода: клавиатура, мышь, геймпад и тач сводятся к «действиям».
 * Используем KeyboardEvent.code, поэтому русская раскладка не мешает.
 */
export type Action =
  | 'left' | 'right' | 'up' | 'down' | 'jump' | 'light' | 'heavy' | 'dash'
  | 'finish' | 'ult' | 'interact' | 'confirm' | 'pause' | 'mute' | 'cheat';

const KEYS: Record<string, Action[]> = {
  KeyA: ['left'], ArrowLeft: ['left'], KeyD: ['right'], ArrowRight: ['right'],
  KeyW: ['up'], ArrowUp: ['up'], KeyS: ['down'], ArrowDown: ['down'],
  Space: ['jump'], KeyJ: ['light'], KeyK: ['heavy'],
  ShiftLeft: ['dash'], ShiftRight: ['dash'], KeyL: ['dash'],
  KeyE: ['finish'], KeyQ: ['ult'], KeyU: ['ult'], KeyF: ['interact'],
  Enter: ['confirm'], NumpadEnter: ['confirm'], Escape: ['pause'], KeyP: ['pause'], KeyM: ['mute'],
};

/** Стандартная раскладка геймпада (Xbox): индекс кнопки → действия */
const PAD: Record<number, Action[]> = {
  0: ['jump', 'confirm'], 1: ['dash'], 2: ['light'], 3: ['heavy'], 4: ['finish'], 5: ['ult'], 6: ['dash'], 7: ['ult'],
  8: ['mute'], 9: ['pause'], 12: ['up', 'interact'], 13: ['down'], 14: ['left'], 15: ['right'],
};

class Controls {
  private keys = new Set<string>();
  private queued = new Set<Action>();
  private now = new Set<Action>();
  private pad = new Set<Action>();
  /** удерживаемые виртуальные кнопки (тач) */
  readonly virtual = new Set<Action>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      const acts = KEYS[e.code];
      if (!acts || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.code === 'KeyP' && e.shiftKey) { if (!e.repeat) this.queued.add('cheat'); return; } // Shift + P — чит-панель, а не пауза
      if (!e.repeat) acts.forEach((a) => this.queued.add(a));
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.virtual.clear(); });
  }

  /** Вызывается один раз за кадр до обновления сцен */
  poll() {
    const pad = new Set<Action>();
    for (const gp of navigator.getGamepads?.() ?? []) {
      if (!gp) continue;
      gp.buttons.forEach((b, i) => { if (b.pressed) PAD[i]?.forEach((a) => pad.add(a)); });
      const [ax, ay] = gp.axes;
      if (ax < -0.4) pad.add('left');
      if (ax > 0.4) pad.add('right');
      if (ay > 0.6) pad.add('down');
      if (ay < -0.6) pad.add('up');
    }
    pad.forEach((a) => { if (!this.pad.has(a)) this.queued.add(a); });
    this.pad = pad;
    this.now = this.queued;
    this.queued = new Set();
  }

  press(a: Action) { this.queued.add(a); }
  pressed(a: Action) { return this.now.has(a); }
  /** Забрать нажатие, чтобы его не обработал кто-то ещё в этом кадре */
  take(a: Action) { return this.now.delete(a); }
  clear() { this.now.clear(); this.queued.clear(); }

  held(a: Action) {
    if (this.virtual.has(a) || this.pad.has(a)) return true;
    for (const k of this.keys) if (KEYS[k]?.includes(a)) return true;
    return false;
  }
}

export const controls = new Controls();

/** Показывать ли тач-кнопки: сенсорный основной ввод или уже было касание */
export const touch = { active: window.matchMedia?.('(pointer: coarse)').matches ?? false };
window.addEventListener('touchstart', () => { touch.active = true; }, { passive: true });

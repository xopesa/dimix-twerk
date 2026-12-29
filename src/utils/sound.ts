/** Процедурный звук на Web Audio API: ни одного аудиофайла. */
const MUTE_KEY = 'dimix.mute';

class Sound {
  private ctx?: AudioContext;
  private master!: GainNode;
  private musicBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timer = 0;
  private step = 0;
  private next = 0;
  /** музыка из файла; играет через общий master, поэтому Mute действует и на неё */
  private track?: { url: string; el: HTMLAudioElement; wired: boolean; fallback: () => void };
  private song = { root: 55, bpm: 118, hard: false };
  muted = false;

  constructor() {
    try { this.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* приватный режим */ }
    // Браузер разрешает звук только после жеста пользователя
    const unlock = () => this.unlock();
    ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.addEventListener(e, unlock));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      void (document.hidden ? this.ctx.suspend() : this.ctx.resume());
      if (document.hidden) this.track?.el.pause(); else this.startTrack();
    });
  }

  private unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const comp = this.ctx.createDynamicsCompressor();
      comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(comp);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.32;
      this.musicBus.connect(this.master);
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
    this.startTrack();
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* ignore */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, bus?: AudioNode) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus ?? this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(filter: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, delay = 0, bus?: AudioNode) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(bus ?? this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  // --- эффекты ---
  swing() { this.noise('bandpass', 1800, 500, 0.12, 0.25); }
  hit() { this.noise('lowpass', 2600, 300, 0.1, 0.6); this.tone('square', 190, 60, 0.09, 0.28); }
  heavy() { this.noise('lowpass', 3000, 120, 0.22, 0.8); this.tone('sine', 150, 38, 0.28, 0.8); }
  clang() { this.tone('square', 1250, 900, 0.09, 0.14); this.tone('triangle', 2100, 1700, 0.16, 0.18); }
  hurt() { this.tone('sawtooth', 260, 90, 0.16, 0.32); this.noise('lowpass', 1200, 200, 0.12, 0.45); }
  dash() { this.noise('highpass', 700, 5200, 0.17, 0.3); }
  jump() { this.tone('triangle', 230, 480, 0.12, 0.2); }
  perfect() { [880, 1320, 1760].forEach((f, i) => this.tone('sine', f, f, 0.24, 0.2, i * 0.045)); }
  throwing() { this.noise('bandpass', 900, 2200, 0.13, 0.2); }
  fire() { this.noise('lowpass', 900, 150, 0.35, 0.4); }
  wind() { this.noise('bandpass', 500, 1300, 0.45, 0.3); }
  zap() { this.tone('sawtooth', 1700, 110, 0.18, 0.18); this.noise('highpass', 3200, 1500, 0.14, 0.2); }
  finisher() { this.heavy(); this.tone('sawtooth', 420, 50, 0.4, 0.3, 0.05); this.noise('highpass', 2500, 700, 0.3, 0.3, 0.05); }
  /** Кружащиеся «птички» над головой босса */
  dizzy() { for (let i = 0; i < 7; i++) this.tone('sine', i % 2 ? 1150 : 880, i % 2 ? 940 : 1090, 0.15, 0.15, i * 0.14); }
  ultStart() { this.tone('sawtooth', 70, 420, 0.4, 0.38); this.tone('sine', 46, 95, 0.5, 0.8); }
  ultPulse() { this.tone('sine', 125, 30, 0.32, 1); this.tone('square', 62, 38, 0.18, 0.25); this.noise('lowpass', 850, 90, 0.2, 0.4); }
  heal() { [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.16, 0.2, i * 0.07)); }
  ui() { this.tone('square', 620, 820, 0.05, 0.1); }
  confirm() { this.tone('square', 440, 440, 0.07, 0.12); this.tone('square', 880, 880, 0.12, 0.12, 0.07); }
  bossIn() { this.tone('sawtooth', 110, 36, 1, 0.45); this.tone('sawtooth', 116, 38, 1, 0.4); this.noise('lowpass', 500, 60, 0.9, 0.5); }
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone('square', f, f, 0.24, 0.16, i * 0.12)); }
  lose() { [330, 277, 220, 147].forEach((f, i) => this.tone('sawtooth', f, f * 0.92, 0.34, 0.2, i * 0.2)); }

  // --- музыка из файла ---
  /** Зацикленный трек. До первого жеста ждёт; если файл недоступен, вызывает fallback */
  playTrack(url: string | undefined, fallback: () => void) {
    if (this.track && this.track.url === url) { this.startTrack(); return; }
    this.stopMusic();
    if (!url) { fallback(); return; }
    const el = new Audio(url);
    el.loop = true; el.preload = 'auto';
    const track = (this.track = { url, el, wired: false, fallback });
    el.addEventListener('error', () => { if (this.track === track) { this.track = undefined; fallback(); } });
    this.startTrack();
  }

  private startTrack() {
    const t = this.track;
    if (!t || !this.ctx || document.hidden) return;
    if (!t.wired) {
      t.wired = true;
      const g = this.ctx.createGain(); g.gain.value = 0.75;
      this.ctx.createMediaElementSource(t.el).connect(g).connect(this.master);
    }
    if (t.el.paused) t.el.play().catch(() => { /* повторим при следующем жесте */ });
  }

  // --- музыка: 16-шаговый секвенсор ---
  music(key: number, bpm: number, hard = false) {
    this.dropTrack();
    this.song = { root: 55 * Math.pow(2, key / 12), bpm, hard };
    if (this.timer) return;
    this.next = 0;
    this.timer = window.setInterval(() => this.tick(), 40);
  }

  stopMusic() { clearInterval(this.timer); this.timer = 0; this.dropTrack(); }

  private dropTrack() { const t = this.track; this.track = undefined; t?.el.pause(); }

  private tick() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.03;
    while (this.next < now + 0.14) {
      this.playStep(this.step, this.next - now);
      this.next += 60 / this.song.bpm / 4;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(i: number, d: number) {
    const s = i % 16;
    const { root, hard } = this.song;
    const b = this.musicBus;
    const chord = [0, 0, -4, -2][Math.floor(i / 16)];
    const f = root * Math.pow(2, chord / 12);
    if (s % 4 === 0 || (hard && s === 14)) this.tone('sine', 135, 36, 0.2, 0.9, d, b);
    if (s === 4 || s === 12) this.noise('highpass', 1500, 900, 0.13, 0.45, d, b);
    if (s % 2 === 0 || hard) this.noise('highpass', 7500, 7500, 0.03, s % 4 === 2 ? 0.24 : 0.1, d, b);
    const bass = [0, -1, 0, 12, -1, 0, 7, -1, 0, -1, 12, 0, -1, 10, 7, -1][s];
    if (bass >= 0) this.tone('sawtooth', f * Math.pow(2, bass / 12), f * Math.pow(2, bass / 12), 0.13, 0.36, d, b);
    const lead = hard ? [24, 27, 31, 27, 34, 31, 27, 31] : [24, -1, 31, -1, 27, -1, 34, -1];
    const n = lead[Math.floor(s / 2)];
    if (s % 2 === 0 && n >= 0 && i >= 16) this.tone('square', f * Math.pow(2, n / 12), f * Math.pow(2, n / 12), 0.09, 0.1, d, b);
  }
}

export const sfx = new Sound();

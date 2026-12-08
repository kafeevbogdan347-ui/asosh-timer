// Звуки приложения. Всё синтезируется на лету через Web Audio, без файлов.
//
// Как устроено (v17.20):
//   голос → [эхо комнаты] → общая громкость → лимитер → динамики
// Лимитер не даёт звукам «хрипеть», когда несколько играют сразу (звонок + уведомление),
// эхо одно на всё приложение, шум для щелчков и «вжухов» готовится один раз.
// Громкость — settings.soundVolume (0–100), её ставит App через setSoundVolume().
import type { SoundProfileType } from '../types';

export type SoundType =
  | 'click'
  | 'nav'
  | 'settings'
  | 'gameover'
  | 'coin'
  | 'warn'
  | 'pomodoro'
  | 'star'
  | 'bell'
  | 'victory'
  | 'buzzer'
  | 'flip'
  | 'combo'
  | 'levelup';

export const SOUND_TYPES: SoundType[] = ['click', 'nav', 'settings', 'gameover', 'coin', 'warn', 'pomodoro', 'star', 'bell', 'victory', 'buzzer', 'flip', 'combo', 'levelup'];

export type BellKind = 'classic' | 'melodic' | 'digital' | 'bigben' | 'whistle' | 'alarm' | 'phone' | 'shop' | 'doorbell';
export const BELL_KINDS: BellKind[] = ['classic', 'melodic', 'digital', 'bigben', 'whistle', 'alarm', 'phone', 'shop', 'doorbell'];

export type GameSfx = 'dig' | 'break' | 'pickup' | 'hit' | 'kill' | 'hurt' | 'place' | 'craft' | 'deny';
export const GAME_SFX: GameSfx[] = ['dig', 'break', 'pickup', 'hit', 'kill', 'hurt', 'place', 'craft', 'deny'];

// ===== Движок =====

interface Engine {
  ctx: BaseAudioContext;
  master: GainNode; // общая громкость
  send: GainNode; // вход эха
  noise: AudioBuffer; // 2 с белого шума на все шумовые звуки
}

let engine: Engine | null = null;
let liveCtx: AudioContext | null = null;
let testCtx: BaseAudioContext | null = null;
let volume = 80;

// Громкость 0–100 → множитель: по слуху ровнее, чем линейно
export const volumeGain = (v: number) => {
  const x = Math.min(100, Math.max(0, Number.isFinite(v) ? v : 80)) / 100;
  return x * x * 1.6;
};

export function setSoundVolume(v: number) {
  volume = Math.min(100, Math.max(0, Number.isFinite(v) ? Math.round(v) : 80));
  if (engine) engine.master.gain.setTargetAtTime(volumeGain(volume), engine.ctx.currentTime, 0.02);
}

export const getSoundVolume = () => volume;

// Для тестов: подставить свой контекст (OfflineAudioContext или заглушку)
export function __setAudioContextForTests(ctx: BaseAudioContext | null) {
  testCtx = ctx;
  engine = null;
  lastPlayed.clear();
}

let unlockBound = false;
// iPhone и Chrome не дают звуку играть до первого касания: при первом же касании
// будим контекст и проигрываем пустой буфер — дальше звуки идут без задержки
function bindUnlock(ctx: AudioContext) {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    try {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start();
    } catch {
      // ignore
    }
    if (ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchend', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    }
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('touchend', unlock, true);
  window.addEventListener('keydown', unlock, true);
  // iOS «прерывает» звук после звонка или сворачивания — возвращаем при возврате в приложение
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
  });
}

function getAudioContext(): BaseAudioContext | null {
  if (testCtx) return testCtx;
  try {
    if (!liveCtx) {
      if (typeof window === 'undefined') return null;
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxClass) return null;
      liveCtx = new AudioCtxClass({ latencyHint: 'interactive' });
      bindUnlock(liveCtx);
    }
    if (liveCtx.state === 'suspended') liveCtx.resume().catch(() => {});
    return liveCtx;
  } catch {
    return null;
  }
}

// Импульс «комнаты»: короткий тёмный хвост, без металлического звона
function makeRoom(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * 1.3);
  const pre = Math.floor(rate * 0.012);
  const ir = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / rate;
      // хвост темнеет со временем: фильтр всё сильнее срезает верх
      const k = 0.55 - 0.45 * Math.min(1, t / 1.1);
      lp += k * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.exp(-t * 4.2) * 0.9;
    }
  }
  return ir;
}

// до 0,6 — без изменений, выше — плавный загиб к 0,98 (никогда не 1, значит без треска)
export function limiterCurve(n = 2048): Float32Array {
  const curve = new Float32Array(n);
  const knee = 0.6;
  const room = 0.98 - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= knee ? a : knee + room * Math.tanh((a - knee) / room);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

function getEngine(): Engine | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (engine && engine.ctx === ctx) return engine;
  try {
    // Мягкий ограничитель: тихие звуки проходят как есть, громкие плавно «упираются» в потолок.
    // Встроенный компрессор не подошёл: он сам подтягивает тихие звуки и разгоняется ~0,1 с,
    // из-за чего одинаковые щелчки звучали то тише, то громче.
    const limiter = ctx.createWaveShaper();
    limiter.curve = limiterCurve();
    limiter.oversample = '2x';
    limiter.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = volumeGain(volume);
    master.connect(limiter);

    const send = ctx.createGain();
    try {
      const verb = ctx.createConvolver();
      verb.buffer = makeRoom(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.8;
      send.connect(verb);
      verb.connect(wet);
      wet.connect(master);
    } catch {
      // без эха тоже работает
    }

    const len = Math.floor(ctx.sampleRate * 2);
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    engine = { ctx, master, send, noise };
    return engine;
  } catch {
    return null;
  }
}

// подключить голос к выходу: сухой сигнал + немного в эхо
function toOut(e: Engine, node: AudioNode, wet = 0) {
  node.connect(e.master);
  if (wet > 0) {
    const g = e.ctx.createGain();
    g.gain.value = wet;
    node.connect(g);
    g.connect(e.send);
  }
}

// Звук ставится в очередь на 10 мс вперёд: огибающая, начатая ровно «сейчас», в Chrome
// частично теряется (щелчок звучал впятеро тише задуманного). 10 мс на слух незаметны.
const LOOKAHEAD = 0.01;
const at = (ctx: BaseAudioContext, start: number) => ctx.currentTime + LOOKAHEAD + Math.max(0, start);

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const cents = (c: number) => Math.pow(2, c / 1200);

// ===== Голоса =====

// [множитель частоты, громкость, доля длительности затухания]
type Overtone = [number, number, number?];

interface ToneOpts {
  freq: number;
  start?: number;
  dur?: number;
  gain?: number;
  partials?: Overtone[];
  type?: OscillatorType;
  attack?: number;
  hold?: number;
  cutoff?: number;
  cutoffEnd?: number; // фильтр «закрывается» к концу звука
  q?: number;
  glideTo?: number;
  glideTime?: number;
  wet?: number;
  detune?: number; // центы
}

function tone(o: ToneOpts) {
  const e = getEngine();
  if (!e) return;
  const { ctx } = e;
  try {
    const {
      freq,
      start = 0,
      dur = 0.12,
      gain = 0.05,
      partials = [[1, 1, 1]],
      type = 'sine',
      attack = 0.004,
      hold = 0,
      cutoff = 9000,
      cutoffEnd,
      q = 0.7,
      glideTo,
      glideTime,
      wet = 0,
      detune = 0,
    } = o;
    const t = at(ctx, start);
    const end = t + Math.max(dur, attack + hold + 0.02);
    const nyq = ctx.sampleRate / 2 - 100;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.min(nyq, cutoff), t);
    if (cutoffEnd) filter.frequency.exponentialRampToValueAtTime(Math.min(nyq, Math.max(40, cutoffEnd)), end);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + attack);
    if (hold > 0) amp.gain.setValueAtTime(gain, t + attack + hold);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    amp.gain.setValueAtTime(0, end + 0.01);

    filter.connect(amp);
    toOut(e, amp, wet);

    partials.forEach(([mul, a, decay = 1]) => {
      const f = freq * mul;
      if (f <= 20 || f >= nyq) return;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(f, t);
      if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo * mul), t + (glideTime ?? dur * 0.7));
      const g = ctx.createGain();
      g.gain.setValueAtTime(a, t);
      // верхние обертоны гаснут быстрее — так звучит дерево, металл и стекло
      if (decay < 1) g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.015, (end - t) * decay));
      osc.connect(g);
      g.connect(filter);
      osc.start(t);
      osc.stop(end + 0.02);
    });
  } catch {
    // Ignore audio error
  }
}

interface NoiseOpts {
  start?: number;
  dur?: number;
  gain?: number;
  filter?: BiquadFilterType;
  freq?: number;
  freqTo?: number;
  q?: number;
  attack?: number;
  wet?: number;
}

function noise(o: NoiseOpts) {
  const e = getEngine();
  if (!e) return;
  const { ctx } = e;
  try {
    const { start = 0, dur = 0.03, gain = 0.1, filter = 'bandpass', freq = 3000, freqTo, q = 1, attack = 0.001, wet = 0 } = o;
    const t = at(ctx, start);
    const end = t + Math.max(0.005, dur);
    const nyq = ctx.sampleRate / 2 - 100;
    const src = ctx.createBufferSource();
    src.buffer = e.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.min(nyq, freq), t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(Math.min(nyq, Math.max(40, freqTo)), end);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(f);
    f.connect(g);
    toOut(e, g, wet);
    // каждый раз другой кусок шума — щелчки не звучат одинаково
    src.start(t, rnd(0, 1.8));
    src.stop(end + 0.02);
  } catch {
    // Ignore audio error
  }
}

// ===== Инструменты профилей 1–4 =====

function note(freq: number, start: number, time: number, gain: number, profile: SoundProfileType) {
  if (profile === '2') {
    // 8-бит: квадрат, ровная нота и быстрый спад, верх чуть срезан, чтобы не резало уши
    tone({ freq, start, dur: time + 0.03, gain: gain * 0.5, type: 'square', attack: 0.001, hold: time * 0.55, cutoff: 6500 });
  } else if (profile === '3') {
    // мягкий: синус с тихой октавой, плавная атака и длинный хвост
    tone({ freq, start, dur: time * 1.6 + 0.08, gain: gain * 1.25, partials: [[1, 1, 1], [2, 0.12, 0.5]], attack: 0.012, cutoff: 3500, wet: 0.28 });
  } else if (profile === '4') {
    // sci-fi: две расстроенные пилы через закрывающийся фильтр
    const d = time + 0.12;
    tone({ freq, start, dur: d, gain: gain * 0.45, type: 'sawtooth', detune: -8, attack: 0.006, cutoff: Math.min(9000, freq * 6), cutoffEnd: freq * 1.3, q: 5, glideTo: freq, glideTime: 0.03, wet: 0.32 });
    tone({ freq: freq * 0.985, start, dur: d, gain: gain * 0.45, type: 'sawtooth', detune: 8, attack: 0.006, cutoff: Math.min(9000, freq * 6), cutoffEnd: freq * 1.3, q: 5, glideTo: freq, glideTime: 0.03, wet: 0.32 });
  } else {
    // классика: треугольник с призвуком октавы
    tone({ freq, start, dur: time + 0.05, gain, type: 'triangle', partials: [[1, 1, 1], [2, 0.18, 0.6]], attack: 0.004, cutoff: 5200, wet: 0.12 });
  }
}

export function playTone(freq: number, time = 0.06, gain = 0.035, start = 0, profile: SoundProfileType = '1') {
  if (profile === '0' || volume <= 0) return;
  note(freq, start, time, gain, profile === '5' || profile === '6' ? '1' : profile);
}

// ноты
const N = {
  E3: 164.81, B3: 246.94, E4: 329.63, Fs4: 369.99, G4: 392, Gs4: 415.3, A4: 440, B4: 493.88, Cs5: 554.37,
  C5: 523.25, D5: 587.33, E5: 659.25, Gs5: 830.61, G5: 783.99, A5: 880, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.5, F6: 1396.91, G6: 1568, A6: 1760, C7: 2093,
};

// Защита от «пулемёта»: один и тот же звук чаще чем раз в 35 мс не играет
const lastPlayed = new Map<string, number>();
function throttled(key: string, ms = 35): boolean {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prev = lastPlayed.get(key);
  if (prev !== undefined && now - prev < ms) return true;
  lastPlayed.set(key, now);
  return false;
}

export function playSound(type: SoundType, profile: SoundProfileType = '1') {
  if (profile === '0' || volume <= 0) return;
  if (throttled(type)) return;
  if (profile === '6' && playSampleSound(type)) return;
  if (profile === '5' || profile === '6') {
    playAsoshSound(type); // записи ещё грузятся или не поддерживаются — играет синтез «АСОШ»
    return;
  }
  const p = profile;
  const n = (f: number, t: number, s: number, g: number) => note(f, s, t, g, p);

  if (type === 'click') {
    // короткий «тук»: нота с падающей высотой и щелчок
    if (p === '2') n(N.A5, 0.025, 0, 0.07);
    else {
      tone({ freq: p === '4' ? 1500 : 900, glideTo: p === '4' ? 2400 : 600, glideTime: 0.03, dur: 0.04, gain: 0.05, type: p === '1' ? 'triangle' : 'sine', cutoff: 4000 });
      noise({ dur: 0.012, gain: 0.05, freq: 3500, q: 1.2 });
    }
  } else if (type === 'nav') {
    n(N.E5, 0.045, 0, 0.035);
    n(N.A5, 0.06, 0.045, 0.03);
  } else if (type === 'settings') {
    n(N.G4, 0.05, 0, 0.035);
    n(N.D5, 0.07, 0.055, 0.03);
  } else if (type === 'gameover') {
    n(N.G4, 0.22, 0, 0.055);
    n(N.E4, 0.25, 0.16, 0.055);
    n(N.B3, 0.5, 0.32, 0.06);
  } else if (type === 'coin') {
    n(N.B5, 0.07, 0, 0.035);
    n(N.E6, 0.2, 0.07, 0.035);
  } else if (type === 'warn') {
    // «скоро звонок»: три ноты вверх по мажорному аккорду
    n(N.E5, 0.14, 0, 0.06);
    n(N.Gs5, 0.14, 0.12, 0.06);
    n(N.B5, 0.3, 0.24, 0.065);
  } else if (type === 'pomodoro') {
    n(N.C5, 0.2, 0, 0.06);
    n(N.E5, 0.2, 0.15, 0.06);
    n(N.G5, 0.3, 0.3, 0.065);
    n(N.C6, 0.6, 0.45, 0.07);
  } else if (type === 'star') {
    n(N.E6, 0.06, 0, 0.03);
    n(N.B5 * 2, 0.12, 0.05, 0.035);
  } else if (type === 'bell') {
    if (p === '1') electricBell(0, 26);
    else if (p === '2') for (let i = 0; i < 16; i++) n(i % 2 ? N.F6 : N.E6, 0.045, i * 0.06, 0.05);
    else if (p === '3') chimeLine([N.E5, N.C5, N.D5, N.G4], 0.42, 0.075);
    else digitalBell();
  } else if (type === 'victory') {
    n(N.C5, 0.12, 0, 0.05);
    n(N.E5, 0.12, 0.12, 0.05);
    n(N.G5, 0.15, 0.24, 0.05);
    n(N.C6, 0.3, 0.36, 0.06);
    n(N.E6, 0.6, 0.52, 0.065);
    if (p !== '2') n(N.G5, 0.6, 0.52, 0.035);
  } else if (type === 'buzzer') {
    // «не то»: два глухих низких сигнала, без визга
    tone({ freq: 196, dur: 0.2, gain: 0.03, type: p === '3' ? 'triangle' : 'square', attack: 0.004, hold: 0.1, cutoff: 900 });
    tone({ freq: 147, start: 0.16, dur: 0.28, gain: 0.03, type: p === '3' ? 'triangle' : 'square', attack: 0.004, hold: 0.14, cutoff: 800 });
  } else if (type === 'flip') {
    if (p === '2') n(N.C6, 0.03, 0, 0.05);
    else noise({ dur: 0.12, gain: 0.07, freq: 900, freqTo: 3000, q: 2, attack: 0.04, wet: 0.1 });
  } else if (type === 'combo') {
    n(N.G5, 0.06, 0, 0.04);
    n(N.B5, 0.06, 0.06, 0.04);
    n(N.D6, 0.12, 0.12, 0.05);
  } else if (type === 'levelup') {
    n(N.A4, 0.08, 0, 0.04);
    n(N.Cs5, 0.08, 0.08, 0.04);
    n(N.E5, 0.08, 0.16, 0.04);
    n(N.A5, 0.35, 0.24, 0.06);
  } else {
    n(N.A5, 0.04, 0, 0.03);
  }
}

// ===== Звонки =====

// Электрический школьный звонок: чашка звенит металлом, молоточек бьёт ~21 раз в секунду
function electricBell(start = 0, strikes = 30, rate = 21, base = 1180, gain = 0.085) {
  const e = getEngine();
  if (!e) return;
  const { ctx } = e;
  try {
    const t0 = at(ctx, start);
    const tEnd = t0 + strikes / rate;
    const hits: number[] = [];
    // живая рука молоточка: удары чуть неровные (первый — ровно в начале, раньше начала нельзя)
    for (let i = 0; i < strikes; i++) hits.push(t0 + i / rate + (i ? rnd(-0.0015, 0.0015) : 0));

    const bus = ctx.createGain();
    bus.gain.value = gain;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 400;
    bus.connect(hp);
    toOut(e, hp, 0.18);

    // моды металлической чашки: [множитель, громкость, затухание между ударами, хвост]
    const modes: [number, number, number, number][] = [
      [1, 1, 0.05, 0.45],
      [1.002, 0.3, 0.05, 0.4], // чашка чуть несимметрична — лёгкие биения
      [2.32, 0.5, 0.035, 0.25],
      [4.25, 0.28, 0.025, 0.14],
      [6.63, 0.14, 0.018, 0.08],
    ];
    modes.forEach(([mul, amp, tauHit, tauTail]) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = base * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      hits.forEach((h) => {
        g.gain.setValueAtTime(amp * rnd(0.85, 1), h);
        g.gain.setTargetAtTime(amp * 0.12, h + 0.001, tauHit);
      });
      g.gain.setTargetAtTime(0, tEnd, tauTail);
      osc.connect(g);
      g.connect(bus);
      osc.start(t0);
      osc.stop(tEnd + tauTail * 6);
    });

    // стук молоточка
    const src = ctx.createBufferSource();
    src.buffer = e.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 0.9;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0, t0);
    hits.forEach((h) => {
      cg.gain.setValueAtTime(0.35, h);
      cg.gain.setTargetAtTime(0, h + 0.0005, 0.004);
    });
    src.connect(bp);
    bp.connect(cg);
    cg.connect(bus);
    src.start(t0, rnd(0, 0.3));
    src.stop(tEnd + 0.05);
  } catch {
    // Ignore audio error
  }
}

// Колокольчик-труба (как в школьных курантах): обертоны чуть не кратные — металл
const CHIME: Overtone[] = [[1, 1, 1], [2, 0.32, 0.6], [3, 0.14, 0.4], [4.16, 0.1, 0.25], [5.43, 0.05, 0.15]];
function chimeLine(notes: number[], step: number, gain = 0.08, start = 0) {
  notes.forEach((f, i) => tone({ freq: f, start: start + i * step, dur: 1.8, gain, partials: CHIME, attack: 0.003, cutoff: 7000, wet: 0.3 }));
}

// Церковный колокол: обертоны считаются от «ноты удара» (номинала)
// гул 1/4, прайм 1/2, малая терция 0.6 — она и даёт колокольный звук, квинта, номинал, верх
const CHURCH: Overtone[] = [[0.25, 0.4, 1], [0.5, 0.45, 0.75], [0.6, 0.5, 0.6], [0.75, 0.22, 0.45], [1, 0.6, 0.5], [1.5, 0.18, 0.3], [2, 0.1, 0.18]];
function churchBell(freq: number, start: number, dur: number, gain: number) {
  tone({ freq, start, dur, gain, partials: CHURCH, attack: 0.002, cutoff: 6000, wet: 0.45 });
  noise({ start, dur: 0.05, gain: gain * 0.5, filter: 'lowpass', freq: 1800, wet: 0.2 });
}

function digitalBell() {
  // современный двухтональный сигнал: чистый синус с призвуком, трижды
  const P: Overtone[] = [[1, 1, 1], [2, 0.18, 0.6], [3, 0.1, 0.4]];
  for (let r = 0; r < 3; r++) {
    tone({ freq: N.A5, start: r * 0.42, dur: 0.22, gain: 0.07, partials: P, attack: 0.006, cutoff: 6000, wet: 0.2 });
    tone({ freq: N.D6, start: r * 0.42 + 0.15, dur: 0.3, gain: 0.07, partials: P, attack: 0.006, cutoff: 6000, wet: 0.2 });
  }
}

// Свисток физрука: высокий тон, шарик внутри даёт трель ~30 раз в секунду, плюс дыхание
function whistle(start: number, dur: number, gain = 0.07) {
  const e = getEngine();
  if (!e) return;
  const { ctx } = e;
  try {
    const t = at(ctx, start);
    const end = t + dur;
    const f = rnd(2750, 2900);
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(f * 0.93, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    const lfo = ctx.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = rnd(28, 34);
    const fm = ctx.createGain();
    fm.gain.value = 170;
    lfo.connect(fm);
    fm.connect(osc.frequency);

    const trem = ctx.createGain();
    trem.gain.value = 0.7;
    const am = ctx.createGain();
    am.gain.value = 0.3;
    lfo.connect(am);
    am.connect(trem.gain);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.025);
    env.gain.setValueAtTime(gain, end - 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(trem);
    trem.connect(env);
    toOut(e, env, 0.15);
    osc.start(t);
    lfo.start(t);
    osc.stop(end + 0.02);
    lfo.stop(end + 0.02);
  } catch {
    // Ignore audio error
  }
  noise({ start, dur, gain: gain * 0.35, freq: 2850, q: 3, attack: 0.03 });
}

export function playBellSimulatorSound(kind: BellKind, profile: SoundProfileType = '1') {
  if (profile === '0' || volume <= 0) return;
  if (throttled(`bell:${kind}`, 250)) return;
  if (profile === '6' || kind === 'alarm' || kind === 'phone' || kind === 'shop' || kind === 'doorbell') {
    if (playSampleBell(kind)) return;
  }
  if (profile === '5' && kind === 'classic') {
    playAsoshSound('bell');
    return;
  }
  if (kind === 'classic' || kind === 'alarm') {
    electricBell(0, 34);
  } else if (kind === 'phone' || kind === 'shop' || kind === 'doorbell') {
    // нет записи — тихий звонок вместо молчания
    chimeLine([N.E5, N.C5], 0.5, 0.06);
  } else if (kind === 'melodic') {
    // гонг школы: G4 – B4 – D5 – G5
    chimeLine([N.G4, N.B4, N.D5, N.G5], 0.3, 0.075);
  } else if (kind === 'digital') {
    digitalBell();
  } else if (kind === 'bigben') {
    // Вестминстерские куранты: первая четверть и удар часа
    [N.E4, N.Gs4, N.Fs4, N.B3].forEach((f, i) => churchBell(f * 2, i * 0.55, i === 3 ? 2.2 : 1.6, 0.075));
    churchBell(N.E3 * 2, 2.6, 3.2, 0.1);
  } else if (kind === 'whistle') {
    // «фьють — фьюююють»
    whistle(0, 0.22);
    whistle(0.34, 0.75);
  }
}

// ===== Звуки «Шахты» =====

export function playGameSfx(kind: GameSfx, profile: SoundProfileType = '1') {
  if (profile === '0' || volume <= 0) return;
  if (kind === 'kill') return playSound('coin', profile);
  if (kind === 'craft') return playSound('levelup', profile);
  if (throttled(`sfx:${kind}`, 25)) return;
  if (profile === '6' && playSampleSfx(kind)) return;
  if (profile === '2') {
    // 8-бит: остаются короткие тоны
    const map: Record<string, [number, number, number]> = {
      dig: [rnd(160, 200), 0.05, 0.03], break: [110, 0.09, 0.05], pickup: [rnd(880, 1080), 0.06, 0.035],
      hit: [240, 0.07, 0.05], hurt: [90, 0.18, 0.06], place: [300, 0.05, 0.04], deny: [130, 0.08, 0.04],
    };
    const [f, t, g] = map[kind] || [300, 0.05, 0.03];
    return note(f, 0, t, g, '2');
  }
  if (kind === 'dig') {
    // хруст земли: шум с плавающим тембром и глухой удар
    noise({ dur: rnd(0.05, 0.08), gain: 0.18, freq: rnd(450, 900), q: 1.4 });
    tone({ freq: rnd(130, 160), glideTo: 80, dur: 0.06, gain: 0.027, cutoff: 600 });
  } else if (kind === 'break') {
    noise({ dur: 0.18, gain: 0.2, freq: rnd(300, 420), freqTo: 180, q: 0.9, wet: 0.1 });
    tone({ freq: 120, glideTo: 55, dur: 0.14, gain: 0.05, cutoff: 500 });
    for (let i = 0; i < 3; i++) noise({ start: 0.05 + i * rnd(0.03, 0.05), dur: 0.02, gain: 0.036, freq: rnd(1500, 2800), q: 2 });
  } else if (kind === 'pickup') {
    // «поп»: короткая нота вверх
    tone({ freq: rnd(700, 820), glideTo: rnd(1300, 1500), glideTime: 0.05, dur: 0.1, gain: 0.04, partials: [[1, 1, 1], [2, 0.15, 0.5]], wet: 0.12 });
  } else if (kind === 'hit') {
    noise({ dur: 0.035, gain: 0.08, filter: 'highpass', freq: 1400 });
    tone({ freq: 230, glideTo: 110, dur: 0.09, gain: 0.04, cutoff: 900 });
  } else if (kind === 'hurt') {
    tone({ freq: 190, glideTo: 75, dur: 0.24, gain: 0.054, type: 'triangle', cutoff: 700 });
    noise({ dur: 0.1, gain: 0.054, filter: 'lowpass', freq: 500 });
  } else if (kind === 'place') {
    // стук блока: деревянный «тук»
    tone({ freq: 340, glideTo: 210, glideTime: 0.03, dur: 0.06, gain: 0.036, partials: [[1, 1, 1], [2.7, 0.3, 0.3]], cutoff: 2000 });
    noise({ dur: 0.015, gain: 0.036, freq: 1800, q: 1.5 });
  } else if (kind === 'deny') {
    tone({ freq: 150, dur: 0.07, gain: 0.027, type: 'triangle', cutoff: 600 });
    tone({ freq: 140, start: 0.09, dur: 0.09, gain: 0.027, type: 'triangle', cutoff: 600 });
  }
}

// ===== Профиль '6' «Записи»: звуки из открытой библиотеки =====
// Wyzowl SFX Kit (CC0, https://github.com/wyzowl/sfx-kit): живые клики, колокольчики, будильник,
// удары. Файлы лежат в src/assets/sounds/ (mp3, ~360 КБ), список подключает utils/soundBank.ts,
// а этот модуль о Vite не знает — поэтому его можно гонять в Node (tests/audio.test.mjs).
// Школьного звонка, свистка и Биг-Бена в библиотеке нет: они остаются синтезом.

const sampleUrls = new Map<string, string>();
const sampleBuffers = new Map<string, AudioBuffer>();
const sampleLoading = new Map<string, Promise<void>>();

export function registerSamples(urls: Record<string, string>) {
  for (const [id, url] of Object.entries(urls)) sampleUrls.set(id, url);
}

// Для тестов: подложить готовый буфер
export function __setSampleForTests(id: string, buf: AudioBuffer | null) {
  if (buf) sampleBuffers.set(id, buf);
  else sampleBuffers.delete(id);
}

export const samplesReady = () => sampleUrls.size > 0 && [...sampleUrls.keys()].every((id) => sampleBuffers.has(id));

async function loadSample(id: string, url: string, ctx: BaseAudioContext) {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.arrayBuffer();
    // у старого Safari decodeAudioData без промиса — оборачиваем в оба вида
    const buf = await new Promise<AudioBuffer>((resolve, reject) => {
      const r = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (r && typeof r.then === 'function') r.then(resolve, reject);
    });
    sampleBuffers.set(id, buf);
  } catch {
    // не загрузилось — синтез подхватит, а следующая попытка попробует ещё раз
  }
}

// Загружает записи (один раз; можно звать сколько угодно). Звонит App, когда выбран профиль «Записи».
export function preloadSamples(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return Promise.resolve();
  const jobs: Promise<void>[] = [];
  sampleUrls.forEach((url, id) => {
    if (sampleBuffers.has(id)) return;
    let job = sampleLoading.get(id);
    if (!job) {
      job = loadSample(id, url, ctx).finally(() => sampleLoading.delete(id));
      sampleLoading.set(id, job);
    }
    jobs.push(job);
  });
  return Promise.all(jobs).then(() => undefined);
}

interface SampleOpts {
  start?: number;
  gain?: number;
  rate?: number;
  wet?: number;
}

function sample(id: string, o: SampleOpts = {}): void {
  const buf = sampleBuffers.get(id);
  const e = getEngine();
  if (!buf || !e) return;
  try {
    const { start = 0, gain = 0.2, rate = 1, wet = 0 } = o;
    const src = e.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = e.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    toOut(e, g, wet);
    src.start(at(e.ctx, start));
  } catch {
    // Ignore audio error
  }
}

// Записи нормализованы до −3 дБ, поэтому громкость каждой задана здесь
type Part = [id: string, start: number, gain: number, rate?: number];
const SAMPLE_SOUND: Record<SoundType, Part[]> = {
  click: [['click-button-medium', 0, 0.045]],
  nav: [['click-tap-medium', 0, 0.05]],
  settings: [['click-toggle-medium', 0, 0.05]],
  flip: [['appear-flip-quick', 0, 0.03]],
  coin: [['notification-success-clear', 0, 0.1]],
  star: [['shimmer-short-soft', 0, 0.06]],
  combo: [['notification-success-flourish', 0, 0.09]],
  levelup: [['notification-success-sparkle', 0, 0.1], ['shimmer-short-bright', 0.05, 0.04]],
  warn: [['notification-alert-clear', 0, 0.14]],
  pomodoro: [['tone-step-1', 0, 0.12], ['tone-step-2', 0.14, 0.12], ['tone-step-3', 0.28, 0.12], ['tone-step-5', 0.42, 0.12], ['shimmer-medium-soft', 0.5, 0.05]],
  bell: [['time-alarm', 0, 0.22]],
  victory: [['notification-success-fanfare', 0, 0.14], ['celebration-applause-small', 0.15, 0.1]],
  gameover: [['notification-failure-minor', 0, 0.1]],
  buzzer: [['notification-failure-knock', 0, 0.14]],
};

const BELL_SAMPLE: Partial<Record<BellKind, Part[]>> = {
  classic: [['time-alarm', 0, 0.22]],
  alarm: [['time-alarm', 0, 0.22]],
  phone: [['phone-ring-classic', 0, 0.2]],
  shop: [['props-shop-bell', 0, 0.2]],
  doorbell: [['props-doorbell', 0, 0.2]],
  melodic: [['tone-ding-low', 0, 0.2], ['tone-ding-mid', 0.3, 0.2], ['tone-ding-high', 0.6, 0.2]],
};

const SFX_SAMPLE: Partial<Record<GameSfx, () => Part[]>> = {
  dig: () => [['impact-light-hard', 0, 0.08, rnd(0.9, 1.1)]],
  break: () => [['impact-medium-hard', 0, 0.13, rnd(0.92, 1.05)]],
  pickup: () => [['pop-medium-in', 0, 0.08, rnd(0.95, 1.2)]],
  hit: () => [['impact-medium-firm', 0, 0.15, rnd(0.92, 1.08)]],
  hurt: () => [['impact-heavy-soft', 0, 0.12]],
  place: () => [['impact-light-firm', 0, 0.07, rnd(0.94, 1.06)]],
  deny: () => [['mechanical-lock-light', 0, 0.09]],
};

// сыграть набор записей; false — каких-то ещё нет (идёт загрузка), тогда играет синтез
function playParts(parts: Part[] | undefined): boolean {
  if (!parts) return false;
  if (!parts.every(([id]) => sampleBuffers.has(id))) {
    void preloadSamples();
    return false;
  }
  parts.forEach(([id, start, gain, rate]) => sample(id, { start, gain, rate }));
  return true;
}

// Какие файлы нужны движку (для тестов и проверки, что все лежат в src/assets/sounds)
export function sampleIdsUsed(): string[] {
  const ids = new Set<string>();
  const add = (parts?: Part[]) => parts?.forEach(([id]) => ids.add(id));
  Object.values(SAMPLE_SOUND).forEach(add);
  Object.values(BELL_SAMPLE).forEach(add);
  Object.values(SFX_SAMPLE).forEach((f) => add(f?.()));
  return [...ids].sort();
}

const playSampleSound = (type: SoundType) => playParts(SAMPLE_SOUND[type]);
const playSampleBell = (kind: BellKind) => playParts(BELL_SAMPLE[kind]);
const playSampleSfx = (kind: GameSfx) => playParts(SFX_SAMPLE[kind]?.());

// ===== Профиль '5' «АСОШ»: мягкие звуки в духе iPhone =====
// Маримба и стекло: короткие, тихие, округлые, с лёгким эхом.

// маримба: основной тон + 4-й и 10-й обертоны (гаснут быстрее основного)
const MARIMBA: Overtone[] = [[1, 1, 1], [3.93, 0.28, 0.25], [9.2, 0.06, 0.1]];
// стекло: чистый тон и тихая октава с квинтой
const GLASS: Overtone[] = [[1, 1, 1], [2.0, 0.18, 0.25], [3.0, 0.07, 0.14]];

// лёгкое «живое» отличие каждого удара: громкость ±8 %, высота ±4 цента
function marimba(freq: number, start = 0, dur = 0.45, gain = 0.06) {
  tone({ freq: freq * cents(rnd(-4, 4)), start, dur, gain: gain * rnd(0.92, 1.05), partials: MARIMBA, attack: 0.002, wet: 0.2 });
}
function glass(freq: number, start = 0, dur = 0.6, gain = 0.035) {
  tone({ freq: freq * cents(rnd(-3, 3)), start, dur, gain, partials: GLASS, attack: 0.004, wet: 0.3 });
}
// короткий шумовой «тик», как клавиатура телефона
function tick(start = 0, gain = 0.05, center = 3200, dur = 0.018) {
  noise({ start, dur, gain: gain * 1.4 * rnd(0.9, 1.1), freq: center * rnd(0.94, 1.06), q: 1.2 });
}
// мягкий «вжух» из шума с плавающим фильтром
function swoosh(start = 0, dur = 0.25, from = 600, to = 3000, gain = 0.035) {
  noise({ start, dur, gain: gain * 1.4, freq: from, freqTo: to, q: 2, attack: dur * 0.4, wet: 0.2 });
}

function playAsoshSound(type: SoundType) {
  if (type === 'click') {
    tick(0, 0.05);
  } else if (type === 'nav') {
    // мягкий «поп» вниз
    tone({ freq: 1100, glideTo: 700, dur: 0.06, gain: 0.045, cutoff: 4000, wet: 0.1 });
  } else if (type === 'settings') {
    // как переключатель: два тихих тика
    tick(0, 0.045, 2600);
    tick(0.045, 0.035, 3600);
  } else if (type === 'flip') {
    swoosh(0, 0.14, 900, 2600, 0.035);
  } else if (type === 'coin') {
    // уведомление: две ноты маримбы вверх
    marimba(N.E6, 0, 0.35, 0.05);
    marimba(N.A6, 0.09, 0.5, 0.05);
  } else if (type === 'star') {
    glass(N.G6, 0, 0.5, 0.03);
    glass(N.C7, 0.06, 0.7, 0.025);
  } else if (type === 'combo') {
    [N.C6, N.E6, N.G6].forEach((n, i) => marimba(n, i * 0.06, 0.3, 0.045));
  } else if (type === 'warn') {
    // «скоро звонок»: три мягкие ноты вниз
    [N.G5, N.E5, N.C5].forEach((n, i) => marimba(n, i * 0.16, 0.6, 0.065));
  } else if (type === 'bell') {
    // фирменный звонок АСОШ: перелив маримбы, дважды, и стеклянный хвост
    const line = [N.C6, N.G5, N.E6, N.D6, N.G6];
    for (let r = 0; r < 2; r++) line.forEach((n, i) => marimba(n, r * 0.9 + i * 0.13, 0.55, 0.06));
    glass(N.C6, 1.75, 1.6, 0.03);
    glass(N.G6, 1.75, 1.6, 0.02);
  } else if (type === 'pomodoro') {
    [N.C5, N.E5, N.G5, N.C6].forEach((n, i) => marimba(n, i * 0.14, 0.7, 0.06));
    glass(N.E6, 0.56, 1.4, 0.025);
  } else if (type === 'levelup') {
    swoosh(0, 0.3, 500, 4000, 0.03);
    [N.C6, N.E6, N.G6, N.C7].forEach((n, i) => glass(n, 0.18 + i * 0.07, 0.8, 0.03));
  } else if (type === 'victory') {
    [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((n, i) => marimba(n, i * 0.09, 0.5, 0.055));
    [N.C6, N.G6, N.C7].forEach((n) => glass(n, 0.5, 1.6, 0.022));
  } else if (type === 'gameover') {
    // без драмы: две мягкие ноты вниз
    marimba(N.E5, 0, 0.5, 0.06);
    marimba(N.C5, 0.18, 0.8, 0.06);
  } else if (type === 'buzzer') {
    // «не то»: два глухих стука, как при неверном пароле
    tone({ freq: 190, dur: 0.12, gain: 0.08, partials: [[1, 1, 1], [2, 0.3, 0.5]], cutoff: 900 });
    tone({ freq: 170, start: 0.13, dur: 0.16, gain: 0.08, partials: [[1, 1, 1], [2, 0.3, 0.5]], cutoff: 900 });
  } else {
    tick(0, 0.05);
  }
}

// Умеет ли устройство вибрировать: iPhone (Safari) и компьютеры без сенсорного экрана — нет
export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && (navigator.maxTouchPoints || 0) > 0;

export function doVibro(enabled = true, ms = 15) {
  if (enabled && typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
}

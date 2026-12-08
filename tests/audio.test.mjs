// Звуковой движок на заглушке Web Audio: каждый звук каждого профиля строится без ошибок,
// все параметры конечные, громкость не выше лимита, а «Без звука» и громкость 0 молчат.
// Запуск: npm test
import { readdirSync } from 'node:fs';
import {
  playSound,
  playTone,
  playBellSimulatorSound,
  playGameSfx,
  setSoundVolume,
  getSoundVolume,
  volumeGain,
  limiterCurve,
  SOUND_TYPES,
  BELL_KINDS,
  GAME_SFX,
  __setAudioContextForTests,
  __setSampleForTests,
  sampleIdsUsed,
  registerSamples,
  samplesReady,
} from '../src/utils/audio.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};

const bad = [];
const check = (where, v) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${where}=${v}`);
};

class Param {
  constructor(name, v = 0) {
    this.name = name;
    this._v = v;
  }
  get value() {
    return this._v;
  }
  set value(v) {
    check(`${this.name}.value`, v);
    this._v = v;
  }
  setValueAtTime(v, t) {
    check(`${this.name}.set`, v);
    check(`${this.name}.t`, t);
    return this;
  }
  linearRampToValueAtTime(v, t) {
    check(`${this.name}.lin`, v);
    check(`${this.name}.t`, t);
    return this;
  }
  exponentialRampToValueAtTime(v, t) {
    check(`${this.name}.exp`, v);
    check(`${this.name}.t`, t);
    if (v <= 0) bad.push(`${this.name}.exp<=0`);
    return this;
  }
  setTargetAtTime(v, t, c) {
    check(`${this.name}.target`, v);
    check(`${this.name}.t`, t);
    check(`${this.name}.tau`, c);
    return this;
  }
}

class Node {
  constructor(ctx, kind) {
    this.ctx = ctx;
    this.kind = kind;
    this.outs = [];
    ctx.nodes.push(this);
  }
  connect(n) {
    if (!n) bad.push(`${this.kind}.connect(undefined)`);
    this.outs.push(n);
    return n;
  }
}

class FakeCtx {
  constructor() {
    this.nodes = [];
    this.started = 0;
    this.sampleRate = 48000;
    this.currentTime = 1;
    this.destination = new Node(this, 'destination');
  }
  createGain() {
    const n = new Node(this, 'gain');
    n.gain = new Param('gain', 1);
    return n;
  }
  createOscillator() {
    const n = new Node(this, 'osc');
    n.frequency = new Param('osc.frequency', 440);
    n.detune = new Param('osc.detune', 0);
    n.type = 'sine';
    n.start = (t) => {
      check('osc.start', t);
      this.started++;
    };
    n.stop = (t) => check('osc.stop', t);
    return n;
  }
  createBiquadFilter() {
    const n = new Node(this, 'filter');
    n.frequency = new Param('filter.frequency', 350);
    n.Q = new Param('filter.Q', 1);
    return n;
  }
  createBufferSource() {
    const n = new Node(this, 'buffer');
    n.playbackRate = new Param('buffer.rate', 1);
    n.start = (t, off = 0) => {
      check('buffer.start', t);
      check('buffer.offset', off);
      this.started++;
    };
    n.stop = (t) => check('buffer.stop', t);
    return n;
  }
  createBuffer(ch, len, rate) {
    const data = Array.from({ length: ch }, () => new Float32Array(len));
    return { numberOfChannels: ch, length: len, sampleRate: rate, getChannelData: (i) => data[i] };
  }
  createConvolver() {
    return new Node(this, 'convolver');
  }
  createWaveShaper() {
    return new Node(this, 'shaper');
  }
}

// звуки играют, только если что-то запущено и дошло до динамиков
// (подключение к параметру — модуляция: считаем, что дошло, если дошёл сам узел)
const reachesSpeakers = (ctx) => {
  const memo = new Map();
  const walk = (n) => {
    if (n === ctx.destination) return true;
    if (n instanceof Param) return true;
    if (memo.has(n)) return memo.get(n);
    memo.set(n, false);
    const r = n.outs.some(walk);
    memo.set(n, r);
    return r;
  };
  return ctx.nodes.filter((n) => n.kind === 'osc' || n.kind === 'buffer').every(walk);
};

const run = (label, fn) => {
  const ctx = new FakeCtx();
  __setAudioContextForTests(ctx);
  bad.length = 0;
  try {
    fn();
  } catch (e) {
    ok(`${label}: без исключений`, false, String(e));
    return ctx;
  }
  ok(`${label}: параметры конечные`, bad.length === 0, bad.slice(0, 5).join(', '));
  ok(`${label}: всё подключено к выходу`, reachesSpeakers(ctx));
  return ctx;
};

setSoundVolume(80);
// профиль 6 без загруженных записей — играет синтез «АСОШ», тишины быть не должно
for (const profile of ['1', '2', '3', '4', '5', '6']) {
  for (const type of SOUND_TYPES) {
    const ctx = run(`playSound(${type}, ${profile})`, () => playSound(type, profile));
    ok(`playSound(${type}, ${profile}): звучит`, ctx.started > 0);
  }
  for (const kind of BELL_KINDS) {
    const ctx = run(`bell(${kind}, ${profile})`, () => playBellSimulatorSound(kind, profile));
    ok(`bell(${kind}, ${profile}): звучит`, ctx.started > 0);
  }
  for (const kind of GAME_SFX) {
    const ctx = run(`sfx(${kind}, ${profile})`, () => playGameSfx(kind, profile));
    ok(`sfx(${kind}, ${profile}): звучит`, ctx.started > 0);
  }
  const ctx = run(`playTone(${profile})`, () => playTone(440, 0.1, 0.05, 0, profile));
  ok(`playTone(${profile}): звучит`, ctx.started > 0);
}

// Профиль «Записи»: когда файлы загружены, играют записи (без осцилляторов) и все нужные файлы на месте
{
  const files = new Set(readdirSync(new URL('../src/assets/sounds/', import.meta.url)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)));
  const need = sampleIdsUsed();
  ok('все нужные записи лежат в src/assets/sounds', need.every((id) => files.has(id)), need.filter((id) => !files.has(id)).join(', '));
  ok('в папке нет лишних записей', [...files].every((id) => need.includes(id)), [...files].filter((id) => !need.includes(id)).join(', '));

  registerSamples(Object.fromEntries(need.map((id) => [id, `file:///${id}.mp3`])));
  ok('до загрузки записи не готовы', !samplesReady());
  const fakeBuf = (len = 4800) => ({ numberOfChannels: 1, length: len, sampleRate: 48000, duration: len / 48000, getChannelData: () => new Float32Array(len) });
  need.forEach((id) => __setSampleForTests(id, fakeBuf()));
  ok('после загрузки записи готовы', samplesReady());

  for (const type of SOUND_TYPES) {
    const ctx = run(`запись ${type}`, () => playSound(type, '6'));
    ok(`запись ${type}: играет запись, а не синтез`, ctx.started > 0 && !ctx.nodes.some((n) => n.kind === 'osc'));
  }
  for (const kind of ['classic', 'melodic', 'alarm', 'phone', 'shop', 'doorbell']) {
    const ctx = run(`запись звонка ${kind}`, () => playBellSimulatorSound(kind, '6'));
    ok(`запись звонка ${kind}: без осцилляторов`, ctx.started > 0 && !ctx.nodes.some((n) => n.kind === 'osc'));
  }
  // новые звонки играют записью и в любом другом профиле
  {
    const ctx = run('будильник в профиле 1', () => playBellSimulatorSound('alarm', '1'));
    ok('будильник в профиле 1 — запись', ctx.started > 0 && !ctx.nodes.some((n) => n.kind === 'osc'));
  }
  for (const kind of GAME_SFX) {
    const ctx = run(`запись шахты ${kind}`, () => playGameSfx(kind, '6'));
    ok(`запись шахты ${kind}: играет`, ctx.started > 0);
  }
  // свисток и Биг-Бен в библиотеке нет — остаются синтезом
  for (const kind of ['digital', 'bigben', 'whistle']) {
    const ctx = run(`синтез ${kind} в профиле 6`, () => playBellSimulatorSound(kind, '6'));
    ok(`${kind} в профиле 6 играет синтезом`, ctx.started > 0 && ctx.nodes.some((n) => n.kind === 'osc'));
  }
  // одной записи нет → весь звук падает на синтез, а не молчит и не играет «половину»
  __setSampleForTests('time-alarm', null);
  {
    const ctx = run('нет time-alarm', () => playSound('bell', '6'));
    ok('нет записи — играет синтез', ctx.started > 0 && ctx.nodes.some((n) => n.kind === 'osc'));
  }
  need.forEach((id) => __setSampleForTests(id, null));
}

// «Без звука» и громкость 0 — тишина
{
  const ctx = run('профиль 0', () => {
    for (const t of SOUND_TYPES) playSound(t, '0');
    for (const k of BELL_KINDS) playBellSimulatorSound(k, '0');
    for (const k of GAME_SFX) playGameSfx(k, '0');
    playTone(440, 0.1, 0.05, 0, '0');
  });
  ok('профиль 0 молчит', ctx.started === 0);
}
{
  setSoundVolume(0);
  const ctx = run('громкость 0', () => {
    for (const t of SOUND_TYPES) playSound(t, '5');
    playBellSimulatorSound('classic', '1');
  });
  ok('громкость 0 молчит', ctx.started === 0);
  setSoundVolume(80);
}

// Защита от «пулемёта»: тот же звук два раза подряд в один миг играет один раз
{
  const ctx = new FakeCtx();
  __setAudioContextForTests(ctx);
  playSound('coin', '1');
  const once = ctx.started;
  playSound('coin', '1');
  ok('повтор в ту же миллисекунду гасится', ctx.started === once, `${once} → ${ctx.started}`);
  playSound('star', '1');
  ok('другой звук играет сразу', ctx.started > once);
}

// Ограничитель: тихое не трогает, громкое не выше 0,98, кривая монотонная и симметричная
{
  const c = limiterCurve(2001);
  const y = (x) => c[Math.round(((x + 1) / 2) * 2000)];
  ok('тихое без изменений', Math.abs(y(0.3) - 0.3) < 0.002 && Math.abs(y(-0.5) + 0.5) < 0.002);
  ok('потолок 0.98', Math.max(...c) <= 0.98 && Math.min(...c) >= -0.98);
  let mono = true;
  for (let i = 1; i < c.length; i++) if (c[i] < c[i - 1]) mono = false;
  ok('кривая монотонная', mono);
  ok('кривая симметричная', Math.abs(y(0.9) + y(-0.9)) < 1e-6);
}

// Громкость
ok('громкость 0 → 0', volumeGain(0) === 0);
ok('громкость растёт', volumeGain(30) < volumeGain(60) && volumeGain(60) < volumeGain(100));
ok('громкость 100 не больше 1.6', volumeGain(100) <= 1.6);
ok('мусор → 80', volumeGain(NaN) === volumeGain(80));
setSoundVolume(150);
ok('громкость обрезается до 100', getSoundVolume() === 100);
setSoundVolume(-5);
ok('громкость обрезается до 0', getSoundVolume() === 0);
setSoundVolume(80);

__setAudioContextForTests(null);

if (failed) {
  console.log(`audio: ${failed} ошибок`);
  process.exit(1);
}
console.log('✅ audio: все звуки строятся правильно');

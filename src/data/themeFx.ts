// Живые эффекты тем: частицы и «сцены» под содержимым приложения (рисует ThemeFxLayer).
// Чистый CSS без canvas; стили частиц — .fx-s-*, движения — .fx-m-*, сцены — .fx-sc-* в src/themes.css.

export type FxStyle =
  | 'star' | 'dot' | 'glow' | 'petal' | 'steam' | 'paper' | 'bubble' | 'streak'
  | 'flake' | 'square' | 'neonsq' | 'char' | 'firefly' | 'cloud';
export type FxMotion = 'fall' | 'rise' | 'twinkle' | 'drift' | 'wander' | 'meteor' | 'steam' | 'bubble' | 'rain' | 'sparkfall';
export type FxScene =
  | 'sweep' | 'sweepSoft' | 'sun' | 'branch' | 'caustics' | 'holo' | 'rays' | 'glow'
  | 'aurora' | 'mist' | 'moon' | 'nebula' | 'lightning' | 'scan' | 'candle';

export interface FxPreset {
  style: FxStyle;
  motion: FxMotion;
  colors: string[];
  /** множитель к числу частиц качества графики */
  mul: number;
  /** размер частицы, px: [от, до] */
  size: [number, number];
  /** длительность одного цикла, с: [от, до] */
  dur: [number, number];
  /** для style 'char': какие символы рисовать */
  chars?: string[];
  scene?: FxScene;
  opacity?: number;
}

const P = (p: FxPreset) => p;

export const FX_PRESETS: Record<string, FxPreset> = {
  // ---------- VIP ----------
  gold: P({ style: 'star', motion: 'twinkle', colors: ['#f1d27a', '#d4af37', '#fff3c4', '#b8860b'], mul: 1.2, size: [6, 11], dur: [2.5, 6.5], scene: 'sweep' }),
  city: P({ style: 'glow', motion: 'rise', colors: ['#ffb347', '#ff7e5f', '#ffd27f', '#ff9ec4'], mul: 0.8, size: [6, 22], dur: [14, 26], scene: 'sun', opacity: 0.55 }),
  petals: P({ style: 'petal', motion: 'fall', colors: ['#f9a8d4', '#fbcfe8', '#f472b6', '#fde2ec'], mul: 1, size: [9, 18], dur: [12, 24], scene: 'branch' }),
  steam: P({ style: 'steam', motion: 'steam', colors: ['#fff'], mul: 0.5, size: [60, 140], dur: [9, 15] }),
  paper: P({ style: 'paper', motion: 'fall', colors: ['#efe3cc', '#f3e9d6', '#e7d3ad', '#fff8ec'], mul: 0.6, size: [8, 18], dur: [14, 26] }),
  bubbles: P({ style: 'bubble', motion: 'bubble', colors: ['#fff'], mul: 0.9, size: [6, 24], dur: [12, 24], scene: 'caustics' }),
  prism: P({ style: 'star', motion: 'twinkle', colors: ['#ff9de2', '#9dfcff', '#c4a1ff', '#fff59d', '#a7ffb5'], mul: 1.2, size: [8, 13], dur: [2.5, 6], scene: 'holo' }),
  diamonds: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#bfdbfe', '#dbeafe'], mul: 1, size: [10, 22], dur: [2.5, 6.5], scene: 'rays' }),
  rain: P({ style: 'streak', motion: 'rain', colors: ['#22f3ff', '#ff2e88', '#a78bfa', '#22f3ff'], mul: 2.2, size: [14, 40], dur: [0.7, 1.4], scene: 'glow' }),
  goldleaf: P({ style: 'flake', motion: 'fall', colors: ['#d4af37', '#e6c66b', '#b08d3a', '#f5e3a3'], mul: 0.7, size: [6, 15], dur: [14, 26], scene: 'sweepSoft' }),
  rosegold: P({ style: 'flake', motion: 'fall', colors: ['#e8b4a0', '#f5cfc0', '#b76e79', '#ffe4dc'], mul: 0.8, size: [6, 14], dur: [14, 26], scene: 'sweepSoft' }),
  emeralds: P({ style: 'star', motion: 'twinkle', colors: ['#6ee7b7', '#a7f3d0', '#fde68a', '#34d399'], mul: 1, size: [8, 18], dur: [2.5, 6.5], scene: 'rays' }),
  obsidian: P({ style: 'star', motion: 'twinkle', colors: ['#c4b5fd', '#a78bfa', '#e9d5ff', '#818cf8'], mul: 0.8, size: [6, 12], dur: [3, 7], scene: 'sweep' }),
  amethysts: P({ style: 'star', motion: 'twinkle', colors: ['#d8b4fe', '#c084fc', '#f5d0fe', '#ffffff'], mul: 1.1, size: [8, 18], dur: [2.5, 6.5], scene: 'rays' }),
  pearls: P({ style: 'bubble', motion: 'bubble', colors: ['#fff'], mul: 0.8, size: [8, 22], dur: [14, 26], scene: 'holo' }),
  dragon: P({ style: 'dot', motion: 'rise', colors: ['#f97316', '#facc15', '#ef4444', '#fb923c'], mul: 1.3, size: [2, 5], dur: [6, 12], scene: 'glow' }),
  supernova: P({ style: 'streak', motion: 'meteor', colors: ['#ffffff', '#c4b5fd', '#93c5fd'], mul: 0.25, size: [60, 120], dur: [5, 11], scene: 'nebula' }),
  rubies: P({ style: 'star', motion: 'twinkle', colors: ['#fecaca', '#f87171', '#ffffff', '#fb7185'], mul: 1, size: [8, 18], dur: [2.5, 6.5], scene: 'rays' }),

  // ---------- Обычные темы ----------
  orbs: P({ style: 'glow', motion: 'wander', colors: ['#2dd4bf', '#8b5cf6', '#38bdf8'], mul: 0.25, size: [90, 180], dur: [14, 24], opacity: 0.16 }),
  doodles: P({ style: 'char', motion: 'fall', colors: ['#1e3a8a', '#dc2626', '#2563eb'], mul: 0.45, size: [14, 22], dur: [18, 30], chars: ['✎', '★', '✈', '✓', '?', '!', '5', '∞', '☺'], opacity: 0.35 }),
  pixels: P({ style: 'square', motion: 'fall', colors: ['#7cf27c', '#ff6ec7', '#5ee7ff', '#ffb347'], mul: 0.7, size: [4, 9], dur: [9, 18], opacity: 0.75 }),
  meteors: P({ style: 'streak', motion: 'meteor', colors: ['#ffffff', '#e9d5ff', '#bae6fd'], mul: 0.2, size: [60, 120], dur: [5, 12], scene: 'nebula' }),
  snowflakes: P({ style: 'char', motion: 'fall', colors: ['#ffffff', '#e0f2fe', '#bde0fe'], mul: 0.7, size: [10, 22], dur: [12, 24], chars: ['❄', '❅', '❆', '•'], opacity: 0.8 }),
  neonbits: P({ style: 'neonsq', motion: 'rise', colors: ['#ff2bd6', '#22f3ff', '#f9f871'], mul: 0.6, size: [3, 7], dur: [10, 18] }),
  chalkmath: P({ style: 'char', motion: 'fall', colors: ['#f4f1e8', '#fde68a', '#bbf7d0'], mul: 0.4, size: [14, 22], dur: [20, 34], chars: ['a²+b²', 'π', '√x', '∑', 'x=?', '2+2', '△', '%'], opacity: 0.3 }),
  fish: P({ style: 'char', motion: 'drift', colors: ['#fff'], mul: 0.25, size: [16, 28], dur: [22, 40], chars: ['🐟', '🐠', '🐡', '🫧'], scene: 'rays', opacity: 0.7 }),
  fireflies: P({ style: 'firefly', motion: 'wander', colors: ['#fde047', '#bef264', '#facc15'], mul: 0.9, size: [3, 6], dur: [6, 12] }),
  embers: P({ style: 'dot', motion: 'rise', colors: ['#fb923c', '#f97316', '#fde047', '#ef4444'], mul: 1, size: [2, 5], dur: [7, 14] }),
  aurorastars: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#a7f3d0', '#e9d5ff'], mul: 0.8, size: [5, 10], dur: [3, 7], scene: 'aurora' }),
  shapes: P({ style: 'char', motion: 'drift', colors: ['#ffffff', '#bfdbfe'], mul: 0.35, size: [16, 30], dur: [30, 50], chars: ['△', '○', '□', '⌀', '∠', '⊥', '◇'], opacity: 0.25 }),
  bokeh: P({ style: 'glow', motion: 'rise', colors: ['#fdba74', '#f9a8d4', '#fde68a', '#c4b5fd'], mul: 0.6, size: [12, 30], dur: [16, 28], opacity: 0.45 }),
  pow: P({ style: 'char', motion: 'twinkle', colors: ['#111'], mul: 0.3, size: [18, 30], dur: [3, 6], chars: ['💥', '⚡', '⭐', '💬', '❗'] }),
  sweets: P({ style: 'char', motion: 'fall', colors: ['#fff'], mul: 0.35, size: [14, 22], dur: [16, 28], chars: ['🍬', '🍭', '🧁', '🍩', '🍓'], opacity: 0.6 }),
  sparks: P({ style: 'dot', motion: 'sparkfall', colors: ['#fdba74', '#fb923c', '#fde68a'], mul: 1, size: [2, 3.5], dur: [1.6, 3] }),
  binary: P({ style: 'char', motion: 'fall', colors: ['#4ade80', '#22c55e', '#86efac'], mul: 1, size: [11, 16], dur: [6, 12], chars: ['0', '1', '0', '1', '{', '}', ';'], opacity: 0.45 }),
  berries: P({ style: 'char', motion: 'rise', colors: ['#fff'], mul: 0.3, size: [14, 22], dur: [18, 30], chars: ['🫐', '🍓', '🍒', '🍇'], opacity: 0.55 }),
  lavpetals: P({ style: 'petal', motion: 'fall', colors: ['#c4b5fd', '#ddd6fe', '#a78bfa', '#ede9fe'], mul: 0.8, size: [8, 14], dur: [14, 26] }),
  sand: P({ style: 'dot', motion: 'drift', colors: ['#d97706', '#f59e0b', '#b45309'], mul: 1.2, size: [1.5, 3], dur: [6, 12], opacity: 0.5 }),
  glints: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#e0f2fe', '#7dd3fc'], mul: 0.9, size: [6, 12], dur: [2.5, 5] }),
  leaves: P({ style: 'char', motion: 'fall', colors: ['#fff'], mul: 0.45, size: [14, 24], dur: [14, 26], chars: ['🍁', '🍂', '🍁', '🍃'], opacity: 0.85 }),
  hearts: P({ style: 'char', motion: 'rise', colors: ['#fff'], mul: 0.4, size: [12, 24], dur: [14, 26], chars: ['💗', '💖', '💕', '❤️', '💘'], opacity: 0.75 }),
  notes: P({ style: 'char', motion: 'rise', colors: ['#f0abfc', '#a5f3fc', '#fde68a', '#c4b5fd'], mul: 0.5, size: [16, 26], dur: [12, 22], chars: ['♪', '♫', '♬', '♩'], opacity: 0.6 }),
  formulas: P({ style: 'char', motion: 'fall', colors: ['#93c5fd', '#a5f3fc', '#e0e7ff'], mul: 0.5, size: [13, 20], dur: [18, 30], chars: ['E=mc²', 'π', 'sin x', '∫', '∑', 'x²', 'Δ', '√2', 'log', '∞'], opacity: 0.35 }),
  confetti: P({ style: 'square', motion: 'fall', colors: ['#f43f5e', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#fb923c'], mul: 0.9, size: [5, 9], dur: [9, 16] }),
  dust: P({ style: 'dot', motion: 'wander', colors: ['#fef3c7', '#fde68a', '#fff'], mul: 0.8, size: [1.5, 3], dur: [10, 18], opacity: 0.45 }),
  ink: P({ style: 'glow', motion: 'fall', colors: ['#111827', '#374151', '#c0392b'], mul: 0.3, size: [4, 10], dur: [18, 30], opacity: 0.25 }),
  clouds: P({ style: 'cloud', motion: 'drift', colors: ['#ffffff'], mul: 0.18, size: [90, 170], dur: [45, 80], opacity: 0.85 }),
  storm: P({ style: 'streak', motion: 'rain', colors: ['#cbd5e1', '#e2e8f0', '#94a3b8'], mul: 2, size: [16, 36], dur: [0.6, 1.1], scene: 'lightning' }),
  bats: P({ style: 'char', motion: 'drift', colors: ['#fff'], mul: 0.25, size: [16, 28], dur: [16, 30], chars: ['🦇', '🦇', '🎃', '👻'], scene: 'moon', opacity: 0.8 }),
  rockets: P({ style: 'char', motion: 'drift', colors: ['#fff'], mul: 0.15, size: [18, 28], dur: [24, 40], chars: ['🚀', '🛰', '☄️', '🪐'], scene: 'nebula' }),
  gumballs: P({ style: 'glow', motion: 'rise', colors: ['#f9a8d4', '#93c5fd', '#fde68a', '#a7f3d0', '#c4b5fd'], mul: 0.6, size: [10, 24], dur: [16, 28], opacity: 0.55 }),
  plankton: P({ style: 'firefly', motion: 'wander', colors: ['#22d3ee', '#67e8f9', '#a5f3fc', '#2dd4bf'], mul: 1, size: [2.5, 5], dur: [6, 12], scene: 'caustics' }),
  snow: P({ style: 'dot', motion: 'fall', colors: ['#ffffff', '#f0f9ff'], mul: 1.3, size: [2, 5], dur: [10, 20], opacity: 0.85 }),
  tealeaves: P({ style: 'char', motion: 'fall', colors: ['#fff'], mul: 0.35, size: [14, 22], dur: [16, 28], chars: ['🍃', '🌿', '🍵'], opacity: 0.7 }),
  sunpetals: P({ style: 'petal', motion: 'fall', colors: ['#facc15', '#fde047', '#f59e0b', '#fef08a'], mul: 0.8, size: [9, 16], dur: [14, 26], scene: 'sun' }),
  lemonade: P({ style: 'bubble', motion: 'bubble', colors: ['#fff'], mul: 1, size: [5, 18], dur: [10, 20] }),
  stars: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#e0e7ff', '#fef9c3'], mul: 1, size: [5, 10], dur: [3, 7], scene: 'moon' }),
  galaxy: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#f0abfc', '#a5b4fc', '#67e8f9'], mul: 1.1, size: [5, 11], dur: [3, 7], scene: 'nebula' }),
  candle: P({ style: 'glow', motion: 'rise', colors: ['#fde68a', '#fdba74', '#fcd34d'], mul: 0.4, size: [4, 10], dur: [12, 22], scene: 'candle', opacity: 0.6 }),
  redbokeh: P({ style: 'glow', motion: 'rise', colors: ['#f43f5e', '#fb7185', '#be123c'], mul: 0.5, size: [12, 28], dur: [16, 28], opacity: 0.4 }),
  purplebokeh: P({ style: 'glow', motion: 'rise', colors: ['#a855f7', '#c084fc', '#6366f1'], mul: 0.5, size: [12, 28], dur: [16, 28], opacity: 0.4 }),
  glitch: P({ style: 'neonsq', motion: 'twinkle', colors: ['#fcee0a', '#00f0ff', '#ff003c'], mul: 0.6, size: [3, 8], dur: [1.5, 4], scene: 'scan' }),
  mist: P({ style: 'cloud', motion: 'drift', colors: ['#ffffff'], mul: 0.15, size: [120, 220], dur: [50, 90], scene: 'mist', opacity: 0.35 }),
  waves: P({ style: 'star', motion: 'twinkle', colors: ['#ffffff', '#a5f3fc'], mul: 0.8, size: [6, 11], dur: [2.5, 5], scene: 'caustics' }),
  peaks: P({ style: 'dot', motion: 'fall', colors: ['#ffffff', '#e2e8f0'], mul: 1, size: [1.5, 4], dur: [12, 22], scene: 'mist', opacity: 0.8 }),
};

/** Эффект для встроенных (рукописных) тем. У сгенерированных тем он в themePacks.ts (поле fx). */
export const THEME_FX: Record<string, string> = {
  // VIP
  midnight_gold: 'gold',
  sunset_city: 'city',
  blossom: 'petals',
  mocha: 'steam',
  kraft: 'paper',
  fresh_mint: 'bubbles',
  holo: 'prism',
  sapphire: 'diamonds',
  neon_rain: 'rain',
  marble: 'goldleaf',
  // обычные
  dark: 'orbs',
  notebook: 'doodles',
  pixel: 'pixels',
  space: 'meteors',
  winter: 'snowflakes',
  neon_grid: 'neonbits',
  chalk: 'chalkmath',
  deep_sea: 'fish',
  taiga: 'fireflies',
  lava: 'embers',
  northern: 'aurorastars',
  blueprint: 'shapes',
  dawn: 'bokeh',
  comic: 'pow',
  candy: 'sweets',
  steel: 'sparks',
  terminal: 'binary',
  berry: 'berries',
  lavender: 'lavpetals',
  desert: 'sand',
  ocean_morning: 'glints',
};

/** Подписи эффектов для плиток выбора темы */
export const FX_LABEL: Record<string, string> = {
  gold: '✨ Золотая пыль', city: '🌇 Огни города', petals: '🌸 Лепестки', steam: '☕ Пар', paper: '📎 Бумажки',
  bubbles: '🫧 Пузырьки', prism: '🌈 Блёстки', diamonds: '💎 Бриллианты', rain: '🌧 Неон-дождь', goldleaf: '🪙 Сусальное золото',
  rosegold: '🌹 Розовое золото', emeralds: '💚 Изумруды', obsidian: '🔮 Отблески', amethysts: '💜 Кристаллы', pearls: '🦪 Жемчуг',
  dragon: '🐉 Искры', supernova: '☄️ Метеоры', rubies: '❤️ Рубины',
  orbs: '🫧 Свечение', doodles: '✏️ Каракули', pixels: '👾 Пиксели', meteors: '☄️ Метеоры', snowflakes: '❄️ Снег',
  neonbits: '⚡ Неон', chalkmath: '📐 Формулы мелом', fish: '🐟 Рыбки', fireflies: '✨ Светлячки', embers: '🔥 Искры',
  aurorastars: '🌌 Сияние', shapes: '📐 Фигуры', bokeh: '🌅 Блики', pow: '💥 Бам!', sweets: '🍬 Конфеты', sparks: '🔧 Искры сварки',
  binary: '💻 Код', berries: '🫐 Ягоды', lavpetals: '💜 Лепестки', sand: '🏜 Песок', glints: '✨ Блики на воде',
  leaves: '🍁 Листопад', hearts: '💖 Сердечки', notes: '🎵 Ноты', formulas: '🧮 Формулы', confetti: '🎊 Конфетти', dust: '✨ Пылинки',
  ink: '🖌 Капли туши', clouds: '☁️ Облака', storm: '⛈ Гроза', bats: '🦇 Летучие мыши', rockets: '🚀 Ракеты', gumballs: '🍬 Шарики',
  plankton: '✨ Светящийся планктон', snow: '❄️ Снежок', tealeaves: '🍃 Листики', sunpetals: '🌻 Лепестки', lemonade: '🫧 Газировка',
  stars: '⭐ Звёзды и луна', galaxy: '🌌 Туманность', candle: '🕯 Пламя', redbokeh: '🍒 Блики', purplebokeh: '🍇 Блики',
  glitch: '📟 Глитч', mist: '🌫 Туман', waves: '🌊 Блики', peaks: '🏔 Снег в горах',
};

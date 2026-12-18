// Наборы тем (v17.18): каждая тема описана коротко, а CSS для неё собирается здесь же
// (buildPackCss) и подключается один раз при запуске — injectPackCss() в main.tsx.
// Чтобы добавить тему: дописать объект в PACKS и id в ThemeType (src/types.ts).
import type { ThemeType } from '../types';
import type { ThemeInfo } from './themes';

export interface PackTheme {
  id: ThemeType;
  name: string;
  desc: string;
  light?: boolean;
  vip?: boolean;
  /** фон страницы (CSS background) */
  bg: string;
  /** основной цвет фона — для полос браузера и панелей */
  base: string;
  card: string;
  line: string;
  txt: string;
  muted: string;
  accent: string; // #rrggbb
  /** фон основных кнопок */
  btn: string;
  btnInk?: string;
  radius?: number;
  btnRadius?: number;
  num?: 'circle' | 'square' | 'rounded' | 'outline';
  /** шрифт заголовков */
  font?: string;
  /** шрифт всего текста (если нужен свой) */
  bodyFont?: string;
  /** CSS для h1, h2 (например градиентный текст) */
  heading?: string;
  /** блюр стекла карточек, px (0 — без стекла) */
  blur?: number;
  /** дополнительный CSS; «&» заменяется на body.theme-<id> */
  extra?: string;
  /** пресет живого эффекта из themeFx.ts */
  fx?: string;
  /** фон мини-превью, если отличается от bg */
  previewBg?: string;
}

const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';
// «ASOSH Display» — фирменный шрифт (src/index.css): стоит первым там, где у темы нет своего «характера»
const ROUND = '"ASOSH Display", "Nunito", "Varela Round", system-ui, sans-serif';
const BOLD = '"ASOSH Display", "Arial Black", "Helvetica Neue", system-ui, sans-serif';

/** Текст с переливом: градиент по буквам */
const gradText = (g: string, anim = true) =>
  `background: ${g}; background-size: 200% auto; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;${anim ? ' animation: vipGoldText 7s linear infinite;' : ''}`;

export const PACKS: PackTheme[] = [
  {
    id: 'asosh', name: 'АСОШ Таймер',
    desc: 'Фирменная тема школы №2. Ночное небо, бирюзовые часы и лиловый свет.',
    base: '#081229',
    bg: 'radial-gradient(ellipse at 5% 0%, #12456b 0%, transparent 52%), radial-gradient(ellipse at 100% 80%, #302563 0%, transparent 54%), #081229',
    card: 'rgba(13,30,62,.91)', line: 'rgba(151,204,255,.23)',
    txt: '#f4f9ff', muted: '#b4c9e6', accent: '#50e6f5',
    btn: 'linear-gradient(115deg,#69f0ef,#75b8ff)', btnInk: '#061731',
    radius: 22, btnRadius: 28, num: 'circle',
    extra: `
& .card { box-shadow: inset 0 1px 0 #ffffff12, 0 8px 26px #020b202e; }
& .live-lesson { background: linear-gradient(115deg,#103e5b,#192d5a 65%,#302661); border-color:#68eaff65; box-shadow:inset 0 1px #ffffff20; }
& .live-lesson .tabular-nums { font-variant-numeric:tabular-nums; text-shadow:0 0 16px #47e5ff55; }
& .lesson.current { background:linear-gradient(100deg,#14516a99,#25489942); box-shadow:inset 4px 0 var(--accent); border-radius:16px; }
& .nav-bar { background:#091932f5; box-shadow:0 6px 26px #03092166,inset 0 1px #ffffff14; }
& .nav-bar button.active { background:linear-gradient(135deg,#29cfee30,#7584ff26); box-shadow:inset 0 0 0 1px #70dcff47; }
& .btn:not(.darkBtn) { box-shadow:inset 0 1px #ffffff70,0 4px 14px #0f8fc32b; }
& :is(button,a,input,select,textarea):focus-visible { outline:2px solid #8ceeff; outline-offset:3px; }
@media (prefers-reduced-motion:no-preference) {
  & :is(.btn,.nav-bar button):enabled { transition:scale .22s cubic-bezier(.2,1.55,.4,1),box-shadow .2s; }
  & :is(.btn,.nav-bar button):enabled:active { scale:.97; }
}`,
  },
  // ======================= ТЁМНЫЕ =======================
  {
    id: 'autumn',
    name: 'Золотая осень',
    desc: 'Тёплый вечер в парке и кружащиеся кленовые листья',
    bg: 'radial-gradient(ellipse at 80% 0%, rgba(245,158,11,.35), transparent 50%), radial-gradient(ellipse at 0% 100%, rgba(194,65,12,.35), transparent 55%), linear-gradient(180deg,#2a1608,#3b1d0b 60%,#1c0d05)',
    base: '#2a1608', card: 'rgba(60,28,10,.6)', line: 'rgba(251,191,36,.35)', txt: '#fff7ed', muted: '#fcd9a8', accent: '#f59e0b',
    btn: 'linear-gradient(135deg,#c2410c,#f59e0b)', btnInk: '#1c0d05', radius: 18, font: SERIF, fx: 'leaves', blur: 8,
    heading: gradText('linear-gradient(90deg,#fde68a,#f59e0b,#ea580c,#fde68a)'),
  },
  {
    id: 'vaporwave',
    name: 'Вейпорвейв',
    desc: 'Розово-бирюзовый закат 90-х, сетка и пальмы',
    bg: 'linear-gradient(180deg,transparent 62%,rgba(1,205,254,.2) 62%), repeating-linear-gradient(90deg,rgba(255,113,206,.35) 0 1px,transparent 1px 44px) 0 62%/100% 38% no-repeat, radial-gradient(circle at 50% 58%,#ffb86b 0 9vmin,#ff71ce 9.2vmin 13vmin,transparent 13.5vmin), linear-gradient(180deg,#2b1055 0%,#7b2e8e 40%,#ff71ce 62%,#1a0b33 62.2%)',
    base: '#2b1055', card: 'rgba(26,11,51,.65)', line: 'rgba(1,205,254,.5)', txt: '#fdf4ff', muted: '#f5c2e7', accent: '#01cdfe',
    btn: 'linear-gradient(135deg,#ff71ce,#b967ff)', btnInk: '#fff', radius: 10, font: BOLD, fx: 'neonbits', blur: 10,
    heading: `${gradText('linear-gradient(90deg,#ff71ce,#01cdfe,#b967ff,#ff71ce)')} letter-spacing:.04em; font-style: italic;`,
    previewBg: 'linear-gradient(180deg,#2b1055,#7b2e8e 45%,#ff71ce 62%,#1a0b33 62%)',
  },
  {
    id: 'cyberpunk',
    name: 'Киберпанк',
    desc: 'Жёлтый неон, срезанные углы и глитч-заголовки',
    bg: 'repeating-linear-gradient(0deg,rgba(252,238,10,.03) 0 1px,transparent 1px 4px), radial-gradient(ellipse at 100% 0%,rgba(0,240,255,.2),transparent 45%), radial-gradient(ellipse at 0% 100%,rgba(255,0,60,.22),transparent 45%), #0b0b0d',
    base: '#0b0b0d', card: 'rgba(20,20,24,.85)', line: 'rgba(252,238,10,.55)', txt: '#f5f5f5', muted: '#c9c9a3', accent: '#fcee0a',
    btn: '#fcee0a', btnInk: '#0b0b0d', radius: 0, btnRadius: 0, num: 'square', font: BOLD, fx: 'glitch',
    // сдвиг цветов считается в em: на мелких заголовках он еле заметен, на крупных — заметный глитч
    heading: 'text-transform: uppercase; letter-spacing: .08em; text-shadow: .035em 0 rgba(255,0,60,.8), -.035em 0 rgba(0,240,255,.8);',
    extra: `& h2 { color: #fcee0a; }
& h1 { animation: cpGlitch 5s steps(1) infinite; }
& .card { clip-path: polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 20px 100%, 0 calc(100% - 20px)); border-left: 3px solid #fcee0a; }
/* большая карточка экрана без обрезки: иначе клип прячет «сплеш» (жёлтую наклонную надпись), торчащий за её край */
& .card.screen-enter { border-left-width: 1px; border-radius: 0; clip-path: none; }
& .btn { clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%); text-transform: uppercase; letter-spacing: .05em; }
& :is(.cleanNext, .bellWidget, .glass-tile, .asoshik-header) { border-radius: 0 !important; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px)); }
& .glass-tile { border-color: rgba(252,238,10,.3) !important; background: rgba(252,238,10,.035) !important; box-shadow: none !important; }
& .glass-tile:hover, & .glass-tile:active { background: rgba(252,238,10,.1) !important; border-color: #fcee0a !important; }
& .glass-tile > span:last-child { text-transform: uppercase; letter-spacing: .05em; }
& .cleanNext .rounded-full { border-radius: 0 !important; }
& .card :is(button, div, section).rounded-xl, & .card :is(button, div, section).rounded-2xl, & .card :is(button, div, section).rounded-3xl { border-radius: 0 !important; }
& .cleanNext, & .bellWidget { border-left: 3px solid #fcee0a; }
@keyframes cpGlitch { 0%,92%,100% { text-shadow: .035em 0 rgba(255,0,60,.8), -.035em 0 rgba(0,240,255,.8); transform: none; } 93% { text-shadow: -.07em 0 #ff003c, .07em 0 #00f0ff; transform: translateX(2px); } 96% { text-shadow: .07em .02em #ff003c, -.07em -.02em #00f0ff; transform: translateX(-2px); } }`,
  },
  {
    id: 'galaxy',
    name: 'Галактика',
    desc: 'Цветная туманность и мерцающие звёзды',
    bg: 'radial-gradient(1px 1px at 20px 30px,#fff,transparent) 0 0/120px 120px, radial-gradient(1px 1px at 80px 90px,#e0e7ff,transparent) 0 0/150px 150px, radial-gradient(ellipse at 30% 20%,rgba(168,85,247,.45),transparent 50%), radial-gradient(ellipse at 80% 70%,rgba(14,165,233,.35),transparent 50%), radial-gradient(ellipse at 50% 100%,rgba(236,72,153,.3),transparent 50%), #070514',
    base: '#070514', card: 'rgba(20,14,50,.55)', line: 'rgba(196,181,253,.4)', txt: '#f5f3ff', muted: '#c7d2fe', accent: '#c084fc',
    btn: 'linear-gradient(135deg,#7c3aed,#ec4899,#0ea5e9)', btnInk: '#fff', radius: 22, blur: 14, num: 'circle', fx: 'galaxy',
    heading: gradText('linear-gradient(90deg,#f0abfc,#a5b4fc,#67e8f9,#f0abfc)'),
  },
  {
    id: 'ocean_night',
    name: 'Ночной океан',
    desc: 'Тёмная вода и светящийся планктон',
    bg: 'radial-gradient(ellipse at 50% 0%,rgba(34,211,238,.18),transparent 55%), linear-gradient(180deg,#031525,#04223a 60%,#010b14)',
    base: '#031525', card: 'rgba(4,34,58,.6)', line: 'rgba(34,211,238,.35)', txt: '#ecfeff', muted: '#a5f3fc', accent: '#22d3ee',
    btn: 'linear-gradient(135deg,#0e7490,#22d3ee)', btnInk: '#031525', radius: 20, blur: 12, num: 'circle', fx: 'plankton',
    heading: 'color: #a5f3fc; text-shadow: 0 0 12px rgba(34,211,238,.55);',
  },
  {
    id: 'candlelight',
    name: 'При свечах',
    desc: 'Тёплое пламя, мягкая тень по краям и уютный шрифт',
    bg: 'radial-gradient(ellipse at 50% 110%,rgba(253,186,116,.35),transparent 55%), radial-gradient(ellipse at 50% 50%,#2a1a0e,#120a05 75%)',
    base: '#120a05', card: 'rgba(42,26,14,.65)', line: 'rgba(253,186,116,.3)', txt: '#fef3c7', muted: '#e9c79a', accent: '#fdba74',
    btn: 'linear-gradient(135deg,#b45309,#fdba74)', btnInk: '#120a05', radius: 14, font: SERIF, fx: 'candle', blur: 6,
    heading: 'color: #fde68a; text-shadow: 0 0 14px rgba(253,186,116,.55); font-style: italic;',
  },
  {
    id: 'grape',
    name: 'Виноградная газировка',
    desc: 'Глубокий фиолетовый с пузырящимися бликами',
    bg: 'radial-gradient(circle at 15% 10%,rgba(168,85,247,.45),transparent 45%), radial-gradient(circle at 90% 90%,rgba(99,102,241,.4),transparent 50%), #1a0b2e',
    base: '#1a0b2e', card: 'rgba(255,255,255,.07)', line: 'rgba(192,132,252,.35)', txt: '#faf5ff', muted: '#d8b4fe', accent: '#c084fc',
    btn: 'linear-gradient(135deg,#7e22ce,#c084fc)', btnInk: '#fff', radius: 24, blur: 10, num: 'circle', fx: 'purplebokeh',
  },
  {
    id: 'cherry',
    name: 'Чёрная вишня',
    desc: 'Тёмно-бордовый бархат и сочные красные акценты',
    bg: 'radial-gradient(circle at 85% 5%,rgba(244,63,94,.35),transparent 45%), radial-gradient(circle at 10% 95%,rgba(136,19,55,.5),transparent 50%), #14040a',
    base: '#14040a', card: 'rgba(60,8,24,.5)', line: 'rgba(251,113,133,.35)', txt: '#fff1f2', muted: '#fda4af', accent: '#fb7185',
    btn: 'linear-gradient(135deg,#9f1239,#f43f5e)', btnInk: '#fff', radius: 18, blur: 10, num: 'circle', fx: 'redbokeh', font: SERIF,
  },
  {
    id: 'graphite',
    name: 'Графит',
    desc: 'Строгий монохром: серый, белый и острые углы',
    bg: 'linear-gradient(160deg,#1c1c1e,#111113)',
    base: '#111113', card: '#1c1c1f', line: '#3a3a3f', txt: '#f4f4f5', muted: '#a1a1aa', accent: '#e4e4e7',
    btn: '#f4f4f5', btnInk: '#111113', radius: 8, btnRadius: 6, num: 'square',
    heading: 'letter-spacing: -.01em; font-weight: 900;',
  },
  {
    id: 'jungle',
    name: 'Джунгли',
    desc: 'Густая зелень, лианы и светлячки',
    bg: 'radial-gradient(ellipse at 20% 0%,rgba(132,204,22,.25),transparent 50%), radial-gradient(ellipse at 100% 100%,rgba(16,185,129,.25),transparent 50%), repeating-linear-gradient(100deg,rgba(0,0,0,.12) 0 18px,transparent 18px 60px), linear-gradient(180deg,#05200f,#0a2e17 60%,#03140a)',
    base: '#05200f', card: 'rgba(10,46,23,.62)', line: 'rgba(163,230,53,.35)', txt: '#f7fee7', muted: '#bef264', accent: '#a3e635',
    btn: 'linear-gradient(135deg,#15803d,#84cc16)', btnInk: '#03140a', radius: 20, blur: 8, num: 'circle', fx: 'fireflies', font: SERIF,
  },
  {
    id: 'ural_mountains',
    name: 'Уральские горы',
    desc: 'Сумерки над хребтом, снег на вершинах и туман',
    bg: 'linear-gradient(160deg,transparent 70%,#0f172a 70.2%) 0 100%/60% 34% no-repeat, linear-gradient(200deg,transparent 64%,#111c33 64.2%) 100% 100%/70% 40% no-repeat, linear-gradient(150deg,transparent 60%,#1e293b 60.2%) 30% 100%/60% 46% no-repeat, linear-gradient(180deg,#1e3a5f,#334e7a 45%,#9fb4d6 100%)',
    base: '#1e293b', card: 'rgba(15,23,42,.55)', line: 'rgba(191,219,254,.35)', txt: '#f1f5f9', muted: '#cbd5e1', accent: '#93c5fd',
    btn: 'linear-gradient(135deg,#1d4ed8,#60a5fa)', btnInk: '#fff', radius: 16, blur: 12, fx: 'peaks', font: SERIF,
    previewBg: 'linear-gradient(160deg,transparent 60%,#0f172a 60.5%), linear-gradient(180deg,#1e3a5f,#9fb4d6)',
  },
  {
    id: 'music',
    name: 'Меломан',
    desc: 'Тёмная сцена, эквалайзер и летящие ноты',
    bg: 'linear-gradient(0deg,rgba(240,171,252,.18) 0 8vh,transparent 8vh) 0 100%/8% 100% repeat-x, radial-gradient(ellipse at 50% 0%,rgba(217,70,239,.3),transparent 55%), #0d0614',
    base: '#0d0614', card: 'rgba(30,12,40,.65)', line: 'rgba(240,171,252,.35)', txt: '#fdf4ff', muted: '#f0abfc', accent: '#e879f9',
    btn: 'linear-gradient(135deg,#a21caf,#e879f9)', btnInk: '#fff', radius: 18, blur: 10, num: 'circle', fx: 'notes',
    extra: `&::before { content: ""; position: fixed; left: 0; right: 0; bottom: 0; height: 14vh; z-index: 0; pointer-events: none;
  background: repeating-linear-gradient(90deg, rgba(232,121,249,.35) 0 6%, transparent 6% 8%); -webkit-mask: linear-gradient(0deg,#000,transparent); mask: linear-gradient(0deg,#000,transparent);
  transform-origin: bottom; animation: eqBounce 1.2s ease-in-out infinite alternate; }
@keyframes eqBounce { from { transform: scaleY(.55); } to { transform: scaleY(1.05); } }`,
  },
  {
    id: 'math',
    name: 'Формулы',
    desc: 'Тёмная доска математика и падающие формулы',
    bg: 'linear-gradient(rgba(147,197,253,.06) 1px,transparent 1px) 0 0/28px 28px, linear-gradient(90deg,rgba(147,197,253,.06) 1px,transparent 1px) 0 0/28px 28px, linear-gradient(160deg,#0f1b33,#0a1224)',
    base: '#0a1224', card: 'rgba(15,27,51,.75)', line: 'rgba(147,197,253,.35)', txt: '#eef2ff', muted: '#a5b4fc', accent: '#93c5fd',
    btn: 'linear-gradient(135deg,#2563eb,#93c5fd)', btnInk: '#0a1224', radius: 10, num: 'outline', fx: 'formulas', font: SERIF,
    heading: 'font-style: italic;',
  },
  {
    id: 'chemistry',
    name: 'Лаборатория',
    desc: 'Бирюзовые колбы, пузыри реакций и шестиугольники',
    bg: 'radial-gradient(circle at 80% 10%,rgba(45,212,191,.25),transparent 45%), radial-gradient(circle at 10% 90%,rgba(132,204,22,.2),transparent 45%), #04201f',
    base: '#04201f', card: 'rgba(6,48,46,.6)', line: 'rgba(94,234,212,.35)', txt: '#f0fdfa', muted: '#99f6e4', accent: '#5eead4',
    btn: 'linear-gradient(135deg,#0f766e,#5eead4)', btnInk: '#04201f', radius: 16, blur: 10, num: 'rounded', fx: 'bubbles',
  },
  {
    id: 'football',
    name: 'Футбольное поле',
    desc: 'Полосатый газон, белая разметка и вечерний прожектор',
    bg: 'radial-gradient(circle at 50% 50%,transparent 14vmin,rgba(255,255,255,.25) 14.3vmin,transparent 14.8vmin), linear-gradient(90deg,transparent calc(50% - 1px),rgba(255,255,255,.25) calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px)), repeating-linear-gradient(180deg,#166534 0 60px,#15803d 60px 120px)',
    base: '#14532d', card: 'rgba(5,46,22,.72)', line: 'rgba(255,255,255,.4)', txt: '#ffffff', muted: '#bbf7d0', accent: '#facc15',
    btn: 'linear-gradient(135deg,#ffffff,#e5e7eb)', btnInk: '#14532d', radius: 12, num: 'circle', font: BOLD, fx: 'confetti',
    heading: 'text-transform: uppercase; letter-spacing: .05em;',
    previewBg: 'repeating-linear-gradient(180deg,#166534 0 10px,#15803d 10px 20px)',
  },
  {
    id: 'chess',
    name: 'Шахматы',
    desc: 'Чёрно-белая доска, слоновая кость и строгий шрифт',
    bg: 'conic-gradient(#1a1a1a 25%,#232323 0 50%,#1a1a1a 0 75%,#232323 0) 0 0/56px 56px',
    base: '#1a1a1a', card: 'rgba(15,15,15,.85)', line: 'rgba(245,240,225,.3)', txt: '#f5f0e1', muted: '#c9c2ad', accent: '#f5f0e1',
    btn: 'linear-gradient(135deg,#f5f0e1,#d6cfb8)', btnInk: '#111', radius: 6, btnRadius: 4, num: 'square', font: SERIF,
    heading: 'letter-spacing: .03em;',
  },
  {
    id: 'cosmonaut',
    name: 'Космонавтика',
    desc: 'Поехали! Ракеты, спутники и далёкие планеты',
    bg: 'radial-gradient(circle at 85% 20%,#f59e0b 0 5vmin,rgba(245,158,11,.2) 5.3vmin,transparent 10vmin), radial-gradient(1px 1px at 30px 40px,#fff,transparent) 0 0/90px 90px, radial-gradient(ellipse at 20% 100%,rgba(59,130,246,.35),transparent 50%), #050816',
    base: '#050816', card: 'rgba(15,23,60,.6)', line: 'rgba(147,197,253,.4)', txt: '#eff6ff', muted: '#bfdbfe', accent: '#f87171',
    btn: 'linear-gradient(135deg,#dc2626,#f97316)', btnInk: '#fff', radius: 16, blur: 12, num: 'circle', fx: 'rockets', font: BOLD,
    heading: 'text-transform: uppercase; letter-spacing: .08em;',
  },
  {
    id: 'halloween',
    name: 'Хэллоуин',
    desc: 'Тыквы, полная луна и летучие мыши',
    bg: 'radial-gradient(ellipse at 50% 120%,rgba(249,115,22,.35),transparent 55%), linear-gradient(180deg,#1a0b2e,#2a0f3d 55%,#0c0614)',
    base: '#1a0b2e', card: 'rgba(30,10,45,.7)', line: 'rgba(249,115,22,.45)', txt: '#fff7ed', muted: '#fdba74', accent: '#f97316',
    btn: 'linear-gradient(135deg,#c2410c,#fb923c)', btnInk: '#1a0b2e', radius: 14, blur: 8, num: 'circle', fx: 'bats', font: HAND,
    heading: 'color: #fb923c; text-shadow: 0 0 14px rgba(249,115,22,.6);',
  },
  {
    id: 'midnight_blue',
    name: 'Лунная ночь',
    desc: 'Спокойный индиго, луна и редкие звёзды — для вечерней учёбы',
    bg: 'radial-gradient(ellipse at 15% 10%,rgba(254,243,199,.12),transparent 40%), linear-gradient(180deg,#0b1030,#141a45 60%,#0a0d24)',
    base: '#0b1030', card: 'rgba(20,26,69,.55)', line: 'rgba(199,210,254,.3)', txt: '#eef2ff', muted: '#c7d2fe', accent: '#fde68a',
    btn: 'linear-gradient(135deg,#4f46e5,#818cf8)', btnInk: '#fff', radius: 20, blur: 12, num: 'circle', fx: 'stars', font: SERIF,
  },
  {
    id: 'thunderstorm',
    name: 'Гроза',
    desc: 'Свинцовые тучи, ливень и вспышки молний',
    bg: 'radial-gradient(ellipse at 30% 0%,rgba(148,163,184,.35),transparent 55%), linear-gradient(180deg,#1e293b,#0f172a 60%,#020617)',
    base: '#0f172a', card: 'rgba(30,41,59,.6)', line: 'rgba(203,213,225,.3)', txt: '#f1f5f9', muted: '#cbd5e1', accent: '#fde047',
    btn: 'linear-gradient(135deg,#475569,#94a3b8)', btnInk: '#fff', radius: 14, blur: 10, fx: 'storm',
    heading: 'color: #fef08a; text-shadow: 0 0 10px rgba(253,224,71,.35);',
  },
  {
    id: 'retro_terminal_amber',
    name: 'Янтарный монитор',
    desc: 'Старый компьютер: оранжевые буквы на чёрном',
    bg: 'repeating-linear-gradient(0deg,rgba(251,191,36,.05) 0 1px,transparent 1px 3px), radial-gradient(ellipse at 50% 50%,#1a1206,#080502 80%)',
    base: '#080502', card: 'rgba(251,191,36,.04)', line: 'rgba(251,191,36,.35)', txt: '#fbbf24', muted: '#d99a1e', accent: '#fbbf24',
    btn: '#fbbf24', btnInk: '#080502', radius: 2, btnRadius: 2, num: 'outline', font: MONO, bodyFont: MONO, fx: 'binary',
    heading: 'text-shadow: 0 0 8px rgba(251,191,36,.6);',
    extra: '& .card { text-shadow: 0 0 6px rgba(251,191,36,.3); }',
  },
  {
    id: 'dragon',
    name: 'Драконье логово',
    desc: 'Тёмно-красная чешуя, золото и летящие искры',
    vip: true,
    bg: 'radial-gradient(ellipse at 50% 110%,rgba(239,68,68,.45),transparent 55%), radial-gradient(circle,rgba(0,0,0,.25) 2px,transparent 2.5px) 0 0/14px 10px, linear-gradient(180deg,#1c0505,#2d0808 60%,#0f0202)',
    base: '#1c0505', card: 'rgba(45,8,8,.65)', line: 'rgba(251,191,36,.45)', txt: '#fef3c7', muted: '#fca5a5', accent: '#fbbf24',
    btn: 'linear-gradient(135deg,#991b1b,#ef4444 50%,#fbbf24)', btnInk: '#1c0505', radius: 12, blur: 8, num: 'rounded', fx: 'dragon', font: SERIF,
    heading: gradText('linear-gradient(90deg,#fbbf24,#ef4444,#fde68a,#fbbf24)'),
  },
  {
    id: 'emerald',
    name: 'Изумрудный зал',
    desc: 'Зелёный бархат, золотые рамки и сверкающие камни',
    vip: true,
    bg: 'radial-gradient(ellipse at 50% -10%,rgba(52,211,153,.35),transparent 55%), radial-gradient(ellipse at 100% 100%,rgba(212,175,55,.15),transparent 45%), linear-gradient(180deg,#022c22,#03201a 60%,#011510)',
    base: '#022c22', card: 'rgba(4,47,36,.6)', line: 'rgba(212,175,55,.5)', txt: '#ecfdf5', muted: '#a7f3d0', accent: '#34d399',
    btn: 'linear-gradient(135deg,#047857,#34d399 60%,#d4af37)', btnInk: '#022c22', radius: 10, blur: 10, num: 'rounded', fx: 'emeralds', font: SERIF,
    heading: gradText('linear-gradient(100deg,#d4af37,#fef3c7 30%,#34d399 50%,#d4af37 70%)'),
    extra: '& .card { box-shadow: inset 0 0 0 1px rgba(212,175,55,.18), inset 0 0 0 5px rgba(4,47,36,.6), inset 0 0 0 6px rgba(212,175,55,.3), 0 16px 40px rgba(0,0,0,.5); }',
  },
  {
    id: 'obsidian',
    name: 'Обсидиан',
    desc: 'Чёрное вулканическое стекло с фиолетовым отливом',
    vip: true,
    bg: 'linear-gradient(125deg,transparent 40%,rgba(139,92,246,.12) 50%,transparent 60%), radial-gradient(ellipse at 20% 0%,rgba(99,102,241,.2),transparent 50%), #050507',
    base: '#050507', card: 'linear-gradient(145deg,rgba(255,255,255,.07),rgba(255,255,255,.01) 40%,rgba(139,92,246,.08))', line: 'rgba(167,139,250,.35)', txt: '#f5f3ff', muted: '#a5b4fc', accent: '#a78bfa',
    btn: 'linear-gradient(135deg,#1e1b4b,#6d28d9 60%,#a78bfa)', btnInk: '#fff', radius: 18, blur: 16, num: 'rounded', fx: 'obsidian',
    heading: gradText('linear-gradient(100deg,#e9d5ff,#ffffff 35%,#a78bfa 55%,#e9d5ff)'),
    extra: '& .card { box-shadow: inset 0 1px 0 rgba(255,255,255,.18), inset 0 -1px 0 rgba(139,92,246,.25), 0 18px 44px rgba(0,0,0,.7); }',
  },
  {
    id: 'amethyst',
    name: 'Аметистовая жеода',
    desc: 'Фиолетовые кристаллы, грани и мерцание',
    vip: true,
    bg: 'conic-gradient(from 200deg at 50% 120%,#3b0764,#6b21a8,#4c1d95,#7e22ce,#3b0764), #2e1065',
    base: '#2e1065', card: 'linear-gradient(135deg,rgba(255,255,255,.1) 0 20%,transparent 20% 50%,rgba(255,255,255,.05) 50% 65%,transparent 65%), rgba(46,16,101,.55)', line: 'rgba(233,213,255,.45)', txt: '#faf5ff', muted: '#e9d5ff', accent: '#d8b4fe',
    btn: 'linear-gradient(135deg,#7e22ce,#c084fc 60%,#f5d0fe)', btnInk: '#2e1065', radius: 14, blur: 12, num: 'rounded', fx: 'amethysts', font: SERIF,
    heading: gradText('linear-gradient(100deg,#f5d0fe,#ffffff 35%,#c084fc 55%,#f5d0fe)'),
  },
  {
    id: 'supernova',
    name: 'Сверхновая',
    desc: 'Взрыв звезды: цветная туманность и метеоры',
    vip: true,
    bg: 'radial-gradient(circle at 70% 30%,#fff 0 .6vmin,rgba(253,224,71,.8) 1vmin,rgba(249,115,22,.35) 6vmin,transparent 22vmin), radial-gradient(ellipse at 20% 80%,rgba(236,72,153,.35),transparent 50%), radial-gradient(ellipse at 80% 90%,rgba(59,130,246,.3),transparent 50%), #04020c',
    base: '#04020c', card: 'rgba(15,8,35,.6)', line: 'rgba(253,224,71,.35)', txt: '#fffbeb', muted: '#fcd34d', accent: '#fde047',
    btn: 'linear-gradient(135deg,#ec4899,#f97316,#fde047)', btnInk: '#04020c', radius: 22, blur: 14, num: 'circle', fx: 'supernova',
    heading: gradText('linear-gradient(90deg,#fde047,#f97316,#ec4899,#8b5cf6,#fde047)'),
  },
  {
    id: 'ruby',
    name: 'Рубин',
    desc: 'Тёмно-красный камень с гранями и бликами',
    vip: true,
    bg: 'radial-gradient(ellipse at 50% -10%,rgba(244,63,94,.45),transparent 55%), linear-gradient(180deg,#2a0510,#1a030a 60%,#0d0105)',
    base: '#1a030a', card: 'linear-gradient(135deg,rgba(255,255,255,.08) 0 18%,transparent 18% 48%,rgba(255,255,255,.04) 48% 62%,transparent 62%), rgba(80,7,36,.45)', line: 'rgba(254,205,211,.4)', txt: '#fff1f2', muted: '#fecdd3', accent: '#fb7185',
    btn: 'linear-gradient(135deg,#881337,#e11d48 50%,#fda4af)', btnInk: '#fff', radius: 14, blur: 12, num: 'rounded', fx: 'rubies', font: SERIF,
    heading: gradText('linear-gradient(100deg,#fecdd3,#ffffff 35%,#fb7185 55%,#fecdd3)'),
  },

  // ======================= СВЕТЛЫЕ =======================
  {
    id: 'game_console',
    name: 'Карманная консоль',
    desc: 'Четыре оттенка зелёного, как на старом экранчике',
    light: true,
    bg: 'repeating-linear-gradient(0deg,rgba(15,56,15,.06) 0 1px,transparent 1px 3px), #9bbc0f',
    base: '#9bbc0f', card: '#8bac0f', line: '#306230', txt: '#0f380f', muted: '#306230', accent: '#0f380f',
    btn: '#306230', btnInk: '#9bbc0f', radius: 0, btnRadius: 0, num: 'square', font: MONO, bodyFont: MONO, fx: 'pixels',
    heading: 'text-transform: uppercase; letter-spacing: .08em;',
    extra: '& .card { box-shadow: 4px 4px 0 #0f380f; border-width: 3px; } & .btn { box-shadow: 3px 3px 0 #0f380f; } & * { border-radius: 0 !important; } & .nav-bar { background: #8bac0f !important; border: 3px solid #306230; }',
  },
  {
    id: 'retro_pc',
    name: 'Ретро-ПК',
    desc: 'Серые окна с объёмными кнопками и бирюзовый рабочий стол',
    light: true,
    bg: '#008080',
    base: '#008080', card: '#c0c0c0', line: '#808080', txt: '#000000', muted: '#333333', accent: '#000080',
    btn: '#c0c0c0', btnInk: '#000', radius: 0, btnRadius: 0, num: 'square', font: '"MS Sans Serif", Tahoma, Verdana, sans-serif', bodyFont: 'Tahoma, Verdana, sans-serif',
    extra: `& .card { border: 2px solid; border-color: #fff #404040 #404040 #fff; box-shadow: 1px 1px 0 #000; padding-top: 34px; }
& .card::before { content: ""; position: absolute; left: 3px; right: 3px; top: 3px; height: 20px; background: linear-gradient(90deg,#000080,#1084d0); pointer-events: none; }
& .btn, & .btn.darkBtn { border: 2px solid; border-color: #fff #404040 #404040 #fff; box-shadow: 1px 1px 0 #000; color: #000; }
& .btn:active { border-color: #404040 #fff #fff #404040; }
& * { border-radius: 0 !important; }
& .nav-bar { background: #c0c0c0 !important; border: 2px solid; border-color: #fff #404040 #404040 #fff; }`,
    previewBg: 'linear-gradient(#000080,#1084d0) 50% 18%/70% 12px no-repeat, #008080',
  },
  {
    id: 'sepia',
    name: 'Старое фото',
    desc: 'Сепия, зерно плёнки и потёртые края',
    light: true,
    bg: 'radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(92,64,30,.35)), radial-gradient(rgba(92,64,30,.12) 1px,transparent 1px) 0 0/4px 4px, #e8d9b8',
    base: '#e8d9b8', card: 'rgba(244,234,210,.9)', line: 'rgba(120,88,48,.4)', txt: '#3e2a14', muted: '#6b4f2c', accent: '#8b5e34',
    btn: 'linear-gradient(135deg,#6b4423,#a0703e)', btnInk: '#f4ead2', radius: 6, num: 'circle', font: SERIF, fx: 'dust',
    heading: 'font-style: italic; letter-spacing: .02em;',
    extra: '& .card { box-shadow: 0 0 0 6px rgba(255,250,235,.85), 0 0 0 7px rgba(120,88,48,.25), 4px 6px 14px rgba(62,42,20,.25); }',
  },
  {
    id: 'newspaper',
    name: 'Газета',
    desc: 'Свежий выпуск: колонки, засечки и чёрно-белая печать',
    light: true,
    bg: 'radial-gradient(rgba(0,0,0,.07) 1px,transparent 1.2px) 0 0/5px 5px, #f3f1ea',
    base: '#f3f1ea', card: '#fbfaf5', line: '#1a1a1a', txt: '#111111', muted: '#4a4a4a', accent: '#b91c1c',
    btn: '#111111', btnInk: '#fbfaf5', radius: 0, btnRadius: 0, num: 'square', font: SERIF, bodyFont: SERIF,
    heading: 'text-transform: uppercase; letter-spacing: .04em; font-weight: 900; border-bottom: 3px double #111; padding-bottom: 2px;',
    extra: '& .card { border-width: 1px 0; box-shadow: none; } & * { border-radius: 0 !important; }',
  },
  {
    id: 'ink',
    name: 'Тушь',
    desc: 'Рисовая бумага, мазки кисти и красная печать',
    light: true,
    bg: 'radial-gradient(ellipse at 90% 10%,rgba(192,57,43,.08),transparent 40%), linear-gradient(180deg,#f7f2e7,#efe7d6)',
    base: '#f7f2e7', card: 'rgba(255,252,245,.9)', line: 'rgba(17,24,39,.25)', txt: '#111827', muted: '#4b5563', accent: '#c0392b',
    btn: '#111827', btnInk: '#f7f2e7', radius: 4, btnRadius: 2, num: 'circle', font: SERIF, fx: 'ink',
    heading: 'letter-spacing: .06em; text-decoration: underline 3px rgba(17,24,39,.75); text-underline-offset: 6px;',
    extra: '& .num { background: #c0392b; color: #fff; } & .card { border-left: 4px solid #111827; }',
  },
  {
    id: 'matcha',
    name: 'Матча',
    desc: 'Светлый зелёный чай, сливки и листики',
    light: true,
    bg: 'linear-gradient(160deg,#f3f7e9,#e3edcd)',
    base: '#f3f7e9', card: '#fbfdf5', line: '#c5d8a4', txt: '#2f3d1c', muted: '#5b6e3a', accent: '#65a30d',
    btn: 'linear-gradient(135deg,#4d7c0f,#84cc16)', btnInk: '#fff', radius: 22, num: 'circle', fx: 'tealeaves', font: ROUND,
  },
  {
    id: 'lemonade',
    name: 'Лимонад',
    desc: 'Солнечный жёлтый, мята и пузырьки газировки',
    light: true,
    bg: 'radial-gradient(circle at 85% 10%,rgba(250,204,21,.45),transparent 40%), linear-gradient(180deg,#fefce8,#fef9c3)',
    base: '#fefce8', card: 'rgba(255,255,255,.9)', line: '#fde047', txt: '#422006', muted: '#854d0e', accent: '#ca8a04',
    btn: 'linear-gradient(135deg,#eab308,#a3e635)', btnInk: '#422006', radius: 20, num: 'circle', fx: 'lemonade', font: ROUND,
  },
  {
    id: 'bubblegum',
    name: 'Жвачка',
    desc: 'Розово-голубая пастель и очень круглые кнопки',
    light: true,
    bg: 'radial-gradient(circle at 10% 10%,rgba(249,168,212,.6),transparent 40%), radial-gradient(circle at 90% 90%,rgba(147,197,253,.6),transparent 40%), #fdf2f8',
    base: '#fdf2f8', card: 'rgba(255,255,255,.85)', line: '#f9a8d4', txt: '#701a75', muted: '#a21caf', accent: '#ec4899',
    btn: 'linear-gradient(135deg,#f472b6,#60a5fa)', btnInk: '#fff', radius: 30, btnRadius: 999, num: 'circle', fx: 'gumballs', font: ROUND, blur: 6,
  },
  {
    id: 'rainbow',
    name: 'Радуга',
    desc: 'Белая и яркая: радужные рамки, заголовки и конфетти',
    light: true,
    bg: 'linear-gradient(180deg,#ffffff,#f8fafc)',
    base: '#ffffff', card: '#ffffff', line: '#e2e8f0', txt: '#1e293b', muted: '#475569', accent: '#8b5cf6',
    btn: 'linear-gradient(90deg,#f43f5e,#f59e0b,#22c55e,#3b82f6,#8b5cf6)', btnInk: '#fff', radius: 20, num: 'circle', fx: 'confetti', font: ROUND,
    heading: gradText('linear-gradient(90deg,#f43f5e,#f59e0b,#22c55e,#3b82f6,#8b5cf6,#f43f5e)'),
    extra: `& .card { border: 2px solid transparent; background: linear-gradient(#fff,#fff) padding-box, linear-gradient(90deg,#f43f5e,#f59e0b,#22c55e,#3b82f6,#8b5cf6) border-box; }`,
  },
  {
    id: 'arctic',
    name: 'Арктика',
    desc: 'Белый лёд, голубые тени и лёгкий снежок',
    light: true,
    bg: 'radial-gradient(ellipse at 50% 0%,rgba(125,211,252,.35),transparent 55%), linear-gradient(180deg,#f0f9ff,#e0f2fe 70%,#f8fafc)',
    base: '#f0f9ff', card: 'rgba(255,255,255,.75)', line: '#bae6fd', txt: '#0c4a6e', muted: '#0369a1', accent: '#0ea5e9',
    btn: 'linear-gradient(135deg,#0284c7,#7dd3fc)', btnInk: '#fff', radius: 18, blur: 10, num: 'circle', fx: 'snow',
    extra: '& .card { box-shadow: inset 0 1px 0 #fff, 0 10px 26px rgba(14,165,233,.12); }',
  },
  {
    id: 'sunflower',
    name: 'Подсолнухи',
    desc: 'Жёлтое поле, голубое небо и солнечные лепестки',
    light: true,
    bg: 'linear-gradient(180deg,#e0f2fe 0%,#fef9c3 60%,#fde047 100%)',
    base: '#fef9c3', card: 'rgba(255,255,255,.88)', line: '#facc15', txt: '#422006', muted: '#713f12', accent: '#ca8a04',
    btn: 'linear-gradient(135deg,#a16207,#facc15)', btnInk: '#422006', radius: 18, num: 'circle', fx: 'sunpetals', font: SERIF,
  },
  {
    id: 'uvildy',
    name: 'Озеро Увильды',
    desc: 'Голубая вода, сосны на берегу и блики солнца',
    light: true,
    bg: 'linear-gradient(170deg,transparent 78%,#14532d 78.3%) 0 100%/50% 30% no-repeat, linear-gradient(190deg,transparent 74%,#166534 74.3%) 100% 100%/55% 32% no-repeat, linear-gradient(180deg,#e0f2fe 0%,#bae6fd 45%,#38bdf8 75%,#0284c7 100%)',
    base: '#e0f2fe', card: 'rgba(255,255,255,.85)', line: '#7dd3fc', txt: '#0c4a6e', muted: '#075985', accent: '#0284c7',
    btn: 'linear-gradient(135deg,#0369a1,#22d3ee)', btnInk: '#fff', radius: 20, blur: 8, num: 'circle', fx: 'waves',
    previewBg: 'linear-gradient(180deg,#e0f2fe,#38bdf8 70%,#0284c7)',
  },
  {
    id: 'coral_reef',
    name: 'Коралловый риф',
    desc: 'Тёплая бирюза, кораллы и рыбки',
    light: true,
    bg: 'radial-gradient(ellipse 30% 14% at 15% 100%,#fb7185,transparent 70%), radial-gradient(ellipse 25% 12% at 80% 100%,#fdba74,transparent 70%), linear-gradient(180deg,#ccfbf1,#99f6e4 60%,#5eead4)',
    base: '#ccfbf1', card: 'rgba(255,255,255,.85)', line: '#5eead4', txt: '#134e4a', muted: '#0f766e', accent: '#f43f5e',
    btn: 'linear-gradient(135deg,#f43f5e,#fb923c)', btnInk: '#fff', radius: 22, blur: 6, num: 'circle', fx: 'fish', font: ROUND,
  },
  {
    id: 'valentine',
    name: 'Сердечки',
    desc: 'Нежно-розовая, с поднимающимися сердечками',
    light: true,
    bg: 'radial-gradient(circle at 20% 15%,rgba(251,113,133,.3),transparent 40%), linear-gradient(180deg,#fff1f2,#ffe4e6)',
    base: '#fff1f2', card: 'rgba(255,255,255,.88)', line: '#fda4af', txt: '#881337', muted: '#be123c', accent: '#e11d48',
    btn: 'linear-gradient(135deg,#e11d48,#fb7185)', btnInk: '#fff', radius: 24, btnRadius: 999, num: 'circle', fx: 'hearts', font: SERIF,
    heading: 'font-style: italic;',
  },
  {
    id: 'strawberry_milk',
    name: 'Клубничное молоко',
    desc: 'Сливочно-розовая и мягкая, как молочный коктейль',
    light: true,
    bg: 'linear-gradient(180deg,#fff7f9,#ffe4ec)',
    base: '#fff7f9', card: '#ffffff', line: '#fecdd3', txt: '#7f1d1d', muted: '#9f1239', accent: '#f43f5e',
    btn: 'linear-gradient(135deg,#fb7185,#fda4af)', btnInk: '#fff', radius: 26, num: 'circle', fx: 'bokeh', font: ROUND,
  },
  {
    id: 'clouds',
    name: 'Облака',
    desc: 'Голубое небо и медленно плывущие облака',
    light: true,
    bg: 'linear-gradient(180deg,#7dd3fc 0%,#bae6fd 55%,#e0f2fe 100%)',
    base: '#bae6fd', card: 'rgba(255,255,255,.82)', line: 'rgba(255,255,255,.9)', txt: '#0c4a6e', muted: '#0369a1', accent: '#0284c7',
    btn: 'linear-gradient(135deg,#0ea5e9,#38bdf8)', btnInk: '#fff', radius: 26, blur: 10, num: 'circle', fx: 'clouds', font: ROUND,
  },
  {
    id: 'misty_forest',
    name: 'Утренний лес',
    desc: 'Светлая зелень, туман между деревьями',
    light: true,
    bg: 'repeating-linear-gradient(90deg,rgba(20,83,45,.07) 0 14px,transparent 14px 90px), linear-gradient(180deg,#f0fdf4,#dcfce7 60%,#bbf7d0)',
    base: '#f0fdf4', card: 'rgba(255,255,255,.85)', line: '#86efac', txt: '#14532d', muted: '#166534', accent: '#16a34a',
    btn: 'linear-gradient(135deg,#15803d,#4ade80)', btnInk: '#fff', radius: 16, blur: 6, num: 'rounded', fx: 'mist', font: SERIF,
  },
  {
    id: 'rose_gold',
    name: 'Розовое золото',
    desc: 'Светлая: сливочный шёлк, розовое золото и блёстки',
    light: true,
    vip: true,
    bg: 'radial-gradient(ellipse at 80% 0%,rgba(232,180,160,.5),transparent 50%), linear-gradient(160deg,#fff8f5,#fbe9e3 60%,#f5d5cb)',
    base: '#fff8f5', card: 'rgba(255,255,255,.88)', line: 'rgba(183,110,121,.45)', txt: '#4a1d24', muted: '#8a4b55', accent: '#b76e79',
    btn: 'linear-gradient(110deg,#b76e79,#e8b4a0 40%,#fff1ea 50%,#e8b4a0 60%,#b76e79)', btnInk: '#4a1d24', radius: 16, num: 'rounded', fx: 'rosegold', font: SERIF,
    heading: gradText('linear-gradient(100deg,#8a4b55,#b76e79 30%,#e8b4a0 50%,#b76e79 70%,#8a4b55)'),
    extra: '& .btn:not(.darkBtn) { background-size: 250% 100% !important; animation: vipBtnShine 4.5s ease-in-out infinite; } & .card { box-shadow: inset 0 0 0 4px rgba(255,255,255,.9), inset 0 0 0 5px rgba(183,110,121,.3), 0 12px 30px rgba(183,110,121,.15); }',
  },
  {
    id: 'pearl',
    name: 'Жемчуг',
    desc: 'Светлая: перламутр, переливы и мягкий свет',
    light: true,
    vip: true,
    bg: 'linear-gradient(120deg,#fdfcfb,#f3f0ff 30%,#effcff 55%,#fff5f7 80%,#fdfcfb)',
    base: '#fdfcfb', card: 'rgba(255,255,255,.75)', line: 'rgba(148,163,184,.4)', txt: '#1e293b', muted: '#475569', accent: '#8b5cf6',
    btn: 'linear-gradient(115deg,#e0e7ff,#fce7f3,#cffafe,#e0e7ff)', btnInk: '#312e81', radius: 24, blur: 12, num: 'circle', fx: 'pearls', font: SERIF,
    heading: gradText('linear-gradient(90deg,#6366f1,#ec4899,#06b6d4,#6366f1)'),
    extra: '& .btn:not(.darkBtn) { background-size: 300% 100% !important; animation: vipGoldText 6s linear infinite; box-shadow: inset 0 1px 0 #fff, 0 6px 18px rgba(139,92,246,.2); } & .card { box-shadow: inset 0 1px 0 #fff, 0 12px 30px rgba(99,102,241,.1); }',
  },
];

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

const NUM_SHAPE: Record<NonNullable<PackTheme['num']>, string> = {
  circle: 'border-radius: 50%;',
  square: 'border-radius: 2px;',
  rounded: 'border-radius: 10px;',
  outline: 'border-radius: 8px; background: transparent !important; color: var(--accent) !important; border: 1.5px solid var(--accent);',
};

/** CSS одной темы набора */
export function packCss(t: PackTheme): string {
  const sel = `body.theme-${t.id}`;
  const rgb = hex(t.accent);
  const ink = t.btnInk ?? (t.light ? '#fff' : '#0b1020');
  const r = t.radius ?? 18;
  const br = t.btnRadius ?? Math.min(r, 16);
  const nav = t.light ? 'rgba(255,255,255,.94)' : `color-mix(in srgb, ${t.base} 92%, transparent)`;
  const sh = t.light ? '0 10px 26px rgba(15,23,42,.1)' : '0 16px 38px rgba(0,0,0,.45)';
  const blur = t.blur ?? 0;
  let css = `${sel} {
  --b1: ${t.base}; --b2: ${t.base}; --b3: ${t.base};
  --card: ${t.card.startsWith('linear') ? 'rgba(255,255,255,.06)' : t.card}; --card-hover: ${t.card.startsWith('linear') ? 'rgba(255,255,255,.1)' : t.card};
  --line: ${t.line}; --muted: ${t.muted}; --ink: ${t.txt}; --txt: ${t.txt};
  --accent: ${t.accent}; --accent-rgb: ${rgb}; --sh: ${sh};
  background: ${t.bg} !important;
  background-attachment: fixed !important;
  color: ${t.txt};${t.bodyFont ? `\n  font-family: ${t.bodyFont} !important;` : ''}
}
${sel} .card { border-radius: ${r}px; border: 1px solid ${t.line}; background: ${t.card}; ${blur ? `backdrop-filter: blur(${blur}px); -webkit-backdrop-filter: blur(${blur}px);` : 'backdrop-filter: none;'} }
${sel} .btn { border-radius: ${br}px; background: ${t.btn}; color: ${ink}; }
${sel} .btn.darkBtn { background: ${t.light ? 'rgba(15,23,42,.05)' : 'rgba(255,255,255,.07)'}; color: var(--txt); border: 1px solid ${t.line}; }
${sel} .num { ${NUM_SHAPE[t.num ?? 'rounded']} background: ${t.accent}; color: ${ink}; }
${sel} .lesson.current { background: rgba(${rgb}, .1); box-shadow: inset 3px 0 0 ${t.accent}, 0 0 18px rgba(${rgb}, .16); }
${sel} .bellWidget { border-color: ${t.accent}; background: linear-gradient(135deg, rgba(${rgb}, .16), rgba(${rgb}, .04)); border-radius: ${Math.max(r, 4)}px; }
${sel} .nav-bar { background: ${nav}; border-color: ${t.line}; border-radius: ${Math.max(Math.min(r + 4, 28), 2)}px; }
${sel} .nav-bar button.active { color: ${t.accent}; background: rgba(${rgb}, .14); }
${sel} .choice.active { background: ${t.accent}; border-color: ${t.accent}; color: ${ink}; }
`;
  if (t.font) css += `${sel} h1, ${sel} h2, ${sel} h3 { font-family: ${t.font} !important; }\n`;
  if (t.bodyFont) css += `${sel} * { font-family: ${t.bodyFont} !important; }\n`;
  if (t.heading) css += `${sel} h1, ${sel} h2 { ${t.heading} }\n`;
  if (!t.light) {
    // тёмные панели Tailwind (slate/indigo-950 и т.п.) — нейтральные, голубые подписи — в акцент темы
    css += `${sel} :is([class*="from-slate-9"], [class*="from-cyan-9"], [class*="from-blue-9"], [class*="from-indigo-9"], [class*="from-purple-9"], [class*="from-violet-9"], [class*="from-sky-9"]) { background: rgba(0,0,0,.28) !important; background-image: none !important; }
${sel} :is([class*="bg-slate-9"], [class*="bg-indigo-9"], [class*="bg-blue-9"]) { background-color: rgba(0,0,0,.32) !important; }
${sel} :is([class~="bg-cyan-400"], [class~="bg-cyan-500"]) { background-color: ${t.accent} !important; color: ${ink} !important; }
${sel} :is([class*="text-cyan-2"], [class*="text-cyan-3"], [class*="text-sky-2"], [class*="text-sky-3"]) { color: color-mix(in srgb, ${t.accent} 70%, #fff) !important; }
${sel} :is([class*="text-cyan-4"], [class*="text-sky-4"]) { color: ${t.accent} !important; }
`;
  }
  if (t.extra) css += t.extra.split('&').join(sel) + '\n';
  return css;
}

export const buildPackCss = (): string => PACKS.map(packCss).join('\n');

/** Подключить CSS наборов один раз (вызывается в main.tsx до рендера) */
export function injectPackCss(): void {
  if (typeof document === 'undefined' || document.getElementById('asosh-theme-packs')) return;
  const el = document.createElement('style');
  el.id = 'asosh-theme-packs';
  el.textContent = buildPackCss();
  document.head.appendChild(el);
}

/** Карточки для выбора темы (как у рукописных тем) */
export const PACK_THEME_INFOS = (): ThemeInfo[] =>
  PACKS.map((t) => ({
    id: t.id,
    name: t.name,
    desc: t.desc,
    light: Boolean(t.light),
    isNew: true,
    preview: {
      background: t.previewBg ?? t.bg,
      card: t.card,
      border: t.line,
      text: t.txt,
      accent: t.accent,
      radius: Math.min(t.radius ?? 18, 22),
      font: t.font ?? 'system-ui',
    },
  }));

/** Пресет живого эффекта у тем набора */
export const PACK_FX: Record<string, string> = Object.fromEntries(PACKS.filter((t) => t.fx).map((t) => [t.id, t.fx as string]));

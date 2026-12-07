import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';

// Живые эффекты VIP-тем (премиум): частицы и «сцена» под содержимым приложения.
// Чистый CSS без canvas: не грузит слабые телефоны, в «Экономии» и без анимаций не рисуется.
// Стили — в src/themes.css (раздел «VIP-КОЛЛЕКЦИЯ 2.0», классы .pfx-*).

type FxKind = 'gold' | 'city' | 'petals' | 'steam' | 'paper' | 'bubbles' | 'prism' | 'diamonds' | 'rain' | 'goldleaf';

export const PREMIUM_THEME_FX: Record<string, FxKind> = {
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
};

// Сколько частиц на каждом качестве графики; множитель — у отдельных эффектов
const BASE_COUNT = { eco: 0, normal: 14, ultra: 26, xultra: 40 } as const;
const KIND_MUL: Record<FxKind, number> = {
  gold: 1.2,
  city: 0.8,
  petals: 1,
  steam: 0.5,
  paper: 0.6,
  bubbles: 0.9,
  prism: 1.2,
  diamonds: 1,
  rain: 2.2,
  goldleaf: 0.7,
};

// Падают сверху вниз / поднимаются снизу вверх / мерцают на месте
const MOTION: Record<FxKind, 'fall' | 'rise' | 'twinkle'> = {
  gold: 'twinkle',
  city: 'rise',
  petals: 'fall',
  steam: 'rise',
  paper: 'fall',
  bubbles: 'rise',
  prism: 'twinkle',
  diamonds: 'twinkle',
  rain: 'fall',
  goldleaf: 'fall',
};

const PALETTE: Record<FxKind, string[]> = {
  gold: ['#f1d27a', '#d4af37', '#fff3c4', '#b8860b'],
  city: ['#ffb347', '#ff7e5f', '#ffd27f', '#ff9ec4'],
  petals: ['#f9a8d4', '#fbcfe8', '#f472b6', '#fde2ec'],
  steam: ['#fff'],
  paper: ['#efe3cc', '#f3e9d6', '#e7d3ad', '#fff8ec'],
  bubbles: ['#ffffff'],
  prism: ['#ff9de2', '#9dfcff', '#c4a1ff', '#fff59d', '#a7ffb5'],
  diamonds: ['#ffffff', '#bfdbfe', '#dbeafe'],
  rain: ['#22f3ff', '#ff2e88', '#a78bfa', '#22f3ff'],
  goldleaf: ['#d4af37', '#e6c66b', '#b08d3a', '#f5e3a3'],
};

const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Ветка сакуры в правом верхнем углу («Цветущая вишня»)
const SakuraBranch: React.FC = () => (
  <svg className="pfx-branch" viewBox="0 0 220 160" aria-hidden="true">
    <path d="M220 8 C170 20 140 40 112 70 S60 120 18 132" stroke="#6b3a2e" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M150 34 C150 54 160 70 176 82" stroke="#6b3a2e" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M96 86 C86 70 84 56 90 40" stroke="#6b3a2e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    {[
      [176, 84, 11],
      [112, 70, 13],
      [90, 40, 10],
      [60, 108, 12],
      [24, 130, 9],
      [150, 34, 9],
      [200, 14, 8],
      [132, 56, 7],
    ].map(([x, y, r], i) => (
      <g key={i} transform={`translate(${x} ${y})`}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy={-r * 0.55} rx={r * 0.42} ry={r * 0.6} fill={i % 2 ? '#fbcfe8' : '#f9a8d4'} transform={`rotate(${a})`} />
        ))}
        <circle r={r * 0.22} fill="#db2777" />
      </g>
    ))}
  </svg>
);

// Неподвижная «сцена» темы: солнце, пар, лучи, голографическая плёнка
const Scene: React.FC<{ kind: FxKind }> = ({ kind }) => {
  switch (kind) {
    case 'gold':
      return <div className="pfx-sweep" />;
    case 'city':
      return <div className="pfx-sun" />;
    case 'petals':
      return <SakuraBranch />;
    case 'bubbles':
      return <div className="pfx-caustics" />;
    case 'prism':
      return <div className="pfx-holo" />;
    case 'diamonds':
      return <div className="pfx-rays" />;
    case 'rain':
      return <div className="pfx-glow" />;
    case 'goldleaf':
      return <div className="pfx-sweep pfx-sweep-soft" />;
    default:
      return null;
  }
};

interface Props {
  theme: string;
  quality: 'eco' | 'normal' | 'ultra' | 'xultra';
  enabled: boolean; // премиум (или примерка) и включены «Живые эффекты»
  anim: boolean; // настройка «Анимации»
}

export const PremiumThemeLayer: React.FC<Props> = ({ theme, quality, enabled, anim }) => {
  const kind = PREMIUM_THEME_FX[theme] as FxKind | undefined;
  const count = kind ? Math.round(BASE_COUNT[quality] * KIND_MUL[kind]) : 0;

  const particles = useMemo(() => {
    if (!kind || !count) return [];
    const colors = PALETTE[kind];
    return Array.from({ length: count }, (_, i) => {
      const r = (k: number) => rand(i * 7 + k + kind.length * 31);
      const size =
        kind === 'rain' ? 1 + r(1) * 1.2
        : kind === 'steam' ? 60 + r(1) * 80
        : kind === 'city' ? 6 + r(1) * 16
        : kind === 'bubbles' ? 6 + r(1) * 18
        : kind === 'petals' ? 9 + r(1) * 9
        : kind === 'paper' ? 8 + r(1) * 10
        : kind === 'goldleaf' ? 6 + r(1) * 9
        : 3 + r(1) * 6;
      const dur =
        kind === 'rain' ? 0.7 + r(2) * 0.7
        : kind === 'steam' ? 9 + r(2) * 6
        : MOTION[kind] === 'twinkle' ? 2.5 + r(2) * 4
        : 12 + r(2) * 12;
      return {
        x: kind === 'steam' ? 15 + r(3) * 70 : r(3) * 100,
        y: r(4) * 100,
        size,
        dur,
        delay: -r(5) * dur,
        drift: (r(6) - 0.5) * (kind === 'rain' ? 60 : 120),
        spin: (r(7) - 0.5) * 900,
        color: colors[Math.floor(r(8) * colors.length)],
        len: kind === 'rain' ? 14 + r(9) * 26 : 0,
      };
    });
  }, [kind, count]);

  if (!kind || !enabled || quality === 'eco' || !anim || reducedMotion() || typeof document === 'undefined') return null;

  return createPortal(
    <div className={`pfx pfx-${kind} pfx-${MOTION[kind]}`} aria-hidden="true">
      <Scene kind={kind} />
      {particles.map((p, i) => (
        <i
          key={i}
          className="pfx-p"
          style={
            {
              left: `${p.x}%`,
              top: MOTION[kind] === 'twinkle' ? `${p.y}%` : undefined,
              width: `${p.size}px`,
              height: kind === 'rain' ? `${p.len}px` : kind === 'petals' || kind === 'goldleaf' ? `${p.size * 0.7}px` : `${p.size}px`,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              '--c': p.color,
              '--drift': `${p.drift}px`,
              '--spin': `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>,
    document.body
  );
};

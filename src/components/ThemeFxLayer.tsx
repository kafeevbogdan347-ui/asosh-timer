import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { FX_PRESETS, FxPreset } from '../data/themeFx';

// Живые эффекты тем: частицы и «сцена» под содержимым приложения (портал в body, под #root).
// Пресеты — src/data/themeFx.ts, стили — src/themes.css (раздел «ЖИВЫЕ ЭФФЕКТЫ ТЕМ»).
// В «Экономии», без анимаций и при prefers-reduced-motion слой не рисуется.

const BASE_COUNT = { eco: 0, normal: 14, ultra: 26, xultra: 40 } as const;

const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Ветка сакуры в правом верхнем углу
const SakuraBranch: React.FC = () => (
  <svg className="fx-sc-branch" viewBox="0 0 220 160" aria-hidden="true">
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

const Scene: React.FC<{ scene: FxPreset['scene'] }> = ({ scene }) => {
  if (!scene) return null;
  if (scene === 'branch') return <SakuraBranch />;
  if (scene === 'sweepSoft') return <div className="fx-sc-sweep fx-sc-sweep-soft" />;
  return <div className={`fx-sc-${scene}`} />;
};

interface Props {
  preset: string | null; // имя пресета из FX_PRESETS
  quality: 'eco' | 'normal' | 'ultra' | 'xultra';
  enabled: boolean;
  anim: boolean; // настройка «Анимации»
}

export const ThemeFxLayer: React.FC<Props> = ({ preset, quality, enabled, anim }) => {
  const fx = preset ? FX_PRESETS[preset] : undefined;
  const count = fx ? Math.max(1, Math.round(BASE_COUNT[quality] * fx.mul)) : 0;

  const particles = useMemo(() => {
    if (!fx || !preset || !BASE_COUNT[quality]) return [];
    const salt = preset.length * 31 + preset.charCodeAt(0);
    return Array.from({ length: count }, (_, i) => {
      const r = (k: number) => rand(i * 7 + k + salt);
      const size = fx.size[0] + r(1) * (fx.size[1] - fx.size[0]);
      const dur = fx.dur[0] + r(2) * (fx.dur[1] - fx.dur[0]);
      return {
        x: fx.motion === 'steam' ? 15 + r(3) * 70 : fx.motion === 'meteor' ? 30 + r(3) * 80 : r(3) * 100,
        y: fx.motion === 'meteor' ? r(4) * 45 : fx.motion === 'drift' ? 5 + r(4) * 80 : r(4) * 100,
        size,
        dur,
        delay: -r(5) * dur * (fx.motion === 'meteor' ? 1 : 1),
        drift: (r(6) - 0.5) * (fx.motion === 'rain' ? 60 : 120),
        spin: (r(7) - 0.5) * 900,
        color: fx.colors[Math.floor(r(8) * fx.colors.length)],
        ch: fx.chars ? fx.chars[Math.floor(r(9) * fx.chars.length)] : '',
      };
    });
  }, [fx, preset, count, quality]);

  if (!fx || !enabled || quality === 'eco' || !anim || reducedMotion() || typeof document === 'undefined') return null;

  const tall = fx.style === 'streak';
  const flat = fx.style === 'petal' || fx.style === 'flake' || fx.style === 'cloud';
  return createPortal(
    <div
      className={`fx fx-s-${fx.style} fx-m-${fx.motion}`}
      style={fx.opacity ? ({ '--fx-o': fx.opacity } as React.CSSProperties) : undefined}
      aria-hidden="true"
    >
      <Scene scene={fx.scene} />
      {particles.map((p, i) => (
        <i
          key={i}
          className="fx-p"
          style={
            {
              left: `${p.x}%`,
              top: ['twinkle', 'wander', 'drift', 'meteor'].includes(fx.motion) ? `${p.y}%` : undefined,
              width: fx.style === 'char' ? undefined : tall ? '1.5px' : `${p.size}px`,
              height: fx.style === 'char' ? undefined : tall ? `${p.size}px` : flat ? `${p.size * (fx.style === 'cloud' ? 0.45 : 0.7)}px` : `${p.size}px`,
              fontSize: fx.style === 'char' ? `${p.size}px` : undefined,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              '--c': p.color,
              '--drift': `${p.drift}px`,
              '--spin': `${p.spin}deg`,
            } as React.CSSProperties
          }
        >
          {p.ch || null}
        </i>
      ))}
    </div>,
    document.body
  );
};

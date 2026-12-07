import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SoundProfileType } from '../types';
import { playSound, playTone, doVibro } from '../utils/audio';
import type { HudState, MineEngine, MineSave, Quality } from '../game/mine/engine';
import { B, BLOCKS, ORES, PICKAXES, PLACEABLE, canCraft } from '../game/mine/world';
import { blockIcon } from '../game/mine/textures';

interface Props {
  soundProfile: SoundProfileType;
  vibro: boolean;
  onShowToast: (msg: string) => void;
  onStat: (add: { ores?: number; kills?: number }) => void;
  onExit?: () => void; // вышли из полноэкранной игры — пора отправить счёт
}

const BEST_KEY = 'asosh_mine_best';
const TOTAL_KEY = 'asosh_mine_total';
const QUALITY_KEY = 'asosh_mine_quality';
const SAVE_KEY = 'asosh_mine_world';

function loadSave(): MineSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return v && v.v === 1 && Number.isFinite(v.seed) ? v : null;
  } catch {
    return null;
  }
}
function writeSave(s: MineSave): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false; // нет места
  }
}

// Значок кирки нужного цвета
export const PickIcon: React.FC<{ tier: number; size?: number }> = ({ tier, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round">
    <path d="M4 8C8 4 14.5 3.4 19.5 5.8 17 5.1 13 6 9.6 9" stroke={PICKAXES[tier]?.color || '#ccc'} strokeWidth="2.8" />
    <path d="M11.5 10.5L20 20" stroke="#8a5a32" strokeWidth="2.8" />
  </svg>
);

const isTouch = () =>
  typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window);

const QUALITIES: { id: Quality; label: string; hint: string }[] = [
  { id: 'low', label: 'Низкая', hint: 'для слабых телефонов' },
  { id: 'medium', label: 'Средняя', hint: 'мягкие тени в углах' },
  { id: 'high', label: 'Высокая', hint: 'небо, облака, свет грибов, листва качается' },
  { id: 'ultra', label: 'Ультра', hint: 'всё + свечение руды, кино-цвета, дальний обзор' },
];

function loadQuality(): Quality {
  const v = localStorage.getItem(QUALITY_KEY) as Quality | null;
  if (v && QUALITIES.some((q) => q.id === v)) return v;
  return isTouch() ? 'medium' : 'high';
}

function loadTotal(): { ores: number; kills: number } {
  try {
    const v = JSON.parse(localStorage.getItem(TOTAL_KEY) || '{}');
    return { ores: Number(v.ores) || 0, kills: Number(v.kills) || 0 };
  } catch {
    return { ores: 0, kills: 0 };
  }
}

const EMPTY_HUD: HudState = { hp: 10, inv: {}, selected: B.DIRT, ores: 0, kills: 0, mining: 0, target: '', underground: false, depth: 0, loading: 0, tier: 0 };

export const MineGame: React.FC<Props> = ({ soundProfile, vibro, onShowToast, onStat, onExit }) => {
  const [playing, setPlaying] = useState(false);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) || '0'));
  const [total, setTotal] = useState(loadTotal);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const [save, setSave] = useState<MineSave | null>(loadSave);
  const [fresh, setFresh] = useState(false); // «Новый мир» — начать без сохранения
  const [confirmNew, setConfirmNew] = useState(false);

  const pickQuality = (q: Quality) => {
    setQuality(q);
    try {
      localStorage.setItem(QUALITY_KEY, q);
    } catch {
      // не запомнится
    }
  };

  return (
    <div className="p-4 bg-slate-900/90 rounded-3xl border border-emerald-400/30 space-y-3 text-center">
      <div className="flex items-center justify-center gap-2">
        <img src={blockIcon(B.CRYSTAL)} alt="" className="w-8 h-8" style={{ imageRendering: 'pixelated' }} />
        <div className="text-lg font-black text-emerald-300">Шахта</div>
        <img src={blockIcon(B.GOLD)} alt="" className="w-8 h-8" style={{ imageRendering: 'pixelated' }} />
      </div>
      <p className="text-xs text-white/70 leading-relaxed">
        Появляешься прямо у входа в пещеру. Спускайся вниз — там бесконечная пещера с колоннами, рудой и монстрами. Мир строится сам, пока ты идёшь. Собирай уголь,
        железо, золото, рубины и кристаллы и крафти кирки получше — от деревянной до кристальной. Мир сохраняется сам. У тебя 10 ❤️.
      </p>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="bg-white/5 rounded-2xl p-2">
          <div className="text-white/50">Рекорд руды</div>
          <div className="text-lg font-black text-amber-300">{best}</div>
        </div>
        <div className="bg-white/5 rounded-2xl p-2">
          <div className="text-white/50">Всего руды</div>
          <div className="text-lg font-black text-cyan-300">{total.ores}</div>
        </div>
        <div className="bg-white/5 rounded-2xl p-2">
          <div className="text-white/50">Монстров</div>
          <div className="text-lg font-black text-rose-300">{total.kills}</div>
        </div>
      </div>

      <div className="text-left space-y-1.5">
        <div className="text-[11px] font-bold text-white/60">Графика</div>
        <div className="grid grid-cols-4 gap-1">
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => pickQuality(q.id)}
              className={`py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                quality === q.id ? 'bg-emerald-400/25 border-emerald-300 text-white' : 'bg-white/5 border-white/10 text-white/60'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
        <div className="text-[10px] text-white/45">{QUALITIES.find((q) => q.id === quality)?.hint}</div>
      </div>

      {save ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 bg-white/5 rounded-2xl p-2 text-left">
            <PickIcon tier={save.tier} size={30} />
            <div className="text-[11px] leading-snug">
              <div className="font-bold text-white">Твой мир сохранён</div>
              <div className="text-white/55">
                Кирка: {PICKAXES[save.tier]?.name.toLowerCase()} · сохранено{' '}
                {new Date(save.saved).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundProfile);
              setFresh(false);
              setPlaying(true);
            }}
            className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-base cursor-pointer active:scale-95 transition-transform"
          >
            ▶ Продолжить мир
          </button>
          {!confirmNew ? (
            <button type="button" onClick={() => setConfirmNew(true)} className="w-full py-2 rounded-2xl bg-white/5 border border-white/10 text-white/70 text-xs font-bold cursor-pointer">
              Новый мир
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(SAVE_KEY);
                  setSave(null);
                  setConfirmNew(false);
                  setFresh(true);
                  setPlaying(true);
                }}
                className="flex-1 py-2 rounded-2xl bg-rose-500/80 text-white text-xs font-black cursor-pointer"
              >
                Да, удалить старый мир
              </button>
              <button type="button" onClick={() => setConfirmNew(false)} className="flex-1 py-2 rounded-2xl bg-white/10 text-white text-xs font-bold cursor-pointer">
                Отмена
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            playSound('click', soundProfile);
            setFresh(true);
            setPlaying(true);
          }}
          className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-base cursor-pointer active:scale-95 transition-transform"
        >
          ▶ Играть в полный экран
        </button>
      )}
      <div className="text-[11px] text-white/50 leading-relaxed text-left bg-white/5 rounded-2xl p-2">
        {isTouch() ? (
          <>
            <b className="text-white/70">Телефон:</b> левый джойстик — идти, води пальцем по экрану — смотреть, кирка — копать и бить (держи), стрелка — прыжок, кубик —
            поставить блок. Лучше держать телефон горизонтально.
          </>
        ) : (
          <>
            <b className="text-white/70">Компьютер:</b> WASD — идти, мышь — смотреть, ЛКМ (держи) — копать и бить, ПКМ — поставить блок, пробел — прыжок, Shift — бег,
            1–4 или колесо — выбор блока, Esc — пауза.
          </>
        )}
      </div>
      {playing &&
        createPortal(
          <MineFullscreen
            quality={quality}
            save={fresh ? null : save}
            onSave={(s) => {
              if (writeSave(s)) setSave(s);
              else onShowToast('Не хватает места, чтобы сохранить мир');
            }}
            soundProfile={soundProfile}
            vibro={vibro}
            onShowToast={onShowToast}
            onStat={(add) => {
              onStat(add);
              const t = loadTotal();
              const next = { ores: t.ores + (add.ores || 0), kills: t.kills + (add.kills || 0) };
              try {
                localStorage.setItem(TOTAL_KEY, JSON.stringify(next));
              } catch {
                // без сохранения
              }
              setTotal(next);
            }}
            onRunEnd={(ores) => {
              if (ores > Number(localStorage.getItem(BEST_KEY) || '0')) {
                localStorage.setItem(BEST_KEY, String(ores));
                setBest(ores);
                if (ores > 0) onShowToast(`🏆 Новый рекорд в «Шахте»: ${ores} руды!`);
              }
            }}
            onClose={() => {
              setPlaying(false);
              onExit?.();
            }}
          />,
          document.body
        )}
    </div>
  );
};

interface FsProps {
  quality: Quality;
  save: MineSave | null;
  onSave: (s: MineSave) => void;
  soundProfile: SoundProfileType;
  vibro: boolean;
  onShowToast: (msg: string) => void;
  onStat: (add: { ores?: number; kills?: number }) => void;
  onRunEnd: (ores: number) => void;
  onClose: () => void;
}

// Пиксельное сердечко
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const Heart: React.FC<{ full: boolean }> = ({ full }) => (
  <svg width="17" height="15" viewBox="-0.5 -0.5 8 7" shapeRendering="crispEdges">
    {HEART.flatMap((row, y) =>
      row.split('').map((ch, x) =>
        ch === 'X' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={full ? (x === 1 && y === 1 ? '#ffc2cb' : '#ff3b4e') : '#3a2a31'} /> : null
      )
    )}
  </svg>
);

const Glass: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div className={`bg-slate-950/55 backdrop-blur-md border border-white/10 rounded-2xl shadow-lg ${className}`}>{children}</div>
);

const MineFullscreen: React.FC<FsProps> = ({ quality, save, onSave, soundProfile, vibro, onStat, onRunEnd, onClose }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasBox = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MineEngine | null>(null);
  const [hud, setHud] = useState<HudState>(EMPTY_HUD);
  const [paused, setPaused] = useState(!isTouch());
  const [menu, setMenu] = useState(false);
  const [craft, setCraft] = useState(false);
  const craftOpenRef = useRef(false);
  craftOpenRef.current = craft;
  const [dead, setDead] = useState(false);
  const [hurt, setHurt] = useState(0);
  const [error, setError] = useState('');
  const [feed, setFeed] = useState<{ id: number; block: number }[]>([]);
  const touch = useRef(isTouch()).current;
  const cbRef = useRef({ onStat, onRunEnd, onSave, soundProfile, vibro });
  cbRef.current = { onStat, onRunEnd, onSave, soundProfile, vibro };
  const saveNow = () => {
    const eng = engineRef.current;
    if (eng) cbRef.current.onSave(eng.getSave());
  };

  // автосохранение: раз в 15 секунд и когда приложение сворачивают
  useEffect(() => {
    const t = setInterval(saveNow, 15000);
    const vis = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', saveNow);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', saveNow);
    };
  }, []);

  const openCraft = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setAction(false);
    eng.pause(true);
    if (document.pointerLockElement) document.exitPointerLock?.();
    setCraft(true);
  };
  const closeCraft = () => {
    setCraft(false);
    engineRef.current?.pause(false);
    if (!touch) engineRef.current?.requestLock();
  };

  // пока игра открыта, страница под ней не прокручивается
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Запуск движка (three.js грузится отдельно, только когда открыли игру)
  useEffect(() => {
    let cancelled = false;
    let cleanupLost = () => {};
    const root = rootRef.current;
    if (root) {
      const req = root.requestFullscreen?.bind(root) as ((o?: FullscreenOptions) => Promise<void>) | undefined;
      req?.({ navigationUI: 'hide' })
        .then(() => {
          const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          if (touch && o?.lock) o.lock('landscape').catch(() => {});
        })
        .catch(() => {});
    }
    import('../game/mine/engine')
      .then(({ MineEngine }) => {
        if (cancelled || !canvasBox.current) return;
        const sound = (kind: string) => {
          const p = cbRef.current.soundProfile;
          if (kind === 'dig') playTone(160 + Math.random() * 40, 0.05, 0.02, 0, p);
          else if (kind === 'break') playTone(110, 0.09, 0.035, 0, p);
          else if (kind === 'pickup') playTone(880 + Math.random() * 200, 0.06, 0.025, 0, p);
          else if (kind === 'hit') playTone(240, 0.07, 0.04, 0, p);
          else if (kind === 'kill') playSound('coin', p);
          else if (kind === 'hurt') playTone(90, 0.18, 0.05, 0, p);
          else if (kind === 'place') playTone(300, 0.05, 0.03, 0, p);
          else if (kind === 'craft') playSound('levelup', p);
          else if (kind === 'deny') playTone(130, 0.08, 0.03, 0, p);
        };
        // Если iPhone отобрал WebGL и не вернул его, перезапускаем мир из сохранения.
        // Раньше в этом случае экран оставался чёрным, а работал только интерфейс.
        let lostTimer: ReturnType<typeof setTimeout> | null = null;
        let reboots = 0;
        const clearLost = () => {
          if (lostTimer) clearTimeout(lostTimer);
          lostTimer = null;
        };
        cleanupLost = clearLost;
        const reboot = () => {
          lostTimer = null;
          const old = engineRef.current;
          if (cancelled || !old) return;
          if (reboots >= 3) {
            setError('Телефону не хватает видеопамяти. Выйди из игры и выбери графику «Низкая».');
            return;
          }
          reboots++;
          const s = old.getSave();
          cbRef.current.onSave(s);
          old.destroy();
          engineRef.current = null;
          boot(s);
        };
        const boot = (bootSave: typeof save) => {
        if (cancelled || !canvasBox.current) return;
        try {
          const eng = new MineEngine(canvasBox.current, {
            seed: Math.floor(Math.random() * 1e9),
            touch,
            quality,
            save: bootSave,
            cb: {
              onContextLost: () => {
                clearLost();
                lostTimer = setTimeout(reboot, 1500);
              },
              onContextRestored: clearLost,
              onCraftKey: () => openCraftRef.current(),
              onHud: setHud,
              onOre: (block) => {
                cbRef.current.onStat({ ores: 1 });
                const id = Date.now() + Math.random();
                setFeed((f) => [...f.slice(-3), { id, block }]);
                setTimeout(() => setFeed((f) => f.filter((x) => x.id !== id)), 1800);
              },
              onKill: () => cbRef.current.onStat({ kills: 1 }),
              onHurt: () => {
                setHurt(Date.now());
                doVibro(cbRef.current.vibro, 60);
              },
              onDeath: () => {
                setDead(true);
                cbRef.current.onSave(eng.getSave()); // погибший начнёт у входа и без рюкзака
                cbRef.current.onRunEnd(eng.getRun().ores);
                playSound('gameover', cbRef.current.soundProfile);
              },
              onPauseChange: setPaused,
              onSound: sound,
            },
          });
          engineRef.current = eng;
          if (import.meta.env.DEV) (window as unknown as { __mine?: MineEngine }).__mine = eng;
          // после перезапуска игра продолжается с того же места, если открыт крафт — остаётся на паузе
          if (craftOpenRef.current) eng.pause(true);
          eng.start();
        } catch (e) {
          console.warn('mine engine:', e);
          setError('Не получилось запустить 3D. Возможно, браузер не поддерживает WebGL. Попробуй графику «Низкая».');
        }
        };
        boot(save);
      })
      .catch(() => setError('Не загрузилась игра. Проверь интернет и попробуй ещё раз.'));
    return () => {
      cancelled = true;
      cleanupLost();
      const eng = engineRef.current;
      if (eng) {
        cbRef.current.onRunEnd(eng.getRun().ores);
        cbRef.current.onSave(eng.getSave());
        eng.destroy();
      }
      engineRef.current = null;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  const exit = () => onClose();
  const openCraftRef = useRef(openCraft);
  openCraftRef.current = craft ? closeCraft : openCraft; // E открывает и закрывает

  // ----- сенсорное управление -----
  const joy = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const lookPtr = useRef<{ id: number; x: number; y: number } | null>(null);

  const onJoyDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    joy.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    setKnob({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const onJoyMove = (e: React.PointerEvent) => {
    const j = joy.current;
    if (!j || j.id !== e.pointerId) return;
    let dx = e.clientX - j.x, dy = e.clientY - j.y;
    const R = 50, d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    engineRef.current?.setMove(dx / R, -dy / R);
    setKnob({ x: j.x, y: j.y, dx, dy });
  };
  const onJoyUp = (e: React.PointerEvent) => {
    if (joy.current?.id !== e.pointerId) return;
    joy.current = null;
    engineRef.current?.setMove(0, 0);
    setKnob(null);
  };
  const onLookDown = (e: React.PointerEvent) => {
    if (!touch) {
      engineRef.current?.requestLock();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPtr.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onLookMove = (e: React.PointerEvent) => {
    const l = lookPtr.current;
    if (!l || l.id !== e.pointerId) return;
    engineRef.current?.look((e.clientX - l.x) * 0.0062, (e.clientY - l.y) * 0.0062);
    l.x = e.clientX;
    l.y = e.clientY;
  };
  const onLookUp = (e: React.PointerEvent) => {
    if (lookPtr.current?.id === e.pointerId) lookPtr.current = null;
  };
  const hold = (fn: (on: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      fn(true);
    },
    onPointerUp: () => fn(false),
    onPointerCancel: () => fn(false),
  });

  const hurtActive = Date.now() - hurt < 350;
  const ores = ORES.filter((o) => (hud.inv[o] || 0) > 0);
  const safe = {
    top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
    left: 'calc(env(safe-area-inset-left, 0px) + 10px)',
    right: 'calc(env(safe-area-inset-right, 0px) + 10px)',
    bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
  };
  const showMenu = (menu || (paused && !touch)) && !craft && !dead && !error && hud.loading >= 0.35;
  const craftReady = canCraft(hud.tier, hud.inv);
  const fancy = quality === 'high' || quality === 'ultra';

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 bg-black select-none overflow-hidden text-white"
      style={{ touchAction: 'none', zIndex: 2147483000, width: '100vw', height: '100dvh', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      <div ref={canvasBox} className="absolute inset-0" />

      {/* слой для взгляда (на телефоне) и клика для захвата мыши (на компьютере) */}
      <div
        className="absolute inset-0"
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        onContextMenu={(e) => e.preventDefault()}
        style={{ pointerEvents: touch || paused ? 'auto' : 'none' }}
      />

      {/* виньетка и вспышка урона */}
      {fancy && <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)' }} />}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{ boxShadow: 'inset 0 0 140px 50px rgba(220,0,30,0.65)', opacity: hurtActive ? 1 : hud.hp <= 3 ? 0.4 : 0 }}
      />

      {/* прицел и прогресс копания */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <svg width="48" height="48" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="2.2" fill="white" opacity="0.9" />
          <path d="M24 13v6M24 29v6M13 24h6M29 24h6" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
          {hud.mining > 0 && (
            <>
              <circle cx="24" cy="24" r="18" fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="4" />
              <circle
                cx="24"
                cy="24"
                r="18"
                fill="none"
                stroke="#ffd23f"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${hud.mining * 113} 113`}
                transform="rotate(-90 24 24)"
              />
            </>
          )}
        </svg>
      </div>
      {hud.target && (
        <div className="absolute left-1/2 top-[57%] -translate-x-1/2 pointer-events-none">
          <Glass className="px-3 py-1 text-[12px] font-bold !rounded-xl">{hud.target}</Glass>
        </div>
      )}

      {/* слева сверху: здоровье и счёт */}
      <div className="absolute pointer-events-none" style={{ top: safe.top, left: safe.left }}>
        <Glass className="px-2.5 py-2 space-y-1.5">
          <div className="flex gap-[2px]">
            {Array.from({ length: 10 }, (_, i) => (
              <Heart key={i} full={i < hud.hp} />
            ))}
          </div>
          <div className="flex gap-1.5 text-[11px] font-bold">
            <span className="flex items-center gap-1 bg-white/10 rounded-lg px-1.5 py-0.5">
              <img src={blockIcon(B.IRON)} alt="" className="w-4 h-4" />
              {hud.ores}
            </span>
            <span className="flex items-center gap-1 bg-white/10 rounded-lg px-1.5 py-0.5">⚔ {hud.kills}</span>
            <span className="flex items-center gap-1 bg-white/10 rounded-lg px-1.5 py-0.5">
              <PickIcon tier={hud.tier} size={14} />
              {PICKAXES[hud.tier]?.name}
            </span>
            <span className="flex items-center gap-1 bg-white/10 rounded-lg px-1.5 py-0.5">
              {hud.underground ? `▼ ${hud.depth} м` : '☀ поверхность'}
            </span>
          </div>
        </Glass>
      </div>

      {/* справа сверху: пауза, выход и найденная руда */}
      <div className="absolute flex flex-col items-end gap-2" style={{ top: safe.top, right: safe.right }}>
        <div className="flex gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              openCraft();
            }}
            className={`relative h-10 px-2.5 rounded-xl backdrop-blur-md border flex items-center gap-1.5 cursor-pointer text-xs font-black ${
              craftReady ? 'bg-amber-400/30 border-amber-200 animate-pulse' : 'bg-slate-950/55 border-white/15'
            }`}
            aria-label="Крафт"
          >
            <PickIcon tier={Math.min(PICKAXES.length - 1, hud.tier + (craftReady ? 1 : 0))} size={20} />
            {!touch ? 'Крафт (E)' : 'Крафт'}
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              saveNow();
              setMenu(true);
              engineRef.current?.setAction(false);
              engineRef.current?.pause(true);
            }}
            className="w-10 h-10 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/15 flex items-center justify-center cursor-pointer"
            aria-label="Пауза"
          >
            <svg width="16" height="16" viewBox="0 0 16 16">
              <rect x="3" y="2" width="3.5" height="12" rx="1" fill="white" />
              <rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="white" />
            </svg>
          </button>
        </div>
        {ores.length > 0 && (
          <Glass className="p-1.5 flex flex-col gap-1 pointer-events-none">
            {ores.map((o) => (
              <div key={o} className="flex items-center gap-1.5 text-[11px] font-black pr-1">
                <img src={blockIcon(o)} alt="" className="w-6 h-6" />
                <span>{hud.inv[o]}</span>
              </div>
            ))}
          </Glass>
        )}
      </div>

      {/* лента находок */}
      <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}>
        {feed.map((f) => (
          <div key={f.id} className="flex items-center gap-1.5 text-[12px] font-black bg-black/45 rounded-xl px-2 py-0.5 animate-pulse">
            <img src={blockIcon(f.block)} alt="" className="w-5 h-5" />+1 {BLOCKS[f.block]?.name}
          </div>
        ))}
      </div>

      {/* панель блоков */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: safe.bottom }}>
        <Glass className="p-1.5 flex gap-1.5">
          {PLACEABLE.map((b, i) => {
            const sel = hud.selected === b;
            const n = hud.inv[b] || 0;
            return (
              <button
                key={b}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.select(b);
                }}
                className={`w-12 h-12 rounded-xl relative cursor-pointer flex items-center justify-center transition-transform ${
                  sel ? 'bg-white/25 ring-2 ring-white -translate-y-1' : 'bg-white/5'
                }`}
                title={BLOCKS[b].name}
              >
                <img src={blockIcon(b)} alt="" className="w-9 h-9" style={{ opacity: n > 0 ? 1 : 0.35 }} />
                {!touch && <span className="absolute top-0 left-1 text-[9px] font-bold text-white/70">{i + 1}</span>}
                <span className="absolute bottom-0 right-1 text-[11px] font-black drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">{n}</span>
              </button>
            );
          })}
        </Glass>
      </div>

      {/* сенсорные кнопки */}
      {touch && !dead && (
        <>
          <div
            className="absolute left-0 bottom-0 w-[40%] h-[65%]"
            onPointerDown={onJoyDown}
            onPointerMove={onJoyMove}
            onPointerUp={onJoyUp}
            onPointerCancel={onJoyUp}
          >
            {!knob && (
              <div
                className="absolute w-28 h-28 rounded-full border-2 border-white/20 bg-white/5 pointer-events-none flex items-center justify-center"
                style={{ left: 'calc(env(safe-area-inset-left, 0px) + 28px)', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }}
              >
                <div className="w-11 h-11 rounded-full bg-white/25" />
              </div>
            )}
          </div>
          {knob && (
            <div className="fixed pointer-events-none" style={{ left: knob.x - 56, top: knob.y - 56 }}>
              <div className="w-28 h-28 rounded-full border-2 border-white/30 bg-white/10" />
              <div className="absolute w-11 h-11 rounded-full bg-white/55 shadow" style={{ left: 34 + knob.dx, top: 34 + knob.dy }} />
            </div>
          )}
          <div className="absolute flex items-end gap-3" style={{ right: safe.right, bottom: safe.bottom }}>
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                {...hold((on) => engineRef.current?.setJump(on))}
                className="w-14 h-14 rounded-full bg-slate-950/45 backdrop-blur border-2 border-white/30 flex items-center justify-center active:bg-white/30"
                aria-label="Прыжок"
              >
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <path d="M12 4l7 8h-4.5v8h-5v-8H5z" fill="white" />
                </svg>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.place();
                }}
                className="w-14 h-14 rounded-full bg-slate-950/45 backdrop-blur border-2 border-white/30 flex items-center justify-center active:bg-white/30"
                aria-label="Поставить блок"
              >
                <img src={blockIcon(hud.selected)} alt="" className="w-8 h-8" />
              </button>
            </div>
            <button
              type="button"
              {...hold((on) => engineRef.current?.setAction(on))}
              className="w-[84px] h-[84px] rounded-full bg-amber-400/25 backdrop-blur border-2 border-amber-200/70 flex items-center justify-center active:bg-amber-400/50"
              aria-label="Копать и бить"
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" strokeLinecap="round">
                <path d="M4 8C8 4 14.5 3.4 19.5 5.8 17 5.1 13 6 9.6 9" stroke="#e8eef5" strokeWidth="2.4" />
                <path d="M11.5 10.5L20 20" stroke="#b07a46" strokeWidth="2.8" />
              </svg>
            </button>
          </div>
        </>
      )}

      {/* загрузка мира */}
      {hud.loading < 0.35 && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85">
          <img src={blockIcon(B.GRASS)} alt="" className="w-14 h-14 animate-bounce" />
          <div className="font-bold">Строим мир… {Math.round(hud.loading * 100)}%</div>
        </div>
      )}

      {/* пауза и меню */}
      {showMenu && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/65"
          onPointerDown={() => {
            if (!touch) engineRef.current?.requestLock();
          }}
        >
          <Glass className="p-5 w-[min(340px,86vw)] space-y-3 text-center">
            <div className="flex items-center justify-center gap-2">
              <img src={blockIcon(B.RUBY)} alt="" className="w-8 h-8" />
              <div className="text-xl font-black">Пауза</div>
            </div>
            <div className="text-xs text-white/70">
              Руды за эту жизнь: <b className="text-amber-300">{hud.ores}</b> · монстров: <b className="text-rose-300">{hud.kills}</b>
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setMenu(false);
                engineRef.current?.pause(false);
                if (!touch) engineRef.current?.requestLock();
              }}
              className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer"
            >
              ▶ Продолжить
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                exit();
              }}
              className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 font-bold cursor-pointer"
            >
              Выйти из игры
            </button>
            {!touch && <div className="text-[11px] text-white/50">WASD — идти · мышь — смотреть · ЛКМ — копать/бить · ПКМ — блок · пробел — прыжок</div>}
          </Glass>
        </div>
      )}

      {/* крафт кирок */}
      {craft && !dead && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-3" onPointerDown={(e) => e.stopPropagation()}>
          <Glass className="p-4 w-[min(560px,94vw)] max-h-[92dvh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-lg font-black">🛠 Крафт кирок</div>
              <button type="button" onClick={closeCraft} className="w-9 h-9 rounded-xl bg-white/10 font-black cursor-pointer" aria-label="Закрыть">
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PICKAXES.map((pk, i) => {
                const have = i <= hud.tier;
                const next = i === hud.tier + 1;
                const ok = next && craftReady;
                return (
                  <div
                    key={pk.name}
                    className={`rounded-2xl p-2.5 border text-left space-y-1.5 ${
                      i === hud.tier ? 'border-emerald-300 bg-emerald-400/15' : next ? 'border-amber-200/60 bg-white/5' : 'border-white/10 bg-white/[0.03]'
                    } ${!have && !next ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <PickIcon tier={i} size={28} />
                      <div className="leading-tight">
                        <div className="text-xs font-black">{pk.name}</div>
                        <div className="text-[10px] text-white/60">
                          копает ×{pk.speed} · урон {pk.dmg}
                        </div>
                      </div>
                    </div>
                    {i === hud.tier ? (
                      <div className="text-[10px] font-bold text-emerald-300">✔ В руках</div>
                    ) : have ? (
                      <div className="text-[10px] text-white/50">Уже была</div>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(pk.cost).map(([b, n]) => {
                            const got = hud.inv[Number(b)] || 0;
                            return (
                              <span
                                key={b}
                                className={`flex items-center gap-0.5 rounded-lg px-1 py-0.5 text-[10px] font-black ${got >= (n || 0) ? 'bg-emerald-500/25' : 'bg-rose-500/20'}`}
                                title={BLOCKS[Number(b)]?.name}
                              >
                                <img src={blockIcon(Number(b))} alt="" className="w-4 h-4" />
                                {Math.min(got, n || 0)}/{n}
                              </span>
                            );
                          })}
                        </div>
                        {next && (
                          <button
                            type="button"
                            disabled={!ok}
                            onClick={() => engineRef.current?.craftNext() && saveNow()}
                            className={`w-full py-1.5 rounded-xl text-[11px] font-black ${ok ? 'bg-amber-400 text-slate-950 cursor-pointer' : 'bg-white/10 text-white/40'}`}
                          >
                            {ok ? 'Сделать' : 'Не хватает'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] text-white/50 leading-relaxed">
              Дерево добывается из стволов деревьев на поверхности. Железо копается каменной киркой, золото — железной, рубины — золотой, кристаллы — рубиновой. После
              смерти кирка остаётся, а рюкзак теряется. Мир сохраняется сам.
            </div>
          </Glass>
        </div>
      )}

      {/* смерть */}
      {dead && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-950/75 backdrop-blur-sm">
          <Glass className="p-6 w-[min(360px,88vw)] space-y-3 text-center">
            <div className="text-3xl font-black">Ты погиб</div>
            <div className="flex justify-center gap-4 text-sm">
              <div>
                <div className="text-2xl font-black text-amber-300">{hud.ores}</div>
                <div className="text-white/60 text-xs">руды</div>
              </div>
              <div>
                <div className="text-2xl font-black text-rose-300">{hud.kills}</div>
                <div className="text-white/60 text-xs">монстров</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDead(false);
                  engineRef.current?.respawn();
                }}
                className="flex-1 py-3 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer"
              >
                Заново
              </button>
              <button type="button" onClick={exit} className="flex-1 py-3 rounded-xl bg-white/10 border border-white/15 font-bold cursor-pointer">
                Выйти
              </button>
            </div>
          </Glass>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black p-6 text-center">
          <div className="text-sm">{error}</div>
          <button type="button" onClick={exit} className="px-5 py-2.5 rounded-xl bg-white/15 font-bold cursor-pointer">
            Назад
          </button>
        </div>
      )}
    </div>
  );
};

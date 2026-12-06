import React, { useEffect, useRef, useState } from 'react';
import { SoundProfileType } from '../types';
import { playSound, playTone, doVibro } from '../utils/audio';
import type { HudState, MineEngine } from '../game/mine/engine';
import { B, BLOCKS, ORES, PLACEABLE } from '../game/mine/world';

interface Props {
  soundProfile: SoundProfileType;
  vibro: boolean;
  onShowToast: (msg: string) => void;
  onStat: (add: { ores?: number; kills?: number }) => void;
  onExit?: () => void; // вышли из полноэкранной игры — пора отправить счёт
}

const BEST_KEY = 'asosh_mine_best';
const TOTAL_KEY = 'asosh_mine_total';

const isTouch = () =>
  typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window);

function loadTotal(): { ores: number; kills: number } {
  try {
    const v = JSON.parse(localStorage.getItem(TOTAL_KEY) || '{}');
    return { ores: Number(v.ores) || 0, kills: Number(v.kills) || 0 };
  } catch {
    return { ores: 0, kills: 0 };
  }
}

const EMPTY_HUD: HudState = { hp: 10, inv: {}, selected: B.DIRT, ores: 0, kills: 0, mining: 0, target: '', underground: false, depth: 0, loading: 0 };

export const MineGame: React.FC<Props> = ({ soundProfile, vibro, onShowToast, onStat, onExit }) => {
  const [playing, setPlaying] = useState(false);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) || '0'));
  const [total, setTotal] = useState(loadTotal);

  return (
    <div className="p-4 bg-slate-900/90 rounded-3xl border border-emerald-400/30 space-y-3 text-center">
      <div className="text-lg font-black text-emerald-300">⛏ Шахта</div>
      <p className="text-xs text-white/70 leading-relaxed">
        Огромный мир строится сам, пока ты идёшь. Копай вниз, ищи пещеры и собирай руду: уголь, железо, золото, рубины и кристаллы.
        В тёмных пещерах живут монстры — бей их киркой! У тебя 10 ❤️.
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
      <button
        type="button"
        onClick={() => {
          playSound('click', soundProfile);
          setPlaying(true);
        }}
        className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-base cursor-pointer active:scale-95 transition-transform"
      >
        ▶ Играть в полный экран
      </button>
      <div className="text-[11px] text-white/50 leading-relaxed text-left bg-white/5 rounded-2xl p-2">
        {isTouch() ? (
          <>
            <b className="text-white/70">Телефон:</b> левый джойстик — идти, води пальцем справа — смотреть, ⛏ — копать и бить (держи), ⬆ — прыжок, 🧱 — поставить блок.
          </>
        ) : (
          <>
            <b className="text-white/70">Компьютер:</b> WASD — идти, мышь — смотреть, ЛКМ (держи) — копать и бить, ПКМ — поставить блок, пробел — прыжок, Shift — бег,
            1–4 или колесо — выбор блока, Esc — пауза.
          </>
        )}
      </div>
      {playing && (
        <MineFullscreen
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
        />
      )}
    </div>
  );
};

interface FsProps {
  soundProfile: SoundProfileType;
  vibro: boolean;
  onShowToast: (msg: string) => void;
  onStat: (add: { ores?: number; kills?: number }) => void;
  onRunEnd: (ores: number) => void;
  onClose: () => void;
}

const MineFullscreen: React.FC<FsProps> = ({ soundProfile, vibro, onStat, onRunEnd, onClose }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasBox = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MineEngine | null>(null);
  const [hud, setHud] = useState<HudState>(EMPTY_HUD);
  const [paused, setPaused] = useState(!isTouch());
  const [dead, setDead] = useState(false);
  const [hurt, setHurt] = useState(0);
  const [error, setError] = useState('');
  const touch = useRef(isTouch()).current;
  const cbRef = useRef({ onStat, onRunEnd, soundProfile, vibro });
  cbRef.current = { onStat, onRunEnd, soundProfile, vibro };

  // Запуск движка (three.js грузится отдельно, только когда открыли игру)
  useEffect(() => {
    let cancelled = false;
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
        };
        try {
          const eng = new MineEngine(canvasBox.current, {
            seed: Math.floor(Math.random() * 1e9),
            touch,
            cb: {
              onHud: setHud,
              onOre: () => cbRef.current.onStat({ ores: 1 }),
              onKill: () => cbRef.current.onStat({ kills: 1 }),
              onHurt: () => {
                setHurt(Date.now());
                doVibro(cbRef.current.vibro, 60);
              },
              onDeath: () => {
                setDead(true);
                cbRef.current.onRunEnd(eng.getRun().ores);
                playSound('gameover', cbRef.current.soundProfile);
              },
              onPauseChange: setPaused,
              onSound: sound,
            },
          });
          engineRef.current = eng;
          if (import.meta.env.DEV) (window as unknown as { __mine?: MineEngine }).__mine = eng;
          eng.start();
        } catch (e) {
          console.warn('mine engine:', e);
          setError('Не получилось запустить 3D. Возможно, браузер не поддерживает WebGL.');
        }
      })
      .catch(() => setError('Не загрузилась игра. Проверь интернет и попробуй ещё раз.'));
    return () => {
      cancelled = true;
      const eng = engineRef.current;
      if (eng) {
        cbRef.current.onRunEnd(eng.getRun().ores);
        eng.destroy();
      }
      engineRef.current = null;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  const exit = () => {
    onClose();
  };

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
    const R = 55, d = Math.hypot(dx, dy);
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

  return (
    <div ref={rootRef} className="fixed inset-0 z-[300] bg-black select-none overflow-hidden" style={{ touchAction: 'none' }}>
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

      {/* красная вспышка при уроне */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{ boxShadow: 'inset 0 0 120px 40px rgba(255,0,0,0.6)', opacity: hurtActive ? 1 : hud.hp <= 3 ? 0.35 : 0 }}
      />

      {/* прицел и прогресс копания */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <svg width="44" height="44" viewBox="0 0 44 44">
          <path d="M22 15v14M15 22h14" stroke="white" strokeWidth="2" opacity="0.85" />
          {hud.mining > 0 && (
            <circle
              cx="22"
              cy="22"
              r="17"
              fill="none"
              stroke="#ffd23f"
              strokeWidth="3"
              strokeDasharray={`${hud.mining * 107} 107`}
              transform="rotate(-90 22 22)"
            />
          )}
        </svg>
      </div>
      {hud.target && (
        <div className="absolute left-1/2 top-[58%] -translate-x-1/2 text-[11px] font-bold text-white/80 bg-black/40 px-2 py-0.5 rounded-lg pointer-events-none">
          {hud.target}
        </div>
      )}

      {/* верхняя панель: здоровье, счёт, выход */}
      <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2 pointer-events-none">
        <div className="space-y-1">
          <div className="flex gap-0.5 text-base leading-none drop-shadow">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} style={{ opacity: i < hud.hp ? 1 : 0.22 }}>
                ❤️
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 text-[11px] font-bold text-white">
            <span className="bg-black/50 px-2 py-0.5 rounded-lg">⛏ {hud.ores}</span>
            <span className="bg-black/50 px-2 py-0.5 rounded-lg">⚔️ {hud.kills}</span>
            <span className="bg-black/50 px-2 py-0.5 rounded-lg">{hud.underground ? `🕳 глубина ${hud.depth}` : '🌤 поверхность'}</span>
          </div>
          {ores.length > 0 && (
            <div className="flex flex-wrap gap-1 text-[11px] font-bold">
              {ores.map((o) => (
                <span key={o} className="bg-black/50 px-1.5 py-0.5 rounded-lg flex items-center gap-1 text-white">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: BLOCKS[o].color }} />
                  {BLOCKS[o].name} {hud.inv[o]}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={exit}
          className="pointer-events-auto bg-black/60 border border-white/20 text-white font-bold text-xs px-3 py-2 rounded-xl cursor-pointer"
        >
          ✕ Выйти
        </button>
      </div>

      {/* блоки для строительства */}
      <div className={`absolute left-1/2 -translate-x-1/2 flex gap-1 ${touch ? 'bottom-2' : 'bottom-3'}`}>
        {PLACEABLE.map((b, i) => (
          <button
            key={b}
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.select(b);
            }}
            className={`w-11 h-11 rounded-lg border-2 relative cursor-pointer ${hud.selected === b ? 'border-white' : 'border-white/20'}`}
            style={{ background: BLOCKS[b].color }}
            title={BLOCKS[b].name}
          >
            {!touch && <span className="absolute top-0 left-1 text-[9px] font-bold text-white/80">{i + 1}</span>}
            <span className="absolute bottom-0 right-1 text-[11px] font-black text-white drop-shadow">{hud.inv[b] || 0}</span>
          </button>
        ))}
      </div>

      {/* сенсорные кнопки */}
      {touch && !dead && (
        <>
          <div
            className="absolute left-0 bottom-0 w-[42%] h-[60%]"
            onPointerDown={onJoyDown}
            onPointerMove={onJoyMove}
            onPointerUp={onJoyUp}
            onPointerCancel={onJoyUp}
          >
            {!knob && (
              <div className="absolute left-8 bottom-10 w-28 h-28 rounded-full border-2 border-white/25 bg-white/5 pointer-events-none" />
            )}
          </div>
          {knob && (
            <div className="fixed pointer-events-none" style={{ left: knob.x - 56, top: knob.y - 56 }}>
              <div className="w-28 h-28 rounded-full border-2 border-white/30 bg-white/10" />
              <div
                className="absolute w-12 h-12 rounded-full bg-white/50"
                style={{ left: 32 + knob.dx, top: 32 + knob.dy }}
              />
            </div>
          )}
          <div className="absolute right-3 bottom-4 flex flex-col items-end gap-3">
            <button
              type="button"
              {...hold((on) => engineRef.current?.setJump(on))}
              className="w-16 h-16 rounded-full bg-white/15 border-2 border-white/40 text-2xl text-white"
            >
              ⬆
            </button>
            <div className="flex gap-3 items-end">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.place();
                }}
                className="w-14 h-14 rounded-full bg-white/15 border-2 border-white/40 text-xl"
              >
                🧱
              </button>
              <button
                type="button"
                {...hold((on) => engineRef.current?.setAction(on))}
                className="w-20 h-20 rounded-full bg-amber-400/30 border-2 border-amber-200/70 text-3xl"
              >
                ⛏
              </button>
            </div>
          </div>
        </>
      )}

      {/* загрузка мира */}
      {hud.loading < 0.35 && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white font-bold">
          Строим мир… {Math.round(hud.loading * 100)}%
        </div>
      )}

      {/* пауза (компьютер) */}
      {paused && !dead && !error && hud.loading >= 0.35 && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white cursor-pointer"
          onPointerDown={() => engineRef.current?.requestLock()}
        >
          <div className="text-2xl font-black">⛏ Шахта</div>
          <div className="text-sm font-bold">Кликни, чтобы играть</div>
          <div className="text-xs text-white/60 text-center max-w-sm px-4">
            WASD — идти · мышь — смотреть · ЛКМ — копать/бить · ПКМ — поставить блок · пробел — прыжок · Esc — пауза
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              exit();
            }}
            className="mt-2 text-xs underline text-white/70 cursor-pointer"
          >
            Выйти из игры
          </button>
        </div>
      )}

      {/* смерть */}
      {dead && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-red-950/80 text-white">
          <div className="text-3xl font-black">💀 Ты погиб</div>
          <div className="text-sm">
            Руды собрано: <b>{hud.ores}</b> · Монстров побеждено: <b>{hud.kills}</b>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDead(false);
                engineRef.current?.respawn();
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer"
            >
              Заново
            </button>
            <button type="button" onClick={exit} className="px-5 py-2.5 rounded-xl bg-white/15 font-bold cursor-pointer">
              Выйти
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black text-white p-6 text-center">
          <div className="text-sm">{error}</div>
          <button type="button" onClick={exit} className="px-5 py-2.5 rounded-xl bg-white/15 font-bold cursor-pointer">
            Назад
          </button>
        </div>
      )}
    </div>
  );
};

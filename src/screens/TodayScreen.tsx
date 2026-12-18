import { tapDigits } from '../utils/timerTap';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TimerStyleType, LanguageType } from '../types';
import { DICT } from '../data/constants';
import { roomFloor } from '../data/schoolSchedule';
import {
  Bell,
  Lesson,
  LessonStatus,
  dayProgress,
  formatCountdown,
  formatDuration,
  lessonNo,
  roomLabel,
  urgencyLevel,
} from '../utils/lessonStatus';
import { useWakeLock } from '../utils/useWakeLock';
import { canVibrate } from '../utils/audio';

// Экран «Сейчас»: большой отсчёт до звонка, какой идёт урок и где, ход урока и дня,
// домашка к уроку и режим «на парту» — весь экран под часы, экран не гаснет.
interface TodayScreenProps {
  timerStyle: TimerStyleType;
  status: LessonStatus;
  curSec: number; // секунды от полуночи по часам школы, с тем же сдвигом, что и status
  lessons: Lesson[];
  bells: Bell[];
  shift: string;
  homework: string[]; // ДЗ к идущему уроку, а на перемене — к следующему
  lessonEndWarn: boolean;
  onToggleLessonEndWarn: () => void;
  onOpenHomework: () => void;
  lang: LanguageType;
}

const COLORS = {
  calm: { ring: 'var(--accent)', text: 'text-cyan-300', bar: 'bg-cyan-400' },
  soon: { ring: '#fbbf24', text: 'text-amber-300', bar: 'bg-amber-400' },
  last: { ring: '#f87171', text: 'text-rose-300', bar: 'bg-rose-400' },
};

const clean = (s: string) => s.replace('🔄 ', '');

export const TodayScreen: React.FC<TodayScreenProps> = ({
  timerStyle,
  status,
  curSec,
  lessons,
  bells,
  shift,
  homework,
  lessonEndWarn,
  onToggleLessonEndWarn,
  onOpenHomework,
  lang,
}) => {
  const d = DICT[lang] || DICT.ru;
  const [focus, setFocus] = useState(false);
  useWakeLock(focus);

  // В режиме «на парту» — во весь экран; выход — нажатие на экран или Esc
  useEffect(() => {
    if (!focus) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFocus(false);
    const onFs = () => !document.fullscreenElement && setFocus(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [focus]);

  const active = status.type === 'lesson' || status.type === 'break' || status.type === 'before';
  const remain = Math.max(0, status.remainSec);
  const level = active && status.type !== 'before' ? urgencyLevel(remain) : 'calm';
  const color = COLORS[level];
  const elapsed = Math.max(0, status.totalSec - remain);
  const percent = status.totalSec > 0 ? Math.min(100, Math.round((elapsed / status.totalSec) * 100)) : 0;
  const lastMinute = active && remain <= 60;

  // О каком уроке речь: на уроке — о текущем, на перемене и до уроков — о следующем
  const focusIdx = status.type === 'lesson' ? status.currentIdx : status.nextIdx;
  const lesson = focusIdx >= 0 ? lessons[focusIdx] : null;
  const bell = focusIdx >= 0 ? bells[focusIdx] : null;
  const room = lesson?.[1] || '';
  const floor = room ? roomFloor(room) : null;
  const replaced = !!lesson?.[0].startsWith('🔄');
  const no = focusIdx >= 0 ? lessonNo(shift, focusIdx) : null;

  const label =
    status.type === 'lesson' ? 'до конца урока' : status.type === 'break' ? (status.nowText === 'Окно' ? 'окно · до урока' : 'до звонка на урок') : status.type === 'before' ? 'до начала уроков' : 'свободно';

  const day = dayProgress(lessons, bells, curSec);
  // Номера как на стенде и в кружках ленты (с учётом окон и нулевого урока), а не порядок среди настоящих уроков
  const lastItem = day.items[day.items.length - 1];
  const shownItem = day.items.find((x) => x.state === 'now') || day.items.find((x) => x.state === 'next') || lastItem;
  const progressText = !lastItem
    ? ''
    : day.doneCount >= day.items.length
    ? 'Все уроки позади 🎉'
    : `Урок ${lessonNo(shift, shownItem.idx)} из ${lessonNo(shift, lastItem.idx)}`;

  // Цифры: в последнюю минуту — только секунды, крупно
  const digits = lastMinute ? String(remain) : formatCountdown(remain);
  const digitsLabel = lastMinute ? 'секунд' : label;
  const pulse = level === 'last' ? 'motion-safe:animate-pulse' : '';

  const timer = (big: boolean) =>
    timerStyle === 'circle' && !big ? (
      <div
        onClick={tapDigits} style={{ touchAction: 'manipulation', userSelect: 'none', cursor: 'pointer' }} className={`w-48 h-48 rounded-full mx-auto my-4 grid place-items-center relative transition-all duration-300 ${pulse}`}
        style={{
          background: `conic-gradient(${color.ring} ${percent * 3.6}deg, rgba(255, 255, 255, 0.15) 0deg)`,
          boxShadow: 'inset 0 0 0 6px rgba(255, 255, 255, 0.18), var(--sh)',
        }}
      >
        <div className="w-36 h-36 rounded-full bg-slate-950/90 border border-white/20 text-white flex flex-col items-center justify-center">
          <div className={`${lastMinute ? 'text-5xl' : 'text-3xl'} font-black font-mono tracking-tight tabular-nums ${color.text}`}>{active ? digits : '—'}</div>
          <div className="text-[11px] text-white/70 mt-1 uppercase tracking-wider font-bold">{digitsLabel}</div>
        </div>
      </div>
    ) : (
      <div onClick={tapDigits} style={{ touchAction: 'manipulation', userSelect: 'none', cursor: 'pointer' }} className={`my-5 ${pulse}`}>
        <div
          className={`font-black font-mono tabular-nums tracking-wider drop-shadow-md ${color.text} ${
            big ? (lastMinute ? 'text-[34vmin]' : 'text-[22vmin]') : lastMinute ? 'text-7xl' : 'text-5xl'
          } leading-none`}
        >
          {active ? digits : '—'}
        </div>
        <div className={`font-bold text-white/70 mt-2 uppercase ${big ? 'text-xl' : 'text-sm'}`}>{digitsLabel}</div>
      </div>
    );

  const progressLine = active && status.totalSec > 0 && (
    <div>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className={`h-full ${color.bar} transition-all duration-500`} style={{ width: `${percent}%` }} />
      </div>
      <div className="flex justify-between text-[11px] font-bold text-white/60 mt-1">
        <span>прошло {formatDuration(elapsed)}</span>
        <span>{percent}%</span>
        <span>осталось {formatDuration(remain)}</span>
      </div>
    </div>
  );

  const lessonTitle = lesson && (
    <>
      <div className="text-[11px] text-white/60 font-bold uppercase tracking-wide">
        {status.type === 'lesson' ? 'Идёт' : status.type === 'before' ? 'Первый' : status.nowText === 'Окно' ? 'Окно · дальше' : 'Перемена · дальше'}{' '}
        {no !== null && `${no}-й урок`}
        {bell && ` · ${bell[0]} → ${bell[1]}`}
      </div>
      <div className="text-xl font-black text-white mt-0.5 break-words">
        {clean(lesson[0])}
        {replaced && <span className="ml-2 align-middle text-[10px] px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/40">🔄 замена</span>}
      </div>
      {room && (
        <div className="text-sm font-black text-cyan-200 mt-0.5">
          {roomLabel(room)}
          {floor && <span className="text-white/60 font-bold"> · {floor} этаж</span>}
        </div>
      )}
    </>
  );

  if (focus) {
    // Через портал: у родителей экрана бывает transform, и fixed тогда не на весь экран
    return createPortal(
      <div className="fixed inset-0 z-[100] bg-black text-white flex flex-col items-center justify-center text-center p-6 select-none" onClick={() => setFocus(false)}>
        {lesson && (
          <div className="text-[5vmin] font-black text-white/85 mb-2">
            {no !== null && `${no}. `}
            {clean(lesson[0])}
            {room && <span className="text-white/50"> · {roomLabel(room)}</span>}
          </div>
        )}
        {!active && <div className="text-[5vmin] font-black text-white/70">{status.nowText}</div>}
        {timer(true)}
        {active && status.totalSec > 0 && (
          <div className="w-full max-w-3xl h-2 rounded-full bg-white/10 overflow-hidden">
            <div className={`h-full ${color.bar} transition-all duration-500`} style={{ width: `${percent}%` }} />
          </div>
        )}
        {day.items.length > 0 && (
          <div className="mt-4 text-lg font-bold text-white/50">
            {progressText.toLowerCase()}
            {day.leftToEndSec > 0 && ` · до конца уроков ${formatDuration(day.leftToEndSec)}`}
          </div>
        )}
        <div className="absolute bottom-5 text-xs text-white/35">нажми, чтобы выйти</div>
      </div>,
      document.body
    );
  }

  return (
    <div className="card text-center screen-enter">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-black text-cyan-300">{d.now}</h2>
        <button
          type="button"
          onClick={() => setFocus(true)}
          className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 text-xs font-bold cursor-pointer active:scale-95 transition-all"
          title="Крупные часы во весь экран, экран не гаснет"
        >
          ⛶ На парту
        </button>
      </div>

      {timer(false)}
      {progressLine}

      <div className="p-3 bg-white/10 rounded-2xl border border-white/15 my-3 text-left">
        {lessonTitle || <div className="text-xl font-black text-white">{status.nowText}</div>}
        {status.type === 'lesson' && <div className="text-xs text-white/60 font-semibold mt-1.5">Потом: {clean(status.nextText)}</div>}
      </div>

      {/* Домашка к этому уроку */}
      {lesson && homework.length > 0 && (
        <button
          type="button"
          onClick={onOpenHomework}
          className="w-full text-left p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 hover:border-emerald-400/60 transition-colors cursor-pointer mb-3"
        >
          <div className="text-[11px] text-emerald-200 font-bold">📘 Домашка к уроку «{clean(lesson[0])}»</div>
          {homework.slice(0, 3).map((h, i) => (
            <div key={i} className="text-xs text-white/85 truncate mt-0.5">
              • {h}
            </div>
          ))}
          {homework.length > 3 && <div className="text-[11px] text-white/55 mt-0.5">и ещё {homework.length - 3}</div>}
        </button>
      )}

      {/* Лента дня */}
      {day.items.length > 0 && (
        <div className="cleanNext text-left">
          <div className="flex justify-between text-[11px] font-bold text-white/60 mb-1.5">
            <span>
              {progressText}
            </span>
            {day.leftToEndSec > 0 && <span>до конца уроков {formatDuration(day.leftToEndSec)}</span>}
          </div>
          <div className="flex items-center gap-1.5">
            {day.items.map((it) => (
              <div
                key={it.idx}
                title={`${lessonNo(shift, it.idx)}. ${it.sub}`}
                className={`grid place-items-center rounded-full text-[11px] font-black shrink-0 w-7 h-7 border ${
                  it.state === 'now'
                    ? 'bg-cyan-400/30 border-cyan-300 text-white'
                    : it.state === 'done'
                    ? 'bg-white/5 border-white/5 text-white/30 line-through'
                    : 'bg-white/10 border-white/15 text-white/75'
                }`}
              >
                {lessonNo(shift, it.idx)}
              </div>
            ))}
          </div>
          {(() => {
            const cur = day.items.find((x) => x.state === 'now');
            const nxt = day.items.find((x) => x.state === 'next');
            return (
              (cur || nxt) && (
                <div className="mt-1.5 text-[11px] font-bold text-white/70 truncate">
                  {cur && <span className="text-cyan-200">{cur.sub}</span>}
                  {cur && nxt && ' → '}
                  {nxt && <span>{nxt.sub}</span>}
                </div>
              )
            );
          })()}
        </div>
      )}

      {/* Сигнал перед концом урока */}
      <label className="mt-3 flex items-center justify-between gap-2 text-left text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
        <span>
          📳 Вибрация перед концом урока
          <span className="block text-[11px] text-white/55 font-normal">
            {canVibrate() ? 'За 5 минут и за 1 минуту до звонка, без звука' : 'На этом устройстве вибрация недоступна'}
          </span>
        </span>
        <input type="checkbox" disabled={!canVibrate()} checked={lessonEndWarn && canVibrate()} onChange={onToggleLessonEndWarn} className="w-5 h-5 accent-cyan-400 cursor-pointer shrink-0" />
      </label>
    </div>
  );
};

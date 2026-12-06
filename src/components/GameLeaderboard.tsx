import React, { useEffect, useState } from 'react';
import { BoardEntry, GAME_BOARDS, GameId, formatMetric, subscribeBoard } from '../services/gameBoard';
import { myUid } from '../services/classShared';

interface Props {
  game: GameId;
  hasAccount: boolean;
  onOpenAccount?: () => void;
}

const MEDALS = ['🥇', '🥈', '🥉'];

// Лидерборд одной игры: несколько таблиц (рекорд, руда, монстры, время), топ-20 школы
export const GameLeaderboard: React.FC<Props> = ({ game, hasAccount, onOpenAccount }) => {
  const cfg = GAME_BOARDS[game];
  const [metricId, setMetricId] = useState(cfg.metrics[0].id);
  const metric = cfg.metrics.find((m) => m.id === metricId) || cfg.metrics[0];
  const [rows, setRows] = useState<BoardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const me = myUid();

  useEffect(() => {
    setMetricId(GAME_BOARDS[game].metrics[0].id);
  }, [game]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setRows([]);
      return;
    }
    setRows(null);
    setFailed(false);
    return subscribeBoard(game, metric, setRows, () => setFailed(true));
  }, [game, metric.id]);

  return (
    <div className="p-3 bg-slate-900/90 rounded-3xl border border-amber-400/30 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-black text-amber-300">🏆 Лидеры: {cfg.title}</div>
        <div className="text-[10px] text-white/40">вся школа</div>
      </div>
      {cfg.metrics.length > 1 && (
        <div className="flex gap-1">
          {cfg.metrics.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetricId(m.id)}
              className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                m.id === metric.id ? 'bg-amber-400/25 border-amber-300 text-white' : 'bg-white/5 border-white/10 text-white/60'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      {rows === null ? (
        <div className="text-xs text-white/50 text-center py-3">Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className="text-xs text-white/50 text-center py-3">
          {typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Нет интернета — таблица появится, когда сеть вернётся'
            : failed
              ? 'Таблица сейчас недоступна. Твои очки сохранены на телефоне и отправятся позже.'
              : 'Пока пусто. Стань первым!'}
        </div>
      ) : (
        <ol className="space-y-1">
          {rows.map((r, i) => (
            <li
              key={r.uid}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-xl text-xs ${
                r.uid === me ? 'bg-cyan-500/20 border border-cyan-300/50' : 'bg-white/5'
              }`}
            >
              <span className="w-6 text-center font-black text-white/70">{MEDALS[i] || i + 1}</span>
              <span className="text-base leading-none">{r.avatar}</span>
              <span className="flex-1 truncate font-bold text-white">
                {r.nick}
                {r.cls && <span className="ml-1 text-white/40 font-normal">{r.cls}</span>}
              </span>
              <span className="font-black text-amber-200 tabular-nums">{formatMetric(metric, Number(r[metric.id]) || 0)}</span>
            </li>
          ))}
        </ol>
      )}
      {!hasAccount && (
        <button
          type="button"
          onClick={onOpenAccount}
          className="w-full text-[11px] text-cyan-300 underline cursor-pointer"
        >
          Войди в аккаунт ученика, чтобы попасть в таблицу
        </button>
      )}
    </div>
  );
};

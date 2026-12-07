import React, { useState } from 'react';
import { fetchChampions, CHAMP_GAMES } from '../services/gameBoard';
import { Champion, CHAMP_TOP } from '../services/championScore';
import { myUid } from '../services/classShared';

const MEDALS = ['🥇', '🥈', '🥉'];

// «Абсолютный чемпион школы»: очки за места (топ-10) в таблицах рекордов всех игр. Грузится по нажатию
export const ChampionBoard: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Champion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const me = myUid();

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && rows === null) {
      setFailed(false);
      fetchChampions().then((r) => {
        if (r === null) setFailed(true);
        else setRows(r);
      });
    }
  };

  const shown = rows ? rows.slice(0, 10) : [];
  const mine = rows && me ? rows.findIndex((r) => r.uid === me) : -1;

  return (
    <div className="p-3 bg-slate-900/90 rounded-3xl border border-amber-400/30 space-y-2">
      <button type="button" onClick={toggle} className="w-full flex items-center justify-between gap-2 cursor-pointer">
        <span className="text-sm font-black text-amber-300">👑 Абсолютный чемпион школы</span>
        <span className="text-[11px] text-white/50">{open ? 'свернуть' : 'смотреть'}</span>
      </button>
      {open && (
        <>
          <div className="text-[10px] text-white/50">
            Очки за места в таблицах рекордов {CHAMP_GAMES.length} игр: 1-е место — {CHAMP_TOP}, 2-е — {CHAMP_TOP - 1}… 10-е — 1.
          </div>
          {rows === null && !failed ? (
            <div className="text-xs text-white/50 text-center py-3">Считаем…</div>
          ) : failed ? (
            <div className="text-xs text-white/50 text-center py-3">Зачёт сейчас недоступен — проверь интернет.</div>
          ) : shown.length === 0 ? (
            <div className="text-xs text-white/50 text-center py-3">Пока пусто. Поставь рекорд в любой игре!</div>
          ) : (
            <ol className="space-y-1">
              {shown.map((r, i) => (
                <li
                  key={r.uid}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-xl text-xs ${r.uid === me ? 'bg-cyan-500/20 border border-cyan-300/50' : 'bg-white/5'}`}
                >
                  <span className="w-6 text-center font-black text-white/70">{MEDALS[i] || i + 1}</span>
                  <span className="text-base leading-none">{r.avatar}</span>
                  <span className="flex-1 truncate font-bold text-white">
                    {r.nick}
                    {r.cls && <span className="ml-1 text-white/40 font-normal">{r.cls}</span>}
                  </span>
                  <span className="text-[10px] text-white/50">🥇{r.golds}</span>
                  <span className="font-black text-amber-200 tabular-nums">{r.points} оч.</span>
                </li>
              ))}
            </ol>
          )}
          {mine >= 10 && rows && (
            <div className="text-[11px] text-cyan-300 text-center">
              Ты на {mine + 1}-м месте: {rows[mine].points} оч.
            </div>
          )}
        </>
      )}
    </div>
  );
};

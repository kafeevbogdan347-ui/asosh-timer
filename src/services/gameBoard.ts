// Лидерборд мини-игр: у каждой игры своя таблица на всю школу.
// Путь в базе: asosh_games/<игра>/<uid> = { nick, avatar, cls, best, ores, kills, sec, t }.
//  best  — рекорд (очки, метры…; у «Памяти» меньше = лучше)
//  ores  — сколько руды добыто (Шахта)
//  kills — сколько монстров побеждено (Шахта)
//  sec   — сколько секунд сыграно всего
// Писать может только владелец аккаунта и только в свою строку (database.rules.json).
// Пока нет сети, прибавки копятся на устройстве и уходят при следующей отправке.

import { ref, get, update, query, orderByChild, limitToLast, limitToFirst, startAt, onValue, serverTimestamp, increment } from 'firebase/database';
import { initFirebase, ensureSignedIn } from './firebaseChat';
import { myUid } from './classShared';
import { getMyProfile } from './userService';
import { ChampBoard, Champion, computeChampions } from './championScore';

export type GameId =
  | 'mine'
  | 'runner'
  | 'mult'
  | 'g2048'
  | 'duel'
  | 'snake'
  | 'flappy'
  | 'plane'
  | 'math'
  | 'tictactoe'
  | 'memory'
  | 'reaction';

export type Metric = 'best' | 'ores' | 'kills' | 'sec';

export interface BoardEntry {
  uid: string;
  nick: string;
  avatar: string;
  cls: string;
  best?: number;
  ores?: number;
  kills?: number;
  sec?: number;
  t?: number;
}

export interface MetricInfo {
  id: Metric;
  label: string;
  unit?: string;
  asc?: boolean; // меньше — лучше
}

const TIME: MetricInfo = { id: 'sec', label: '⏱ Время' };

// Какие таблицы показываем для каждой игры и где на устройстве лежит её рекорд
export const GAME_BOARDS: Record<GameId, { title: string; metrics: MetricInfo[]; bestKeys?: string[] }> = {
  mine: {
    title: 'Шахта',
    metrics: [{ id: 'ores', label: '⛏ Руда' }, { id: 'kills', label: '⚔️ Монстры' }, TIME],
  },
  runner: { title: 'Беги!', metrics: [{ id: 'best', label: '🏆 Рекорд', unit: 'м' }, TIME], bestKeys: ['asosh_runner_highscore'] },
  mult: {
    title: 'Таблица',
    metrics: [{ id: 'best', label: '🏆 Рекорд' }, TIME],
    bestKeys: ['asosh_mult_best_easy', 'asosh_mult_best_mid', 'asosh_mult_best_hard'],
  },
  g2048: { title: '2048', metrics: [{ id: 'best', label: '🏆 Рекорд' }, TIME], bestKeys: ['asosh_2048_best'] },
  duel: { title: 'Дуэль', metrics: [TIME] },
  snake: { title: 'Змейка', metrics: [{ id: 'best', label: '🏆 Рекорд' }, TIME], bestKeys: ['asosh_snake_highscore'] },
  flappy: { title: 'Флаппи', metrics: [{ id: 'best', label: '🏆 Рекорд' }, TIME], bestKeys: ['asosh_flappy_highscore'] },
  plane: { title: 'Самолётик', metrics: [{ id: 'best', label: '🏆 Рекорд', unit: 'м' }, TIME], bestKeys: ['asosh_plane_highscore'] },
  math: { title: 'Спринт', metrics: [{ id: 'best', label: '🏆 Рекорд' }, TIME], bestKeys: ['asosh_math_highscore'] },
  tictactoe: { title: 'Крестики', metrics: [TIME] },
  memory: {
    title: 'Память',
    metrics: [{ id: 'best', label: '🏆 Меньше ходов', unit: 'ход.', asc: true }, TIME],
    bestKeys: ['asosh_memory_best_moves'],
  },
  reaction: { title: 'Реакция', metrics: [TIME] },
};

// Ограничения совпадают с правилами базы
export const LIMITS = { best: 10_000_000, addSec: 600, addOres: 5000, addKills: 500 };

const PENDING_KEY = 'asosh_games_pending'; // { [игра]: { sec, ores, kills } }

type Pending = Partial<Record<GameId, { sec?: number; ores?: number; kills?: number }>>;

function loadPending(): Pending {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function savePending(p: Pending) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    // не запомнится — немного потеряется
  }
}

// Прибавить к счётчикам игры (секунды игры, руда, монстры). Отправка — flushGame()
export function addGameStats(game: GameId, add: { sec?: number; ores?: number; kills?: number }) {
  const p = loadPending();
  const cur = p[game] || {};
  p[game] = {
    sec: (cur.sec || 0) + Math.max(0, add.sec || 0),
    ores: (cur.ores || 0) + Math.max(0, add.ores || 0),
    kills: (cur.kills || 0) + Math.max(0, add.kills || 0),
  };
  savePending(p);
}

// Рекорд игры с этого устройства (из её собственного localStorage)
export function localBest(game: GameId): number {
  const cfg = GAME_BOARDS[game];
  if (!cfg.bestKeys) return 0;
  const asc = cfg.metrics.some((m) => m.id === 'best' && m.asc);
  const vals = cfg.bestKeys.map((k) => Number(localStorage.getItem(k) || '0')).filter((n) => Number.isFinite(n) && n > 0);
  if (!vals.length) return 0;
  return Math.round(asc ? Math.min(...vals) : Math.max(...vals));
}

// Только эмодзи и короткие строки — фото в рейтинг не отправляем
function card(cls: string) {
  const p = getMyProfile();
  const avatar = p.avatarType === 'image' || (p.avatar || '').startsWith('data:') ? '🎒' : (p.avatar || '🎒').slice(0, 4);
  return { nick: (p.username || 'Ученик').trim().slice(0, 30) || 'Ученик', avatar, cls: (cls || '').slice(0, 4) };
}

const inFlight = new Set<GameId>();

// Отправить накопленное в таблицу игры. Без аккаунта — ничего (копится до входа)
export async function flushGame(game: GameId, cls: string, hasAccount: boolean): Promise<boolean> {
  if (!hasAccount || inFlight.has(game)) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  const { db } = initFirebase();
  if (!db) return false;
  inFlight.add(game);
  try {
    if (!(await ensureSignedIn())) return false;
    const uid = myUid();
    if (!uid) return false;
    const pending = loadPending()[game] || {};
    const sec = Math.min(LIMITS.addSec, Math.round(pending.sec || 0));
    const ores = Math.min(LIMITS.addOres, Math.round(pending.ores || 0));
    const kills = Math.min(LIMITS.addKills, Math.round(pending.kills || 0));
    const node = ref(db, `asosh_games/${game}/${uid}`);
    const cur = ((await get(node)).val() || {}) as Partial<BoardEntry>;
    const patch: Record<string, unknown> = { ...card(cls), t: serverTimestamp() };
    if (sec > 0) patch.sec = increment(sec);
    if (game === 'mine' && ores > 0) patch.ores = increment(ores);
    if (game === 'mine' && kills > 0) patch.kills = increment(kills);
    const best = localBest(game);
    if (best > 0) {
      const asc = GAME_BOARDS[game].metrics.some((m) => m.id === 'best' && m.asc);
      const better = !cur.best || (asc ? best < cur.best : best > cur.best);
      if (better) patch.best = Math.min(LIMITS.best, best);
    }
    await update(node, patch);
    // Отправленное вычитаем: за время запроса могло набежать новое
    const after = loadPending();
    const a = after[game] || {};
    after[game] = {
      sec: Math.max(0, (a.sec || 0) - sec),
      ores: Math.max(0, (a.ores || 0) - ores),
      kills: Math.max(0, (a.kills || 0) - kills),
    };
    savePending(after);
    return true;
  } catch (e) {
    console.warn('gameBoard flush:', e);
    return false;
  } finally {
    inFlight.delete(game);
  }
}

// Топ-20 игры по выбранной таблице, в реальном времени
export function subscribeBoard(game: GameId, metric: MetricInfo, onData: (rows: BoardEntry[]) => void, onError?: () => void): () => void {
  const { db } = initFirebase();
  if (!db) {
    onData([]);
    return () => {};
  }
  let unsub: (() => void) | null = null;
  let cancelled = false;
  ensureSignedIn().then((ok) => {
    if (cancelled) return;
    if (!ok) {
      onError?.();
      return;
    }
    const base = ref(db, `asosh_games/${game}`);
    const q = metric.asc
      ? query(base, orderByChild(metric.id), startAt(1), limitToFirst(20))
      : query(base, orderByChild(metric.id), limitToLast(20));
    unsub = onValue(
      q,
      (snap) => {
        const rows: BoardEntry[] = [];
        snap.forEach((c) => {
          const v = c.val() || {};
          rows.push({
            uid: c.key || '',
            nick: String(v.nick || 'Ученик'),
            avatar: String(v.avatar || '🎒'),
            cls: String(v.cls || ''),
            best: Number(v.best) || 0,
            ores: Number(v.ores) || 0,
            kills: Number(v.kills) || 0,
            sec: Number(v.sec) || 0,
          });
        });
        const val = (r: BoardEntry) => Number(r[metric.id]) || 0;
        const list = rows.filter((r) => val(r) > 0).sort((a, b) => (metric.asc ? val(a) - val(b) : val(b) - val(a)));
        onData(list);
      },
      () => {
        // нет доступа (например, правила базы ещё не опубликованы) — пусть экран скажет об этом честно
        onData([]);
        onError?.();
      }
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function formatMetric(metric: MetricInfo, v: number): string {
  if (metric.id === 'sec') {
    const h = Math.floor(v / 3600);
    const m = Math.floor((v % 3600) / 60);
    if (h > 0) return `${h} ч ${m} мин`;
    if (m > 0) return `${m} мин`;
    return `${v} с`;
  }
  return `${v.toLocaleString('ru-RU')}${metric.unit ? ' ' + metric.unit : ''}`;
}

// Игры для «Абсолютного чемпиона»: только таблицы рекордов. «Время» и руду не берём — их можно просто нагриндить
export const CHAMP_GAMES: GameId[] = ['runner', 'mult', 'g2048', 'snake', 'flappy', 'plane', 'math', 'memory'];

// Один раз читает топ-20 каждой из этих игр и считает общий зачёт. null — нет сети или доступа
export async function fetchChampions(): Promise<Champion[] | null> {
  const { db } = initFirebase();
  if (!db || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;
  try {
    if (!(await ensureSignedIn())) return null;
    const boards: ChampBoard[] = await Promise.all(
      CHAMP_GAMES.map(async (game) => {
        const asc = GAME_BOARDS[game].metrics.some((m) => m.id === 'best' && m.asc);
        const base = ref(db, `asosh_games/${game}`);
        const q = asc ? query(base, orderByChild('best'), startAt(1), limitToFirst(20)) : query(base, orderByChild('best'), limitToLast(20));
        const rows: (ChampBoard['rows'][number] & { best: number })[] = [];
        (await get(q)).forEach((c) => {
          const v = c.val() || {};
          rows.push({ uid: c.key || '', nick: String(v.nick || 'Ученик'), avatar: String(v.avatar || '🎒'), cls: String(v.cls || ''), best: Number(v.best) || 0 });
        });
        const list = rows.filter((r) => r.best > 0).sort((a, b) => (asc ? a.best - b.best : b.best - a.best));
        return { game, rows: list };
      })
    );
    return computeChampions(boards);
  } catch (e) {
    console.warn('champions:', e);
    return null;
  }
}

// Ежедневный вызов: каждый день одна игра и цель «поиграй N минут». Серия — дни подряд.
export const DAILY_GAMES = ['snake', 'flappy', 'plane', 'math', 'memory', 'runner', 'g2048', 'mult', 'tictactoe', 'reaction'] as const;
export const DAILY_TARGET_SEC = 180;

const KEY = 'asosh_daily';

interface DailyState {
  day: string; // дата, за которую считаем секунды
  sec: Record<string, number>;
  done: string[]; // дни, когда вызов выполнен (последние 60)
}

export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayIndex(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function gameOfDay(key = dayKey()): string {
  return DAILY_GAMES[((dayIndex(key) % DAILY_GAMES.length) + DAILY_GAMES.length) % DAILY_GAMES.length];
}

function load(): DailyState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v === 'object') {
      return { day: String(v.day || ''), sec: v.sec && typeof v.sec === 'object' ? v.sec : {}, done: Array.isArray(v.done) ? v.done : [] };
    }
  } catch {
    // повреждённые данные — начнём заново
  }
  return { day: '', sec: {}, done: [] };
}

function save(s: DailyState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // нет места — не страшно
  }
}

export function dailyStatus(today = dayKey()) {
  const s = load();
  const game = gameOfDay(today);
  const sec = s.day === today ? Math.floor(s.sec[game] || 0) : 0;
  return { game, sec, target: DAILY_TARGET_SEC, done: s.done.includes(today), streak: dailyStreak(s.done, today) };
}

// Серия: дни подряд до сегодня (если сегодня ещё не выполнено — считаем от вчера)
export function dailyStreak(done: string[], today = dayKey()): number {
  const set = new Set(done.map(dayIndex));
  let i = dayIndex(today);
  if (!set.has(i)) i--;
  let n = 0;
  while (set.has(i)) {
    n++;
    i--;
  }
  return n;
}

// Прибавить секунды игры. Возвращает true, когда вызов только что выполнен
export function addDailySeconds(game: string, add: number, today = dayKey()): boolean {
  const s = load();
  if (s.day !== today) {
    s.day = today;
    s.sec = {};
  }
  const target = gameOfDay(today);
  const before = s.sec[game] || 0;
  s.sec[game] = before + add;
  let justDone = false;
  if (game === target && !s.done.includes(today) && s.sec[game] >= DAILY_TARGET_SEC) {
    s.done = [...s.done, today].slice(-60);
    justDone = true;
  }
  save(s);
  return justDone;
}

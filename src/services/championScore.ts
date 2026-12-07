// Общий зачёт «Абсолютный чемпион школы»: очки за места в таблицах рекордов игр.
// Чистая логика без сети — проверяется в tests/champion.test.mjs.

// Очки за место в таблице одной игры: 1-е — 10, 2-е — 9 … 10-е — 1
export const CHAMP_TOP = 10;
export const champPoints = (place: number) => (place >= 1 && place <= CHAMP_TOP ? CHAMP_TOP + 1 - place : 0);

export interface ChampRow {
  uid: string;
  nick: string;
  avatar: string;
  cls: string;
}

// rows уже отсортированы: лучший первым
export interface ChampBoard {
  game: string;
  rows: ChampRow[];
}

export interface Champion extends ChampRow {
  points: number;
  golds: number; // сколько первых мест
  places: number; // в скольких таблицах попал в топ
}

// Сумма очков по всем таблицам. Равенство очков: больше первых мест, потом больше таблиц, потом ник
export function computeChampions(boards: ChampBoard[]): Champion[] {
  const by = new Map<string, Champion>();
  for (const b of boards) {
    b.rows.slice(0, CHAMP_TOP).forEach((r, i) => {
      const c = by.get(r.uid) || { uid: r.uid, nick: r.nick, avatar: r.avatar, cls: r.cls, points: 0, golds: 0, places: 0 };
      c.points += champPoints(i + 1);
      if (i === 0) c.golds += 1;
      c.places += 1;
      by.set(r.uid, c);
    });
  }
  return [...by.values()].sort(
    (a, b) => b.points - a.points || b.golds - a.golds || b.places - a.places || a.nick.localeCompare(b.nick, 'ru')
  );
}

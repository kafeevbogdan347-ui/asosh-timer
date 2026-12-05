// Время школы: Аргаяш живёт по Екатеринбургу (UTC+5, без перехода на летнее время).
// Звонки, расписание и «сегодня» считаются по часам школы, а не по поясу телефона:
// у родителя в Москве или у телефона с неверным поясом таймер всё равно идёт вровень со звонком.
//
// schoolNow() возвращает Date, у которой getHours()/getDate()/getDay() показывают время школы.
// Это «настенные часы», а не настоящий момент: перед тем как ставить напоминание или
// отдавать время виджету, переводим обратно через schoolWallToDate().

export const SCHOOL_TZ = 'Asia/Yekaterinburg';
const FALLBACK_OFFSET_MIN = 5 * 60;

let fmt: Intl.DateTimeFormat | null | undefined;
function formatter(): Intl.DateTimeFormat | null {
  if (fmt !== undefined) return fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: SCHOOL_TZ,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
  } catch {
    fmt = null; // старый WebView без базы часовых поясов
  }
  return fmt;
}

// Смещение школы от UTC в минутах в момент ms
export function schoolOffsetMin(ms: number): number {
  const f = formatter();
  if (!f) return FALLBACK_OFFSET_MIN;
  try {
    const p: Record<string, number> = {};
    for (const part of f.formatToParts(new Date(ms))) if (part.type !== 'literal') p[part.type] = Number(part.value);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
    const off = Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
    return Number.isFinite(off) ? off : FALLBACK_OFFSET_MIN;
  } catch {
    return FALLBACK_OFFSET_MIN;
  }
}

// Сколько минут добавить к часам телефона, чтобы получить часы школы
const deltaMin = (ms: number) => schoolOffsetMin(ms) + new Date(ms).getTimezoneOffset();

// Сейчас по часам школы
export function schoolNow(ms: number = Date.now()): Date {
  return new Date(ms + deltaMin(ms) * 60000);
}

// «Настенное» время школы (из schoolNow или new Date(y, m, d, h, min)) → настоящий момент
export function schoolWallToDate(wall: Date): Date {
  const guess = wall.getTime() - deltaMin(wall.getTime()) * 60000;
  // повторная поправка — на случай перехода телефона на летнее время между двумя моментами
  return new Date(wall.getTime() - deltaMin(guess) * 60000);
}

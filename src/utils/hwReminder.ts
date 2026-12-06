// Вечернее напоминание о домашке: что из невыполненного задано на завтра.
// Чистая функция — её проверяет tests/hwReminder.test.mjs.

export interface PersonalHw {
  cls: string;
  sub: string;
  text: string;
  done: boolean;
  dueDate?: string;
}

export interface SharedHw {
  sub: string;
  text: string;
  forDate: string;
}

const clean = (sub: string) => sub.replace('🔄 ', '').trim().toLowerCase();

// Своя домашка с датой «на завтра»; без даты — если предмет завтра есть в расписании.
// Домашка класса на завтра — если по этому предмету нет своей выполненной записи на завтра.
export function homeworkForTomorrow(
  personal: PersonalHw[],
  shared: SharedHw[],
  cls: string,
  tomorrowKey: string,
  tomorrowSubjects: string[]
): string[] {
  const subjects = new Set(tomorrowSubjects.filter((s) => s && s !== '—').map(clean));
  const mine = personal.filter((h) => h.cls === cls);
  const isTomorrow = (h: PersonalHw) => (h.dueDate ? h.dueDate === tomorrowKey : subjects.has(clean(h.sub)));
  const doneSubs = new Set(mine.filter((h) => h.done && isTomorrow(h)).map((h) => clean(h.sub)));
  const out = new Map<string, string>();
  mine.filter((h) => !h.done && isTomorrow(h)).forEach((h) => out.set(clean(h.sub), h.sub.replace('🔄 ', '')));
  shared
    .filter((h) => h.forDate === tomorrowKey && !doneSubs.has(clean(h.sub)))
    .forEach((h) => out.has(clean(h.sub)) || out.set(clean(h.sub), h.sub));
  return [...out.values()];
}

export function reminderText(subjects: string[]): { title: string; body: string } {
  const n = subjects.length;
  const word = n === 1 ? 'задание' : n < 5 ? 'задания' : 'заданий';
  return {
    title: `📘 На завтра не сделано ${n} ${word}`,
    body: subjects.slice(0, 5).join(', ') + (n > 5 ? ` и ещё ${n - 5}` : ''),
  };
}

// Домашка к уроку, который идёт сегодня: своя невыполненная с этим предметом (на сегодня или без даты)
// и домашка класса на сегодня. Без повторов.
// Тот же предмет, даже если названы по-разному: «Алгебра» и «Алгебра и начала анализа», «Русский» и «Русский язык»
const sameSubject = (a: string, b: string) => {
  const x = clean(a);
  const y = clean(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 4 && (long.startsWith(short + ' ') || long.endsWith(' ' + short));
};

export function homeworkForLesson(personal: PersonalHw[], shared: SharedHw[], cls: string, todayKey: string, subject: string): string[] {
  const sub = clean(subject);
  if (!sub || sub === '—') return [];
  const out: string[] = [];
  const add = (text: string) => {
    const t = text.trim();
    if (t && !out.includes(t)) out.push(t);
  };
  personal
    .filter((h) => h.cls === cls && !h.done && sameSubject(h.sub, subject) && (!h.dueDate || h.dueDate === todayKey))
    .forEach((h) => add(h.text));
  shared.filter((h) => h.forDate === todayKey && sameSubject(h.sub, subject)).forEach((h) => add(h.text));
  return out;
}

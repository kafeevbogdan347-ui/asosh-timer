// Быстрые кнопки под ответом Асошика и вечерняя подсказка про домашку.
// Чистые функции — их проверяет tests/followups.test.mjs.

export interface Followup {
  label: string;
  prompt: string;
}

const MATH = /[=^√∫∑]|\d\s*[+\-*/×÷]\s*\d|уравнен|формул|реши|задач|дроб|ответ:/i;
const TEXT = /сочинени|эссе|изложени|абзац|текст|стих|план/i;
const LEARN = /потому что|это значит|определение|называется|правило|закон|кратко:|итак/i;

// Что нажать под последним ответом. Не больше 4 кнопок; каждая — готовый вопрос к Асошику
export function followupSuggestions(botText: string, opts: { hadPhoto?: boolean; hasWidgets?: boolean } = {}): Followup[] {
  const t = (botText || '').trim();
  if (t.length < 20 && !opts.hasWidgets) return [];
  const out: Followup[] = [{ label: '🪄 Объясни проще', prompt: 'Объясни то же самое проще, как будто мне 10 лет' }];
  if (MATH.test(t) || opts.hadPhoto) {
    out.push({ label: '🧮 Дай похожую задачу', prompt: 'Дай похожую задачу, чтобы я решил её сам, а ты проверишь' });
    out.push({ label: '✅ Проверь моё решение', prompt: 'Я решу сам и напишу ответ, а ты проверь и скажи, где ошибка' });
  } else if (TEXT.test(t)) {
    out.push({ label: '✂️ Сделай короче', prompt: 'Сделай это короче, оставь главное' });
    out.push({ label: '📝 Улучши текст', prompt: 'Улучши текст: исправь ошибки и скажи, что поменял' });
  } else {
    out.push({ label: '💡 Приведи пример', prompt: 'Приведи простой пример из жизни' });
    if (LEARN.test(t) || t.length > 200) out.push({ label: '🎯 Мини-тест', prompt: 'Сделай мини-тест из 3 вопросов по этому ответу' });
  }
  out.push({ label: '📌 Кратко запомнить', prompt: 'Выпиши самое главное из этого в 3 коротких пункта, чтобы запомнить' });
  return out.slice(0, 4);
}

// Вечерняя подсказка: после hour часов, если на завтра есть невыполненная домашка
export function eveningNudge(hwTomorrow: string[], hm: string, fromHm = '16:00'): { text: string; prompt: string } | null {
  const subs = hwTomorrow.filter(Boolean);
  if (!subs.length || hm < fromHm) return null;
  const list = subs.length > 3 ? `${subs.slice(0, 3).join(', ')} и ещё ${subs.length - 3}` : subs.join(', ');
  return {
    text: `На завтра не сделано: ${list}.`,
    prompt: `Помоги спланировать вечер: на завтра не сделано ДЗ по предметам: ${subs.join(', ')}. С чего начать и сколько времени отвести?`,
  };
}

// Быстрые кнопки Асошика и вечерняя подсказка. Запуск: npm test
import { followupSuggestions, eveningNudge } from '../src/utils/followups.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};

ok('короткий ответ — без кнопок', followupSuggestions('Ок').length === 0);
const math = followupSuggestions('Решаем уравнение 2x + 3 = 11, значит x = 4. Ответ: 4');
ok('математика: есть «Дай похожую задачу»', math.some((f) => f.label.includes('похожую')));
ok('не больше 4 кнопок', math.length <= 4);
const essay = followupSuggestions('Вот план сочинения про осень: вступление, основная часть и вывод.');
ok('текст: «Сделай короче»', essay.some((f) => f.label.includes('короче')));
const gen = followupSuggestions('Фотосинтез — это процесс, при котором растения создают органику из света.');
ok('общий случай: «Приведи пример»', gen.some((f) => f.label.includes('пример')));
ok('у каждой кнопки есть вопрос', [...math, ...essay, ...gen].every((f) => f.prompt.length > 10));
ok('фото даёт задачу', followupSuggestions('Разобрали задание на фото по шагам, смотри ниже.', { hadPhoto: true }).some((f) => f.label.includes('похожую')));

ok('подсказка вечером', eveningNudge(['Алгебра', 'Физика'], '19:00')?.text === 'На завтра не сделано: Алгебра, Физика.');
ok('подсказки нет днём', eveningNudge(['Алгебра'], '12:00') === null);
ok('подсказки нет без ДЗ', eveningNudge([], '19:00') === null);
ok('много предметов сокращаются', eveningNudge(['а', 'б', 'в', 'г', 'д'], '18:00')?.text.includes('и ещё 2') === true);

if (failed) process.exit(1);
console.log('followups: ok');

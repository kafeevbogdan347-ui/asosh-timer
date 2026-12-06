// Тесты правил базы для лидербордов игр (asosh_games). Запуск: npm run test:rules (эмулятор Firebase, нужен Java).
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { ref, set, get, update, increment, serverTimestamp } from 'firebase/database';

const env = await initializeTestEnvironment({
  projectId: 'demo-asosh',
  database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
});
// Эмулятор общий для всех тестов правил: тест дуэли в конце включает рубильник — выключаем
await env.withSecurityRulesDisabled(async (c) => {
  await set(ref(c.database(), 'asosh_config/lockdown'), false);
  await set(ref(c.database(), 'asosh_users/stu1'), { role: 'student', name: 'Иван П.', login: 'ivan_p', t: 1, cls: '5А' });
});
const db = (uid) => env.authenticatedContext(uid).database();
const stu = db('stu1'), guest = db('guest1');
const anon = env.unauthenticatedContext().database();
const results = [];
const check = async (name, p) => {
  try { await p; results.push(['✅', name]); } catch (e) { results.push(['❌', name + ' — ' + String(e.message || e).slice(0, 120)]); }
};
const card = (extra = {}) => ({ nick: 'Ваня', avatar: '🎒', cls: '5А', t: serverTimestamp(), ...extra });

await check('ученик пишет свою строку в Шахте', assertSucceeds(update(ref(stu, 'asosh_games/mine/stu1'), card({ ores: 12, kills: 3, sec: 60 }))));
await check('прибавка руды', assertSucceeds(update(ref(stu, 'asosh_games/mine/stu1'), card({ ores: increment(5) }))));
await check('прибавка времени', assertSucceeds(update(ref(stu, 'asosh_games/mine/stu1'), card({ sec: increment(60) }))));
await check('рекорд в другой игре', assertSucceeds(update(ref(stu, 'asosh_games/runner/stu1'), card({ best: 1234, sec: 30 }))));
await check('все читают таблицу', assertSucceeds(get(ref(guest, 'asosh_games/mine'))));
await check('без входа таблицу не прочитать', assertFails(get(ref(anon, 'asosh_games/mine'))));
await check('без аккаунта не записаться', assertFails(update(ref(guest, 'asosh_games/mine/guest1'), card({ ores: 1 }))));
await check('чужую строку не изменить', assertFails(update(ref(guest, 'asosh_games/mine/stu1'), card({ ores: 1 }))));
await check('руду нельзя уменьшить', assertFails(update(ref(stu, 'asosh_games/mine/stu1'), card({ ores: 1 }))));
await check('слишком большая прибавка времени', assertFails(update(ref(stu, 'asosh_games/mine/stu1'), card({ sec: increment(5000) }))));
await check('неизвестная игра', assertFails(update(ref(stu, 'asosh_games/hack/stu1'), card({ best: 1 }))));
await check('лишние поля', assertFails(update(ref(stu, 'asosh_games/mine/stu1'), card({ hp: 99 }))));
await check('длинный ник', assertFails(update(ref(stu, 'asosh_games/mine/stu1'), card({ nick: 'x'.repeat(40) }))));
await check('строку не удалить', assertFails(set(ref(stu, 'asosh_games/mine/stu1'), null)));

await env.withSecurityRulesDisabled(async (c) => { await set(ref(c.database(), 'asosh_config/lockdown'), true); });
await check('рубильник: запись закрыта', assertFails(update(ref(stu, 'asosh_games/mine/stu1'), card({ ores: increment(1) }))));

for (const [s, n] of results) console.log(s, n);
const bad = results.filter(([s]) => s === '❌').length;
console.log(bad ? `\nПровалено: ${bad}` : `\nВсе ${results.length} проверок лидербордов прошли`);
await env.cleanup();
process.exit(bad ? 1 : 0);

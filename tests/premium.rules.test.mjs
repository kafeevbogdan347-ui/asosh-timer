// Тесты правил базы для премиума. Запуск: npm run test:rules (нужен Java и эмулятор Firebase).
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { ref, set, get, remove } from 'firebase/database';

const env = await initializeTestEnvironment({
  projectId: 'demo-asosh',
  database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
});
await env.withSecurityRulesDisabled(async (c) => {
  await set(ref(c.database(), 'asosh_admins/admin1'), true);
});
const admin = env.authenticatedContext('admin1').database();
const stu = env.authenticatedContext('stu1').database();
const anon = env.unauthenticatedContext().database();
const results = [];
const check = async (name, p) => {
  try { await p; results.push(['✅', name]); } catch (e) { results.push(['❌', name + ' — ' + String(e.message || e).slice(0, 120)]); }
};
const P = 'asosh_premium';
const week = Date.now() + 7 * 86400000;

await check('админ выдаёт премиум на неделю', assertSucceeds(set(ref(admin, `${P}/stu1`), week)));
await check('админ выдаёт «Навсегда» (2100)', assertSucceeds(set(ref(admin, `${P}/stu2`), 4102444800000)));
await check('позже 2100 нельзя', assertFails(set(ref(admin, `${P}/stu2`), 4102444800001)));
await check('строку записать нельзя', assertFails(set(ref(admin, `${P}/stu2`), 'навсегда')));
await check('объект записать нельзя', assertFails(set(ref(admin, `${P}/stu2`), { until: week })));
await check('ученик не выдаёт себе', assertFails(set(ref(stu, `${P}/stu1`), 4102444800000)));
await check('ученик не выдаёт другому', assertFails(set(ref(stu, `${P}/stu3`), week)));
await check('ученик не снимает чужой', assertFails(remove(ref(stu, `${P}/stu2`))));
await check('ученик не перезаписывает весь узел', assertFails(set(ref(stu, P), { stu1: 4102444800000 })));
await check('вошедший читает весь узел', assertSucceeds(get(ref(stu, P))));
await check('вошедший читает чужую запись', assertSucceeds(get(ref(stu, `${P}/stu2`))));
await check('без входа читать нельзя', assertFails(get(ref(anon, `${P}/stu1`))));
await check('админ снимает премиум', assertSucceeds(remove(ref(admin, `${P}/stu1`))));
await check('ученик не может стать админом', assertFails(set(ref(stu, 'asosh_admins/stu1'), true)));

for (const [s, n] of results) console.log(s, n);
const bad = results.filter(([s]) => s === '❌').length;
console.log(bad ? `\nПровалено: ${bad}` : `\nВсе ${results.length} проверок прошли`);
await env.cleanup();
process.exit(bad ? 1 : 0);

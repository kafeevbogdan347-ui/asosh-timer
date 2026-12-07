// Логика премиума. Запуск: npm test
import { readFileSync } from 'node:fs';
import { PREMIUM_FOREVER, PREMIUM_WEEK_MS, isPremiumActive, extendPremium, VIP_THEME_IDS, resolveTheme, PREMIUM_PAYMENT_TEXT } from '../src/utils/premium.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};

const DAY = 86400000;
ok('forever = 2100', PREMIUM_FOREVER === 4102444800000 && new Date(PREMIUM_FOREVER).toISOString() === '2100-01-01T00:00:00.000Z');
ok('неделя', PREMIUM_WEEK_MS === 7 * DAY);

ok('active: нет записи', isPremiumActive(null, 1000) === false);
ok('active: undefined', isPremiumActive(undefined, 1000) === false);
ok('active: истёк', isPremiumActive(999, 1000) === false);
ok('active: ровно сейчас — уже нет', isPremiumActive(1000, 1000) === false);
ok('active: ещё идёт', isPremiumActive(1001, 1000) === true);
ok('active: навсегда', isPremiumActive(PREMIUM_FOREVER, Date.now()) === true);

ok('extend: с нуля', extendPremium(null, 1000, 7) === 1000 + 7 * DAY);
ok('extend: истёкший считается от now', extendPremium(500, 1000, 7) === 1000 + 7 * DAY);
ok('extend: остаток сохраняется', extendPremium(1000 + DAY, 1000, 7) === 1000 + 8 * DAY);
ok('extend: потолок', extendPremium(PREMIUM_FOREVER - 1000, 1000, 7) === PREMIUM_FOREVER);
ok('extend: навсегда остаётся навсегда', extendPremium(PREMIUM_FOREVER, 1000, 7) === PREMIUM_FOREVER);

// VIP-темы
ok('vip: шесть тем', VIP_THEME_IDS.length === 6);
ok('vip: без премиума — Тёмная', resolveTheme('midnight_gold', false) === 'dark');
ok('vip: с премиумом — своя', resolveTheme('midnight_gold', true) === 'midnight_gold');
ok('vip: обычная тема не трогается', resolveTheme('light', false) === 'light');
const themesSrc = readFileSync(new URL('../src/data/themes.ts', import.meta.url), 'utf8');
for (const id of VIP_THEME_IDS) ok('vip-тема существует: ' + id, themesSrc.includes(`id: '${id}'`));
ok('текст оплаты заполнен', PREMIUM_PAYMENT_TEXT.includes('СБП') && PREMIUM_PAYMENT_TEXT.length > 20);

if (failed) {
  console.log(`premium: провалено ${failed}`);
  process.exit(1);
}
console.log('premium: всё в порядке');

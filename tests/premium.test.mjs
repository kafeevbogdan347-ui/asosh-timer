// Логика премиума. Запуск: npm test
import { PREMIUM_FOREVER, PREMIUM_WEEK_MS, isPremiumActive, extendPremium } from '../src/utils/premium.ts';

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

if (failed) {
  console.log(`premium: провалено ${failed}`);
  process.exit(1);
}
console.log('premium: всё в порядке');

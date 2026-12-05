// Время школы (Екатеринбург) при любом поясе телефона. Запуск: npm test
// Тест сам перезапускает себя в нескольких часовых поясах (TZ).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ZONES = ['Asia/Yekaterinburg', 'Europe/Moscow', 'UTC', 'America/New_York', 'Asia/Tokyo', 'Europe/Berlin'];

if (!process.env.SCHOOL_TZ_CHILD) {
  let failed = 0;
  for (const tz of ZONES) {
    try {
      execFileSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
        env: { ...process.env, TZ: tz, SCHOOL_TZ_CHILD: '1' },
        stdio: 'inherit',
      });
    } catch {
      failed++;
    }
  }
  if (failed) {
    console.log(`\nВремя школы: ошибок в ${failed} поясах`);
    process.exit(1);
  }
  console.log('\nВремя школы: все проверки пройдены');
} else {
  const { schoolNow, schoolWallToDate, schoolOffsetMin } = await import('../src/utils/schoolTime.ts');
  const tz = process.env.TZ;
  let failed = 0;
  const eq = (name, got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      failed++;
      console.log('❌', tz, name, '— получили', JSON.stringify(got), 'ждали', JSON.stringify(want));
    }
  };
  // 5 декабря 2026, 08:00 в Аргаяше = 03:00 UTC
  const ms = Date.UTC(2026, 11, 5, 3, 0, 0);
  const wall = schoolNow(ms);
  eq('смещение школы', schoolOffsetMin(ms), 300);
  eq('часы школы', [wall.getHours(), wall.getMinutes(), wall.getDate(), wall.getDay()], [8, 0, 5, 6]);
  eq('туда-обратно', schoolWallToDate(wall).getTime(), ms);
  // Звонок 13:45 сегодня по часам школы → настоящий момент 08:45 UTC
  const bell = schoolWallToDate(new Date(wall.getFullYear(), wall.getMonth(), wall.getDate(), 13, 45));
  eq('звонок 13:45', bell.getTime(), Date.UTC(2026, 11, 5, 8, 45, 0));
  // Около полуночи: 23:30 UTC 4 декабря — в Аргаяше уже 04:30 5 декабря (суббота)
  const night = schoolNow(Date.UTC(2026, 11, 4, 23, 30, 0));
  eq('дата после полуночи', [night.getDate(), night.getHours(), night.getDay()], [5, 4, 6]);
  // Летнее время в Европе/США не сдвигает школу
  const summer = schoolNow(Date.UTC(2027, 6, 1, 3, 0, 0));
  eq('летом тоже 08:00', [summer.getHours(), summer.getMinutes()], [8, 0]);
  if (failed) process.exit(1);
  console.log(`✓ ${tz}: время школы верное`);
}

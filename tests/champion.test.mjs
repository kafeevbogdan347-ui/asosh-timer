// Общий зачёт «Абсолютный чемпион»: очки, равенство, пустые таблицы. Запуск: npm test
import { computeChampions, champPoints } from '../src/services/championScore.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};
const r = (uid, nick = uid) => ({ uid, nick, avatar: '🎒', cls: '6Б' });

ok('очки за места', champPoints(1) === 10 && champPoints(10) === 1 && champPoints(11) === 0 && champPoints(0) === 0);
ok('пусто', computeChampions([]).length === 0 && computeChampions([{ game: 'snake', rows: [] }]).length === 0);

// A первый в двух играх (20), B первый в одной и второй в двух (28): стабильный выигрывает
const boards = [
  { game: 'snake', rows: [r('A'), r('B')] },
  { game: 'flappy', rows: [r('A'), r('B')] },
  { game: 'runner', rows: [r('B'), r('C')] },
];
const res = computeChampions(boards);
ok('B впереди: 28 очков', res[0].uid === 'B' && res[0].points === 28 && res[0].golds === 1 && res[0].places === 3, JSON.stringify(res[0]));
ok('A: 20 очков, два первых места', res[1].uid === 'A' && res[1].points === 20 && res[1].golds === 2, JSON.stringify(res[1]));
ok('B выше C', res.findIndex((x) => x.uid === 'B') < res.findIndex((x) => x.uid === 'C'));

// Равные очки: у кого больше первых мест — выше
const tie = computeChampions([
  { game: 'a', rows: [r('X'), r('Y')] }, // X 10, Y 9
  { game: 'b', rows: [r('Y'), r('X')] }, // Y 10, X 9 → 19 : 19, по одному первому месту
  { game: 'c', rows: [r('Z')] },
]);
ok('равенство по первым местам и по нику', tie[0].points === 19 && tie[1].points === 19);
// 11-е место очков не даёт
const many = Array.from({ length: 12 }, (_, i) => r('u' + i));
const big = computeChampions([{ game: 'a', rows: many }]);
ok('только топ-10', big.length === 10 && !big.some((x) => x.uid === 'u10'));

if (failed) process.exit(1);
console.log('champion: ok');

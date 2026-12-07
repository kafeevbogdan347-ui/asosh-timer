// Логика игр: ИИ крестиков-ноликов и ежедневный вызов. Запуск: npm test
import { pickAiMove, tttWinner, setTttRandom } from '../src/utils/tttAi.ts';
import { dailyStreak, gameOfDay, DAILY_GAMES } from '../src/services/dailyChallenge.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};

// Сложный ИИ не проигрывает ни одной партии против любых ходов X
function play(board, turn) {
  const w = tttWinner(board);
  if (w) return w !== 'X';
  if (turn === 'O') {
    const m = pickAiMove(board, 'hard');
    board[m] = 'O';
    const r = play(board, 'X');
    board[m] = '';
    return r;
  }
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = 'X';
    const r = play(board, 'O');
    board[i] = '';
    if (!r) return false;
  }
  return true;
}
ok('hard не проигрывает', play(Array(9).fill(''), 'X'));

// normal выигрывает, если может, и блокирует
setTttRandom(() => 0.5);
ok('normal выигрывает', pickAiMove(['O', 'O', '', 'X', 'X', '', '', '', ''], 'normal') === 2);
ok('normal блокирует', pickAiMove(['X', 'X', '', '', 'O', '', '', '', ''], 'normal') === 2);
ok('нет ходов', pickAiMove(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'], 'easy') === -1);

// серия дней
ok('серия 3', dailyStreak(['2026-12-05', '2026-12-06', '2026-12-07'], '2026-12-07') === 3);
ok('серия от вчера', dailyStreak(['2026-12-05', '2026-12-06'], '2026-12-07') === 2);
ok('серия прервана', dailyStreak(['2026-12-04', '2026-12-06'], '2026-12-07') === 1);
ok('серия 0', dailyStreak([], '2026-12-07') === 0);
ok('через границу месяца', dailyStreak(['2026-11-30', '2026-12-01'], '2026-12-01') === 2);
ok('игра дня из списка', DAILY_GAMES.includes(gameOfDay('2026-12-07')));
ok('игра дня меняется', gameOfDay('2026-12-07') !== gameOfDay('2026-12-08'));

if (failed) process.exit(1);
console.log('games: ok');

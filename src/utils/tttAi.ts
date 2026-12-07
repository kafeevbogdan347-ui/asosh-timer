// ИИ для крестиков-ноликов: три уровня. Компьютер всегда играет за «O».
export type TttLevel = 'easy' | 'normal' | 'hard';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function tttWinner(b: string[]): string | null {
  for (const [a, c, d] of LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  return b.every((x) => x !== '') ? 'draw' : null;
}

function minimax(b: string[], turn: 'X' | 'O', depth: number): number {
  const w = tttWinner(b);
  if (w === 'O') return 10 - depth;
  if (w === 'X') return depth - 10;
  if (w === 'draw') return 0;
  let best = turn === 'O' ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = turn;
    const s = minimax(b, turn === 'O' ? 'X' : 'O', depth + 1);
    b[i] = '';
    best = turn === 'O' ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}

function bestMove(b: string[]): number {
  let bestScore = -Infinity;
  const moves: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = 'O';
    const s = minimax(b, 'X', 1);
    b[i] = '';
    if (s > bestScore) {
      bestScore = s;
      moves.length = 0;
    }
    if (s === bestScore) moves.push(i);
  }
  return moves[Math.floor(rand() * moves.length)];
}

let rand: () => number = Math.random;
export function setTttRandom(fn: () => number) {
  rand = fn;
}

// Ход компьютера: easy — в основном случайный, normal — выигрывает/блокирует, hard — не проигрывает
export function pickAiMove(b: string[], level: TttLevel): number {
  const free = b.map((v, i) => (v === '' ? i : -1)).filter((i) => i >= 0);
  if (!free.length) return -1;
  const random = () => free[Math.floor(rand() * free.length)];
  if (level === 'hard') return bestMove([...b]);
  if (level === 'easy') return rand() < 0.75 ? random() : bestMove([...b]);
  // normal: выиграть, заблокировать, центр, случайно
  for (const who of ['O', 'X']) {
    for (const i of free) {
      const c = [...b];
      c[i] = who;
      if (tttWinner(c) === who) return i;
    }
  }
  if (!b[4]) return 4;
  return random();
}

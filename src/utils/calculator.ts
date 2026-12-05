export interface CalcState {
  display: string;
  expression: string;
  history: string[];
}

export function evaluateSafe(expr: string): { success: boolean; result: string; error?: string } {
  try {
    let clean = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/,/g, '.')
      .replace(/\^/g, '**');

    // Implicit multiplication before π, √, (
    clean = clean
      .replace(/(\d|\))(?=π|√|\()/g, '$1*')
      .replace(/π(?=\d|\(|√)/g, 'π*')
      .replace(/π/g, `(${Math.PI})`)
      .replace(/(?<![0-9.a-zA-Z])e(?![0-9a-zA-Z+-])/g, `(${Math.E})`);

    // Replace square roots, including nested ones: √(√(9)) -> Math.sqrt(Math.sqrt(9))
    const replaceSqrt = (input: string): string => {
      let out = '';
      for (let i = 0; i < input.length; i++) {
        if (input[i] !== '√') {
          out += input[i];
          continue;
        }
        if (input[i + 1] === '(') {
          let depth = 0;
          let j = i + 1;
          for (; j < input.length; j++) {
            if (input[j] === '(') depth++;
            else if (input[j] === ')') {
              depth--;
              if (depth === 0) break;
            }
          }
          if (j < input.length) {
            out += `Math.sqrt(${replaceSqrt(input.slice(i + 2, j))})`;
            i = j;
            continue;
          }
        }
        const num = /^\d+(?:\.\d+)?/.exec(input.slice(i + 1));
        if (num) {
          out += `Math.sqrt(${num[0]})`;
          i += num[0].length;
          continue;
        }
        out += input[i];
      }
      return out;
    };
    clean = replaceSqrt(clean);

    // Replace percentages: e.g. 50% -> (50/100)
    clean = clean.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');

    // Validate safe characters only
    if (!/^[0-9+\-*/().\sMathsqrtPIE]+$/.test(clean)) {
      return { success: false, result: '0', error: 'Неверные символы' };
    }

    // Evaluate safely via Function without accessing window/DOM
    const fn = new Function(`"use strict"; return (${clean});`);
    const val = fn();

    if (typeof val !== 'number' || isNaN(val)) {
      return { success: false, result: '0', error: 'Ошибка' };
    }

    if (!isFinite(val)) {
      return { success: false, result: '∞', error: 'Деление на ноль' };
    }

    // Format output cleanly
    const formatted = parseFloat(val.toFixed(8)).toString();
    return { success: true, result: formatted };
  } catch {
    return { success: false, result: '0', error: 'Ошибка выражения' };
  }
}

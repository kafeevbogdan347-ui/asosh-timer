// Наборы тем и живые эффекты. Запуск: npm test
import { readFileSync } from 'node:fs';
import { PACKS, packCss, buildPackCss, PACK_FX } from '../src/data/themePacks.ts';
import { FX_PRESETS, THEME_FX, FX_LABEL } from '../src/data/themeFx.ts';

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const typesSrc = read('../src/types.ts');
const themesSrc = read('../src/data/themes.ts');
const cssSrc = read('../src/themes.css');
const indexCss = read('../src/index.css');

// рукописные темы из themes.ts
const handIds = [...themesSrc.matchAll(/^    id: '([a-z0-9_]+)',/gm)].map((m) => m[1]);
ok('рукописных тем много', handIds.length >= 40, handIds.length);
for (const id of handIds) ok('стили рукописной темы ' + id, (cssSrc + indexCss).includes(`body.theme-${id} {`));

// наборы
const ids = PACKS.map((t) => t.id);
ok('наборов не меньше 40', PACKS.length >= 40, PACKS.length);
ok('id наборов без повторов', new Set(ids).size === ids.length);
ok('всего тем больше 80', handIds.length + PACKS.length > 80, handIds.length + PACKS.length);
for (const t of PACKS) {
  ok('id набора не совпадает с рукописной темой: ' + t.id, !handIds.includes(t.id));
  ok('тип ThemeType знает ' + t.id, typesSrc.includes(`| '${t.id}'`));
  ok('акцент #rrggbb у ' + t.id, /^#[0-9a-f]{6}$/i.test(t.accent));
  ok('название и описание у ' + t.id, t.name.length > 2 && t.desc.length > 10);
  if (t.fx) ok('эффект существует у ' + t.id, Boolean(FX_PRESETS[t.fx]), t.fx);
  const css = packCss(t);
  ok('CSS темы ' + t.id, css.includes(`body.theme-${t.id} {`) && !css.includes('&') && !css.includes('undefined'));
  ok('скобки CSS сходятся у ' + t.id, (css.match(/\{/g) || []).length === (css.match(/\}/g) || []).length);
}
ok('у большинства наборов есть эффект', Object.keys(PACK_FX).length >= PACKS.length * 0.7);
ok('общий CSS собирается', buildPackCss().length > 10000);

// эффекты
for (const [name, p] of Object.entries(FX_PRESETS)) {
  ok('подпись эффекта ' + name, Boolean(FX_LABEL[name]));
  ok('цвета эффекта ' + name, p.colors.length > 0);
  ok('размер эффекта ' + name, p.size[0] > 0 && p.size[1] >= p.size[0]);
  ok('время эффекта ' + name, p.dur[0] > 0 && p.dur[1] >= p.dur[0]);
  ok('множитель эффекта ' + name, p.mul > 0 && p.mul <= 3);
  if (p.style === 'char') ok('символы эффекта ' + name, Array.isArray(p.chars) && p.chars.length > 0);
  ok('стиль частиц в CSS: ' + p.style, cssSrc.includes(`.fx-s-${p.style} `));
  ok('движение в CSS: ' + p.motion, cssSrc.includes(`.fx-m-${p.motion} `));
  if (p.scene && p.scene !== 'branch' && p.scene !== 'sweepSoft') ok('сцена в CSS: ' + p.scene, cssSrc.includes(`.fx-sc-${p.scene} {`));
}
for (const [id, preset] of Object.entries(THEME_FX)) {
  ok('пресет темы ' + id, Boolean(FX_PRESETS[preset]), preset);
  ok('тема с эффектом существует: ' + id, handIds.includes(id));
}

if (failed) {
  console.log(`themes: провалено ${failed}`);
  process.exit(1);
}
console.log(`themes: всё в порядке (${handIds.length} рукописных + ${PACKS.length} из наборов, эффектов ${Object.keys(FX_PRESETS).length})`);

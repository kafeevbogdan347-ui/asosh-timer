// Чаты и долгая память Асошика. Запуск: npm test
const mem = new Map();
let quota = Infinity;
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => {
    if (String(v).length > quota) throw new Error('QuotaExceededError');
    mem.set(k, String(v));
  },
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
};
const S = await import('../src/services/assistantStore.ts');

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) {
    failed++;
    console.log('❌', name, extra);
  }
};
const msg = (role, text, at) => ({ role, text, at });

// --- Перенос старой истории в первый чат ---
mem.set('asosh_assistant_history', JSON.stringify([msg('user', 'Как решать квадратные уравнения?', 1000), msg('model', 'Через дискриминант', 2000)]));
mem.set('asosh_assistant_summary', 'старая сводка');
ok('миграция: срабатывает и через активный чат', S.getActiveChatId() !== null);
let chats = S.loadChats();
ok('миграция: один чат', chats.length === 1, JSON.stringify(chats));
ok('миграция: название из вопроса', chats[0].title === 'Как решать квадратные уравнения?', chats[0].title);
ok('миграция: сводка перенесена', chats[0].summary === 'старая сводка');
ok('миграция: старые ключи удалены', !mem.has('asosh_assistant_history') && !mem.has('asosh_assistant_summary'));
ok('миграция: чат активный', S.getActiveChatId() === chats[0].id);
ok('миграция: повторно не дублирует', S.loadChats().length === 1);
const firstId = chats[0].id;

// --- Новый чат создаётся при первом сохранении ---
S.setActiveChatId(null);
ok('новый чат: активного нет', S.getActiveChatId() === null);
const id2 = S.saveChatMessages(null, [msg('user', 'Нарисуй '.repeat(10), Date.now())]);
chats = S.loadChats();
ok('новый чат: два чата', chats.length === 2);
ok('новый чат: свежий сверху', chats[0].id === id2);
ok('новый чат: длинное название обрезано', chats[0].title.length <= 42 && chats[0].title.endsWith('…'), chats[0].title);
ok('новый чат: стал активным', S.getActiveChatId() === id2);

// --- Возврат в старый чат и продолжение ---
const old = S.getChat(firstId);
S.saveChatMessages(firstId, [...old.messages, msg('user', 'А если D<0?', Date.now() + 5)]);
chats = S.loadChats();
ok('старый чат: поднялся наверх', chats[0].id === firstId);
ok('старый чат: сообщение добавлено', chats[0].messages.length === 3);
ok('старый чат: название не поменялось', chats[0].title === 'Как решать квадратные уравнения?');

// --- Переименование ---
S.renameChat(firstId, '  Алгебра  ');
S.saveChatMessages(firstId, S.getChat(firstId).messages);
ok('переименование держится', S.getChat(firstId).title === 'Алгебра' && S.getChat(firstId).titleCustom === true);
S.renameChat(firstId, '');
ok('пустое название — снова из вопроса', S.getChat(firstId).title === 'Как решать квадратные уравнения?');

// --- Сводка длинного чата ---
const long = Array.from({ length: 40 }, (_, i) => msg(i % 2 ? 'model' : 'user', `вопрос ${i}`, 10_000 + i));
const id3 = S.saveChatMessages(null, long);
const c3 = S.getChat(id3);
ok('сводка: старые темы попали', c3.summary.includes('Предыдущие темы') && c3.summary.includes('вопрос 20') && !c3.summary.includes('вопрос 38'), c3.summary);
S.saveChatMessages(id3, [...long, msg('user', 'ещё', 20_000)]);
const s2 = S.getChat(id3).summary;
ok('сводка: темы не дублируются', s2.split('вопрос 0;').length <= 2, s2);
ok('лимит сообщений', S.saveChatMessages(id3, Array.from({ length: 90 }, (_, i) => msg('user', 'x' + i, 30_000 + i))) && S.getChat(id3).messages.length === S.MAX_MESSAGES);

// --- Удаление ---
S.deleteChat(id3);
ok('удаление: чат пропал', !S.getChat(id3));
S.setActiveChatId(id2);
S.deleteChat(id2);
ok('удаление активного: активного нет', S.getActiveChatId() === null);

// --- Нехватка места: картинки старых чатов выкидываются, текущий цел ---
mem.clear();
const big = 'data:image/png;base64,' + 'A'.repeat(4000);
const withImg = (t) => [msg('user', t, 1), { role: 'model', text: 'вот', at: 2, widgets: [{ id: 'i', kind: 'image', title: '', caption: '', imageUrl: big, aspectRatio: '1:1', style: '', prompt: '' }] }];
const a = S.saveChatMessages(null, withImg('кот'));
const b = S.saveChatMessages(null, withImg('пёс'));
quota = 6000;
const c = S.saveChatMessages(null, withImg('ёж'));
const all = S.loadChats();
ok('квота: новый чат сохранён с картинкой', S.getChat(c)?.messages[1].widgets[0].imageUrl === big);
ok('квота: старые чаты без картинок, но на месте', all.length >= 2 && all.filter((x) => x.id !== c).every((x) => x.messages[1].widgets[0].imageUrl === ''), JSON.stringify(all.map((x) => x.id)));
quota = Infinity;
void a, b;

// --- Долгая память ---
mem.clear();
ok('память: пусто', S.loadMemory().length === 0 && S.memoryPromptBlock().includes('пока ничего'));
let r = S.rememberFact('Зовут Миша');
ok('память: запомнил', r.ok && S.loadMemory().length === 1);
r = S.rememberFact('зовут миша!');
ok('память: дубликат не плодится', r.ok && r.updated && S.loadMemory().length === 1);
S.rememberFact('Трудно даётся геометрия');
S.rememberFact('Готовится к ОГЭ по химии');
ok('память: в промпте', S.memoryPromptBlock().includes('- Зовут Миша') && S.memoryPromptBlock().includes('геометрия'));
for (const bad of ['Телефон +7 912 345-67-89', 'Живёт на улице Ленина', 'почта misha@mail.ru', 'пароль qwerty123', 'кв. 5']) {
  ok('память: личное не хранится — ' + bad, !S.rememberFact(bad).ok);
}
ok('память: лимит длины', S.rememberFact('а'.repeat(500)).ok && S.loadMemory().at(-1).text.length === S.MAX_FACT_LEN);
const gone = S.forgetFacts('геометрию');
ok('забыть по слову (другая форма)', gone.length === 1 && gone[0].text.includes('геометрия'), JSON.stringify(gone));
ok('забыть: чужое не задели', S.loadMemory().some((f) => f.text === 'Зовут Миша'));
ok('забыть несуществующее', S.forgetFacts('плавание').length === 0);
for (let i = 0; i < 70; i++) S.rememberFact(`Факт номер ${i} про увлечение ${i}`);
ok('память: не больше 50', S.loadMemory().length === S.MAX_FACTS);
S.setMemoryEnabled(false);
ok('память выключена: не запоминает', !S.rememberFact('Любит футбол').ok);
ok('память выключена: в промпте нет фактов', !S.memoryPromptBlock().includes('Факт номер'));
S.setMemoryEnabled(true);
S.clearMemory();
ok('память: очистка', S.loadMemory().length === 0);

if (failed) {
  console.log(`assistantStore: провалено ${failed}`);
  process.exit(1);
}
console.log('assistantStore: всё в порядке');

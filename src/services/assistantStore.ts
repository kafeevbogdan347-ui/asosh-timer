// Хранилище Асошика: несколько чатов (можно вернуться в старый) и долгая память о пользователе.
// Всё лежит только на устройстве, в localStorage.
import type { AssistantMessage } from './assistant';

export interface AssistantChat {
  id: string;
  title: string;
  /** Название задал сам пользователь — не перезаписывать первым вопросом */
  titleCustom?: boolean;
  created: number;
  updated: number;
  messages: AssistantMessage[];
  summary: string;
  /** Время последней реплики, уже сжатой в summary */
  summarizedUntil?: number;
}

export interface MemoryFact {
  id: string;
  text: string;
  at: number;
}

export const CHATS_KEY = 'asosh_assistant_chats';
export const ACTIVE_CHAT_KEY = 'asosh_assistant_active_chat';
export const MEMORY_KEY = 'asosh_assistant_memory';
export const MEMORY_OFF_KEY = 'asosh_assistant_memory_off';
// Старое хранилище одного диалога (до v17.13) — переносится в первый чат
export const LEGACY_HISTORY_KEY = 'asosh_assistant_history';
export const LEGACY_SUMMARY_KEY = 'asosh_assistant_summary';

export const MAX_CHATS = 30;
export const MAX_MESSAGES = 60;
export const MAX_FACTS = 50;
export const MAX_FACT_LEN = 160;
/** Сколько последних реплик уходит модели целиком; всё старше сжимается в summary */
export const HISTORY_FOR_MODEL = 18;

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// ---------- Чаты ----------

export function chatTitleFrom(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Новый чат';
  return clean.length > 42 ? `${clean.slice(0, 40).trimEnd()}…` : clean;
}

function firstUserText(messages: AssistantMessage[]): string {
  return messages.find((m) => m.role === 'user')?.text || '';
}

function migrateLegacy(): AssistantChat[] {
  const legacy = readJson<unknown>(LEGACY_HISTORY_KEY, []);
  const messages = Array.isArray(legacy) ? (legacy as AssistantMessage[]).filter((m) => m && typeof m.text === 'string') : [];
  let summary = '';
  try {
    summary = localStorage.getItem(LEGACY_SUMMARY_KEY) || '';
  } catch {
    // ignore
  }
  const chats: AssistantChat[] = [];
  if (messages.length) {
    const created = messages[0].at || Date.now();
    chats.push({
      id: uid('c'),
      title: chatTitleFrom(firstUserText(messages)),
      created,
      updated: messages[messages.length - 1].at || created,
      messages,
      summary,
    });
  }
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
    if (chats.length) localStorage.setItem(ACTIVE_CHAT_KEY, chats[0].id);
    localStorage.removeItem(LEGACY_HISTORY_KEY);
    localStorage.removeItem(LEGACY_SUMMARY_KEY);
  } catch {
    // ignore
  }
  return chats;
}

const isChat = (c: unknown): c is AssistantChat =>
  !!c && typeof c === 'object' && typeof (c as AssistantChat).id === 'string' && Array.isArray((c as AssistantChat).messages);

/** Все чаты, свежие сверху */
export function loadChats(): AssistantChat[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(CHATS_KEY);
  } catch {
    return [];
  }
  let list: AssistantChat[];
  if (raw === null) {
    list = migrateLegacy();
  } else {
    try {
      const parsed = JSON.parse(raw);
      list = Array.isArray(parsed) ? parsed.filter(isChat) : [];
    } catch {
      list = [];
    }
  }
  return list
    .map((c) => ({ ...c, title: c.title || 'Новый чат', summary: c.summary || '', created: c.created || 0, updated: c.updated || c.created || 0 }))
    .sort((a, b) => b.updated - a.updated);
}

export function getChat(id: string | null): AssistantChat | null {
  if (!id) return null;
  return loadChats().find((c) => c.id === id) || null;
}

export function getActiveChatId(): string | null {
  try {
    const chats = loadChats(); // заодно переносит историю старого формата
    const id = localStorage.getItem(ACTIVE_CHAT_KEY);
    if (id && chats.some((c) => c.id === id)) return id;
  } catch {
    // ignore
  }
  return null;
}

/** null — «новый чат»: он появится в списке с первым сообщением */
export function setActiveChatId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_CHAT_KEY, id);
    else localStorage.removeItem(ACTIVE_CHAT_KEY);
  } catch {
    // ignore
  }
}

export function buildCondensedSummary(older: AssistantMessage[], existing: string): string {
  const topics = older
    .filter((m) => m.role === 'user')
    .map((m) => m.text.replace(/\s+/g, ' ').trim().slice(0, 70))
    .filter(Boolean);
  const actions = older
    .flatMap((m) => m.actions || [])
    .map((a) => a.trim().slice(0, 60))
    .filter(Boolean);
  const parts = [
    existing,
    topics.length ? `Предыдущие темы: ${topics.slice(-6).join('; ')}` : '',
    actions.length ? `Выполненные действия: ${actions.slice(-5).join('; ')}` : '',
  ].filter(Boolean);
  return parts.join(' | ').slice(-600);
}

// Фото пользователя храним только у последних реплик, чтобы не забить память браузера
const slimMessages = (list: AssistantMessage[], keepImages: number) =>
  list.map((m, i) => (m.image && i < list.length - keepImages ? { ...m, image: undefined } : m));

// Картинки, нарисованные ИИ, тяжёлые: при нехватке места убираем их из старых чатов
const dropDrawnImages = (c: AssistantChat): AssistantChat => ({
  ...c,
  messages: c.messages.map((m) =>
    m.widgets?.some((w) => w.kind === 'image' && w.imageUrl)
      ? { ...m, image: undefined, widgets: m.widgets.map((w) => (w.kind === 'image' ? { ...w, imageUrl: '' } : w)) }
      : m.image
      ? { ...m, image: undefined }
      : m
  ),
});

function writeChats(list: AssistantChat[], keepId: string | null): boolean {
  let attempt = list.slice(0, MAX_CHATS);
  for (let round = 0; round < 3 + MAX_CHATS; round++) {
    try {
      localStorage.setItem(CHATS_KEY, JSON.stringify(attempt));
      return true;
    } catch {
      if (round === 0) {
        attempt = attempt.map((c) => (c.id === keepId ? c : dropDrawnImages(c)));
      } else if (round === 1) {
        attempt = attempt.map(dropDrawnImages);
      } else {
        // Убираем самый старый чат, кроме текущего
        const idx = [...attempt].reverse().findIndex((c) => c.id !== keepId);
        if (idx < 0) return false;
        attempt = attempt.filter((_, i) => i !== attempt.length - 1 - idx);
      }
    }
  }
  return false;
}

/**
 * Сохранить сообщения чата. id = null создаёт новый чат.
 * Возвращает id чата (новый или тот же).
 */
export function saveChatMessages(id: string | null, messages: AssistantMessage[]): string {
  const all = loadChats();
  const now = Date.now();
  const existing = id ? all.find((c) => c.id === id) : undefined;
  const kept = messages.slice(-MAX_MESSAGES);

  let summary = existing?.summary || '';
  if (kept.length > HISTORY_FOR_MODEL) {
    // Сжимаем только реплики, ушедшие за окно модели и ещё не попавшие в сводку
    const older = kept.slice(0, kept.length - HISTORY_FOR_MODEL);
    const lastSummarizedAt = existing?.summarizedUntil || 0;
    const fresh = older.filter((m) => (m.at || 0) > lastSummarizedAt);
    if (fresh.length) summary = buildCondensedSummary(fresh, summary);
  }
  const summarizedUntil =
    kept.length > HISTORY_FOR_MODEL ? kept[kept.length - HISTORY_FOR_MODEL - 1].at || 0 : existing?.summarizedUntil || 0;

  const chat: AssistantChat = {
    id: existing?.id || id || uid('c'),
    title: existing?.titleCustom ? existing.title : chatTitleFrom(firstUserText(kept)),
    ...(existing?.titleCustom ? { titleCustom: true } : {}),
    created: existing?.created || kept[0]?.at || now,
    updated: now,
    messages: slimMessages(kept, 6),
    summary,
    summarizedUntil,
  };
  const rest = all.filter((c) => c.id !== chat.id);
  writeChats([chat, ...rest], chat.id);
  setActiveChatId(chat.id);
  return chat.id;
}

export function renameChat(id: string, title: string): void {
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, 60);
  const all = loadChats();
  writeChats(
    all.map((c) => (c.id === id ? (clean ? { ...c, title: clean, titleCustom: true } : { ...c, title: chatTitleFrom(firstUserText(c.messages)), titleCustom: undefined }) : c)),
    id
  );
}

export function deleteChat(id: string): void {
  writeChats(
    loadChats().filter((c) => c.id !== id),
    null
  );
  try {
    if (localStorage.getItem(ACTIVE_CHAT_KEY) === id) localStorage.removeItem(ACTIVE_CHAT_KEY);
  } catch {
    // ignore
  }
}

export function clearAllChats(): void {
  try {
    localStorage.setItem(CHATS_KEY, '[]');
    localStorage.removeItem(ACTIVE_CHAT_KEY);
  } catch {
    // ignore
  }
}

// ---------- Долгая память ----------

export function memoryEnabled(): boolean {
  try {
    return localStorage.getItem(MEMORY_OFF_KEY) !== '1';
  } catch {
    return true;
  }
}

export function setMemoryEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(MEMORY_OFF_KEY);
    else localStorage.setItem(MEMORY_OFF_KEY, '1');
  } catch {
    // ignore
  }
}

export function loadMemory(): MemoryFact[] {
  const list = readJson<unknown>(MEMORY_KEY, []);
  return Array.isArray(list)
    ? (list as MemoryFact[]).filter((f) => f && typeof f.text === 'string' && typeof f.id === 'string')
    : [];
}

function writeMemory(list: MemoryFact[]): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(list.slice(-MAX_FACTS)));
  } catch {
    // ignore
  }
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();

// Личные данные, которые запоминать нельзя: телефон, адрес, почта, пароли
const PHONE_RE = /(?:\+?\d[\s\-()]*){7,}/;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const ADDRESS_RE = /(адрес|улиц|ул\.|просп|переул|кварт|кв\.|подъезд|дом\s*\d|д\.\s*\d|пароль|парол|пин-?код|паспорт|снилс)/i;

export function isSensitiveFact(text: string): boolean {
  return PHONE_RE.test(text) || EMAIL_RE.test(text) || ADDRESS_RE.test(text);
}

export interface RememberResult {
  ok: boolean;
  fact?: MemoryFact;
  updated?: boolean;
  reason?: string;
}

export function rememberFact(text: string): RememberResult {
  if (!memoryEnabled()) return { ok: false, reason: 'Память выключена в настройках Асошика' };
  const clean = text.replace(/\s+/g, ' ').trim().replace(/^[-–•]\s*/, '').slice(0, MAX_FACT_LEN);
  if (clean.length < 3) return { ok: false, reason: 'Нечего запоминать' };
  if (isSensitiveFact(clean)) return { ok: false, reason: 'Такие личные данные (адрес, телефон, почту, пароли) я не запоминаю' };
  const list = loadMemory();
  const n = norm(clean);
  const same = list.find((f) => {
    const m = norm(f.text);
    return m === n || (m.length > 8 && n.includes(m));
  });
  if (same) {
    // Новый факт уточняет старый — заменяем текст и поднимаем наверх
    const fact = { ...same, text: norm(same.text) === n ? same.text : clean, at: Date.now() };
    writeMemory([...list.filter((f) => f.id !== same.id), fact]);
    return { ok: true, fact, updated: true };
  }
  const fact: MemoryFact = { id: uid('m'), text: clean, at: Date.now() };
  writeMemory([...list, fact]);
  return { ok: true, fact, updated: false };
}

export function removeFact(id: string): void {
  writeMemory(loadMemory().filter((f) => f.id !== id));
}

export function updateFact(id: string, text: string): boolean {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_FACT_LEN);
  if (!clean) {
    removeFact(id);
    return true;
  }
  if (isSensitiveFact(clean)) return false;
  writeMemory(loadMemory().map((f) => (f.id === id ? { ...f, text: clean, at: Date.now() } : f)));
  return true;
}

/** Забыть факты, в которых встречается запрос. Возвращает забытые */
export function forgetFacts(query: string): MemoryFact[] {
  const q = norm(query);
  if (!q) return [];
  const list = loadMemory();
  const words = q.split(' ').filter((w) => w.length > 2);
  const hit = (f: MemoryFact) => {
    const t = norm(f.text);
    if (t.includes(q)) return true;
    // Все значимые слова запроса (по основе из 5 букв) есть в факте
    return words.length > 0 && words.every((w) => t.includes(w.slice(0, 5)));
  };
  const gone = list.filter(hit);
  if (gone.length) writeMemory(list.filter((f) => !hit(f)));
  return gone;
}

export function clearMemory(): void {
  try {
    localStorage.removeItem(MEMORY_KEY);
  } catch {
    // ignore
  }
}

/** Блок для системной инструкции модели */
export function memoryPromptBlock(): string {
  if (!memoryEnabled()) return 'Долгая память выключена пользователем: инструменты remember и forget не вызывай.';
  const facts = loadMemory();
  if (!facts.length) return 'Что ты знаешь о пользователе: пока ничего.';
  return `Что ты знаешь о пользователе (из прошлых чатов, используй естественно, не перечисляй без повода):\n${facts
    .map((f) => `- ${f.text}`)
    .join('\n')}`;
}

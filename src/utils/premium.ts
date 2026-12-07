// Премиум АСОШ: запись asosh_premium/<uid> = время окончания в мс (UTC).
// Пишет только админ (сайт /premium/), читают все вошедшие.

/** Вечный премиум: 1 января 2100, UTC. */
export const PREMIUM_FOREVER = 4102444800000;
export const PREMIUM_DAY_MS = 86_400_000;
export const PREMIUM_WEEK_MS = 7 * PREMIUM_DAY_MS;

// Текст про оплату: куда переводить по СБП (дал Богдан).
export const PREMIUM_PAYMENT_PHONE = '+7 900 060 47 63';
export const PREMIUM_PAYMENT_TEXT = `Переведи 10 ₽ по СБП на номер ${PREMIUM_PAYMENT_PHONE} (Т-Банк). В комментарии к переводу вставь свой ID — кнопка «Скопировать мой ID» ниже.`;

// Темы только для премиума. Без премиума выбранная VIP-тема показывается как «Тёмная».
export const VIP_THEME_IDS: string[] = [
  'midnight_gold', 'sunset_city', 'blossom', 'mocha', 'kraft', 'fresh_mint',
  'holo', 'sapphire', 'neon_rain', 'marble',
  // v17.18
  'dragon', 'emerald', 'obsidian', 'amethyst', 'supernova', 'ruby', 'rose_gold', 'pearl',
];

export const isVipTheme = (id: string): boolean => VIP_THEME_IDS.includes(id);

/** Примерка VIP-темы без премиума: сколько длится. */
export const THEME_TRY_MS = 60_000;

/**
 * Какая тема на самом деле включится. Без премиума VIP-тема становится «Тёмной»,
 * кроме той, что сейчас примеряется (trial).
 */
export function resolveTheme<T extends string>(theme: T, premium: boolean, trial?: string | null): T | 'dark' {
  if (premium || !isVipTheme(theme)) return theme;
  return trial && trial === theme ? theme : 'dark';
}

// Свой цвет акцента (только премиум): готовые цвета для выбора
export const PREMIUM_ACCENTS: { hex: string; name: string }[] = [
  { hex: '#d4af37', name: 'Золото' },
  { hex: '#f43f5e', name: 'Рубин' },
  { hex: '#f97316', name: 'Апельсин' },
  { hex: '#facc15', name: 'Лимон' },
  { hex: '#22c55e', name: 'Изумруд' },
  { hex: '#2dd4bf', name: 'Бирюза' },
  { hex: '#38bdf8', name: 'Небо' },
  { hex: '#6366f1', name: 'Индиго' },
  { hex: '#a855f7', name: 'Аметист' },
  { hex: '#ec4899', name: 'Фуксия' },
  { hex: '#e5e7eb', name: 'Платина' },
  { hex: '#a16207', name: 'Бронза' },
];

/** «#abc» или «#aabbcc» → [r, g, b]; что-то другое → null. */
export function hexToRgb(hex: string | null | undefined): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Цвет текста поверх акцента: тёмный на светлом, белый на тёмном (по яркости WCAG). */
export function accentInk(hex: string): '#0b1020' | '#ffffff' {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#ffffff';
  const lin = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return L > 0.35 ? '#0b1020' : '#ffffff';
}

/** Премиум действует, пока срок окончания строго больше текущего момента. */
export function isPremiumActive(until: number | null | undefined, now: number = Date.now()): boolean {
  return typeof until === 'number' && Number.isFinite(until) && until > now;
}

/** Продление: max(сейчас, текущий срок) + дни. Остаток не теряется, потолок — PREMIUM_FOREVER. */
export function extendPremium(current: number | null | undefined, now: number, days: number): number {
  const base = typeof current === 'number' && Number.isFinite(current) && current > now ? current : now;
  return Math.min(base + days * PREMIUM_DAY_MS, PREMIUM_FOREVER);
}

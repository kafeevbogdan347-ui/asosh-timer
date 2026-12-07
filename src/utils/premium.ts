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
export const VIP_THEME_IDS: string[] = ['midnight_gold', 'sunset_city', 'blossom', 'mocha', 'kraft', 'fresh_mint'];

export const isVipTheme = (id: string): boolean => VIP_THEME_IDS.includes(id);

export function resolveTheme<T extends string>(theme: T, premium: boolean): T | 'dark' {
  return !premium && isVipTheme(theme) ? 'dark' : theme;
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

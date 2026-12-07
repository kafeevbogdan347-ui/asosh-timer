// Премиум: asosh_premium/<uid> = время окончания в мс. Выдаёт админ на сайте /premium/,
// писать в базу может только он (правила), поэтому значок и золотой ник подделать нельзя.

import { ref, onValue } from 'firebase/database';
import { getAuth } from 'firebase/auth';
import { initFirebase, ensureSignedIn } from './firebaseChat';
import { isPremiumActive } from '../utils/premium';

let until = new Map<string, number>();
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
let expiryTimer: ReturnType<typeof setTimeout> | null = null;

const notify = () => listeners.forEach((fn) => fn());

// Когда чей-то премиум истекает, перерисовать экран (значок и VIP-тема пропадают сами)
function scheduleExpiry() {
  if (expiryTimer) clearTimeout(expiryTimer);
  const now = Date.now();
  let next = Infinity;
  for (const t of until.values()) if (t > now && t < next) next = t;
  if (next === Infinity) return;
  expiryTimer = setTimeout(() => {
    notify();
    scheduleExpiry();
  }, Math.min(next - now + 500, 2 ** 31 - 1));
}

export function loadPremium(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const { db } = initFirebase();
    if (!db || !(await ensureSignedIn())) {
      loading = null;
      window.addEventListener('online', () => loadPremium(), { once: true });
      return;
    }
    // Подписка на весь узел: записей единицы и десятки
    onValue(
      ref(db, 'asosh_premium'),
      (snap) => {
        const v = snap.val() as Record<string, unknown> | null;
        until = new Map(
          Object.entries(v || {}).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]))
        );
        scheduleExpiry();
        notify();
      },
      () => {
        // старые правила без asosh_premium — премиума ни у кого нет
      }
    );
  })();
  return loading;
}

export const premiumUntilOf = (uid?: string | null): number | null => (uid && until.has(uid) ? until.get(uid)! : null);

export const isPremiumUid = (uid?: string | null): boolean => isPremiumActive(premiumUntilOf(uid));

export function myUid(): string | null {
  const { app } = initFirebase();
  return app ? getAuth(app).currentUser?.uid || null : null;
}

export const isMePremium = (): boolean => isPremiumUid(myUid());

export function onPremiumLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

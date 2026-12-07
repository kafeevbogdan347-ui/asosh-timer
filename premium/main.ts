// Сайт выдачи премиума: админ входит своим аккаунтом приложения и пишет asosh_premium/<uid>.
// Защита — правила базы: записать туда может только uid из asosh_admins.
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, remove, connectDatabaseEmulator } from 'firebase/database';
import { DEFAULT_FIREBASE_CONFIG } from '../src/services/firebaseChat';
import { PREMIUM_FOREVER, extendPremium, isPremiumActive } from '../src/utils/premium';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const show = (id: string, on: boolean) => ($(id).hidden = !on);
const say = (id: string, text: string, kind: '' | 'ok' | 'warn' | 'err' = '') => {
  const el = $(id);
  el.hidden = !text;
  el.textContent = text;
  el.className = `msg ${kind}`;
};

// Как loginToEmail в src/services/accounts.ts
const loginToEmail = (login: string) => `${login.trim().toLowerCase()}@asosh-timer.app`;
const validUid = (s: string) => /^[A-Za-z0-9_-]{6,128}$/.test(s);
const fmt = (ms: number) =>
  new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

if (!DEFAULT_FIREBASE_CONFIG.apiKey || !DEFAULT_FIREBASE_CONFIG.databaseURL) {
  say('loginMsg', 'Сайт собран без настроек Firebase (VITE_FIREBASE_*).', 'err');
}
const app = initializeApp(DEFAULT_FIREBASE_CONFIG, 'premium-admin');
const auth = getAuth(app);
const db = getDatabase(app);
// Для тестов, как в src/services/firebaseChat.ts: VITE_FIREBASE_EMULATOR=1 — локальные эмуляторы
if (import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

let checked: { uid: string; until: number | null; known: boolean } | null = null;
let confirmUnknown = false;

const setButtons = (on: boolean) => {
  for (const id of ['weekBtn', 'foreverBtn', 'removeBtn']) ($(id) as HTMLButtonElement).disabled = !on;
};

$('loginBtn').onclick = async () => {
  const login = ($('loginName') as HTMLInputElement).value;
  const pass = ($('loginPass') as HTMLInputElement).value;
  if (!login.trim() || !pass) return say('loginMsg', 'Введи логин и пароль', 'warn');
  say('loginMsg', 'Входим…');
  try {
    await signInWithEmailAndPassword(auth, loginToEmail(login), pass);
    say('loginMsg', '');
    ($('loginPass') as HTMLInputElement).value = '';
  } catch (e) {
    const c = String((e as { code?: string })?.code || e);
    say('loginMsg', /invalid-credential|wrong-password|user-not-found/.test(c) ? 'Неверный логин или пароль' : /too-many/.test(c) ? 'Слишком много попыток, подожди' : 'Не получилось войти: ' + c, 'err');
  }
};
$('logoutBtn').onclick = () => signOut(auth);

onAuthStateChanged(auth, async (user) => {
  show('login', !user);
  show('me', Boolean(user));
  show('grant', false);
  show('notAdmin', false);
  if (!user) return;
  $('meUid').textContent = user.uid;
  let admin = false;
  try {
    admin = (await get(ref(db, `asosh_admins/${user.uid}`))).val() === true;
  } catch {
    admin = false;
  }
  show('notAdmin', !admin);
  show('grant', admin);
});

$('uid').oninput = () => {
  checked = null;
  confirmUnknown = false;
  setButtons(false);
  say('info', '');
  say('grantMsg', '');
};

async function check(uid: string) {
  const [prem, pub, usr] = await Promise.all([
    get(ref(db, `asosh_premium/${uid}`)).then((s) => s.val()).catch(() => null),
    get(ref(db, `asosh_pubprof/${uid}`)).then((s) => s.val()).catch(() => null),
    get(ref(db, `asosh_users/${uid}`)).then((s) => s.val()).catch(() => null),
  ]);
  const until = typeof prem === 'number' ? prem : null;
  const p = (pub || usr || null) as { name?: string; nick?: string; login?: string; cls?: string } | null;
  checked = { uid, until, known: Boolean(p) };
  const who = p ? `${p.name || '—'}${p.nick || p.login ? ` (@${p.nick || p.login})` : ''}${p.cls ? `, ${p.cls}` : ''}` : 'профиль не найден';
  const status = isPremiumActive(until) ? `премиум ${until! >= PREMIUM_FOREVER ? 'навсегда' : 'до ' + fmt(until!)}` : until ? `премиум истёк ${fmt(until)}` : 'премиума нет';
  say('info', `Кто: ${who}\nСейчас: ${status}`, p ? 'ok' : 'warn');
  $('info').style.whiteSpace = 'pre-line';
  setButtons(true);
}

$('checkBtn').onclick = async () => {
  const uid = ($('uid') as HTMLInputElement).value.trim();
  if (!validUid(uid)) return say('info', 'Это не похоже на ID: только латинские буквы, цифры, _ и -', 'err');
  say('info', 'Проверяем…');
  await check(uid);
};

async function write(kind: 'week' | 'forever' | 'remove') {
  if (!checked) return;
  if (!checked.known && kind !== 'remove' && !confirmUnknown) {
    confirmUnknown = true;
    return say('grantMsg', 'Такого ID нет среди профилей. Выдать всё равно? Нажми кнопку ещё раз.', 'warn');
  }
  const path = ref(db, `asosh_premium/${checked.uid}`);
  setButtons(false);
  try {
    if (kind === 'remove') await remove(path);
    else await set(path, kind === 'forever' ? PREMIUM_FOREVER : extendPremium(checked.until, Date.now(), 7));
    const uid = checked.uid;
    await check(uid);
    confirmUnknown = false;
    say('grantMsg', kind === 'remove' ? 'Премиум снят' : `Готово: премиум ${checked?.until && checked.until >= PREMIUM_FOREVER ? 'навсегда' : 'до ' + fmt(checked?.until || 0)}`, 'ok');
  } catch (e) {
    setButtons(true);
    const c = String((e as { code?: string; message?: string })?.message || e);
    say('grantMsg', /permission/i.test(c) ? 'База не дала записать: проверь, что правила с asosh_premium опубликованы и ты в asosh_admins' : 'Ошибка: ' + c, 'err');
  }
}
$('weekBtn').onclick = () => write('week');
$('foreverBtn').onclick = () => write('forever');
$('removeBtn').onclick = () => write('remove');

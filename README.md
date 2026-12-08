# АСОШ №2 — Умный дневник

Электронный помощник для учеников МОУ АСОШ №2 (с. Аргаяш): расписание уроков и звонков, таймер до конца урока, домашние задания, чат класса, помодоро-таймер, мини-игры и другое.

Стек: React 19, Vite, Tailwind CSS, Firebase Realtime Database (чат). Сервер не нужен: приложение целиком работает в браузере и публикуется на GitHub Pages.

Приложение: https://kafeevbogdan347-ui.github.io/asosh-timer/

## Запуск на компьютере

Нужен Node.js 20 или новее.

```bash
npm install
cp .env.example .env   # заполните значения в .env
npm run dev            # http://localhost:3000
```

## Приложение для Windows, macOS и Linux

Папка `desktop/` — оболочка на Electron: то же приложение в отдельном окне, работает офлайн. Установщики собирает `.github/workflows/desktop.yml` при каждом коммите в `main` и кладёт в релиз `desktop-latest`:

- Windows: `asosh-timer-win-x64.exe`
- macOS: `asosh-timer-mac-arm64.dmg` (M1 и новее), `asosh-timer-mac-x64.dmg` (Intel)
- Linux: `asosh-timer-linux-x86_64.AppImage`, `asosh-timer-linux-amd64.deb`

Установщики не подписаны: Windows покажет «Защитник SmartScreen» (Подробнее → Выполнить в любом случае), а на macOS открывать через правый клик → «Открыть».

Локальный запуск: `npm run build && cd desktop && npm install && npm start`.

## Живые звуки из библиотеки (v17.21)

- **Профиль «Записи»** (`soundProfile = '6'`) — 33 записи из [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit), лицензия CC0 (`src/assets/sounds/LICENSE-SOUNDS.txt`, указывать автора не нужно). Файлы — mp3 моно, пик −3 дБ, ~360 КБ всего; в сборку идут отдельными файлами с хэшем (`assetsInlineLimit` в `vite.config.ts`), service worker кэширует их для офлайна.
- **Как подключено**: `src/utils/soundBank.ts` собирает список файлов через `import.meta.glob` и отдаёт движку (`registerSamples`); `audio.ts` о Vite не знает и гоняется в Node. Загрузка — `preloadSamples()` (App зовёт, когда выбран профиль 6, и сам звук при первом обращении). Пока записи грузятся или файла нет — играет синтез «АСОШ», тишины не будет.
- **Таблицы громкости** — `SAMPLE_SOUND`, `BELL_SAMPLE`, `SFX_SAMPLE` в `audio.ts`: записи нормализованы, громкость каждой задана там и выровнена по замеру `OfflineAudioContext` с синтезом. Новая запись = mp3 в `src/assets/sounds/` + строка в таблице (тест проверяет, что все нужные файлы лежат и лишних нет).
- В библиотеке нет школьного звонка, свистка и Биг-Бена — они остаются синтезом в любом профиле. Новые звонки пульта (`alarm`, `phone`, `shop`, `doorbell`) играют записью в любом профиле.

## Звуки 2.0 (v17.20)

- **Движок** — `src/utils/audio.ts`: все звуки идут через общую громкость (`settings.soundVolume`, 0–100, `setSoundVolume`), одно эхо комнаты и мягкий ограничитель (`WaveShaper`, `limiterCurve`) — звуки не хрипят, когда играют вместе. Встроенный `DynamicsCompressor` не ставить: он сам подтягивает тихие звуки и разгоняется ~0,1 с, громкость щелчков «плавала». Звук ставится на 10 мс вперёд (`LOOKAHEAD`), шум для щелчков готовится один раз, один и тот же звук чаще раза в 35 мс не играет.
- **Звонки** — `playBellSimulatorSound`: электрический звонок (моды металлической чашки + молоточек ~21 удар/с), колокольчики-трубы, куранты Биг-Бена (обертоны церковного колокола), свисток с трелью шарика. Профиль «Классика» тоже звонит электрическим звонком.
- **«Шахта»** — `playGameSfx` (хруст, рассыпание, «поп», стук), в 8-bit остаются тоны.
- iPhone: звук «будится» первым касанием и возвращается после сворачивания. Тесты: `tests/audio.test.mjs` (заглушка Web Audio: каждый звук каждого профиля строится, параметры конечные, «Без звука» молчит).

## Наборы тем и живые эффекты для всех (v17.18)

- **Наборы тем** — `src/data/themePacks.ts`: тема описывается коротким объектом (`bg`, `card`, `line`, `txt`, `accent`, `btn`, `radius`, `font`, `heading`, `extra`, `fx`), CSS собирает `packCss` и подключает `injectPackCss()` в `main.tsx`. Новая тема = объект в `PACKS` + id в `ThemeType`. 46 тем, из них 8 VIP.
- **Живые эффекты** — `src/data/themeFx.ts` (пресеты: вид частицы, движение, цвета, сцена) и `src/components/ThemeFxLayer.tsx` (заменил PremiumThemeLayer). Эффект темы — `themeFxPreset(id)` в `themes.ts`: `THEME_FX` для рукописных тем, поле `fx` у наборов. Выключатель — `settings.themeFx`.
- **Старые темы 2.0** — раздел «СТАРЫЕ ТЕМЫ 2.0» в конце `src/themes.css`.
- **Фон темы — слой `#app-bg`** — `syncBackgroundLayer()` в `App.tsx` копирует фон с `body` в закреплённый `div#app-bg`, а с body снимает (класс `bg-layer`). Не возвращать `background-attachment: fixed` на body и SVG-линзу на `.nav-bar`: на телефонах из-за них нижняя панель «залипала» при прокрутке.
- **Выбор темы** — фильтры `THEME_FILTERS` и «🎲 Случайная» в `SettingsScreen.tsx`. Тесты: `tests/themes.test.mjs`.

## VIP-темы 2.0 (v17.17)

- **10 VIP-тем** — `VIP_THEME_IDS` в `src/utils/premium.ts`; новые: `holo`, `sapphire`, `neon_rain`, `marble` (`src/data/themes.ts`, стили — раздел «VIP-КОЛЛЕКЦИЯ 2.0» в конце `src/themes.css`).
- **Живые эффекты** — с v17.18 общий `ThemeFxLayer` (см. выше).
- **Свой цвет акцента** — `settings.premiumAccent` (`#rrggbb`), только с премиумом: App.tsx ставит на `body` `--accent`, `--accent-rgb`, `--accent-ink` и класс `custom-accent`. Цвет текста поверх акцента — `accentInk` (яркость WCAG).
- **Примерка** — без премиума VIP-тема включается на `THEME_TRY_MS` (60 с), `resolveTheme(theme, premium, trial)`; полоска с отсчётом сверху ведёт на экран Премиума. Тесты: `tests/premium.test.mjs`.

## Асошик: быстрые кнопки и вечерняя подсказка (v17.16)

- `src/utils/followups.ts` — кнопки под последним ответом (`followupSuggestions`) и подсказка про ДЗ на завтра (`eveningNudge`, после 16:00). Подключено в `AssistantScreen.tsx`, данные `hwTomorrow` и `nowHm` приходят из `App.tsx`. Тесты: `tests/followups.test.mjs`.

## Игры: вызов дня и избранное (v17.15)

- `src/services/dailyChallenge.ts` — вызов дня: игра по дате, цель 180 с игры, серия дней в `localStorage[asosh_daily]`. `src/utils/tttAi.ts` — ИИ крестиков (минимакс). Избранное: `asosh_games_fav`, последняя игра: `asosh_games_last`. Тесты: `tests/games.test.mjs`.

## АСОШ Премиум (v17.14)

- **Запись** `asosh_premium/<uid> = <срок в мс>`: читают все вошедшие, пишет только uid из `asosh_admins` (правила + `tests/premium.rules.test.mjs`). «Навсегда» = `4102444800000` (1 января 2100). Продление: `max(сейчас, срок) + 7 дней` — `src/utils/premium.ts`.
- **Приложение**: подписка `src/services/premium.ts` (как `admins.ts`), значок ⭐ в `profileBadges.ts`, классы `.premium-nick` / `.premium-ring` в `index.css`, VIP-темы `VIP_THEME_IDS` + `resolveTheme` (без премиума — «Тёмная»), экран `src/screens/PremiumScreen.tsx` (из профиля).
- **Сервер Асошика**: `/api/assistant/stream` — 100 сообщений в день, 500 с премиумом, админам без лимита; день по UTC+5. Статус читается из базы токеном пользователя (кеш 60 с), нужна `VITE_FIREBASE_DATABASE_URL` (или `FIREBASE_DATABASE_URL`). База недоступна — лимит 100.
- **Выдача**: `/premium/` — вторая страница сборки (`premium/`), вход админа логином приложения, «+7 дней», «Навсегда», «Снять».

## Асошик: чаты и долгая память (v17.13)

- **Несколько чатов** — `src/services/assistantStore.ts`: `localStorage['asosh_assistant_chats']` = `[{ id, title, titleCustom?, created, updated, messages, summary, summarizedUntil? }]`, текущий — `asosh_assistant_active_chat`. Чат создаётся с первым сообщением, название берётся из первого вопроса. До 30 чатов по 60 сообщений; если место в браузере кончается, из старых чатов сначала убираются нарисованные картинки, потом сами старые чаты. История одного диалога из прошлых версий (`asosh_assistant_history` + `_summary`) при первом запуске переносится в первый чат.
- **Долгая память** — `asosh_assistant_memory` = `[{ id, text, at }]`, не больше 50 фактов; `asosh_assistant_memory_off = '1'` выключает память. Модель получает блок «Что ты знаешь о пользователе» и инструменты `remember` / `forget` (обработчики встроены в `askAssistantStream`, как у `generate_image`). Телефон, почта, адрес и пароли отсекаются `isSensitiveFact`. Если сервер ещё не знает инструмент `remember`, фразу «Запомни, что …» приложение сохраняет само.
- Интерфейс: `src/components/AssistantPanels.tsx` (`ChatsPanel`, `MemoryPanel`). Тесты: `tests/assistantStore.test.mjs`.
- `remember` и `forget` добавлены в `ALLOWED_TOOLS` (`serverSecurity.ts`): сервер Асошика нужно переразвернуть, иначе он отбросит эти инструменты.

## Игра «Шахта» и лидерборды игр (v17.10)

- **«Шахта»** (`src/components/MineGame.tsx`, движок в `src/game/mine/`) — 3D-мир от первого лица на three.js. Мир бесконечный и строится чанками 16×16 по зерну: холмы, деревья, пещеры, руды по глубине (уголь, железо, золото, рубин, кристалл). В тёмных пещерах появляются монстры (слизень — 4 ❤, громила — 10 ❤), у игрока 10 ❤. three.js грузится отдельным файлом только при запуске игры.
- **Графика «Шахты»** (v17.11): низкая / средняя (AO) / высокая (небо, свет светогрибов, листва, светящиеся руды) / ультра (bloom, ACES, дальность 6 чанков). Игра рисуется через портал в `document.body`, поверх нижней панели. Игрок появляется у спуска в бесконечную пещеру на глубине 5–16 (`getEntrance`, `deepCave` в `world.ts`).
- **Крафт и сохранение** (v17.12): кирки и рецепты — `PICKAXES` в `world.ts`, крепкая руда требует кирку уровня `needTier`. Мир хранится на устройстве в `localStorage['asosh_mine_world']`: зерно и только изменённые блоки по чанкам, плюс игрок (`MineSave`, `getSave`/`restore` в движке). Автосохранение раз в 15 с, при сворачивании и выходе.
- **Лидерборд у каждой игры** — `asosh_games/<игра>/<uid>` = `{ nick, avatar, cls, best, ores, kills, sec, t }` (`src/services/gameBoard.ts`, `src/components/GameLeaderboard.tsx`). Время считается, только пока ученик реально играет (касание или клавиша за последние 30 с). Писать может только ученик с аккаунтом и только в свою строку; руда, монстры и время только растут и не больше чем на 5000 / 500 / 600 за раз. Тесты: `tests/games.rules.test.mjs`.
- Правила базы для `asosh_games` публикуются вместе с `database.rules.json` (`rules.yml`); без секрета `FIREBASE_SERVICE_ACCOUNT` их нужно вставить в консоль Firebase вручную.

## Профиль и рейтинг привязаны к аккаунту (v16.13)

- Ник, эмодзи-аватар, статус и «о себе» хранятся в аккаунте: `asosh_profiles/<uid>` (`src/services/profileSync.ts`). При входе на любом устройстве профиль подтягивается из аккаунта, при сохранении отправляется обратно.
- Рейтинг онлайна пишется по uid аккаунта: у одного человека одна строка на всех устройствах, время с телефона и компьютера складывается. Без аккаунта ученика в рейтинг попасть нельзя (это проверяют и приложение, и правила базы).
- `src/services/dataReset.ts` — одноразовый общий сброс: при первом запуске новой версии стирает с устройства все старые данные и выходит из аккаунта. Чтобы сбросить всех ещё раз, поменяй `RESET_EPOCH`.

### Полная очистка базы (сделать один раз, вручную в консоли Firebase)

1. **Realtime Database → Rules**: вставь новый `database.rules.json` и нажми **Publish**. Без этого профили не будут сохраняться в аккаунт.
2. **Realtime Database → Data**: удали разделы `asosh_users`, `asosh_profiles`, `asosh_private`, `asosh_roster`, `asosh_journal`, `asosh_parent_codes`, `asosh_family`, `asosh_parent_links`, `asosh_teachers`, `asosh_teacher_claims`, `asosh_online`, `asosh_rate`, `asosh_transfer`, а если нужно начать совсем с нуля — ещё `asosh_rooms` (чат) и `asosh_class` (общие ДЗ и замены). `asosh_config`, `asosh_timer`, `asosh_board` и `asosh_stats` не трогай.
3. **Authentication → Users**: выдели всех пользователей и удали. Тогда логины освободятся и их можно занять заново.

## Проверки и публикация правил (v16.21)

- `npm run check` — типы, тесты таймера, итогов четверти и напоминаний, стресс-тесты. `npm run test:rules` — правила базы на эмуляторе Firebase (нужна Java).
- `.github/workflows/checks.yml` запускает всё это перед каждой сборкой: сайт, APK и версии для компьютера публикуются только если проверки прошли.
- `.github/workflows/rules.yml` сам публикует `database.rules.json` в Firebase при изменении в `main`. Нужен секрет **FIREBASE_SERVICE_ACCOUNT**: консоль Firebase → ⚙️ Настройки проекта → Сервисные аккаунты → «Создать закрытый ключ», содержимое JSON-файла целиком вставь в GitHub → Settings → Secrets and variables → Actions. Без секрета правила по-прежнему вставляются вручную.

## Новое в v16.21

- **Друзья** — `asosh_friends/<я>/<друг>` и заявки `asosh_friend_req/<кому>/<от>` (`src/services/friends.ts`). Друзья — когда оба добавили друг друга.
- **Отметки «прочитано»** у объявлений — `asosh_board_read/<объявление>/<uid>`, список видят только учителя.
- **Журнал ошибок** — `asosh_errors/<uid>`, читают администраторы во вкладке «🐞 Ошибки» панели разработчика. При падении отрисовки вместо белого экрана — «Что-то пошло не так» (`ErrorBoundary`).
- **Итоги четверти** (`src/utils/quarterGrades.ts`), **напоминание о домашке** (`src/utils/hwReminder.ts`), **расписание картинкой** (`src/utils/scheduleImage.ts`), **уведомления родителям** о новых оценках и «Н».
- **Виджет Android** — исходники в `native/android`, в сборку APK их добавляет `native/android/install.sh` после `npx cap sync`. Уведомления родителям и ученикам приходят, пока приложение запущено (в APK — и в свёрнутом); для уведомлений при полностью закрытом приложении нужен сервер push-уведомлений.

## Администраторы, заглушка и публичный профиль (v16.20)

- **Администраторы** — uid в `asosh_admins/<uid> = true`. Добавляются только вручную: консоль Firebase → Realtime Database → Data. Свой uid проще всего узнать так: открой Панель разработчика и нажми «Закрыть доступ» — если прав нет, uid скопируется в буфер и покажется в сообщении.
- **Заглушка** («АСОШ Таймер временно недоступен») — флаг `asosh_config/siteClosed` (`true`/`false`). Менять его могут только администраторы, читать — кто угодно (сайту не нужен вход).
- **Значок «Разработчик»** — только у администраторов из `asosh_admins`. Открытая панель разработчика его не даёт.
- **Публичный профиль** для просмотра из чата и рейтинга — `asosh_pubprof/<uid>`: имя из аккаунта, ник, эмодзи, статус, «о себе», класс, число выполненных ДЗ, очки, число друзей и грамоты. Пишет только владелец; фото и средний балл из калькулятора туда не попадают.
- В чате `userId` сообщения должен совпадать с uid входа (или быть `anonymous` / гостевым `user_…`), иначе база не примет сообщение.

После обновления правил (Rules → Publish) удали в Data старые записи `asosh_transfer/SYSTEM_MAINTENANCE` и все `asosh_transfer/PUBPROF_…`.

## Настройки (.env)

| Переменная | Зачем |
|---|---|
| `CLASS_CODES` | коды классов: `5А:код,5Б:код,...` |
| `DEV_PASSWORD` | пароль панели разработчика |
| `VITE_FIREBASE_*` | настройки Firebase для чата класса |

Коды классов и пароль разработчика при сборке превращаются в SHA-256-отпечатки: открытым текстом их нет ни в репозитории, ни в собранном приложении. Короткие коды всё равно можно подобрать перебором, поэтому делайте их длинными и случайными (например, `7А-K4P9XM`).

## Чат (Firebase)

Чат хранится в Firebase Realtime Database. Приложение входит в Firebase анонимно (без логина и пароля), а правила базы пускают в чат только вошедших.

Настройка в консоли Firebase (один раз):

1. **Authentication → Sign-in method → Anonymous → Enable.**
2. **Realtime Database → Rules:** вставьте содержимое `database.rules.json` и нажмите **Publish**.

Правила разрешают читать чат и добавлять сообщения до 400 символов. Менять и удалять чужие сообщения нельзя.

## Презентация

Слайды с речью: https://kafeevbogdan347-ui.github.io/asosh-timer/presentation.html (стрелки — листать, N — показать речь, F — во весь экран). Текст слайдов и готовые посты для чатов — в [PRESENTATION.md](PRESENTATION.md).

Всё это собирается из одного файла `src/data/presentationContent.ts`. После правки текста выполните `npm run presentation:md`, чтобы обновить `PRESENTATION.md`; слайды на сайте обновятся сами при публикации.

## Публикация

Сборка и публикация на GitHub Pages идут автоматически при каждом коммите в `main` (`.github/workflows/deploy.yml`).

Настройки берутся из секрета репозитория `APP_ENV`: **Settings → Secrets and variables → Actions → APP_ENV**. В него кладётся всё содержимое `.env`.

### Новые коды классов на учебный год

1. Откройте секрет `APP_ENV` и замените строку `CLASS_CODES=...` новыми кодами.
2. Запустите сборку заново: **Actions → Deploy to GitHub Pages → Run workflow**.

Старые коды перестанут работать сразу после публикации. Ученики, которые уже вошли в свой класс, останутся в нём.


## Аккаунты, журнал и родители (v16)

Логин и пароль — через Firebase Authentication (служебная почта `логин@asosh-timer.app`, настоящая почта не нужна).
Роли: ученик (код класса), учитель (одноразовый код учителя), родитель (код ребёнка из «Дневника»).

Включить один раз:
1. Firebase Console → **Authentication → Sign-in method → Email/Password → Enable**.
2. Опубликовать `database.rules.json` в **Realtime Database → Rules**.

Где что лежит в базе — в начале `src/services/accounts.ts` и `src/services/journal.ts`.
Проверка правил: `npm i -D firebase-tools @firebase/rules-unit-testing` (один раз), затем
`npx firebase emulators:exec --only database --project demo-asosh "node tests/accounts.rules.test.mjs"` (нужна Java).
Приложение против локальных эмуляторов: `VITE_FIREBASE_EMULATOR=1`.

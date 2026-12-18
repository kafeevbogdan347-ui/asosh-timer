# Передача контекста в новый чат (АСОШ Таймер)

Скопируй всё ниже в новый чат Claude Code с репозиториями `asosh-timer` и `asosh-timer-site`.

---

## Проект
- **asosh-timer**: React 19 + Vite + Tailwind, Firebase Realtime Database, APK через Capacitor, ПК-версия через Electron.
- **asosh-timer-site**: сайт, страница обновлений `updates/index.html`.
- Рабочая ветка в обоих репо: `claude/epic-dijkstra-ec0fdi`. Релиз = PR → merge в `main`.
- **Как выпускается версия:** поднять `APP_VERSION` в `src/data/constants.ts`, добавить запись в `src/data/whatsNew.ts`, раздел в `updates/index.html` на сайте (бейдж НОВОЕ перенести на новую), обновить README. После `npm run check` смержить в main. Workflow `release.yml` сам собирает сайт, APK, ПК-сборки и ставит тег.
- `rules.yml` публикует `database.rules.json` только когда этот файл меняется. Вручную его можно запустить через workflow_dispatch.
- Тесты правил: `npm run test:rules`. Эмулятор общий: тест дуэлей оставляет `asosh_config/lockdown=true`, поэтому другие тесты сначала ставят lockdown=false.
- CI APK иногда падает с ответом 429 от Maven Central. Лечится одним перезапуском упавших джобов.

## Что сделано (v17.10–v17.12)
- **Игра «Шахта»** (`src/game/mine/*`, `src/components/MineGame.tsx`):
  - воксельный мир 3D на three.js, от первого лица, на весь экран через portal;
  - руды, монстры, 10 HP, качество графики (ультра/высокая), старт у входа в пещеру, бесконечная глубина;
  - крафт кирок (6 уровней), сохранение мира в localStorage `asosh_mine_world`.
- **Лидерборды для каждой игры** (`src/services/gameBoard.ts`, `src/components/GameLeaderboard.tsx`):
  - данные лежат в Firebase по пути `asosh_games/<game>/<uid>`;
  - метрики: рекорд, руда, убийства, время;
  - правила базы ограничивают прирост счётчиков, тесты в `tests/games.rules.test.mjs`.
- v17.10 и v17.11 выпущены полностью. v17.12 (крафт и сохранение): сайт и ПК-сборки готовы, APK собирался на момент передачи. Проверь вкладку Actions и тег v17.12.

## СЛЕДУЮЩАЯ ЗАДАЧА (не начата в коде): v17.13 «Асошик помнит тебя + история чатов»
Запрос: «Сделай чтобы асошик помнил о тебе и можно вернуться в старый чат и как обычный функционал ии».

Текущее устройство:
- **`src/services/assistant.ts`**:
  - `AssistantMessage`;
  - история в `HISTORY_KEY='asosh_assistant_history'`, сводка в `SUMMARY_KEY='asosh_assistant_summary'`;
  - функции `loadHistory`, `saveHistory` (хранит 60 сообщений), `clearSessionMemory`, `buildCondensedSummary`;
  - массив инструментов `AGENT_TOOLS` (около строки 86);
  - `SYSTEM_PROMPT` (около строки 337);
  - `askAssistantStream`: собирает `systemInstruction = SYSTEM_PROMPT + modeRule + данные пользователя + summary` и передаёт `tools: AGENT_TOOLS`.
- **`src/screens/AssistantScreen.tsx`**:
  - `useState(loadHistory)` (около строки 243);
  - `saveHistory` вызывается в send, при остановке генерации и в updateWidgetInMessage;
  - `clear()` (около строки 638) очищает сообщения и память;
  - кнопка корзины в шапке.

План:
1. **Несколько чатов:**
   - хранилище `asosh_assistant_chats` = список чатов `{id, title, created, updated, messages, summary}` и `asosh_assistant_active_chat`;
   - перенести старые HISTORY/SUMMARY в первый чат;
   - название чата брать из первого вопроса;
   - в интерфейсе: кнопка «Новый чат», список чатов (открыть, переименовать, удалить).
2. **Долгая память:**
   - хранилище `asosh_assistant_memory` = список фактов `{id, text, at}`, не больше 50;
   - инструменты `remember` и `forget` в AGENT_TOOLS со встроенными обработчиками, как у generate_image;
   - добавлять в systemInstruction блок «Что ты знаешь о пользователе: …»;
   - в SYSTEM_PROMPT правило: запоминать устойчивые факты (имя/ник, класс, любимые и трудные предметы, цели, интересы, стиль объяснения), без адреса и телефона;
   - в интерфейсе раздел «Что Асошик помнит»: посмотреть, удалить, очистить, выключить память.
3. Проверить в браузере, выпустить v17.13: WHATS_NEW, сайт, README, `npm run check`, PR, merge в main, проследить за релизом.

## Старые версии
Ссылки https://asosh2.ai.studio/ и https://bogdangames2.github.io/asosh_timer_2/ сеть окружения блокирует (403). Доступ к ним не разрешён, поэтому старые версии не проверены. Чтобы их посмотреть, нужны скриншоты или разрешённые хосты в настройках окружения.

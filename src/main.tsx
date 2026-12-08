// Самым первым: одноразовый общий сброс данных (src/services/dataReset.ts)
import './services/dataReset';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { receiveTransferIfNeeded } from './services/transfer';
import { initCordovaPlugins } from './services/cordovaService';
import { installErrorLog } from './services/errorLog';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import './themes.css';
import { injectPackCss } from './data/themePacks';
import './utils/soundBank';

// Стили тем из наборов (src/data/themePacks.ts) — после themes.css
injectPackCss();

// Журнал ошибок для разработчиков (src/services/errorLog.ts)
installErrorLog();

// Инициализация хуков Apache Cordova (deviceready, statusbar, splashscreen)
initCordovaPlugins();

// Регистрация Service Worker для оффлайн-доступа и сборки в APK (MConvertor & Cordova)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Игнорируем в средах без поддержки SW
    });
  });
}

// Сначала принимаем перенос данных по ссылке из QR-кода (если открыли такую ссылку), потом запускаем приложение
receiveTransferIfNeeded().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
});


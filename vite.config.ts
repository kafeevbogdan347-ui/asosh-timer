import { shield } from './scripts/shield';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash, pbkdf2Sync, randomBytes } from 'crypto';
import path from 'path';
import { readFileSync } from 'fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { normalizeCode } from './src/utils/normalizeCode';
import { buildPresentationHtml, buildPresentationMarkdown } from './src/data/presentationContent';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
// Медленные отпечатки кодов и пароля: новая случайная соль в каждой сборке
const KDF_ITER = 150000;
const KDF_SALT = randomBytes(16).toString('hex');
const slowHash = (text: string) => pbkdf2Sync(text, Buffer.from(KDF_SALT, 'hex'), KDF_ITER, 32, 'sha256').toString('hex');

// Слайды и текст презентации собираются из src/data/presentationContent.ts,
// чтобы на сайте всегда была актуальная версия: …/presentation.html и …/presentation.md
function presentationPlugin(): Plugin {
  const files: Record<string, { type: string; build: () => string }> = {
    'presentation.html': { type: 'text/html; charset=utf-8', build: buildPresentationHtml },
    'presentation.md': { type: 'text/markdown; charset=utf-8', build: buildPresentationMarkdown },
  };
  return {
    name: 'asosh-presentation',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = Object.keys(files).find((f) => req.url?.split('?')[0].endsWith('/' + f));
        if (!name) return next();
        res.setHeader('Content-Type', files[name].type);
        res.end(files[name].build());
      });
    },
    generateBundle() {
      for (const [fileName, file] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source: file.build() });
      }
    },
  };
}

// version.json рядом с сайтом: по нему старые копии приложения узнают, что вышла новая версия
function versionPlugin(): Plugin {
  const version = (readFileSync(path.resolve(__dirname, 'src/data/constants.ts'), 'utf8').match(/APP_VERSION = '([^']+)'/) || [])[1] || '';
  return {
    name: 'asosh-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/version.json')) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ version }));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
    },
  };
}

// site-config.json: адрес базы для сайта-визитки (asosh-timer-site), чтобы он узнавал флаг
// «Сайт закрыт» без разбора собранного JS. Адрес базы и так открыт — он есть в приложении.
function siteConfigPlugin(dbUrl: string): Plugin {
  const source = () => JSON.stringify({ dbUrl });
  return {
    name: 'asosh-site-config',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/site-config.json')) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(source());
      });
    },
    generateBundle() {
      if (dbUrl) this.emitFile({ type: 'asset', fileName: 'site-config.json', source: source() });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // CLASS_CODES="5А:код,5Б:код,..." → в приложение попадают только отпечатки кодов
  const classCodeHashes = (env.CLASS_CODES || '')
    .split(',')
    .map((pair) => pair.split(':').map((s) => s.trim()))
    .filter(([className, code]) => className && code)
    .map(([className, code]) => ({ className, hash: slowHash(normalizeCode(code)) }));

  const devPassword = (env.DEV_PASSWORD || '').trim();

  return {
    // На GitHub Pages приложение открывается в подпапке /asosh-timer/
    base: env.BASE_PATH || '/',
    esbuild: { legalComments: 'inline' },
    plugins: [shield(env), react(), tailwindcss(), presentationPlugin(), versionPlugin(), siteConfigPlugin((env.VITE_FIREBASE_DATABASE_URL || '').trim())],
    define: {
      __CLASS_CODE_HASHES__: JSON.stringify(classCodeHashes),
      __DEV_PASSWORD_HASH__: JSON.stringify(devPassword ? slowHash(devPassword) : ''),
      __KDF__: JSON.stringify({ salt: KDF_SALT, iter: KDF_ITER }),
      // Ключ ИИ (Gemini) в клиентскую сборку НЕ попадает: он живёт только на сервере (server.ts).
      // Раньше сюда подставлялся VITE_GEMINI_API_KEY, и ключ был виден в коде сайта и APK.
    },
    build: {
      sourcemap: false,
      minify: 'esbuild', // Includes lexical identifier mangling, without renaming public properties.
      cssMinify: 'esbuild',
      rollupOptions: {
        // Вторая страница — сайт выдачи премиума (/premium/), с теми же настройками Firebase из секретов
        input: {
          main: path.resolve(__dirname, 'index.html'),
          premium: path.resolve(__dirname, 'premium/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: [],
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

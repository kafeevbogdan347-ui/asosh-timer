// Записи звуков из открытой библиотеки (CC0): src/assets/sounds/*.mp3.
// Vite кладёт их в сборку с хэшем в имени (их кэширует service worker — работают офлайн),
// а движок звуков (utils/audio.ts) получает список по id — имени файла без .mp3.
import { registerSamples } from './audio';

const files = import.meta.glob('../assets/sounds/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

const urls: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const id = path.split('/').pop()!.replace(/\.mp3$/, '');
  urls[id] = url;
}
registerSamples(urls);

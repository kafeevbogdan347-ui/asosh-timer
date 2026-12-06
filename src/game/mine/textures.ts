// Текстуры блоков рисуются кодом на холсте 16×16 пикселей: никаких картинок скачивать не нужно.
import { B } from './world';

export const TILE = 16;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 4;

export const T = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  DEEP: 4,
  COAL: 5,
  IRON: 6,
  GOLD: 7,
  RUBY: 8,
  CRYSTAL: 9,
  BEDROCK: 10,
  SAND: 11,
  WOOD_SIDE: 12,
  WOOD_TOP: 13,
  LEAVES: 14,
  GRAVEL: 15,
  LAMP: 16,
};

// Номер плитки для грани блока: face 0..5 = +x, -x, +y, -y, +z, -z
export function tileFor(block: number, face: number): number {
  switch (block) {
    case B.GRASS:
      return face === 2 ? T.GRASS_TOP : face === 3 ? T.DIRT : T.GRASS_SIDE;
    case B.DIRT: return T.DIRT;
    case B.STONE: return T.STONE;
    case B.DEEP: return T.DEEP;
    case B.COAL: return T.COAL;
    case B.IRON: return T.IRON;
    case B.GOLD: return T.GOLD;
    case B.RUBY: return T.RUBY;
    case B.CRYSTAL: return T.CRYSTAL;
    case B.BEDROCK: return T.BEDROCK;
    case B.SAND: return T.SAND;
    case B.WOOD: return face === 2 || face === 3 ? T.WOOD_TOP : T.WOOD_SIDE;
    case B.LEAVES: return T.LEAVES;
    case B.GRAVEL: return T.GRAVEL;
    case B.LAMP: return T.LAMP;
    default: return T.STONE;
  }
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export function buildAtlas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = TILE * ATLAS_COLS;
  cv.height = TILE * ATLAS_ROWS;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(cv.width, cv.height);

  const px = (tile: number, x: number, y: number, c: RGB, a = 255) => {
    const gx = (tile % ATLAS_COLS) * TILE + x;
    const gy = Math.floor(tile / ATLAS_COLS) * TILE + y;
    const i = (gy * cv.width + gx) * 4;
    img.data[i] = Math.max(0, Math.min(255, c[0]));
    img.data[i + 1] = Math.max(0, Math.min(255, c[1]));
    img.data[i + 2] = Math.max(0, Math.min(255, c[2]));
    img.data[i + 3] = a;
  };
  const noisy = (tile: number, base: string, spread: number, seed: number) => {
    const r = rng(seed);
    const c = hex(base);
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const k = (r() - 0.5) * spread;
        px(tile, x, y, [c[0] + k, c[1] + k, c[2] + k]);
      }
  };
  const speckles = (tile: number, color: string, count: number, seed: number) => {
    const r = rng(seed);
    const c = hex(color);
    for (let i = 0; i < count; i++) {
      const x = Math.floor(r() * (TILE - 2)), y = Math.floor(r() * (TILE - 2));
      const k = (r() - 0.5) * 40;
      px(tile, x, y, [c[0] + k, c[1] + k, c[2] + k]);
      px(tile, x + 1, y, [c[0] + k, c[1] + k, c[2] + k]);
      px(tile, x, y + 1, [c[0] + k - 25, c[1] + k - 25, c[2] + k - 25]);
      if (r() < 0.6) px(tile, x + 1, y + 1, [c[0] + 30, c[1] + 30, c[2] + 30]);
    }
  };

  noisy(T.GRASS_TOP, '#5fae3c', 36, 1);
  noisy(T.DIRT, '#8a5a32', 34, 2);
  noisy(T.GRASS_SIDE, '#8a5a32', 34, 3);
  {
    const r = rng(33);
    const g = hex('#5fae3c');
    for (let x = 0; x < TILE; x++) {
      const d = 3 + Math.floor(r() * 3);
      for (let y = 0; y < d; y++) {
        const k = (r() - 0.5) * 30;
        px(T.GRASS_SIDE, x, y, [g[0] + k, g[1] + k, g[2] + k]);
      }
    }
  }
  noisy(T.STONE, '#8b8f96', 30, 4);
  noisy(T.DEEP, '#4b4f5a', 26, 5);
  noisy(T.BEDROCK, '#2a2a2e', 60, 10);
  noisy(T.SAND, '#e2cf8a', 22, 11);
  noisy(T.GRAVEL, '#7c7470', 70, 15);
  // руды: камень с цветными вкраплениями
  const ores: [number, string, string][] = [
    [T.COAL, '#8b8f96', '#1d1d1d'],
    [T.IRON, '#8b8f96', '#d8a27a'],
    [T.GOLD, '#8b8f96', '#ffd23f'],
    [T.RUBY, '#4b4f5a', '#ff3b5c'],
    [T.CRYSTAL, '#4b4f5a', '#4ff0ff'],
  ];
  ores.forEach(([t, base, spot], i) => {
    noisy(t, base, 28, 20 + i);
    speckles(t, spot, 6, 40 + i);
  });
  // ствол: вертикальные полосы коры
  {
    const r = rng(12);
    const c = hex('#9c6b3c');
    for (let x = 0; x < TILE; x++) {
      const stripe = x % 4 === 0 ? -35 : x % 4 === 2 ? -12 : 0;
      for (let y = 0; y < TILE; y++) {
        const k = (r() - 0.5) * 18 + stripe;
        px(T.WOOD_SIDE, x, y, [c[0] + k, c[1] + k, c[2] + k]);
      }
    }
  }
  // спил: кольца
  {
    const c = hex('#c4955b');
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        const ring = Math.floor(d) % 3 === 0 ? -40 : 0;
        const edge = d > 7 ? -55 : 0;
        px(T.WOOD_TOP, x, y, [c[0] + ring + edge, c[1] + ring + edge, c[2] + ring + edge]);
      }
  }
  // листва с дырочками (прозрачные пиксели)
  {
    const r = rng(14);
    const c = hex('#3f8f2f');
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const k = (r() - 0.5) * 50;
        px(T.LEAVES, x, y, [c[0] + k, c[1] + k, c[2] + k], r() < 0.16 ? 0 : 255);
      }
  }
  // светогриб: тёмная шляпка со светящимися точками
  {
    noisy(T.LAMP, '#2f3b1c', 20, 16);
    speckles(T.LAMP, '#b7ff6a', 9, 17);
  }

  ctx.putImageData(img, 0, 0);
  return cv;
}

// Объёмная иконка блока для интерфейса (кубик в изометрии), картинкой data:URL
let atlasForIcons: HTMLCanvasElement | null = null;
const iconCache = new Map<number, string>();
export function blockIcon(block: number): string {
  const hit = iconCache.get(block);
  if (hit) return hit;
  if (!atlasForIcons) atlasForIcons = buildAtlas();
  const cv = document.createElement('canvas');
  cv.width = 48;
  cv.height = 50;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const draw = (tile: number, m: [number, number, number, number, number, number], shade: number) => {
    const sx = (tile % ATLAS_COLS) * TILE, sy = Math.floor(tile / ATLAS_COLS) * TILE;
    ctx.setTransform(...m);
    ctx.drawImage(atlasForIcons!, sx, sy, TILE, TILE, 0, 0, TILE, TILE);
    if (shade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${shade})`;
      ctx.fillRect(0, 0, TILE, TILE);
    }
  };
  const k = 1 / TILE;
  draw(tileFor(block, 2), [20 * k, -10 * k, 20 * k, 10 * k, 4, 14], 0);
  draw(tileFor(block, 0), [20 * k, 10 * k, 0, 24 * k, 4, 14], 0.2);
  draw(tileFor(block, 4), [20 * k, -10 * k, 0, 24 * k, 24, 24], 0.38);
  const url = cv.toDataURL();
  iconCache.set(block, url);
  return url;
}

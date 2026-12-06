// Мир «Шахты»: блоки, бесконечная генерация по зерну, пещеры и руды.
// Мир делится на чанки 16×16 и высотой 64 блока. Чанк генерируется, когда игрок подходит близко.

export const CHUNK = 16;
export const HEIGHT = 64;

export const B = {
  AIR: 0,
  GRASS: 1,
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
  WOOD: 12,
  LEAVES: 13,
  GRAVEL: 14,
  LAMP: 15, // светящийся гриб в глубоких пещерах
} as const;
export type BlockId = (typeof B)[keyof typeof B];

export interface BlockInfo {
  name: string;
  hardness: number; // секунд копать; Infinity — нельзя
  ore?: boolean;
  drop?: number; // что выпадает (по умолчанию сам блок)
  color: string; // цвет выпавшего предмета и значка
  placeable?: boolean;
}

export const BLOCKS: Record<number, BlockInfo> = {
  [B.GRASS]: { name: 'Трава', hardness: 0.45, drop: B.DIRT, color: '#5fae3c' },
  [B.DIRT]: { name: 'Земля', hardness: 0.4, color: '#8a5a32', placeable: true },
  [B.STONE]: { name: 'Камень', hardness: 0.9, color: '#8b8f96', placeable: true },
  [B.DEEP]: { name: 'Глубинный камень', hardness: 1.3, drop: B.STONE, color: '#4b4f5a' },
  [B.COAL]: { name: 'Уголь', hardness: 1.0, ore: true, color: '#2b2b2b' },
  [B.IRON]: { name: 'Железо', hardness: 1.3, ore: true, color: '#d8a27a' },
  [B.GOLD]: { name: 'Золото', hardness: 1.5, ore: true, color: '#ffd23f' },
  [B.RUBY]: { name: 'Рубин', hardness: 1.7, ore: true, color: '#ff3b5c' },
  [B.CRYSTAL]: { name: 'Кристалл', hardness: 2.0, ore: true, color: '#4ff0ff' },
  [B.BEDROCK]: { name: 'Основа', hardness: Infinity, color: '#222' },
  [B.SAND]: { name: 'Песок', hardness: 0.4, color: '#e2cf8a', placeable: true },
  [B.WOOD]: { name: 'Дерево', hardness: 0.7, color: '#9c6b3c', placeable: true },
  [B.LEAVES]: { name: 'Листва', hardness: 0.15, drop: B.AIR, color: '#3f8f2f' },
  [B.GRAVEL]: { name: 'Гравий', hardness: 0.5, drop: B.STONE, color: '#7c7470' },
  [B.LAMP]: { name: 'Светогриб', hardness: 0.2, drop: B.AIR, color: '#b7ff6a' },
};

export const ORES = [B.COAL, B.IRON, B.GOLD, B.RUBY, B.CRYSTAL] as const;
export const PLACEABLE = [B.DIRT, B.STONE, B.WOOD, B.SAND] as const;

export const isSolid = (b: number) => b !== B.AIR;
// Пропускает ли блок солнечный свет (для расчёта тьмы в пещерах)
export const passesSky = (b: number) => b === B.AIR || b === B.LEAVES || b === B.LAMP;

// ---------- шум по зерну ----------
function hash3(x: number, y: number, z: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

const fade = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function noise2(x: number, z: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = fade(x - xi), zf = fade(z - zi);
  const a = hash3(xi, 0, zi, seed), b = hash3(xi + 1, 0, zi, seed);
  const c = hash3(xi, 0, zi + 1, seed), d = hash3(xi + 1, 0, zi + 1, seed);
  return lerp(lerp(a, b, xf), lerp(c, d, xf), zf) * 2 - 1;
}

function noise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const n = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const x00 = lerp(n(0, 0, 0), n(1, 0, 0), xf);
  const x10 = lerp(n(0, 1, 0), n(1, 1, 0), xf);
  const x01 = lerp(n(0, 0, 1), n(1, 0, 1), xf);
  const x11 = lerp(n(0, 1, 1), n(1, 1, 1), xf);
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf) * 2 - 1;
}

function fbm2(x: number, z: number, seed: number, oct = 4): number {
  let s = 0, a = 1, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += noise2(x * f, z * f, seed + i * 31) * a;
    norm += a;
    a *= 0.5;
    f *= 2;
  }
  return s / norm;
}

// ---------- чанк ----------
export class Chunk {
  cx: number;
  cz: number;
  data = new Uint8Array(CHUNK * CHUNK * HEIGHT);
  top = new Int16Array(CHUNK * CHUNK); // самый верхний блок, не пропускающий свет
  dirty = true;
  constructor(cx: number, cz: number) {
    this.cx = cx;
    this.cz = cz;
  }
  static idx(x: number, y: number, z: number) {
    return (y * CHUNK + z) * CHUNK + x;
  }
  get(x: number, y: number, z: number) {
    return this.data[Chunk.idx(x, y, z)];
  }
  set(x: number, y: number, z: number, b: number) {
    this.data[Chunk.idx(x, y, z)] = b;
  }
  recalcTop(x: number, z: number) {
    let y = HEIGHT - 1;
    while (y > 0 && passesSky(this.get(x, y, z))) y--;
    this.top[z * CHUNK + x] = y;
  }
}

export function terrainHeight(x: number, z: number, seed: number): number {
  const base = fbm2(x / 64, z / 64, seed, 4);
  const hills = Math.max(0, fbm2(x / 32 + 100, z / 32, seed + 7, 3)) * 10;
  return Math.max(20, Math.min(HEIGHT - 12, Math.round(36 + base * 8 + hills)));
}

// Есть ли пещера в точке: «червоточины» (тоннели) и большие залы глубже
function isCave(x: number, y: number, z: number, h: number, seed: number): boolean {
  if (y <= 2) return false;
  const a = noise3(x / 22, y / 14, z / 22, seed + 101);
  const b = noise3(x / 22, y / 14, z / 22, seed + 202);
  const tunnel = a * a + b * b < 0.018 * (y < h - 6 ? 1.4 : 0.8);
  if (tunnel) return true;
  if (y < h - 8) {
    const room = noise3(x / 18, y / 10, z / 18, seed + 303);
    if (room > 0.42 + (y < 12 ? -0.05 : 0)) return true;
  }
  return false;
}

function pickOre(x: number, y: number, z: number, h: number, seed: number): number {
  const vein = noise3(x / 4, y / 4, z / 4, seed + 404);
  if (vein < 0.3) return 0;
  const r = hash3(x, y, z, seed + 505);
  const depth = h - y;
  if (y < 12 && r < 0.05) return B.CRYSTAL;
  if (y < 18 && r < 0.1) return B.RUBY;
  if (y < 26 && r < 0.16) return B.GOLD;
  if (y < 40 && r < 0.3) return B.IRON;
  if (depth > 3 && r < 0.55) return B.COAL;
  return 0;
}

export function generateChunk(cx: number, cz: number, seed: number): Chunk {
  const c = new Chunk(cx, cz);
  const ox = cx * CHUNK, oz = cz * CHUNK;
  for (let z = 0; z < CHUNK; z++) {
    for (let x = 0; x < CHUNK; x++) {
      const wx = ox + x, wz = oz + z;
      const h = terrainHeight(wx, wz, seed);
      const sandy = h <= 30 && fbm2(wx / 40 + 50, wz / 40, seed + 9, 2) > 0.1;
      for (let y = 0; y <= h; y++) {
        let b: number;
        if (y === 0) b = B.BEDROCK;
        else if (y <= 2 && hash3(wx, y, wz, seed) < 0.5) b = B.BEDROCK;
        else if (y === h) b = sandy ? B.SAND : B.GRASS;
        else if (y > h - 4) b = sandy ? B.SAND : B.DIRT;
        else if (y < 14) b = B.DEEP;
        else b = B.STONE;
        if (b !== B.BEDROCK && isCave(wx, y, wz, h, seed)) b = B.AIR;
        else if (b === B.STONE || b === B.DEEP) {
          const ore = pickOre(wx, y, wz, h, seed);
          if (ore) b = ore;
          else if (hash3(wx, y, wz, seed + 606) < 0.012) b = B.GRAVEL;
        }
        c.set(x, y, z, b);
      }
      // светогрибы на полу глубоких пещер
      for (let y = 3; y < Math.min(h - 6, 30); y++) {
        if (c.get(x, y, z) === B.AIR && isSolid(c.get(x, y - 1, z)) && c.get(x, y - 1, z) !== B.LAMP && hash3(wx, y, wz, seed + 707) < 0.012) {
          c.set(x, y, z, B.LAMP);
        }
      }
    }
  }
  // деревья: смотрим и соседние столбцы, чтобы кроны не обрезались на границе чанка
  for (let tz = -2; tz < CHUNK + 2; tz++) {
    for (let tx = -2; tx < CHUNK + 2; tx++) {
      const wx = ox + tx, wz = oz + tz;
      if (hash3(wx, 1, wz, seed + 808) > 0.012) continue;
      const h = terrainHeight(wx, wz, seed);
      if (h <= 30 && fbm2(wx / 40 + 50, wz / 40, seed + 9, 2) > 0.1) continue; // на песке не растут
      if (isCave(wx, h, wz, h, seed)) continue;
      const trunk = 4 + Math.floor(hash3(wx, 2, wz, seed) * 2);
      const put = (x: number, y: number, z: number, b: number, force: boolean) => {
        if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK || y >= HEIGHT) return;
        if (force || c.get(x, y, z) === B.AIR) c.set(x, y, z, b);
      };
      for (let dy = -2; dy <= 1; dy++) {
        const r = dy >= 0 ? 1 : 2;
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) === r && Math.abs(dz) === r && hash3(wx + dx, dy, wz + dz, seed) < 0.5) continue;
            put(tx + dx, h + trunk + dy, tz + dz, B.LEAVES, false);
          }
      }
      for (let y = 1; y <= trunk; y++) put(tx, h + y, tz, B.WOOD, true);
    }
  }
  for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) c.recalcTop(x, z);
  return c;
}

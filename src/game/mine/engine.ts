// Движок «Шахты»: вид от первого лица, физика, копание, монстры в пещерах.
import * as THREE from 'three';
import { B, BLOCKS, CHUNK, Chunk, HEIGHT, PLACEABLE, generateChunk, terrainHeight } from './world';
import { ATLAS_COLS, ATLAS_ROWS, buildAtlas, tileFor } from './textures';

export const MAX_HP = 10;
const REACH = 5;
const EYE = 1.62;
const PW = 0.3; // половина ширины игрока
const PH = 1.8;
const GRAVITY = 26;
const JUMP_V = 8.4;
const WALK = 4.6;
const SPRINT = 6.6;
const PICK_DMG = 2;
const HIT_COOLDOWN = 0.42;
const MAX_MOBS = 8;

export interface HudState {
  hp: number;
  inv: Record<number, number>;
  selected: number; // id блока для установки
  ores: number; // руда за эту жизнь
  kills: number;
  mining: number; // 0..1
  target: string;
  underground: boolean;
  depth: number;
  loading: number; // 0..1, пока строится мир вокруг
}

export interface MineCallbacks {
  onHud: (s: HudState) => void;
  onOre: (block: number) => void;
  onKill: (kind: MobKind) => void;
  onHurt: (hp: number) => void;
  onDeath: () => void;
  onPauseChange: (paused: boolean) => void;
  onSound: (kind: 'dig' | 'break' | 'pickup' | 'hit' | 'kill' | 'hurt' | 'place' | 'jump') => void;
}

type MobKind = 'slime' | 'brute';

interface Mob {
  kind: MobKind;
  pos: THREE.Vector3; // ноги, центр
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  hw: number; // половина ширины
  h: number;
  dmg: number;
  speed: number;
  group: THREE.Group;
  bodyMat: THREE.MeshBasicMaterial;
  baseColor: THREE.Color;
  bar: THREE.Mesh;
  barGroup: THREE.Group;
  onGround: boolean;
  cooldown: number;
  hop: number;
  wander: number;
  wanderDir: number;
  hurt: number;
}

interface Drop {
  block: number;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vy: number;
  age: number;
}

// Грани куба: нормаль и 4 угла против часовой стрелки, если смотреть снаружи
const FACES: { n: [number, number, number]; c: [number, number, number][]; shade: number }[] = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.8 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.5 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.68 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.68 },
];

const VERT = /* glsl */ `
attribute vec3 light;
varying vec2 vUv;
varying vec3 vLight;
varying float vDist;
void main() {
  vUv = uv;
  vLight = light;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
uniform float torch;
uniform float torchR;
varying vec2 vUv;
varying vec3 vLight;
varying float vDist;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.5) discard;
  float tl = torch * pow(clamp(1.0 - vDist / torchR, 0.0, 1.0), 1.3);
  float l = max(vLight.r, tl * vLight.g);
  l = max(l, vLight.b) + 0.035;
  vec3 c = t.rgb * min(l, 1.1);
  float f = smoothstep(fogNear, fogFar, vDist);
  gl_FragColor = vec4(mix(c, fogColor, f), 1.0);
}`;

const SKY = new THREE.Color('#8fcbff');
const CAVE = new THREE.Color('#040509');

export class MineEngine {
  private container: HTMLElement;
  private cb: MineCallbacks;
  private seed: number;
  private touch: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private material: THREE.ShaderMaterial;
  private atlas: THREE.CanvasTexture;
  private chunks = new Map<string, Chunk>();
  private meshes = new Map<string, THREE.Mesh>();
  private radius: number;
  private raf = 0;
  private last = 0;
  private destroyed = false;

  // игрок
  pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private onGround = false;
  private hp = MAX_HP;
  private dead = false;
  private sinceHurt = 10;
  private regen = 0;
  private hurtFlash = 0;
  private inv: Record<number, number> = {};
  private selected: number = B.DIRT;
  private runOres = 0;
  private runKills = 0;

  // ввод
  private keys = new Set<string>();
  private moveX = 0; // с джойстика: -1..1
  private moveZ = 0;
  private wantJump = false;
  private action = false;
  private hitCd = 0;
  private mining = { key: '', t: 0 };
  private swing = 0;
  private paused = false;
  private everLocked = false;

  // мир
  private mobs: Mob[] = [];
  private drops: Drop[] = [];
  private spawnTimer = 2;
  private hudTimer = 0;
  private underT = 0;
  private highlight: THREE.LineSegments;
  private crack: THREE.Mesh;
  private crackMat: THREE.MeshBasicMaterial;
  private pick: THREE.Group;
  private dropGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private dropMats = new Map<number, THREE.MeshBasicMaterial>();
  private loading = 0;
  private resizeObs: ResizeObserver;
  private cleanup: (() => void)[] = [];

  constructor(container: HTMLElement, opts: { seed: number; touch: boolean; cb: MineCallbacks }) {
    this.container = container;
    this.cb = opts.cb;
    this.seed = opts.seed;
    this.touch = opts.touch;
    this.radius = opts.touch ? 3 : 4;
    this.paused = !opts.touch; // на компьютере ждём клика, чтобы захватить мышь

    this.renderer = new THREE.WebGLRenderer({ antialias: !opts.touch, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.touch ? 1.5 : 2));
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 400);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.scene.background = SKY.clone();
    this.scene.fog = new THREE.Fog(SKY.clone(), 30, this.radius * CHUNK);

    this.atlas = new THREE.CanvasTexture(buildAtlas());
    this.atlas.magFilter = THREE.NearestFilter;
    this.atlas.minFilter = THREE.NearestFilter;
    this.atlas.generateMipmaps = false;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        map: { value: this.atlas },
        fogColor: { value: SKY.clone() },
        fogNear: { value: 30 },
        fogFar: { value: this.radius * CHUNK },
        torch: { value: 1.0 },
        torchR: { value: 13 },
      },
    });

    // рамка блока под прицелом и трещины
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
      new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.7 })
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);
    this.crackMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), this.crackMat);
    this.crack.visible = false;
    this.scene.add(this.crack);

    this.pick = this.buildPickaxe();
    this.camera.add(this.pick);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.bindInput();

    // точка появления: травяной столб рядом с началом координат
    this.spawn();
  }

  // ---------- публичные методы для экрана ----------
  setMove(x: number, z: number) {
    this.moveX = x;
    this.moveZ = z;
  }
  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy));
  }
  setAction(on: boolean) {
    this.action = on;
    if (!on) this.mining = { key: '', t: 0 };
  }
  setJump(on: boolean) {
    this.wantJump = on;
  }
  select(block: number) {
    this.selected = block;
    this.pushHud(true);
  }
  place() {
    if (this.dead || this.paused) return;
    const hit = this.raycast();
    if (!hit) return;
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    if (y < 1 || y >= HEIGHT) return;
    if ((this.inv[this.selected] || 0) <= 0) return;
    const cur = this.getBlock(x, y, z);
    if (cur !== B.AIR && cur !== B.LAMP) return;
    // не ставим блок в себя или в монстра
    if (this.boxHitsCell(this.pos, PW, PH, x, y, z)) return;
    if (this.mobs.some((m) => this.boxHitsCell(m.pos, m.hw, m.h, x, y, z))) return;
    this.setBlock(x, y, z, this.selected);
    this.inv[this.selected]--;
    this.swing = 1;
    this.cb.onSound('place');
    this.pushHud(true);
  }
  requestLock() {
    if (this.touch || this.dead) return;
    const el = this.renderer.domElement as HTMLCanvasElement & { requestPointerLock: (o?: unknown) => Promise<void> | void };
    try {
      const r = el.requestPointerLock();
      if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {});
    } catch {
      // браузер не дал — играем без захвата мыши
    }
  }
  respawn() {
    for (const m of this.mobs) this.removeMob(m);
    this.mobs = [];
    this.inv = {};
    this.hp = MAX_HP;
    this.dead = false;
    this.runOres = 0;
    this.runKills = 0;
    this.spawn();
    this.paused = !this.touch && document.pointerLockElement !== this.renderer.domElement;
    this.cb.onPauseChange(this.paused);
    this.pushHud(true);
  }
  getRun() {
    return { ores: this.runOres, kills: this.runKills };
  }
  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.resizeObs.disconnect();
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
    this.meshes.forEach((m) => m.geometry.dispose());
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.atlas.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
  start() {
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.destroyed) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  // ---------- мир ----------
  private key(cx: number, cz: number) {
    return cx + ',' + cz;
  }
  private chunkAt(cx: number, cz: number, create = false): Chunk | undefined {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c && create) {
      c = generateChunk(cx, cz, this.seed);
      this.chunks.set(k, c);
    }
    return c;
  }
  getBlock(x: number, y: number, z: number): number {
    if (y < 0) return B.BEDROCK;
    if (y >= HEIGHT) return B.AIR;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunkAt(cx, cz);
    if (!c) return B.STONE; // ещё не построено — пусть будет твёрдо, чтобы не провалиться
    return c.get(x - cx * CHUNK, y, z - cz * CHUNK);
  }
  private topAt(x: number, z: number): number {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunkAt(cx, cz);
    if (!c) return HEIGHT;
    return c.top[(z - cz * CHUNK) * CHUNK + (x - cx * CHUNK)];
  }
  private setBlock(x: number, y: number, z: number, b: number) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunkAt(cx, cz);
    if (!c) return;
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    c.set(lx, y, lz, b);
    c.recalcTop(lx, lz);
    const mark = (ax: number, az: number) => {
      const n = this.chunkAt(ax, az);
      if (n) n.dirty = true;
    };
    mark(cx, cz);
    if (lx === 0) mark(cx - 1, cz);
    if (lx === CHUNK - 1) mark(cx + 1, cz);
    if (lz === 0) mark(cx, cz - 1);
    if (lz === CHUNK - 1) mark(cx, cz + 1);
    // свет меняется и у соседних столбцов — перестраиваем сразу
    this.rebuildDirty(8);
  }
  private solidAt(x: number, y: number, z: number) {
    const b = this.getBlock(x, y, z);
    return b !== B.AIR && b !== B.LAMP;
  }

  private skyLight(x: number, y: number, z: number): number {
    const top = this.topAt(x, z);
    if (y > top) return 1;
    return Math.max(0, 1 - (top - y + 1) * 0.2);
  }

  private buildMesh(c: Chunk) {
    const pos: number[] = [], uv: number[] = [], light: number[] = [], idx: number[] = [];
    const ox = c.cx * CHUNK, oz = c.cz * CHUNK;
    const tw = 1 / ATLAS_COLS, th = 1 / ATLAS_ROWS, e = 0.0005;
    let v = 0;
    for (let y = 0; y < HEIGHT; y++)
      for (let z = 0; z < CHUNK; z++)
        for (let x = 0; x < CHUNK; x++) {
          const b = c.get(x, y, z);
          if (b === B.AIR) continue;
          for (let f = 0; f < 6; f++) {
            const F = FACES[f];
            const wx = ox + x + F.n[0], wy = y + F.n[1], wz = oz + z + F.n[2];
            let nb: number;
            const lx = x + F.n[0], lz = z + F.n[2];
            if (wy < 0) nb = B.BEDROCK;
            else if (wy >= HEIGHT) nb = B.AIR;
            else if (lx >= 0 && lx < CHUNK && lz >= 0 && lz < CHUNK) nb = c.get(lx, wy, lz);
            else nb = this.getBlock(wx, wy, wz);
            const show = nb === B.AIR || nb === B.LAMP || (nb === B.LEAVES && b !== B.LEAVES);
            if (!show) continue;
            const t = tileFor(b, f);
            const u0 = (t % ATLAS_COLS) * tw + e, u1 = u0 + tw - 2 * e;
            const row = Math.floor(t / ATLAS_COLS);
            const v1 = 1 - row * th - e, v0 = 1 - (row + 1) * th + e;
            const sky = wy >= HEIGHT ? 1 : this.skyLight(wx, wy, wz);
            const emissive = b === B.LAMP ? 1 : 0;
            for (let i = 0; i < 4; i++) {
              const p = F.c[i];
              pos.push(x + p[0], y + p[1], z + p[2]);
              light.push(sky * F.shade, F.shade, emissive);
            }
            uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
            v += 4;
          }
        }
    const k = this.key(c.cx, c.cz);
    const old = this.meshes.get(k);
    if (old) {
      old.geometry.dispose();
      this.scene.remove(old);
      this.meshes.delete(k);
    }
    c.dirty = false;
    if (!v) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('light', new THREE.Float32BufferAttribute(light, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.material);
    m.position.set(ox, 0, oz);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    this.scene.add(m);
    this.meshes.set(k, m);
  }

  private hasNeighbors(cx: number, cz: number) {
    return this.chunkAt(cx + 1, cz) && this.chunkAt(cx - 1, cz) && this.chunkAt(cx, cz + 1) && this.chunkAt(cx, cz - 1);
  }

  private rebuildDirty(max: number) {
    let n = 0;
    for (const [k, c] of this.chunks) {
      if (n >= max) break;
      if (!c.dirty || !this.meshes.has(k)) continue;
      this.buildMesh(c);
      n++;
    }
  }

  // Подгружаем мир вокруг игрока: сначала данные, потом сетки, ближние — первыми
  private streamChunks(budgetMs: number, R = this.radius) {
    const pcx = Math.floor(this.pos.x / CHUNK), pcz = Math.floor(this.pos.z / CHUNK);
    const t0 = performance.now();
    const order: [number, number, number][] = [];
    for (let dz = -R - 1; dz <= R + 1; dz++)
      for (let dx = -R - 1; dx <= R + 1; dx++) order.push([dx * dx + dz * dz, pcx + dx, pcz + dz]);
    order.sort((a, b) => a[0] - b[0]);
    let need = 0, done = 0;
    for (const [d, cx, cz] of order) {
      const inMesh = d <= R * R + 1;
      if (inMesh) need++;
      if (!this.chunkAt(cx, cz)) {
        if (performance.now() - t0 > budgetMs) continue;
        this.chunkAt(cx, cz, true);
      }
      if (!inMesh) continue;
      const k = this.key(cx, cz);
      const c = this.chunkAt(cx, cz)!;
      if (this.meshes.has(k) && !c.dirty) {
        done++;
        continue;
      }
      if (performance.now() - t0 > budgetMs || !this.hasNeighbors(cx, cz)) continue;
      this.buildMesh(c);
      if (!this.meshes.has(k)) this.meshes.set(k, new THREE.Mesh()); // пустой чанк
      done++;
    }
    this.loading = need ? done / need : 1;
    // убираем далёкие сетки (данные храним: там могли копать)
    for (const [k, m] of this.meshes) {
      const [cx, cz] = k.split(',').map(Number);
      if (Math.abs(cx - pcx) > this.radius + 2 || Math.abs(cz - pcz) > this.radius + 2) {
        m.geometry?.dispose();
        this.scene.remove(m);
        this.meshes.delete(k);
      }
    }
  }

  private spawn() {
    let sx = 8, sz = 8;
    for (let i = 0; i < 60; i++) {
      const h = terrainHeight(sx, sz, this.seed);
      if (h > 31) break;
      sx += 7;
      sz += 3;
    }
    const cx = Math.floor(sx / CHUNK), cz = Math.floor(sz / CHUNK);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.chunkAt(cx + dx, cz + dz, true);
    let y = HEIGHT - 2;
    while (y > 1 && !this.solidAt(sx, y, sz)) y--;
    this.pos.set(sx + 0.5, y + 1.01, sz + 0.5);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.15;
    this.streamChunks(1e9, 1);
  }

  // ---------- ввод ----------
  private bindInput() {
    const canvas = this.renderer.domElement;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const on = (t: EventTarget, type: string, fn: (e: any) => void, opt?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opt);
      this.cleanup.push(() => t.removeEventListener(type, fn as EventListener, opt));
    };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (this.touch) return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        this.wantJump = true;
        e.preventDefault();
      }
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (n >= 0) this.select(PLACEABLE[n]);
    });
    on(window, 'keyup', (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.wantJump = false;
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.action = false;
      this.wantJump = false;
    });
    if (this.touch) return;
    on(canvas, 'mousedown', (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) {
        this.requestLock();
        return;
      }
      if (e.button === 0) this.setAction(true);
      if (e.button === 2) this.place();
    });
    on(window, 'mouseup', (e: MouseEvent) => {
      if (e.button === 0) this.setAction(false);
    });
    on(canvas, 'contextmenu', (e: MouseEvent) => e.preventDefault());
    on(document, 'mousemove', (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      this.look(e.movementX * 0.0024, e.movementY * 0.0024);
    });
    on(canvas, 'wheel', (e: WheelEvent) => {
      const i = PLACEABLE.indexOf(this.selected as (typeof PLACEABLE)[number]);
      const n = (i + (e.deltaY > 0 ? 1 : -1) + PLACEABLE.length) % PLACEABLE.length;
      this.select(PLACEABLE[n]);
    }, { passive: true });
    on(document, 'pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (locked) this.everLocked = true;
      if (!locked) {
        this.keys.clear();
        this.setAction(false);
      }
      this.paused = !locked && !this.dead;
      this.cb.onPauseChange(this.paused);
    });
  }

  // ---------- физика ----------
  private boxHitsCell(p: THREE.Vector3, hw: number, h: number, x: number, y: number, z: number) {
    return p.x + hw > x && p.x - hw < x + 1 && p.y + h > y && p.y < y + 1 && p.z + hw > z && p.z - hw < z + 1;
  }
  private collides(p: THREE.Vector3, hw: number, h: number) {
    const x0 = Math.floor(p.x - hw), x1 = Math.floor(p.x + hw - 1e-6);
    const y0 = Math.floor(p.y), y1 = Math.floor(p.y + h - 1e-6);
    const z0 = Math.floor(p.z - hw), z1 = Math.floor(p.z + hw - 1e-6);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (this.solidAt(x, y, z)) return true;
    return false;
  }
  // Сдвиг тела по одной оси; возвращает true, если упёрлись
  private moveAxis(p: THREE.Vector3, hw: number, h: number, axis: 'x' | 'y' | 'z', d: number): boolean {
    if (!d) return false;
    const steps = Math.ceil(Math.abs(d) / 0.3);
    const s = d / steps;
    for (let i = 0; i < steps; i++) {
      p[axis] += s;
      if (this.collides(p, hw, h)) {
        if (axis === 'y') {
          p.y = s > 0 ? Math.floor(p.y + h) - h - 0.001 : Math.floor(p.y) + 1 + 0.0001;
        } else {
          const edge = s > 0 ? Math.floor(p[axis] + hw) - hw - 0.001 : Math.floor(p[axis] - hw) + 1 + hw + 0.001;
          p[axis] = edge;
        }
        return true;
      }
    }
    return false;
  }

  private raycast(): { x: number; y: number; z: number; nx: number; ny: number; nz: number; dist: number } | null {
    const o = this.camera.getWorldPosition(new THREE.Vector3());
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const inv = (v: number) => (Math.abs(v) < 1e-9 ? 1e30 : Math.abs(1 / v));
    const tdx = inv(d.x), tdy = inv(d.y), tdz = inv(d.z);
    let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx;
    let ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy;
    let tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= REACH) {
      const b = this.getBlock(x, y, z);
      if (b !== B.AIR && t > 0) return { x, y, z, nx, ny, nz, dist: t };
      if (tx < ty && tx < tz) {
        x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0;
      } else if (ty < tz) {
        y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0;
      } else {
        z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz;
      }
    }
    return null;
  }

  private rayMob(maxDist: number): Mob | null {
    const o = this.camera.getWorldPosition(new THREE.Vector3());
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    let best: Mob | null = null, bestT = maxDist;
    for (const m of this.mobs) {
      const min = [m.pos.x - m.hw, m.pos.y, m.pos.z - m.hw];
      const max = [m.pos.x + m.hw, m.pos.y + m.h, m.pos.z + m.hw];
      const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
      let t0 = 0, t1 = bestT, ok = true;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(dd[i]) < 1e-8) {
          if (oo[i] < min[i] || oo[i] > max[i]) { ok = false; break; }
          continue;
        }
        let a = (min[i] - oo[i]) / dd[i], b = (max[i] - oo[i]) / dd[i];
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < bestT) {
        best = m;
        bestT = t0;
      }
    }
    return best;
  }

  // ---------- кадр ----------
  private frame(dt: number) {
    this.streamChunks(this.touch ? 6 : 9);
    if (!this.paused && !this.dead && this.loading > 0.35) {
      this.updatePlayer(dt);
      this.updateAction(dt);
      this.updateMobs(dt);
      this.updateDrops(dt);
      this.spawnMobs(dt);
    }
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) this.pushHud(false);
  }

  private updatePlayer(dt: number) {
    let fx = 0, fz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fz -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) fx += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) fx -= 1;
    fx += this.moveX;
    fz += this.moveZ;
    const len = Math.hypot(fx, fz);
    if (len > 1) {
      fx /= len;
      fz /= len;
    }
    const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? SPRINT : WALK;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = (fx * cos - fz * sin) * speed;
    const wz = (-fx * sin - fz * cos) * speed;
    // плавный разгон, в воздухе управляем слабее
    const k = Math.min(1, dt * (this.onGround ? 14 : 4));
    this.vel.x += (wx - this.vel.x) * k;
    this.vel.z += (wz - this.vel.z) * k;
    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -40) this.vel.y = -40;
    if (this.wantJump && this.onGround) {
      this.vel.y = JUMP_V;
      this.onGround = false;
    }
    const bx = this.moveAxis(this.pos, PW, PH, 'x', this.vel.x * dt);
    const bz = this.moveAxis(this.pos, PW, PH, 'z', this.vel.z * dt);
    if (bx) this.vel.x = 0;
    if (bz) this.vel.z = 0;
    // на телефоне сам запрыгиваем на ступеньку в один блок
    if ((bx || bz) && this.onGround && this.touch && len > 0.3) {
      const fy = Math.floor(this.pos.y);
      const ax = Math.floor(this.pos.x + Math.sign(wx) * (PW + 0.2)), az = Math.floor(this.pos.z + Math.sign(wz) * (PW + 0.2));
      if (!this.solidAt(ax, fy + 1, az) && !this.solidAt(ax, fy + 2, az)) this.vel.y = JUMP_V;
    }
    const vy = this.vel.y;
    const by = this.moveAxis(this.pos, PW, PH, 'y', this.vel.y * dt);
    if (by) {
      if (vy < 0) {
        if (!this.onGround && vy < -15) this.damage(Math.floor((-vy - 13) / 2.5));
        this.onGround = true;
      }
      this.vel.y = 0;
    } else {
      this.onGround = false;
    }
    if (this.pos.y < -10) this.damage(MAX_HP);

    // восстановление здоровья
    this.sinceHurt += dt;
    if (this.sinceHurt > 6 && this.hp < MAX_HP) {
      this.regen += dt;
      if (this.regen > 4) {
        this.regen = 0;
        this.hp++;
        this.pushHud(true);
      }
    }
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }

  private updateAction(dt: number) {
    this.hitCd -= dt;
    const hit = this.raycast();
    const mob = this.rayMob(hit ? Math.min(hit.dist, 3.6) : 3.6);
    if (hit && !mob) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else this.highlight.visible = false;

    if (!this.action) {
      this.crack.visible = false;
      return;
    }
    if (mob) {
      this.mining = { key: '', t: 0 };
      this.crack.visible = false;
      if (this.hitCd <= 0) {
        this.hitCd = HIT_COOLDOWN;
        this.swing = 1;
        this.hitMob(mob);
      }
      return;
    }
    if (!hit) {
      this.mining = { key: '', t: 0 };
      this.crack.visible = false;
      if (this.hitCd <= 0) {
        this.hitCd = HIT_COOLDOWN;
        this.swing = 1;
      }
      return;
    }
    const b = this.getBlock(hit.x, hit.y, hit.z);
    const info = BLOCKS[b];
    if (!info || info.hardness === Infinity) {
      this.crack.visible = false;
      return;
    }
    const k = `${hit.x},${hit.y},${hit.z}`;
    if (this.mining.key !== k) this.mining = { key: k, t: 0 };
    this.mining.t += dt;
    if (this.swing <= 0.05) {
      this.swing = 1;
      this.cb.onSound('dig');
    }
    const p = Math.min(1, this.mining.t / info.hardness);
    this.crack.visible = true;
    this.crack.position.copy(this.highlight.position);
    this.crackMat.opacity = p * 0.6;
    if (p >= 1) {
      this.setBlock(hit.x, hit.y, hit.z, B.AIR);
      const drop = info.drop === undefined ? b : info.drop;
      if (drop !== B.AIR) this.spawnDrop(drop, hit.x + 0.5, hit.y + 0.3, hit.z + 0.5);
      this.mining = { key: '', t: 0 };
      this.crack.visible = false;
      this.cb.onSound('break');
    }
  }

  private spawnDrop(block: number, x: number, y: number, z: number) {
    let mat = this.dropMats.get(block);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: BLOCKS[block]?.color || '#fff' });
      this.dropMats.set(block, mat);
    }
    const mesh = new THREE.Mesh(this.dropGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.drops.push({ block, mesh, pos: new THREE.Vector3(x, y, z), vy: 2.5, age: 0 });
  }

  private updateDrops(dt: number) {
    const center = this.pos.clone();
    center.y += 0.9;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      const dist = d.pos.distanceTo(center);
      if (d.age > 0.35 && dist < 3) {
        // притягиваемся к игроку
        const dir = center.clone().sub(d.pos).normalize();
        d.pos.addScaledVector(dir, dt * 9);
        d.vy = 0;
      } else {
        d.vy -= 18 * dt;
        const ny = d.pos.y + d.vy * dt;
        if (this.solidAt(Math.floor(d.pos.x), Math.floor(ny - 0.14), Math.floor(d.pos.z))) {
          d.vy = 0;
          d.pos.y = Math.floor(ny - 0.14) + 1.14;
        } else d.pos.y = ny;
      }
      d.mesh.position.set(d.pos.x, d.pos.y + Math.sin(d.age * 3) * 0.06, d.pos.z);
      d.mesh.rotation.y += dt * 2;
      if (d.age > 0.35 && dist < 0.9) {
        this.inv[d.block] = (this.inv[d.block] || 0) + 1;
        if (BLOCKS[d.block]?.ore) {
          this.runOres++;
          this.cb.onOre(d.block);
        }
        this.cb.onSound('pickup');
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
        this.pushHud(true);
      } else if (d.age > 120) {
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }
  }

  // ---------- монстры ----------
  private makeMob(kind: MobKind, x: number, y: number, z: number): Mob {
    const g = new THREE.Group();
    const slime = kind === 'slime';
    const hw = slime ? 0.4 : 0.42, h = slime ? 0.8 : 1.6;
    const baseColor = new THREE.Color(slime ? '#6a3fb5' : '#7a4a2a');
    const bodyMat = new THREE.MeshBasicMaterial({ color: baseColor.clone() });
    const eyeMat = new THREE.MeshBasicMaterial({ color: slime ? '#ff4df0' : '#ff5a1f' });
    if (slime) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), bodyMat);
      body.position.y = 0.4;
      g.add(body);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), eyeMat);
        eye.position.set(s * 0.18, 0.52, -0.41);
        g.add(eye);
      }
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.0, 0.6), bodyMat);
      body.position.y = 0.9;
      g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.55), bodyMat);
      head.position.set(0, 1.55, -0.05);
      g.add(head);
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.4, 0.3), bodyMat);
        leg.position.set(s * 0.22, 0.2, 0);
        g.add(leg);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), eyeMat);
        eye.position.set(s * 0.14, 1.6, -0.34);
        g.add(eye);
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), new THREE.MeshBasicMaterial({ color: '#ddd2b8' }));
        horn.position.set(s * 0.26, 1.85, -0.05);
        g.add(horn);
      }
    }
    // полоска здоровья над головой
    const barGroup = new THREE.Group();
    barGroup.position.y = h + 0.35;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.09), new THREE.MeshBasicMaterial({ color: '#300', depthTest: false }));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.09), new THREE.MeshBasicMaterial({ color: '#3f3', depthTest: false }));
    bar.position.z = 0.001;
    bg.renderOrder = bar.renderOrder = 10;
    barGroup.add(bg, bar);
    barGroup.visible = false;
    g.add(barGroup);
    g.position.set(x, y, z);
    this.scene.add(g);
    const maxHp = slime ? 4 : 10;
    return {
      kind, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), hp: maxHp, maxHp, hw, h,
      dmg: slime ? 1 : 2, speed: slime ? 3.2 : 2.1, group: g, bodyMat, baseColor, bar, barGroup,
      onGround: false, cooldown: 1, hop: Math.random(), wander: 0, wanderDir: Math.random() * Math.PI * 2, hurt: 0,
    };
  }

  private removeMob(m: Mob) {
    this.scene.remove(m.group);
    m.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
    });
  }

  private spawnMobs(dt: number) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 1.6;
    // далёких убираем
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      if (this.mobs[i].pos.distanceTo(this.pos) > 42) {
        this.removeMob(this.mobs[i]);
        this.mobs.splice(i, 1);
      }
    }
    if (this.mobs.length >= MAX_MOBS) return;
    for (let attempt = 0; attempt < 14; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = 9 + Math.random() * 15;
      const x = Math.floor(this.pos.x + Math.cos(a) * r), z = Math.floor(this.pos.z + Math.sin(a) * r);
      const top = this.topAt(x, z);
      const yStart = Math.min(top - 3, Math.floor(this.pos.y) + 8);
      for (let y = yStart; y > Math.max(3, Math.floor(this.pos.y) - 14); y--) {
        if (!this.solidAt(x, y - 1, z) || this.solidAt(x, y, z) || this.solidAt(x, y + 1, z)) continue;
        if (this.skyLight(x, y, z) > 0.05) break; // только в тёмных пещерах
        const kind: MobKind = Math.random() < (y < 24 ? 0.45 : 0.25) && !this.solidAt(x, y + 2, z) ? 'brute' : 'slime';
        this.mobs.push(this.makeMob(kind, x + 0.5, y + 0.01, z + 0.5));
        return;
      }
    }
  }

  private hitMob(m: Mob) {
    m.hp -= PICK_DMG;
    m.hurt = 0.25;
    const dir = m.pos.clone().sub(this.pos).setY(0).normalize();
    m.vel.x = dir.x * 7;
    m.vel.z = dir.z * 7;
    m.vel.y = 4.5;
    m.barGroup.visible = true;
    this.cb.onSound('hit');
    if (m.hp <= 0) {
      this.removeMob(m);
      this.mobs = this.mobs.filter((x) => x !== m);
      this.runKills++;
      this.cb.onKill(m.kind);
      this.cb.onSound('kill');
      // за громилу иногда выпадает железо
      if (m.kind === 'brute' && Math.random() < 0.5) this.spawnDrop(B.IRON, m.pos.x, m.pos.y + 0.5, m.pos.z);
      this.pushHud(true);
    }
  }

  private damage(n: number) {
    if (n <= 0 || this.dead) return;
    this.hp = Math.max(0, this.hp - n);
    this.sinceHurt = 0;
    this.regen = 0;
    this.hurtFlash = 0.35;
    this.cb.onSound('hurt');
    this.cb.onHurt(this.hp);
    if (this.hp <= 0) {
      this.dead = true;
      this.action = false;
      this.crack.visible = false;
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
      this.cb.onDeath();
    }
    this.pushHud(true);
  }

  private updateMobs(dt: number) {
    const lightHere = (p: THREE.Vector3) => {
      const sky = this.skyLight(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z));
      const d = p.distanceTo(this.pos);
      const torch = Math.pow(Math.max(0, 1 - d / 13), 1.3);
      return Math.min(1, Math.max(sky, torch) + 0.06);
    };
    for (const m of this.mobs) {
      const to = this.pos.clone().sub(m.pos);
      const dist = to.length();
      const hdist = Math.hypot(to.x, to.z);
      const chase = dist < 16;
      let dirX = 0, dirZ = 0;
      if (chase && hdist > 0.01) {
        dirX = to.x / hdist;
        dirZ = to.z / hdist;
      } else {
        m.wander -= dt;
        if (m.wander <= 0) {
          m.wander = 2 + Math.random() * 3;
          m.wanderDir = Math.random() < 0.3 ? NaN : Math.random() * Math.PI * 2;
        }
        if (!Number.isNaN(m.wanderDir)) {
          dirX = Math.cos(m.wanderDir) * 0.5;
          dirZ = Math.sin(m.wanderDir) * 0.5;
        }
      }
      m.hurt -= dt;
      m.cooldown -= dt;
      if (m.kind === 'slime') {
        // слизень прыгает рывками
        if (m.onGround && m.hurt <= 0) {
          m.vel.x *= 0.6;
          m.vel.z *= 0.6;
          m.hop -= dt;
          if (m.hop <= 0 && (dirX || dirZ)) {
            m.hop = chase ? 0.7 + Math.random() * 0.4 : 1.5 + Math.random();
            m.vel.y = 6.2;
            m.vel.x = dirX * m.speed;
            m.vel.z = dirZ * m.speed;
          }
        }
      } else if (m.hurt <= 0) {
        const k = Math.min(1, dt * 8);
        m.vel.x += (dirX * m.speed - m.vel.x) * k;
        m.vel.z += (dirZ * m.speed - m.vel.z) * k;
      }
      m.vel.y -= GRAVITY * dt;
      if (m.vel.y < -30) m.vel.y = -30;
      const bx = this.moveAxis(m.pos, m.hw, m.h, 'x', m.vel.x * dt);
      const bz = this.moveAxis(m.pos, m.hw, m.h, 'z', m.vel.z * dt);
      if ((bx || bz) && m.onGround && m.kind === 'brute') m.vel.y = 7.6;
      const by = this.moveAxis(m.pos, m.hw, m.h, 'y', m.vel.y * dt);
      if (by) {
        m.onGround = m.vel.y < 0;
        m.vel.y = 0;
      } else m.onGround = false;

      // атака
      const vOverlap = this.pos.y < m.pos.y + m.h && this.pos.y + PH > m.pos.y;
      if (hdist < m.hw + PW + 0.45 && vOverlap && m.cooldown <= 0) {
        m.cooldown = m.kind === 'slime' ? 1.0 : 1.3;
        this.damage(m.dmg);
        if (hdist > 0.01) {
          this.vel.x += (to.x / hdist) * 6;
          this.vel.z += (to.z / hdist) * 6;
        }
        this.vel.y = Math.max(this.vel.y, 4);
      }

      // внешний вид
      m.group.position.copy(m.pos);
      if (hdist > 0.01 && chase) m.group.rotation.y = Math.atan2(-to.x, -to.z);
      if (m.kind === 'slime') {
        const sq = m.onGround ? 1 : 1.15;
        m.group.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      }
      const l = lightHere(m.pos);
      if (m.hurt > 0) m.bodyMat.color.setRGB(1, 0.2, 0.2);
      else m.bodyMat.color.copy(m.baseColor).multiplyScalar(l);
      m.bar.scale.x = Math.max(0.001, m.hp / m.maxHp);
      m.bar.position.x = -0.4 * (1 - m.hp / m.maxHp);
      m.barGroup.quaternion.copy(m.group.quaternion).invert().multiply(this.camera.quaternion);
    }
  }

  // ---------- камера и HUD ----------
  private updateCamera(dt: number) {
    this.camera.position.set(this.pos.x, this.pos.y + EYE, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    const ex = Math.floor(this.pos.x), ez = Math.floor(this.pos.z);
    const under = this.pos.y + EYE < this.topAt(ex, ez) - 1;
    this.underT += ((under ? 1 : 0) - this.underT) * Math.min(1, dt * 2);
    const fogC = SKY.clone().lerp(CAVE, this.underT);
    (this.scene.background as THREE.Color).copy(fogC);
    const far = this.radius * CHUNK - 4;
    const near = THREE.MathUtils.lerp(far * 0.55, 3, this.underT);
    const fFar = THREE.MathUtils.lerp(far, 22, this.underT);
    const u = this.material.uniforms;
    (u.fogColor.value as THREE.Color).copy(fogC);
    u.fogNear.value = near;
    u.fogFar.value = fFar;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(fogC);
    fog.near = near;
    fog.far = fFar;

    // взмах кирки
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 4.5);
    const s = Math.sin(this.swing * Math.PI);
    const bob = this.onGround ? Math.sin(performance.now() / 140) * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / WALK) * 0.02 : 0;
    this.pick.position.set(0.36, -0.34 + bob - s * 0.05, -0.75 + s * 0.08);
    this.pick.rotation.set(-0.2 - s * 1.1, -0.5, 0.35);
  }

  private buildPickaxe(): THREE.Group {
    const g = new THREE.Group();
    const wood = new THREE.MeshBasicMaterial({ color: '#8a5a32', depthTest: false });
    const metal = new THREE.MeshBasicMaterial({ color: '#c9d3dd', depthTest: false });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), wood);
    handle.position.y = 0.05;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.07), metal);
    head.position.y = 0.3;
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), metal);
    tipL.position.set(-0.2, 0.27, 0);
    const tipR = tipL.clone();
    tipR.position.x = 0.2;
    for (const m of [handle, head, tipL, tipR]) {
      m.renderOrder = 20;
      g.add(m);
    }
    g.scale.setScalar(0.55);
    return g;
  }

  private pushHud(force: boolean) {
    if (!force && this.hudTimer > 0) return;
    this.hudTimer = 0.12;
    const hit = !this.dead && !this.paused ? this.raycast() : null;
    const b = hit ? this.getBlock(hit.x, hit.y, hit.z) : 0;
    const info = BLOCKS[b];
    const mob = !this.dead && !this.paused ? this.rayMob(hit ? Math.min(hit.dist, 3.6) : 3.6) : null;
    const top = this.topAt(Math.floor(this.pos.x), Math.floor(this.pos.z));
    this.cb.onHud({
      hp: this.hp,
      inv: { ...this.inv },
      selected: this.selected,
      ores: this.runOres,
      kills: this.runKills,
      mining: info && this.mining.key ? Math.min(1, this.mining.t / info.hardness) : 0,
      target: mob ? `${mob.kind === 'slime' ? 'Слизень' : 'Громила'} ${Math.max(0, mob.hp)}/${mob.maxHp} ❤` : info ? info.name : '',
      underground: this.underT > 0.5,
      depth: Math.max(0, Math.round(top - this.pos.y)),
      loading: this.loading,
    });
  }

  get hurt() {
    return this.hurtFlash > 0;
  }
  get isPaused() {
    return this.paused;
  }
  get wasLocked() {
    return this.everLocked;
  }

  private resize() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}


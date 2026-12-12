// 2D Undertale Overworld Renderer & Interaction Engine (with Offscreen Room Cache for 60fps+)
import { getElementInfo } from '../game/elements.js';

export const WORLD_W = 1200;
export const WORLD_H = 920;
const GATE_POS = { x: 600, y: 112 };
const NPC_POS = { x: 455, y: 138 };
const PLAYER_SPAWN = { x: 600, y: 790 };

const SPRITE_BASE = './assets/undertale/sprites/';
const TEXTURE_BASE = './assets/undertale/textures/';

function loadImage(src, onLoad) {
  const img = new Image();
  if (onLoad) img.onload = onLoad;
  img.src = src;
  return img;
}

const CHARACTER_SPRITES = {
  frisk: {
    down: ['frisk_down_0.png', 'frisk_down_1.png', 'frisk_down_2.png', 'frisk_down_3.png'],
    up: ['frisk_up_0.png', 'frisk_up_1.png', 'frisk_up_2.png', 'frisk_up_3.png'],
    left: ['frisk_left_0.png', 'frisk_left_1.png', 'frisk_left_2.png', 'frisk_left_3.png'],
    right: ['frisk_right_0.png', 'frisk_right_1.png', 'frisk_right_2.png', 'frisk_right_3.png'],
  },
  sans: {
    down: ['sans_ow_down_0.png', 'sans_ow_down_1.png', 'sans_ow_down_2.png', 'sans_ow_down_3.png'],
    up: ['sans_ow_up_0.png', 'sans_ow_up_1.png', 'sans_ow_up_0.png', 'sans_ow_up_1.png'],
    left: ['sans_ow_left_0.png', 'sans_ow_left_1.png', 'sans_ow_left_2.png', 'sans_ow_left_1.png'],
    right: ['sans_ow_right_2.png', 'sans_ow_right_3.png', 'sans_ow_right_2.png', 'sans_ow_right_3.png'],
  },
  papyrus: {
    down: ['papyrus_ow_down_0.png', 'papyrus_ow_down_1.png', 'papyrus_ow_down_2.png', 'papyrus_ow_down_3.png'],
    up: ['papyrus_ow_down_0.png', 'papyrus_ow_down_1.png', 'papyrus_ow_down_2.png', 'papyrus_ow_down_3.png'],
    left: ['papyrus_ow_left_1.png', 'papyrus_ow_left_2.png', 'papyrus_ow_left_3.png', 'papyrus_ow_left_2.png'],
    right: ['papyrus_ow_right_2.png', 'papyrus_ow_down_0.png', 'papyrus_ow_right_2.png', 'papyrus_ow_down_2.png'],
  },
};

const THEME_PALETTES = {
  ruins: {
    bg: '#180c20',
    floorA: '#351c42',
    floorB: '#2d1738',
    path: '#4b285c',
    wallTop: '#6b3a7f',
    wallFace: '#482459',
    accent: '#f7d547',
    trim: '#9d62b5',
  },
  snowdin: {
    bg: '#0c1828',
    floorA: '#d9ecff',
    floorB: '#c5def7',
    path: '#8fb4db',
    wallTop: '#244b70',
    wallFace: '#16314a',
    accent: '#5ce1e6',
    trim: '#76a9d6',
  },
  waterfall: {
    bg: '#07131f',
    floorA: '#13283d',
    floorB: '#102133',
    path: '#1d405c',
    wallTop: '#225973',
    wallFace: '#123647',
    accent: '#39e5ff',
    trim: '#4cc9f0',
  },
};

export class World2D {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.onCollectCard = callbacks.onCollectCard || (() => {});
    this.onEnterGate = callbacks.onEnterGate || (() => {});
    this.onNpcInteract = callbacks.onNpcInteract || (() => {});
    this.onNearestChange = callbacks.onNearestChange || (() => {});

    this.characterId = 'frisk';
    this.theme = 'ruins';
    this.npcId = 'toriel';
    this.cards = [];
    this.gateUnlocked = false;
    this.hintSymbol = null;
    this.nearestCard = null;

    this.player = {
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      dir: 'up',
      walkTimer: 0,
      frame: 0,
    };

    this.inputVec = { x: 0, y: 0 };
    this.keys = new Set();
    this.camera = { x: WORLD_W / 2, y: WORLD_H / 2, scale: 1, viewW: 1280, viewH: 720 };
    this.hoveredCardUid = null;
    this.particles = [];
    this.ambientParticles = [];
    this.gateOpenProgress = 0;
    this.time = 0;
    this.gateCooldown = 0;

    // Offscreen room cache for lag-free rendering
    this.roomCache = document.createElement('canvas');
    this.roomCache.width = WORLD_W;
    this.roomCache.height = WORLD_H;
    this.roomCacheDirty = true;

    this.spriteCache = new Map();
    this.textureCache = new Map();
    this.preloadSprites();
    this.preloadTextures();
    this.initAmbientParticles();
    this.bindEvents();
  }

  getSprite(filename) {
    if (!this.spriteCache.has(filename)) {
      this.spriteCache.set(filename, loadImage(SPRITE_BASE + filename));
    }
    return this.spriteCache.get(filename);
  }

  preloadTextures() {
    ['ruins_floor', 'ruins_wall', 'snowdin_floor', 'snowdin_wall', 'waterfall_floor', 'waterfall_wall'].forEach(
      (name) => {
        this.textureCache.set(
          name,
          loadImage(`${TEXTURE_BASE}${name}.png`, () => {
            this.roomCacheDirty = true;
          })
        );
      }
    );
  }

  preloadSprites() {
    for (const dirs of Object.values(CHARACTER_SPRITES)) {
      for (const frames of Object.values(dirs)) {
        for (const f of frames) this.getSprite(f);
      }
    }
    [
      'toriel_ow_down_0.png',
      'toriel_ow_down_1.png',
      'flowey_ow_0.png',
      'flowey_ow_1.png',
      'froggit_0.png',
      'froggit_1.png',
      'napstablook_0.png',
      'napstablook_1.png',
      'sleepdog_0.png',
      'sleepdog_1.png',
      'temmie_0.png',
      'temmie_1.png',
      'savepoint_0.png',
      'savepoint_1.png',
      'spider_donut.png',
      'heart_red_1.png',
      'btn_save_0.png',
      'btn_save_1.png',
      'starburst.png',
    ].forEach((f) => this.getSprite(f));
  }

  initAmbientParticles() {
    this.ambientParticles = Array.from({ length: 22 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      speed: 14 + Math.random() * 20,
      size: 3 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  bindEvents() {
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        this.keys.add(e.code);
      }
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this.screenToWorld(e.clientX, e.clientY);
      const hit = this.findCardAt(pt.x, pt.y);
      this.hoveredCardUid = hit ? hit.uid : null;
      this.canvas.style.cursor = hit || this.isPointOnGate(pt.x, pt.y) ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const pt = this.screenToWorld(e.clientX, e.clientY);
      const hit = this.findCardAt(pt.x, pt.y);
      if (hit) {
        this.spawnBurst(hit.x, hit.y, '#ffe66d', 10);
        this.onCollectCard(hit.uid);
        return;
      }
      if (this.isPointOnNpc(pt.x, pt.y)) {
        this.onNpcInteract();
        return;
      }
      if (this.gateUnlocked && this.isPointOnGate(pt.x, pt.y)) {
        this.onEnterGate();
      }
    });
  }

  setJoystickVector(x, y) {
    this.inputVec.x = x;
    this.inputVec.y = y;
  }

  setCharacter(characterId) {
    if (CHARACTER_SPRITES[characterId]) {
      this.characterId = characterId;
    }
  }

  loadLevel(level, cards) {
    this.theme = level.theme || 'ruins';
    this.npcId = level.npc || 'toriel';
    this.cards = cards;
    this.gateUnlocked = false;
    this.gateOpenProgress = 0;
    this.hintSymbol = null;
    this.nearestCard = null;
    this.onNearestChange(null);
    this.particles = [];
    this.player.x = PLAYER_SPAWN.x;
    this.player.y = PLAYER_SPAWN.y;
    this.player.dir = 'up';
    this.gateCooldown = 0;
    this.roomCacheDirty = true;
  }

  syncCards(cards, gateUnlocked, hintSymbol = null) {
    this.cards = cards;
    this.gateUnlocked = gateUnlocked;
    this.hintSymbol = hintSymbol;
  }

  pickNearestCard() {
    if (this.nearestCard && !this.nearestCard.collected) {
      this.spawnBurst(this.nearestCard.x, this.nearestCard.y, '#ffe66d', 12);
      this.onCollectCard(this.nearestCard.uid);
      return true;
    }
    return false;
  }

  worldToScreen(wx, wy) {
    const rect = this.canvas.getBoundingClientRect();
    const { x, y, scale, viewW, viewH } = this.camera;
    return {
      x: rect.left + (wx - x) * scale + viewW / 2,
      y: rect.top + (wy - y) * scale + viewH / 2,
    };
  }

  spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 50 + Math.random() * 100;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        color,
        size: 4 + Math.random() * 4,
      });
    }
  }

  resize() {
    // Cap DPR at 1.5 for crisp pixel art & smooth 60fps on high-DPI mobile screens
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  computeCamera(viewW, viewH) {
    const isNarrow = viewW < 720;
    const usableH = isNarrow ? viewH : Math.max(360, viewH - 160);
    const minScale = Math.min(viewW / WORLD_W, usableH / WORLD_H);
    const scale = isNarrow ? Math.max(minScale * 1.45, 0.56) : Math.max(minScale * 0.96, 0.52);

    const visibleW = viewW / scale;
    const visibleH = viewH / scale;

    let camX = WORLD_W / 2;
    let camY = isNarrow ? WORLD_H / 2 : WORLD_H / 2 + 12;

    if (visibleW < WORLD_W) {
      const halfW = visibleW / 2;
      camX = Math.max(halfW, Math.min(WORLD_W - halfW, this.player.x));
    }
    if (visibleH < WORLD_H) {
      const halfH = visibleH / 2;
      camY = Math.max(halfH, Math.min(WORLD_H - halfH, this.player.y - 30));
    }

    this.camera = { x: camX, y: camY, scale, viewW, viewH };
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { x, y, scale, viewW, viewH } = this.camera;
    return {
      x: (sx - viewW / 2) / scale + x,
      y: (sy - viewH / 2) / scale + y,
    };
  }

  findCardAt(wx, wy) {
    for (const c of this.cards) {
      if (c.collected) continue;
      if (Math.abs(wx - c.x) <= 44 && Math.abs(wy - c.y) <= 50) {
        return c;
      }
    }
    return null;
  }

  isPointOnGate(wx, wy) {
    return Math.abs(wx - GATE_POS.x) <= 85 && Math.abs(wy - GATE_POS.y) <= 70;
  }

  isPointOnNpc(wx, wy) {
    return Math.abs(wx - NPC_POS.x) <= 36 && Math.abs(wy - NPC_POS.y) <= 45;
  }

  update(dt) {
    this.time += dt;
    if (this.gateCooldown > 0) this.gateCooldown -= dt;

    let dx = this.inputVec.x;
    let dy = this.inputVec.y;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    const len = Math.hypot(dx, dy);
    if (len > 0.08) {
      const nx = dx / Math.max(1, len);
      const ny = dy / Math.max(1, len);
      const speed = 285;
      this.player.x = Math.max(92, Math.min(WORLD_W - 92, this.player.x + nx * speed * dt));
      this.player.y = Math.max(125, Math.min(WORLD_H - 72, this.player.y + ny * speed * dt));

      if (Math.abs(nx) > Math.abs(ny)) {
        this.player.dir = nx < 0 ? 'left' : 'right';
      } else {
        this.player.dir = ny < 0 ? 'up' : 'down';
      }

      this.player.walkTimer += dt;
      if (this.player.walkTimer >= 0.14) {
        this.player.walkTimer = 0;
        this.player.frame = (this.player.frame + 1) % 4;
      }
    } else {
      this.player.frame = 0;
      this.player.walkTimer = 0;
    }

    let closest = null;
    let closestDist = 84;
    for (const c of this.cards) {
      if (c.collected) continue;
      const d = Math.hypot(this.player.x - c.x, this.player.y - c.y);
      if (d < closestDist) {
        closestDist = d;
        closest = c;
      }
    }
    if ((this.nearestCard?.uid || null) !== (closest?.uid || null)) {
      this.nearestCard = closest;
      this.onNearestChange(closest);
    }

    const targetOpen = this.gateUnlocked ? 1 : 0;
    this.gateOpenProgress += (targetOpen - this.gateOpenProgress) * Math.min(1, dt * 5);

    if (this.gateUnlocked && this.gateCooldown <= 0) {
      if (Math.hypot(this.player.x - GATE_POS.x, this.player.y - (GATE_POS.y + 35)) < 68) {
        this.gateCooldown = 1.5;
        this.onEnterGate();
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (const ap of this.ambientParticles) {
      ap.y += ap.speed * dt * (this.theme === 'snowdin' ? 1 : -0.4);
      ap.x += Math.sin(this.time * 1.5 + ap.phase) * 10 * dt;
      if (ap.y > WORLD_H) ap.y = 0;
      if (ap.y < 0) ap.y = WORLD_H;
    }
  }

  buildRoomCache() {
    const ctx = this.roomCache.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const pal = THEME_PALETTES[this.theme] || THEME_PALETTES.ruins;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Textured floor
    const floorImg = this.textureCache.get(`${this.theme}_floor`);
    if (floorImg && floorImg.complete && floorImg.naturalWidth > 0) {
      ctx.fillStyle = ctx.createPattern(floorImg, 'repeat');
      ctx.fillRect(56, 136, WORLD_W - 112, WORLD_H - 176);
    } else {
      ctx.fillStyle = pal.floorA;
      ctx.fillRect(56, 136, WORLD_W - 112, WORLD_H - 176);
    }

    // Center Undertale ceremonial carpet / path leading to Gate
    ctx.fillStyle = pal.path;
    ctx.fillRect(WORLD_W / 2 - 74, 136, 148, WORLD_H - 190);
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 4;
    ctx.strokeRect(WORLD_W / 2 - 74, 136, 148, WORLD_H - 190);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(WORLD_W / 2 - 64, 144, 128, WORLD_H - 206);

    // Cross-hallway wings
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(100, 460, WORLD_W - 200, 96);
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 3;
    ctx.strokeRect(100, 460, WORLD_W - 200, 96);

    // Textured walls
    const wallImg = this.textureCache.get(`${this.theme}_wall`);
    const wallPat =
      wallImg && wallImg.complete && wallImg.naturalWidth > 0 ? ctx.createPattern(wallImg, 'repeat') : null;
    ctx.fillStyle = wallPat || pal.wallTop;
    ctx.fillRect(36, 20, WORLD_W - 72, 120);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(36, 108, WORLD_W - 72, 32);

    ctx.fillStyle = wallPat || pal.wallFace;
    ctx.fillRect(32, 20, 32, WORLD_H - 48);
    ctx.fillRect(WORLD_W - 64, 20, 32, WORLD_H - 48);
    ctx.fillRect(32, WORLD_H - 44, WORLD_W - 64, 28);

    // Static Room Props
    if (this.theme === 'ruins') {
      // Ruins arched windows on top wall
      [210, 360, 840, 990].forEach((wx) => {
        ctx.fillStyle = '#14081c';
        ctx.fillRect(wx - 22, 42, 44, 52);
        ctx.strokeStyle = '#9d62b5';
        ctx.lineWidth = 3;
        ctx.strokeRect(wx - 22, 42, 44, 52);
      });

      // Stone pillars
      [[295, 220], [905, 220], [295, 510], [905, 510]].forEach(([px, py]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(px - 22, py + 24, 44, 12);
        ctx.fillStyle = '#5b2e70';
        ctx.fillRect(px - 20, py - 42, 40, 70);
        ctx.strokeStyle = '#9d62b5';
        ctx.lineWidth = 3;
        ctx.strokeRect(px - 20, py - 42, 40, 70);
      });

      // Buttercup flower patches & puzzle switches
      [[135, 220], [165, 238], [1045, 225], [1070, 245]].forEach(([fx, fy]) => {
        ctx.fillStyle = '#2d6a4f';
        ctx.fillRect(fx - 8, fy, 16, 10);
        ctx.fillStyle = '#ffe66d';
        ctx.fillRect(fx - 5, fy - 5, 10, 7);
      });
      [[520, 300], [680, 300]].forEach(([sx, sy]) => {
        ctx.fillStyle = '#2c1638';
        ctx.fillRect(sx - 14, sy - 14, 28, 28);
        ctx.strokeStyle = '#f7d547';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - 14, sy - 14, 28, 28);
      });
    } else if (this.theme === 'snowdin') {
      // Snowy pine trees
      [[115, 210], [1085, 210], [115, 720], [1085, 720], [300, 225], [900, 225]].forEach(([tx, ty]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(tx - 24, ty + 28, 48, 10);
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(tx - 6, ty + 14, 12, 18);
        ctx.fillStyle = '#1b4332';
        ctx.fillRect(tx - 26, ty - 4, 52, 22);
        ctx.fillRect(tx - 18, ty - 22, 36, 20);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(tx - 18, ty - 24, 36, 7);
        ctx.fillRect(tx - 26, ty - 6, 52, 6);
      });
      // Lantern posts & frozen pond
      [[515, 240], [685, 240], [515, 670], [685, 670]].forEach(([lx, ly]) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(lx - 4, ly - 32, 8, 44);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(lx - 8, ly - 44, 16, 14);
      });
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(250, 480, 120, 56);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(250, 480, 120, 56);
    } else if (this.theme === 'waterfall') {
      // Underground water stream & wooden bridges
      ctx.fillStyle = '#0e4f6e';
      ctx.fillRect(72, 476, WORLD_W - 144, 64);
      ctx.fillStyle = 'rgba(57, 229, 255, 0.25)';
      ctx.fillRect(72, 486, WORLD_W - 144, 12);
      [280, 600, 920].forEach((bx) => {
        ctx.fillStyle = '#6b4226';
        ctx.fillRect(bx - 48, 466, 96, 84);
        ctx.strokeStyle = '#3b2110';
        ctx.lineWidth = 3;
        for (let py = 472; py < 546; py += 14) {
          ctx.strokeRect(bx - 46, py, 92, 12);
        }
      });
    }

    this.roomCacheDirty = false;
  }

  render() {
    this.resize();
    if (this.roomCacheDirty) this.buildRoomCache();

    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    this.computeCamera(viewW, viewH);

    const ctx = this.ctx;
    const pal = THEME_PALETTES[this.theme] || THEME_PALETTES.ruins;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(this.camera.scale, this.camera.scale);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1-draw blit of cached static room
    ctx.drawImage(this.roomCache, 0, 0);

    // Animated room sprites (authentic UT Froggit, Flowey, SleepDog, Temmie, Napstablook, SavePoint)
    this.drawRoomAnimatedSprites(ctx);
    this.drawGate(ctx, pal);
    this.drawNpc(ctx);
    this.drawCards(ctx);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawAmbient(ctx, pal);

    ctx.restore();
  }

  drawRoomAnimatedSprites(ctx) {
    const f2 = Math.floor(this.time * 2) % 2;
    const saveSprite = this.getSprite(f2 === 0 ? 'savepoint_0.png' : 'savepoint_1.png');
    if (saveSprite.complete && saveSprite.naturalWidth > 0) {
      ctx.drawImage(saveSprite, 690, 720, 34, 34);
    }

    if (this.theme === 'ruins') {
      // Animated torch flames on pillars
      const flicker = Math.sin(this.time * 12) * 2;
      [[295, 220], [905, 220], [295, 510], [905, 510]].forEach(([px, py]) => {
        ctx.fillStyle = '#ff9f1c';
        ctx.fillRect(px - 6, py - 56 + flicker * 0.4, 12, 12);
        ctx.fillStyle = '#ffe66d';
        ctx.fillRect(px - 3, py - 52, 6, 8);
      });
      const froggit = this.getSprite(f2 === 0 ? 'froggit_0.png' : 'froggit_1.png');
      if (froggit.complete && froggit.naturalWidth > 0) ctx.drawImage(froggit, 110, 340, 44, 42);
      const flowey = this.getSprite(f2 === 0 ? 'flowey_ow_0.png' : 'flowey_ow_1.png');
      if (flowey.complete && flowey.naturalWidth > 0) ctx.drawImage(flowey, 1020, 210, 36, 36);
      const donut = this.getSprite('spider_donut.png');
      if (donut.complete && donut.naturalWidth > 0) ctx.drawImage(donut, 505, 725, 32, 32);
    } else if (this.theme === 'snowdin') {
      const dog = this.getSprite(f2 === 0 ? 'sleepdog_0.png' : 'sleepdog_1.png');
      if (dog.complete && dog.naturalWidth > 0) ctx.drawImage(dog, 710, 220, 46, 36);
    } else if (this.theme === 'waterfall') {
      const temmie = this.getSprite(f2 === 0 ? 'temmie_0.png' : 'temmie_1.png');
      if (temmie.complete && temmie.naturalWidth > 0) ctx.drawImage(temmie, 110, 220, 42, 42);
      const blooky = this.getSprite(f2 === 0 ? 'napstablook_0.png' : 'napstablook_1.png');
      if (blooky.complete && blooky.naturalWidth > 0) {
        ctx.drawImage(blooky, 1025, 220 + Math.sin(this.time * 2.5) * 6, 38, 48);
      }
      // Glowing Echo Flowers
      [[140, 680], [1060, 680]].forEach(([cx, cy]) => {
        ctx.fillStyle = '#39e5ff';
        ctx.fillRect(cx - 8, cy - 12, 16, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 4, cy - 8, 8, 8);
      });
    }
  }

  drawGate(ctx, pal) {
    const gx = GATE_POS.x;
    const gy = GATE_POS.y;

    ctx.fillStyle = '#111111';
    ctx.fillRect(gx - 78, gy - 68, 156, 118);
    ctx.strokeStyle = this.gateUnlocked ? '#ffe66d' : pal.trim;
    ctx.lineWidth = 6;
    ctx.strokeRect(gx - 78, gy - 68, 156, 118);

    if (this.gateOpenProgress > 0.08) {
      const saveImg = this.getSprite(Math.floor(this.time * 4) % 2 === 0 ? 'btn_save_0.png' : 'btn_save_1.png');
      const starImg = this.getSprite('starburst.png');
      ctx.save();
      ctx.translate(gx, gy - 8);
      ctx.globalAlpha = Math.min(1, this.gateOpenProgress);
      if (starImg.complete) {
        ctx.save();
        ctx.rotate(this.time * 1.4);
        ctx.drawImage(starImg, -36, -36, 72, 72);
        ctx.restore();
      }
      if (saveImg.complete) ctx.drawImage(saveImg, -22, -22, 44, 44);
      ctx.restore();
    }

    const slide = this.gateOpenProgress * 58;
    ctx.fillStyle = '#2d1c3a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.fillRect(gx - 72 - slide, gy - 62, 70, 108);
    ctx.strokeRect(gx - 72 - slide, gy - 62, 70, 108);
    ctx.fillRect(gx + 2 + slide, gy - 62, 70, 108);
    ctx.strokeRect(gx + 2 + slide, gy - 62, 70, 108);

    ctx.font = 'bold 17px DeterminationMono, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#050508';
    ctx.fillRect(gx - 72, gy - 96, 144, 22);
    ctx.fillStyle = this.gateUnlocked ? '#ffe66d' : '#ffffff';
    ctx.fillText(this.gateUnlocked ? 'SAVE / ENTER' : 'LOCKED GATE', gx, gy - 79);
  }

  drawNpc(ctx) {
    const spriteName =
      this.npcId === 'toriel'
        ? Math.floor(this.time * 2) % 2 === 0
          ? 'toriel_ow_down_0.png'
          : 'toriel_ow_down_1.png'
        : this.npcId === 'papyrus'
        ? 'papyrus_ow_down_0.png'
        : 'sans_ow_down_0.png';

    const img = this.getSprite(spriteName);
    const bob = Math.sin(this.time * 3) * 2;
    if (img.complete && img.naturalWidth > 0) {
      const h = 68;
      const w = (img.naturalWidth / img.naturalHeight) * h;
      ctx.drawImage(img, NPC_POS.x - w / 2, NPC_POS.y - h / 2 + bob, w, h);
    }
  }

  drawCards(ctx) {
    for (const card of this.cards) {
      if (card.collected) continue;
      const el = getElementInfo(card.symbol);
      const isHint = this.hintSymbol && card.symbol === this.hintSymbol;
      const isHover = this.hoveredCardUid === card.uid;
      const isNearest = this.nearestCard && this.nearestCard.uid === card.uid;
      const bob = Math.sin(this.time * 2.6 + card.x * 0.02) * 3;

      const cx = card.x;
      const cy = card.y + bob;
      const w = 84;
      const h = 94;

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cx - w / 2 + 4, cy + h / 2 - 4, w - 8, 8);

      if (isHint || isHover || isNearest) {
        ctx.strokeStyle = isNearest || isHint ? '#ffe66d' : '#5ce1e6';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - w / 2 - 5, cy - h / 2 - 5, w + 10, h + 10);
      }

      ctx.fillStyle = '#09090d';
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeStyle = el?.color || '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);

      ctx.font = 'bold 14px DeterminationMono, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = el?.accent || '#ffe66d';
      ctx.fillText(String(el?.number ?? ''), cx - w / 2 + 7, cy - h / 2 + 18);

      ctx.font = 'bold 28px DeterminationSans, DeterminationMono, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(card.symbol, cx, cy + 6);

      // Larger, sharper pixel Chinese text ("中文字dp多一點，像素字")
      ctx.font = 'bold 18px Cubic11, monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText(el?.zhName || '', cx + 1, cy + h / 2 - 11);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(el?.zhName || '', cx, cy + h / 2 - 12);

      if (isNearest) {
        const py = cy - h / 2 - 26 + Math.sin(this.time * 6) * 2;
        ctx.fillStyle = '#050508';
        ctx.fillRect(cx - 44, py - 14, 88, 24);
        ctx.strokeStyle = '#ffe66d';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx - 44, py - 14, 88, 24);
        ctx.font = 'bold 14px DeterminationMono, Cubic11, monospace';
        ctx.fillStyle = '#ffe66d';
        ctx.fillText('[Z] PICK', cx, py + 3);
      }
    }
  }

  drawPlayer(ctx) {
    const set = CHARACTER_SPRITES[this.characterId] || CHARACTER_SPRITES.frisk;
    const frames = set[this.player.dir] || set.down;
    const filename = frames[this.player.frame % frames.length];
    const img = this.getSprite(filename);

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(this.player.x, this.player.y + 26, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img.complete && img.naturalWidth > 0) {
      const h = 62;
      const w = (img.naturalWidth / img.naturalHeight) * h;
      ctx.drawImage(img, this.player.x - w / 2, this.player.y - h / 2, w, h);
    } else {
      const heart = this.getSprite('heart_red_1.png');
      if (heart.complete) ctx.drawImage(heart, this.player.x - 16, this.player.y - 16, 32, 32);
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawAmbient(ctx, pal) {
    ctx.fillStyle = this.theme === 'snowdin' ? 'rgba(255,255,255,0.65)' : pal.accent;
    ctx.globalAlpha = 0.45;
    for (const ap of this.ambientParticles) {
      ctx.fillRect(ap.x, ap.y, ap.size, ap.size);
    }
    ctx.globalAlpha = 1;
  }
}

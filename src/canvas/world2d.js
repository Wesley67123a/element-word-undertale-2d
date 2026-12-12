// 2D Undertale Overworld Renderer & Interaction Engine
import { getElementInfo } from '../game/elements.js';

export const WORLD_W = 1200;
export const WORLD_H = 920;
const GATE_POS = { x: 600, y: 112 };
const NPC_POS = { x: 455, y: 138 };
const PLAYER_SPAWN = { x: 600, y: 790 };

const SPRITE_BASE = './assets/undertale/sprites/';

function loadImage(filename) {
  const img = new Image();
  img.src = SPRITE_BASE + filename;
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
    bg: '#1c0f24',
    floorA: '#351c42',
    floorB: '#2d1738',
    path: '#4b285c',
    wallTop: '#6b3a7f',
    wallFace: '#482459',
    accent: '#f7d547',
    trim: '#9d62b5',
  },
  snowdin: {
    bg: '#0e1b2d',
    floorA: '#d9ecff',
    floorB: '#c5def7',
    path: '#8fb4db',
    wallTop: '#244b70',
    wallFace: '#16314a',
    accent: '#5ce1e6',
    trim: '#76a9d6',
  },
  waterfall: {
    bg: '#081523',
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
    this.ctx = canvas.getContext('2d');
    this.onCollectCard = callbacks.onCollectCard || (() => {});
    this.onEnterGate = callbacks.onEnterGate || (() => {});
    this.onNpcInteract = callbacks.onNpcInteract || (() => {});

    this.characterId = 'frisk';
    this.theme = 'ruins';
    this.npcId = 'toriel';
    this.cards = [];
    this.gateUnlocked = false;
    this.hintSymbol = null;

    this.player = {
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      vx: 0,
      vy: 0,
      dir: 'up',
      walkTimer: 0,
      frame: 0,
    };

    this.inputVec = { x: 0, y: 0 };
    this.keys = new Set();
    this.camera = { x: WORLD_W / 2, y: WORLD_H / 2, scale: 1 };
    this.hoveredCardUid = null;
    this.flyingCards = [];
    this.particles = [];
    this.ambientParticles = [];
    this.gateOpenProgress = 0;
    this.time = 0;
    this.gateCooldown = 0;

    this.spriteCache = new Map();
    this.preloadSprites();
    this.initAmbientParticles();
    this.bindEvents();
  }

  getSprite(filename) {
    if (!this.spriteCache.has(filename)) {
      this.spriteCache.set(filename, loadImage(filename));
    }
    return this.spriteCache.get(filename);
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
      'heart_red_1.png',
      'btn_save_0.png',
      'btn_save_1.png',
      'starburst.png',
      'sparkle_0.png',
      'sparkle_1.png',
      'sparkle_2.png',
      'sparkle_3.png',
      'sparkle_4.png',
    ].forEach((f) => this.getSprite(f));
  }

  initAmbientParticles() {
    this.ambientParticles = Array.from({ length: 28 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      speed: 14 + Math.random() * 24,
      size: 3 + Math.random() * 4,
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
    this.flyingCards = [];
    this.particles = [];
    this.player.x = PLAYER_SPAWN.x;
    this.player.y = PLAYER_SPAWN.y;
    this.player.dir = 'up';
    this.gateCooldown = 0;
  }

  syncCards(cards, gateUnlocked, hintSymbol = null) {
    this.cards = cards;
    this.gateUnlocked = gateUnlocked;
    this.hintSymbol = hintSymbol;
  }

  triggerCollectFly(card) {
    const el = getElementInfo(card.symbol);
    this.flyingCards.push({
      x: card.x,
      y: card.y,
      symbol: card.symbol,
      color: el?.color || '#ffe66d',
      progress: 0,
    });
    this.spawnBurst(card.x, card.y, el?.color || '#ffe66d', 14);
  }

  spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 50 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color,
        size: 4 + Math.random() * 4,
      });
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  computeCamera(viewW, viewH) {
    const isNarrow = viewW < 720;
    const usableH = isNarrow ? viewH : Math.max(360, viewH - 160);
    const minScale = Math.min(viewW / WORLD_W, usableH / WORLD_H);
    // On mobile portrait screens, zoom in slightly so sprites & cards are crisp and readable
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
      if (Math.abs(wx - c.x) <= 42 && Math.abs(wy - c.y) <= 46) {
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

    // Movement vector from keyboard + virtual joystick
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
      const speed = 265;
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

    // Proximity card pickup
    for (const c of this.cards) {
      if (c.collected) continue;
      if (Math.hypot(this.player.x - c.x, this.player.y - c.y) < 56) {
        this.onCollectCard(c.uid);
        break;
      }
    }

    // Gate unlock animation & entry check
    const targetOpen = this.gateUnlocked ? 1 : 0;
    this.gateOpenProgress += (targetOpen - this.gateOpenProgress) * Math.min(1, dt * 5);

    if (this.gateUnlocked && this.gateCooldown <= 0) {
      if (Math.hypot(this.player.x - GATE_POS.x, this.player.y - (GATE_POS.y + 35)) < 68) {
        this.gateCooldown = 1.5;
        this.onEnterGate();
      }
    }

    // Update flying cards
    for (let i = this.flyingCards.length - 1; i >= 0; i--) {
      const fc = this.flyingCards[i];
      fc.progress += dt * 3.4;
      if (fc.progress >= 1) {
        this.flyingCards.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Ambient particles
    for (const ap of this.ambientParticles) {
      ap.y += ap.speed * dt * (this.theme === 'snowdin' ? 1 : -0.4);
      ap.x += Math.sin(this.time * 1.5 + ap.phase) * 12 * dt;
      if (ap.y > WORLD_H) ap.y = 0;
      if (ap.y < 0) ap.y = WORLD_H;
    }
  }

  render() {
    this.resize();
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

    this.drawArena(ctx, pal);
    this.drawGate(ctx, pal);
    this.drawNpc(ctx);
    this.drawCards(ctx);
    this.drawPlayer(ctx);
    this.drawFlyingCards(ctx);
    this.drawParticles(ctx);
    this.drawAmbient(ctx, pal);

    ctx.restore();
  }

  drawArena(ctx, pal) {
    // Main floor
    const tile = 60;
    for (let gx = 60; gx < WORLD_W - 60; gx += tile) {
      for (let gy = 140; gy < WORLD_H - 40; gy += tile) {
        const checker = ((gx / tile) + (gy / tile)) % 2 === 0;
        ctx.fillStyle = checker ? pal.floorA : pal.floorB;
        ctx.fillRect(gx, gy, tile, tile);
      }
    }

    // Center Undertale path leading to Gate
    ctx.fillStyle = pal.path;
    ctx.fillRect(WORLD_W / 2 - 70, 130, 140, WORLD_H - 190);
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 4;
    ctx.strokeRect(WORLD_W / 2 - 70, 130, 140, WORLD_H - 190);

    // Top brick / cavern wall
    ctx.fillStyle = pal.wallTop;
    ctx.fillRect(40, 20, WORLD_W - 80, 72);
    ctx.fillStyle = pal.wallFace;
    ctx.fillRect(40, 92, WORLD_W - 80, 52);

    // Pixel wall bricks
    ctx.strokeStyle = pal.bg;
    ctx.lineWidth = 3;
    for (let bx = 60; bx < WORLD_W - 60; bx += 80) {
      ctx.strokeRect(bx, 24, 76, 32);
      ctx.strokeRect(bx + 24, 58, 76, 32);
    }

    // Side & bottom pixel borders
    ctx.fillStyle = pal.wallFace;
    ctx.fillRect(36, 20, 28, WORLD_H - 50);
    ctx.fillRect(WORLD_W - 64, 20, 28, WORLD_H - 50);
    ctx.fillRect(36, WORLD_H - 44, WORLD_W - 72, 28);

    // Theme-specific floor details (leaves / snowdrifts / glowing pools)
    if (this.theme === 'ruins') {
      ctx.fillStyle = '#c94a38';
      [[220, 320], [960, 340], [260, 680], [920, 710]].forEach(([lx, ly]) => {
        ctx.fillRect(lx, ly, 16, 10);
        ctx.fillRect(lx + 12, ly + 8, 12, 8);
      });
    } else if (this.theme === 'snowdin') {
      ctx.fillStyle = '#2d6a4f';
      [[110, 240], [1060, 240], [110, 740], [1060, 740]].forEach(([tx, ty]) => {
        ctx.fillRect(tx - 16, ty, 32, 26);
        ctx.fillRect(tx - 24, ty + 20, 48, 24);
      });
    } else if (this.theme === 'waterfall') {
      ctx.fillStyle = 'rgba(57, 229, 255, 0.22)';
      [[170, 270], [1010, 270], [170, 720], [1010, 720]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 34 + Math.sin(this.time * 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  drawGate(ctx, pal) {
    const gx = GATE_POS.x;
    const gy = GATE_POS.y;

    // Archway frame
    ctx.fillStyle = '#111111';
    ctx.fillRect(gx - 78, gy - 68, 156, 118);
    ctx.strokeStyle = this.gateUnlocked ? '#ffe66d' : pal.trim;
    ctx.lineWidth = 6;
    ctx.strokeRect(gx - 78, gy - 68, 156, 118);

    // Swirling SAVE portal inside when open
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
      if (saveImg.complete) {
        ctx.drawImage(saveImg, -22, -22, 44, 44);
      }
      ctx.restore();
    }

    // Double doors sliding open
    const slide = this.gateOpenProgress * 58;
    ctx.fillStyle = '#2d1c3a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.fillRect(gx - 72 - slide, gy - 62, 70, 108);
    ctx.strokeRect(gx - 72 - slide, gy - 62, 70, 108);
    ctx.fillRect(gx + 2 + slide, gy - 62, 70, 108);
    ctx.strokeRect(gx + 2 + slide, gy - 62, 70, 108);

    // Gate status label
    ctx.font = 'bold 16px DeterminationMono, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.gateUnlocked ? '#ffe66d' : '#ffffff';
    ctx.fillText(this.gateUnlocked ? 'SAVE / ENTER' : 'LOCKED GATE', gx, gy - 78);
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
      const dist = Math.hypot(this.player.x - card.x, this.player.y - card.y);
      const isNear = dist < 95;
      const bob = Math.sin(this.time * 2.6 + card.x * 0.02) * 3.5;

      const cx = card.x;
      const cy = card.y + bob;
      const w = 74;
      const h = 84;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cx - w / 2 + 4, cy + h / 2 - 4, w - 8, 8);

      // Highlight aura for hint or hover
      if (isHint || isHover || isNear) {
        ctx.strokeStyle = isHint ? '#ffe66d' : '#5ce1e6';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - w / 2 - 5, cy - h / 2 - 5, w + 10, h + 10);
      }

      // Undertale battle-box card body
      ctx.fillStyle = '#09090d';
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeStyle = el?.color || '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);

      // Atomic number
      ctx.font = 'bold 13px DeterminationMono, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = el?.accent || '#ffe66d';
      ctx.fillText(String(el?.number ?? ''), cx - w / 2 + 7, cy - h / 2 + 16);

      // Symbol
      ctx.font = 'bold 28px DeterminationSans, DeterminationMono, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(card.symbol, cx, cy + 8);

      // Chinese name
      ctx.font = '13px Cubic11, sans-serif';
      ctx.fillStyle = '#d8dee9';
      ctx.fillText(el?.zhName || '', cx, cy + h / 2 - 10);
    }
  }

  drawPlayer(ctx) {
    const set = CHARACTER_SPRITES[this.characterId] || CHARACTER_SPRITES.frisk;
    const frames = set[this.player.dir] || set.down;
    const filename = frames[this.player.frame % frames.length];
    const img = this.getSprite(filename);

    // Shadow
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

  drawFlyingCards(ctx) {
    for (const fc of this.flyingCards) {
      const t = Math.min(1, fc.progress);
      const x = fc.x + (this.player.x - fc.x) * t;
      const y = fc.y + (this.player.y - fc.y) * t - Math.sin(t * Math.PI) * 55;
      const scale = 1 - t * 0.45;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#09090d';
      ctx.strokeStyle = fc.color;
      ctx.lineWidth = 3;
      ctx.fillRect(-26, -28, 52, 56);
      ctx.strokeRect(-26, -28, 52, 56);
      ctx.font = 'bold 22px DeterminationMono, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(fc.symbol, 0, 8);
      ctx.restore();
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

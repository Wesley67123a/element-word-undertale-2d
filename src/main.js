import { GameState } from './game/gameState.js';
import { LEVELS } from './game/levels.js';
import { getElementInfo } from './game/elements.js';
import { UtAudioEngine, BGM_TRACKS } from './audio/utAudio.js';
import { World2D } from './canvas/world2d.js';

const NPC_PORTRAITS = {
  toriel: './assets/undertale/sprites/face_toriel_talk_0.png',
  papyrus: './assets/undertale/sprites/face_papyrus_0.png',
  sans: './assets/undertale/sprites/face_sans.png',
};

const CHARACTER_ORDER = ['frisk', 'sans', 'papyrus'];

const gs = new GameState();
const audio = new UtAudioEngine();

const els = {
  canvas: document.getElementById('game-canvas'),
  levelTitle: document.getElementById('hud-level-title'),
  btnLevelSelect: document.getElementById('btn-level-select'),
  heartsRow: document.getElementById('hearts-row'),
  attemptsText: document.getElementById('attempts-text'),
  keysText: document.getElementById('keys-text'),
  wordSlots: document.getElementById('word-slots'),
  btnSubmit: document.getElementById('btn-submit'),
  btnChar: document.getElementById('btn-char'),
  btnBgm: document.getElementById('btn-bgm'),
  btnMute: document.getElementById('btn-mute'),
  btnHint: document.getElementById('btn-hint'),
  btnUndo: document.getElementById('btn-undo'),
  btnReset: document.getElementById('btn-reset'),
  toast: document.getElementById('toast'),
  npcPortrait: document.getElementById('npc-portrait'),
  dialogueSpeaker: document.getElementById('dialogue-speaker'),
  dialogueText: document.getElementById('dialogue-text'),
  modalStart: document.getElementById('modal-start'),
  btnStart: document.getElementById('btn-start'),
  modalLevels: document.getElementById('modal-levels'),
  levelList: document.getElementById('level-list'),
  btnCloseLevels: document.getElementById('btn-close-levels'),
  modalFail: document.getElementById('modal-fail'),
  btnRetryStage: document.getElementById('btn-retry-stage'),
  btnFailLevels: document.getElementById('btn-fail-levels'),
  modalClear: document.getElementById('modal-clear'),
  clearTitle: document.getElementById('clear-title'),
  clearWordSummary: document.getElementById('clear-word-summary'),
  clearElementsUsed: document.getElementById('clear-elements-used'),
  btnNextStage: document.getElementById('btn-next-stage'),
  btnFinishQueue: document.getElementById('btn-finish-queue'),
  joystickZone: document.getElementById('joystick-zone'),
  joystickBase: document.getElementById('joystick-base'),
  joystickKnob: document.getElementById('joystick-knob'),
  btnPickZ: document.getElementById('btn-pick-z'),
  pickZLabel: document.getElementById('pick-z-label'),
};

let charIndex = 0;
let bgmIndex = 0;
let toastTimer = null;
let typeTimer = null;
let gameStarted = false;

const world = new World2D(els.canvas, {
  onCollectCard: (uid) => handleCollectCard(uid),
  onEnterGate: () => handleEnterGate(),
  onNpcInteract: () => {
    const lvl = gs.currentLevel;
    setDialogue(lvl.npc, lvl.riddle);
    audio.playSfx('save', 0.45);
  },
  onNearestChange: (card) => {
    if (!els.btnPickZ) return;
    if (card && !gs.gateUnlocked && !gs.levelFailed) {
      els.btnPickZ.disabled = false;
      els.pickZLabel.textContent = `PICK ${card.symbol}`;
    } else {
      els.btnPickZ.disabled = true;
      els.pickZLabel.textContent = 'PICK';
    }
  },
});

function animateJumpToBar(card, elementInfo) {
  const start = world.worldToScreen(card.x, card.y);
  const targetRect = els.wordSlots.getBoundingClientRect();
  const endX = targetRect.left + Math.min(targetRect.width - 24, 30 + gs.collected.length * 34);
  const endY = targetRect.top + targetRect.height / 2;

  const flyer = document.createElement('div');
  flyer.className = 'flying-bar-card';
  flyer.style.borderColor = elementInfo?.color || '#ffe66d';
  flyer.textContent = card.symbol;
  flyer.style.left = `${start.x}px`;
  flyer.style.top = `${start.y}px`;
  document.body.appendChild(flyer);

  const duration = 360;
  const t0 = performance.now();
  function step(now) {
    const t = Math.min(1, (now - t0) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    const cx = start.x + (endX - start.x) * ease;
    const arcLift = Math.sin(t * Math.PI) * 90;
    const cy = start.y + (endY - start.y) * ease - arcLift;
    const scale = 1 - 0.42 * ease;
    flyer.style.left = `${cx}px`;
    flyer.style.top = `${cy}px`;
    flyer.style.transform = `translate(-50%, -50%) scale(${scale})`;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      flyer.remove();
      els.wordSlots.classList.add('bar-pop');
      setTimeout(() => els.wordSlots.classList.remove('bar-pop'), 220);
      syncHud();
    }
  }
  requestAnimationFrame(step);
}

function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.classList.toggle('error', isError);
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2400);
}

function setDialogue(npc, text) {
  const speakerName = (npc || 'toriel').toUpperCase();
  els.dialogueSpeaker.textContent = `* ${speakerName}`;
  els.npcPortrait.src = NPC_PORTRAITS[npc] || NPC_PORTRAITS.toriel;

  clearInterval(typeTimer);
  els.dialogueText.textContent = '';
  let idx = 0;
  typeTimer = setInterval(() => {
    idx += 1;
    els.dialogueText.textContent = text.slice(0, idx);
    if (idx % 3 === 0) audio.playVoice(npc);
    if (idx >= text.length) {
      clearInterval(typeTimer);
    }
  }, 22);
}

function syncHud() {
  const lvl = gs.currentLevel;
  els.levelTitle.textContent = lvl.title;

  // Hearts
  els.heartsRow.innerHTML = '';
  for (let i = 0; i < gs.maxAttempts; i++) {
    const img = document.createElement('img');
    img.className = 'px-heart';
    img.src =
      i < gs.attemptsLeft
        ? './assets/undertale/sprites/heart_red_1.png'
        : './assets/undertale/sprites/heart_break.png';
    img.alt = i < gs.attemptsLeft ? 'HP' : 'LOST';
    els.heartsRow.appendChild(img);
  }
  els.attemptsText.textContent = `${gs.attemptsLeft}/${gs.maxAttempts}`;
  els.keysText.textContent = `${gs.earnedKeys.size}/${LEVELS.length}`;

  // Word slots
  els.wordSlots.innerHTML = '';
  if (gs.collected.length === 0) {
    const span = document.createElement('span');
    span.className = 'word-slot-empty';
    span.textContent = '靠近元素按 Z 撿起';
    els.wordSlots.appendChild(span);
  } else {
    for (const item of gs.collected) {
      const chip = document.createElement('span');
      chip.className = 'word-slot-chip';
      chip.textContent = item.symbol;
      els.wordSlots.appendChild(chip);
    }
  }

  els.btnSubmit.disabled = gs.collected.length < 2 || gs.gateUnlocked || gs.levelFailed;
  els.btnUndo.disabled = gs.collected.length === 0 || gs.gateUnlocked;

  world.syncCards(gs.cards, gs.gateUnlocked, world.hintSymbol);
}

function loadCurrentStage() {
  const lvl = gs.currentLevel;
  world.loadLevel(lvl, gs.cards);
  setDialogue(lvl.npc, lvl.riddle);
  if (lvl.bgm) {
    const foundIdx = BGM_TRACKS.findIndex((t) => t.id === lvl.bgm);
    if (foundIdx >= 0) {
      bgmIndex = foundIdx;
      audio.playBgm(BGM_TRACKS[bgmIndex].id);
      els.btnBgm.textContent = `BGM: ${BGM_TRACKS[bgmIndex].label}`;
    }
  }
  syncHud();
}

function handleCollectCard(uid) {
  if (!gameStarted || gs.gateUnlocked || gs.levelFailed) return;
  const res = gs.collectCard(uid);
  if (!res.ok) return;

  audio.playSfx('pull', 0.45);
  setTimeout(() => audio.playSfx('collect', 0.65), 90);
  animateJumpToBar(res.card, res.element);

  const el = res.element;
  if (el) {
    setDialogue(gs.currentLevel.npc, `* [${el.symbol} ${el.zhName}] ${el.fact}`);
  }
  syncHud();
}

function handleSubmit() {
  if (!gameStarted || gs.collected.length < 2 || gs.gateUnlocked || gs.levelFailed) return;
  const res = gs.submitAnswer();
  if (!res.ok) return;

  if (res.correct) {
    audio.playUnlockSequence();
    audio.speakWord(res.wordInfo.word);
    showToast(`* 成功拼出 ${res.wordInfo.word} (${res.wordInfo.zh})！SAVE 門已開啟！`);
    setDialogue(
      gs.currentLevel.npc,
      `* 太棒了！"${res.wordInfo.word}"（${res.wordInfo.zh}）完全正確！請走進上方閃耀的 SAVE 傳送門！`
    );
    world.spawnBurst(600, 112, '#ffe66d', 26);
    syncHud();
  } else {
    audio.playSfx(res.failed ? 'fail' : 'error', 0.7);
    if (res.failed) {
      showToast('* 3 次機會已用完！', true);
      els.modalFail.classList.remove('hidden');
    } else {
      showToast(`* "${gs.spelledString}" 不是有效英文單字，還剩 ${res.attemptsLeft} 次機會`, true);
    }
    syncHud();
  }
}

function handleEnterGate() {
  if (!gs.gateUnlocked) return;
  const res = gs.completeCurrentLevel();
  if (!res.ok) return;
  audio.playSfx('yeah', 0.7);

  els.clearTitle.textContent = res.isFinal ? '* ALL STAGES CLEARED!' : `* ${res.level.title} CLEARED!`;
  els.clearWordSummary.textContent = `${res.solvedWordInfo.word} — ${res.solvedWordInfo.zh}`;
  els.clearElementsUsed.innerHTML = '';
  for (const item of res.usedElements) {
    const el = getElementInfo(item.symbol);
    const chip = document.createElement('span');
    chip.className = 'word-slot-chip';
    chip.textContent = `${item.symbol} ${el ? el.zhName : ''}`;
    els.clearElementsUsed.appendChild(chip);
  }
  els.btnNextStage.textContent = res.isFinal ? 'PLAY AGAIN' : 'NEXT STAGE';
  els.modalClear.classList.remove('hidden');
}

function openLevelModal() {
  els.levelList.innerHTML = '';
  LEVELS.forEach((lvl, idx) => {
    const btn = document.createElement('button');
    btn.className = `ut-level-row ${idx === gs.levelIndex ? 'current' : ''}`;
    const hasKey = gs.earnedKeys.has(lvl.id);
    btn.innerHTML = `<span>${lvl.title}</span><span>${hasKey ? 'KEY SAVED' : 'OPEN'}</span>`;
    btn.addEventListener('click', () => {
      gs.loadLevel(idx);
      els.modalLevels.classList.add('hidden');
      els.modalFail.classList.add('hidden');
      loadCurrentStage();
    });
    els.levelList.appendChild(btn);
  });
  els.modalLevels.classList.remove('hidden');
}

// Button bindings
document.querySelectorAll('.ut-char-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.ut-char-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const c = btn.dataset.char;
    charIndex = Math.max(0, CHARACTER_ORDER.indexOf(c));
    world.setCharacter(c);
    els.btnChar.textContent = c.toUpperCase();
  });
});

els.btnStart.addEventListener('click', () => {
  audio.init();
  audio.playSfx('save', 0.6);
  gameStarted = true;
  els.modalStart.classList.add('hidden');
  loadCurrentStage();
});

els.btnPickZ.addEventListener('click', () => {
  if (gameStarted) world.pickNearestCard();
});

els.btnSubmit.addEventListener('click', handleSubmit);

els.btnUndo.addEventListener('click', () => {
  const res = gs.undoLast();
  if (res.ok) {
    audio.playSfx('undo', 0.55);
    syncHud();
  }
});

els.btnReset.addEventListener('click', () => {
  audio.playSfx('heal', 0.5);
  gs.resetLevel();
  loadCurrentStage();
});

els.btnHint.addEventListener('click', () => {
  const hint = gs.advanceHint();
  audio.playSfx('save', 0.45);
  world.hintSymbol = hint.highlightSymbol;
  setDialogue(gs.currentLevel.npc, hint.text);
  syncHud();
});

els.btnChar.addEventListener('click', () => {
  charIndex = (charIndex + 1) % CHARACTER_ORDER.length;
  const c = CHARACTER_ORDER[charIndex];
  world.setCharacter(c);
  els.btnChar.textContent = c.toUpperCase();
  audio.playSfx('collect', 0.5);
});

els.btnBgm.addEventListener('click', () => {
  audio.init();
  bgmIndex = (bgmIndex + 1) % BGM_TRACKS.length;
  const track = BGM_TRACKS[bgmIndex];
  audio.playBgm(track.id);
  els.btnBgm.textContent = `BGM: ${track.label}`;
});

els.btnMute.addEventListener('click', () => {
  audio.init();
  const muted = audio.toggleMute();
  els.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
});

els.btnLevelSelect.addEventListener('click', openLevelModal);
els.btnCloseLevels.addEventListener('click', () => els.modalLevels.classList.add('hidden'));

els.btnRetryStage.addEventListener('click', () => {
  els.modalFail.classList.add('hidden');
  gs.resetLevel();
  loadCurrentStage();
});

els.btnFailLevels.addEventListener('click', () => {
  els.modalFail.classList.add('hidden');
  openLevelModal();
});

els.btnNextStage.addEventListener('click', () => {
  els.modalClear.classList.add('hidden');
  if (gs.levelIndex >= LEVELS.length - 1) {
    gs.restartGame();
  } else {
    gs.nextLevel();
  }
  loadCurrentStage();
});

els.btnFinishQueue.addEventListener('click', () => {
  els.modalClear.classList.add('hidden');
  gs.restartGame();
  gameStarted = false;
  els.modalStart.classList.remove('hidden');
});

// Keyboard shortcuts (Undertale: Z = Pick up, X = Undo, Space/Enter = Submit)
window.addEventListener('keydown', (e) => {
  if (!gameStarted) return;
  if (e.code === 'KeyZ') {
    e.preventDefault();
    world.pickNearestCard();
  } else if (e.code === 'KeyX' || e.code === 'Backspace') {
    e.preventDefault();
    els.btnUndo.click();
  } else if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    handleSubmit();
  } else if (e.code === 'KeyH') {
    els.btnHint.click();
  } else if (e.code === 'KeyR') {
    els.btnReset.click();
  }
});

// Virtual Joystick pointer handling
let joyActiveId = null;
const maxJoyDist = 28;

function updateJoystick(clientX, clientY) {
  const rect = els.joystickBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxJoyDist) {
    dx = (dx / dist) * maxJoyDist;
    dy = (dy / dist) * maxJoyDist;
  }
  els.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  world.setJoystickVector(dx / maxJoyDist, dy / maxJoyDist);
}

els.joystickZone.addEventListener('pointerdown', (e) => {
  joyActiveId = e.pointerId;
  els.joystickZone.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});

els.joystickZone.addEventListener('pointermove', (e) => {
  if (joyActiveId !== e.pointerId) return;
  updateJoystick(e.clientX, e.clientY);
});

function releaseJoystick(e) {
  if (joyActiveId !== e.pointerId) return;
  joyActiveId = null;
  els.joystickKnob.style.transform = 'translate(0px, 0px)';
  world.setJoystickVector(0, 0);
}

els.joystickZone.addEventListener('pointerup', releaseJoystick);
els.joystickZone.addEventListener('pointercancel', releaseJoystick);

// Main animation loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  world.update(dt);
  world.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

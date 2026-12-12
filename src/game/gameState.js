import { LEVELS, buildLevelCardList } from './levels.js';
import { getElementInfo } from './elements.js';
import {
  ELEMENTARY_WORDS,
  ELEMENTARY_WORD_MAP,
  EXTRA_VALID_WORD_SET,
} from './dictionary.js';

/**
 * 驗證英文單字是否在兒童核心辭典或擴充有效單字庫中
 */
export function validateEnglishWord(word) {
  const lower = String(word || '').trim().toLowerCase();
  if (lower.length < 2) {
    return { valid: false };
  }
  const core = ELEMENTARY_WORD_MAP.get(lower);
  if (core) {
    return {
      valid: true,
      word: lower.toUpperCase(),
      zh: core.zh,
      topic: core.topic,
    };
  }
  if (EXTRA_VALID_WORD_SET.has(lower)) {
    return {
      valid: true,
      word: lower.toUpperCase(),
      zh: '有效英文單字',
      topic: '自由探索',
    };
  }
  return { valid: false };
}

/**
 * 找出目前場上「尚未收集的卡片」加上「已收集的卡片」可拼出的範例單字（供動態提示使用）
 */
function findSpellableDecomposition(word, availableCounts) {
  const w = word.toLowerCase();
  const memo = new Map();

  function dfs(idx, counts) {
    if (idx === w.length) return [];
    const key = `${idx}|${counts.toString()}`;
    if (memo.has(key)) return null;

    for (const len of [2, 1]) {
      if (idx + len > w.length) continue;
      const sub = w.slice(idx, idx + len);
      const sym = sub.length === 1 ? sub.toUpperCase() : sub[0].toUpperCase() + sub[1];
      const cur = counts.get(sym) || 0;
      if (cur > 0) {
        counts.set(sym, cur - 1);
        const rest = dfs(idx + len, counts);
        counts.set(sym, cur);
        if (rest !== null) {
          return [sym, ...rest];
        }
      }
    }
    memo.set(key, true);
    return null;
  }

  return dfs(0, new Map(availableCounts));
}

/**
 * 自由拼字化學解密狀態引擎
 * - 場上擁有 16 張豐富元素卡
 * - 只要收集 >= 2 張元素並拼出任何有效英文單字，按「提交」即可獲得鑰匙開門
 * - 提交失敗 3 次則本關失敗
 */
export class GameState {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.levelIndex = 0;
    this.cards = [];
    this.collected = []; // Array of { uid, symbol }
    this.hintStage = 0;
    this.suggestedTarget = null; // { word, zh, sequence }
    this.maxAttempts = 3;
    this.attemptsLeft = this.maxAttempts;
    this.levelFailed = false;
    this.gateUnlocked = false;
    this.levelCleared = false;
    this.gameCompleted = false;
    this.solvedWordInfo = null; // { word, zh }
    this.discoveredElements = new Set();
    this.earnedKeys = new Set();
    this.loadLevel(0);
  }

  get currentLevel() {
    return LEVELS[this.levelIndex];
  }

  get totalLevels() {
    return LEVELS.length;
  }

  get spelledString() {
    return this.collected.map((item) => item.symbol).join('').toUpperCase();
  }

  loadLevel(index) {
    this.levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
    this.cards = buildLevelCardList(this.currentLevel, this.rng);
    this.collected = [];
    this.hintStage = 0;
    this.suggestedTarget = null;
    this.attemptsLeft = this.maxAttempts;
    this.levelFailed = false;
    this.gateUnlocked = false;
    this.levelCleared = false;
    this.solvedWordInfo = null;
    return this.currentLevel;
  }

  resetLevel() {
    for (const card of this.cards) {
      card.collected = false;
    }
    this.collected = [];
    this.hintStage = 0;
    this.suggestedTarget = null;
    this.attemptsLeft = this.maxAttempts;
    this.levelFailed = false;
    this.gateUnlocked = false;
    this.levelCleared = false;
    this.solvedWordInfo = null;
  }

  restartGame() {
    this.gameCompleted = false;
    this.discoveredElements.clear();
    this.earnedKeys.clear();
    this.loadLevel(0);
  }

  /**
   * 評估目前自由拼字狀態
   * @returns {'empty' | 'need_more' | 'valid_word' | 'building'}
   */
  getPasswordStatus() {
    if (this.collected.length === 0) return 'empty';
    if (this.collected.length < 2) return 'need_more';
    const check = validateEnglishWord(this.spelledString);
    return check.valid ? 'valid_word' : 'building';
  }

  /**
   * 取得門楣／頂部螢幕顯示格陣列（動態反映自由拼出的字母）
   */
  getDisplaySlots() {
    const spelled = this.spelledString;
    const status = this.getPasswordStatus();

    if (!spelled) {
      return [
        { char: '?', filled: false, correct: false, wrong: false },
        { char: '?', filled: false, correct: false, wrong: false },
        { char: '?', filled: false, correct: false, wrong: false },
      ];
    }

    const slots = [...spelled].map((ch) => ({
      char: ch,
      filled: true,
      correct: status === 'valid_word',
      wrong: false,
    }));

    if (this.collected.length < 2) {
      slots.push({ char: '?', filled: false, correct: false, wrong: false });
    }
    return slots;
  }

  /**
   * 收集一張元素卡片（不自動開門，需按「提交」確認）
   */
  collectCard(uid) {
    if (this.gateUnlocked || this.levelCleared || this.levelFailed) {
      return { ok: false, reason: 'locked_state' };
    }
    const card = this.cards.find((c) => c.uid === uid && !c.collected);
    if (!card) {
      return { ok: false, reason: 'not_found' };
    }

    card.collected = true;
    this.collected.push({ uid: card.uid, symbol: card.symbol });
    this.discoveredElements.add(card.symbol);

    const status = this.getPasswordStatus();
    const wordCheck = this.collected.length >= 2 ? validateEnglishWord(this.spelledString) : { valid: false };

    return {
      ok: true,
      card,
      element: getElementInfo(card.symbol),
      status,
      wordInfo: wordCheck.valid ? wordCheck : null,
    };
  }

  /**
   * 提交目前拼出的單字：
   * - 只要 >= 2 張元素且為有效英文單字：獲得鑰匙並開啟大門！
   * - 無效單字或不足 2 張元素：扣 1 次機會，3 次失敗則輸掉本關
   */
  submitAnswer() {
    if (this.gateUnlocked || this.levelCleared || this.levelFailed || this.collected.length === 0) {
      return { ok: false, reason: 'cannot_submit' };
    }

    if (this.collected.length < 2) {
      this.attemptsLeft = Math.max(0, this.attemptsLeft - 1);
      if (this.attemptsLeft === 0) this.levelFailed = true;
      return {
        ok: true,
        correct: false,
        reason: 'too_few_elements',
        attemptsLeft: this.attemptsLeft,
        failed: this.levelFailed,
      };
    }

    const check = validateEnglishWord(this.spelledString);
    if (check.valid) {
      this.gateUnlocked = true;
      this.earnedKeys.add(this.currentLevel.id);
      this.solvedWordInfo = { word: check.word, zh: check.zh };
      return {
        ok: true,
        correct: true,
        wordInfo: this.solvedWordInfo,
        keyEarned: this.currentLevel.id,
        totalKeys: this.earnedKeys.size,
      };
    }

    this.attemptsLeft = Math.max(0, this.attemptsLeft - 1);
    if (this.attemptsLeft === 0) {
      this.levelFailed = true;
    }

    return {
      ok: true,
      correct: false,
      attemptsLeft: this.attemptsLeft,
      failed: this.levelFailed,
    };
  }

  /**
   * 退回最後收集的元素卡片
   */
  undoLast() {
    if (this.collected.length === 0 || this.levelCleared || this.gateUnlocked || this.levelFailed) {
      return { ok: false };
    }
    const popped = this.collected.pop();
    const card = this.cards.find((c) => c.uid === popped.uid);
    if (card) {
      card.collected = false;
    }
    return { ok: true, restored: popped, card };
  }

  /**
   * 動態尋找一個可用場上元素拼出的參考單字（不劇透，用於分階段提示）
   */
  pickSuggestedWord() {
    const counts = new Map();
    for (const c of this.cards) {
      counts.set(c.symbol, (counts.get(c.symbol) || 0) + 1);
    }

    // Prefer 3-6 letter elementary words for fun kid hints
    const candidates = ELEMENTARY_WORDS.filter((w) => w.word.length >= 3 && w.word.length <= 6);
    for (const entry of candidates) {
      const seq = findSpellableDecomposition(entry.word, counts);
      if (seq && seq.length >= 2) {
        return { word: entry.word.toUpperCase(), zh: entry.zh, sequence: seq };
      }
    }
    return null;
  }

  /**
   * 取得下一個建議收集的元素符號
   */
  getNextNeededSymbol() {
    if (!this.suggestedTarget) {
      this.suggestedTarget = this.pickSuggestedWord();
    }
    if (!this.suggestedTarget) return null;
    const seq = this.suggestedTarget.sequence;
    if (this.collected.length < seq.length) {
      // Check if current prefix matches suggested sequence
      const prefixOk = this.collected.every((item, idx) => item.symbol === seq[idx]);
      if (prefixOk) {
        return seq[this.collected.length];
      }
    }
    return null;
  }

  /**
   * 分階段靈感提示（若目前已經是有效單字，直接提醒按「提交密碼」！）
   */
  advanceHint() {
    if (this.getPasswordStatus() === 'valid_word') {
      const check = validateEnglishWord(this.spelledString);
      return {
        stage: 3,
        text: `「${check.word}」（${check.zh}）已經是正確單字囉！快按「提交密碼取得鑰匙」開門吧！`,
        highlightSymbol: null,
      };
    }

    if (!this.suggestedTarget) {
      this.suggestedTarget = this.pickSuggestedWord();
    }
    const target = this.suggestedTarget;
    if (!target) {
      return {
        stage: 1,
        text: '試著收集 2 張以上的元素卡，組合成任何常見的英文單字後按提交！',
        highlightSymbol: null,
      };
    }

    this.hintStage = Math.min(3, this.hintStage + 1);

    if (this.hintStage === 1) {
      return {
        stage: 1,
        text: `靈感提示 1/3：場上的元素可以拼出「${target.zh}」（${target.word.length} 個字母）喔！`,
        highlightSymbol: null,
      };
    }

    if (this.hintStage === 2) {
      return {
        stage: 2,
        text: `靈感提示 2/3：「${target.zh}」的英文是由字母「${target.word[0]}」開頭，共 ${target.word.length} 個字母（元素順序：${target.sequence.length} 張卡）！`,
        highlightSymbol: null,
      };
    }

    const nextSym = this.getNextNeededSymbol() || target.sequence[0];
    const info = getElementInfo(nextSym);
    return {
      stage: 3,
      text: `靈感提示 3/3：試試看收集「${nextSym}」（${info?.zhName ?? ''}）！看看雷達上的金色閃爍點！`,
      highlightSymbol: nextSym,
    };
  }

  /**
   * 進入已開啟的傳送門完成本關
   */
  completeCurrentLevel() {
    if (!this.gateUnlocked || this.levelCleared) {
      return { ok: false };
    }
    this.levelCleared = true;
    const isFinal = this.levelIndex >= LEVELS.length - 1;
    if (isFinal) {
      this.gameCompleted = true;
    }

    const uniqueSymbols = [...new Set(this.collected.map((c) => c.symbol))];
    const usedElements = uniqueSymbols.map((sym) => getElementInfo(sym)).filter(Boolean);

    return {
      ok: true,
      isFinal,
      level: this.currentLevel,
      solvedWordInfo: this.solvedWordInfo || { word: this.spelledString, zh: '有效英文單字' },
      usedElements,
    };
  }

  nextLevel() {
    if (this.levelIndex < LEVELS.length - 1) {
      this.loadLevel(this.levelIndex + 1);
      return { hasNext: true, level: this.currentLevel };
    }
    this.gameCompleted = true;
    return { hasNext: false };
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState, validateEnglishWord } from '../src/game/gameState.js';
import { LEVELS } from '../src/game/levels.js';
import { ELEMENTS } from '../src/game/elements.js';

test('has 118 elements and 3 Undertale levels with 16 slots each', () => {
  assert.equal(Object.keys(ELEMENTS).length, 118);
  assert.equal(LEVELS.length, 3);
  for (const lvl of LEVELS) {
    assert.equal(lvl.elements.length, 16);
    assert.equal(lvl.spawnSlots.length, 16);
  }
});

test('free-spelling accepts valid English words and unlocks gate', () => {
  const gs = new GameState();
  // Level 1 has Ba, Na, Na, C, At, etc.
  const ba = gs.cards.find((c) => c.symbol === 'Ba');
  const na1 = gs.cards.find((c) => c.symbol === 'Na');
  const na2 = gs.cards.find((c) => c.symbol === 'Na' && c.uid !== na1.uid);
  assert.ok(ba && na1 && na2);

  gs.collectCard(ba.uid);
  gs.collectCard(na1.uid);
  gs.collectCard(na2.uid);

  const res = gs.submitAnswer();
  assert.equal(res.ok, true);
  assert.equal(res.correct, true);
  assert.equal(res.wordInfo.word, 'BANANA');
  assert.equal(gs.gateUnlocked, true);
  assert.equal(gs.earnedKeys.has(1), true);
});

test('3 failed submits trigger levelFailed', () => {
  const gs = new GameState();
  const c = gs.cards.find((card) => card.symbol === 'C');
  const ba = gs.cards.find((card) => card.symbol === 'Ba');
  gs.collectCard(c.uid);
  gs.collectCard(ba.uid);

  let r1 = gs.submitAnswer();
  assert.equal(r1.correct, false);
  assert.equal(r1.attemptsLeft, 2);

  let r2 = gs.submitAnswer();
  assert.equal(r2.attemptsLeft, 1);

  let r3 = gs.submitAnswer();
  assert.equal(r3.attemptsLeft, 0);
  assert.equal(r3.failed, true);
  assert.equal(gs.levelFailed, true);
});

test('validateEnglishWord rejects single-letter or unknown strings', () => {
  assert.equal(validateEnglishWord('CAT').word, 'CAT');
  assert.equal(validateEnglishWord('ZZZZZ').valid, false);
});

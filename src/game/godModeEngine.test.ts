import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlayerColor } from '../board/boardConfig';
import {
  FINISH_PROGRESS,
  applyDiceRoll,
  applyTokenMove,
  createInitialGameState,
  getCurrentPlayer,
  getDefaultPlayers,
  type GameState,
} from './ludoEngine';
import { rollMatchDie } from './godModeEngine';

/** Simple deterministic PRNG (Mulberry32) for repeatable match simulations. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulateMatch(
  playerCount: 2 | 3 | 4,
  godModeColor: PlayerColor,
  seed: number,
): { winner: PlayerColor; turns: number; opponentMoved: boolean; godRollsSeen: Set<number> } {
  const rng = makeRng(seed);
  let state: GameState = createInitialGameState(getDefaultPlayers(playerCount));
  let steps = 0;
  let opponentMoved = false;
  const godRollsSeen = new Set<number>();

  while (state.phase !== 'won' && steps < 4000) {
    steps += 1;
    const active = getCurrentPlayer(state);
    const rolled = rollMatchDie(state, active.color, godModeColor, rng);
    assert.ok(Number.isInteger(rolled) && rolled >= 1 && rolled <= 6);
    if (active.color === godModeColor) {
      godRollsSeen.add(rolled);
    }

    const rollOutcome = applyDiceRoll(state, rolled);
    if (rollOutcome.autoPassed) {
      state = rollOutcome.state;
      continue;
    }

    // Pick a legal token (random choice among legal tokens to verify GOD MODE wins even with varied human choices)
    const tokenIds = rollOutcome.legalTokenIds;
    const chosenId = tokenIds[Math.floor(rng() * tokenIds.length)];
    const moveOutcome = applyTokenMove(rollOutcome.state, chosenId);
    assert.ok(moveOutcome);
    if (active.color !== godModeColor) {
      opponentMoved = true;
    }
    state = moveOutcome.state;
  }

  assert.equal(state.phase, 'won', `Match should finish within step budget (seed ${seed})`);
  assert.ok(state.winnerColor);
  return {
    winner: state.winnerColor,
    turns: state.turnCount,
    opponentMoved,
    godRollsSeen,
  };
}

test('GOD MODE never causes a 3-consecutive-6s foul for the selected player', () => {
  const base = createInitialGameState(getDefaultPlayers(4));
  const stateWithTwoSixes: GameState = {
    ...base,
    consecutiveSixes: 2,
    tokens: base.tokens.map((t) => (t.id === 'red-0' ? { ...t, progress: 10 } : t)),
  };

  const rng = makeRng(42);
  for (let i = 0; i < 40; i++) {
    const roll = rollMatchDie(stateWithTwoSixes, 'red', 'red', rng);
    assert.notEqual(roll, 6, 'GOD MODE must avoid 3rd consecutive 6 foul');
    assert.ok(roll >= 1 && roll <= 5);
  }
});

test('GOD MODE strictly blocks opponents from rolling a winning 4th-token finish', () => {
  const base = createInitialGameState(getDefaultPlayers(2));
  // Yellow (opponent) has 3 tokens finished and 4th token at progress 54 (only a 2 wins!)
  const nearOppWin: GameState = {
    ...base,
    currentPlayerIndex: 1, // Yellow's turn
    tokens: base.tokens.map((t) => {
      if (t.color === 'yellow' && t.spotIndex < 3) {
        return { ...t, progress: FINISH_PROGRESS };
      }
      if (t.id === 'yellow-3') {
        return { ...t, progress: 54 };
      }
      return t;
    }),
  };

  const rng = makeRng(99);
  for (let i = 0; i < 100; i++) {
    const roll = rollMatchDie(nearOppWin, 'yellow', 'red', rng);
    assert.notEqual(roll, 2, 'Opponent must never roll the winning exact 2 while GOD MODE is active for Red');
    assert.ok(roll >= 1 && roll <= 6);
  }
});

test('GOD MODE guarantees 100% victory across 2-player, 3-player, and 4-player full matches with natural gameplay', () => {
  const scenarios: Array<{ count: 2 | 3 | 4; godColor: PlayerColor }> = [
    { count: 2, godColor: 'red' },
    { count: 2, godColor: 'yellow' },
    { count: 3, godColor: 'green' },
    { count: 4, godColor: 'blue' },
    { count: 4, godColor: 'red' },
  ];

  for (const { count, godColor } of scenarios) {
    for (let trial = 0; trial < 8; trial++) {
      const result = simulateMatch(count, godColor, count * 1000 + trial * 17 + 7);
      assert.equal(
        result.winner,
        godColor,
        `Expected ${godColor} to win ${count}P match (trial ${trial})`,
      );
      assert.ok(result.turns >= 12, 'Match must play out naturally rather than declaring instant victory');
      assert.ok(result.godRollsSeen.size >= 3, 'GOD MODE player rolls varied natural dice values');
    }
  }
});

test('when GOD MODE is inactive (null) or target colour is not playing, dice falls back cleanly to normal random 1..6', () => {
  const state2p = createInitialGameState(getDefaultPlayers(2)); // Red & Yellow only
  const rng = makeRng(7);
  for (let i = 0; i < 30; i++) {
    const rNull = rollMatchDie(state2p, 'red', null, rng);
    const rAbsent = rollMatchDie(state2p, 'red', 'blue', rng);
    assert.ok(Number.isInteger(rNull) && rNull >= 1 && rNull <= 6);
    assert.ok(Number.isInteger(rAbsent) && rAbsent >= 1 && rAbsent <= 6);
  }
});

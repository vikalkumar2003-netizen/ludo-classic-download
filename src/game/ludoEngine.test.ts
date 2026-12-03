import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINISH_PROGRESS,
  HOME_ENTRY_PROGRESS,
  SAFE_TRACK_INDICES,
  applyDiceRoll,
  applyTokenMove,
  createInitialGameState,
  getCurrentPlayer,
  getDefaultPlayers,
  getDestinationProgress,
  getGridCoordForProgress,
  getLegalTokenIds,
  getOuterTrackIndex,
  rollRandomDie,
  type GameState,
} from './ludoEngine';

test('supports 2-player, 3-player, and 4-player modes with only selected players participating', () => {
  const g2 = createInitialGameState(getDefaultPlayers(2));
  assert.equal(g2.players.length, 2);
  assert.equal(g2.tokens.length, 8);
  assert.deepEqual(
    g2.players.map((p) => p.color),
    ['red', 'yellow'],
  );

  const g3 = createInitialGameState(getDefaultPlayers(3));
  assert.equal(g3.players.length, 3);
  assert.equal(g3.tokens.length, 12);
  assert.deepEqual(
    g3.players.map((p) => p.color),
    ['red', 'green', 'yellow'],
  );

  const g4 = createInitialGameState(getDefaultPlayers(4));
  assert.equal(g4.players.length, 4);
  assert.equal(g4.tokens.length, 16);
  assert.deepEqual(
    g4.players.map((p) => p.color),
    ['red', 'green', 'yellow', 'blue'],
  );
});

test('dice rolls always produce integers from 1 to 6', () => {
  const samples = [0, 0.16, 0.34, 0.51, 0.82, 0.99999];
  const values = samples.map((s) => rollRandomDie(() => s));
  assert.deepEqual(values, [1, 1, 3, 4, 5, 6]);
  for (let i = 0; i < 100; i++) {
    const r = rollRandomDie();
    assert.ok(Number.isInteger(r) && r >= 1 && r <= 6);
  }
});

test('token can leave base only on rolling a 6 and auto-passes when no legal moves exist', () => {
  const initial = createInitialGameState(getDefaultPlayers(2));

  // Rolling 1..5 while all tokens are in base has no legal moves -> auto-pass to Yellow
  for (let roll = 1; roll <= 5; roll++) {
    const res = applyDiceRoll(initial, roll);
    assert.equal(res.legalTokenIds.length, 0);
    assert.equal(res.autoPassed, true);
    assert.equal(getCurrentPlayer(res.state).color, 'yellow');
    assert.equal(res.state.phase, 'awaiting-roll');
    assert.equal(res.state.lastRoll, roll);
  }

  // Rolling 6 unlocks all 4 Red tokens in base
  const sixRes = applyDiceRoll(initial, 6);
  assert.equal(sixRes.autoPassed, false);
  assert.equal(sixRes.legalTokenIds.length, 4);
  assert.equal(sixRes.state.phase, 'awaiting-move');

  // Cannot roll again while waiting for move
  const ignoredRoll = applyDiceRoll(sixRes.state, 3);
  assert.equal(ignoredRoll.state.phase, 'awaiting-move');
  assert.equal(ignoredRoll.state.diceValue, 6);

  // Moving red-0 leaves base onto progress 0 and grants an extra turn
  const moveRes = applyTokenMove(sixRes.state, 'red-0');
  assert.ok(moveRes);
  assert.equal(moveRes.leftBase, true);
  assert.equal(moveRes.toProgress, 0);
  assert.equal(moveRes.grantedExtraTurn, true);
  assert.equal(moveRes.bonusReason, 'rolled-six');
  assert.equal(getCurrentPlayer(moveRes.state).color, 'red');
  assert.equal(moveRes.state.phase, 'awaiting-roll');
});

test('three consecutive 6s forfeits the third roll and passes turn cleanly', () => {
  let state = createInitialGameState(getDefaultPlayers(2));

  // First 6 -> release red-0
  state = applyDiceRoll(state, 6).state;
  state = applyTokenMove(state, 'red-0')!.state;
  assert.equal(state.consecutiveSixes, 1);
  assert.equal(getCurrentPlayer(state).color, 'red');

  // Second 6 -> move red-0 forward 6
  state = applyDiceRoll(state, 6).state;
  state = applyTokenMove(state, 'red-0')!.state;
  assert.equal(state.consecutiveSixes, 2);
  assert.equal(getCurrentPlayer(state).color, 'red');

  // Third consecutive 6 -> foul, turn passes to Yellow
  const third = applyDiceRoll(state, 6);
  assert.equal(third.threeSixesFoul, true);
  assert.equal(third.autoPassed, true);
  assert.equal(getCurrentPlayer(third.state).color, 'yellow');
  assert.equal(third.state.consecutiveSixes, 0);
});

test('capturing an opponent on an unprotected square returns them to base and grants bonus roll', () => {
  let state = createInitialGameState(getDefaultPlayers(2));
  // Place red-0 at progress 2 (track index 2) and yellow-0 at progress 28 -> track index (26+28)%52 = 2
  // Let's place red-0 at progress 1 (index 1) and yellow-0 at progress 31 -> track index (26+31)%52 = 5 (unprotected!)
  const targetTrackIndex = 5;
  assert.equal(SAFE_TRACK_INDICES.has(targetTrackIndex), false);

  state = {
    ...state,
    tokens: state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 1 };
      if (t.id === 'yellow-0') return { ...t, progress: 31 }; // (26 + 31) % 52 = 5
      return t;
    }),
  };

  assert.equal(getOuterTrackIndex('yellow', 31), 5);

  const rolled = applyDiceRoll(state, 4); // Red moves 1 -> 5
  const moved = applyTokenMove(rolled.state, 'red-0');
  assert.ok(moved);
  assert.equal(moved.capturedTokens.length, 1);
  assert.equal(moved.capturedTokens[0].id, 'yellow-0');
  assert.equal(moved.grantedExtraTurn, true);
  assert.equal(moved.bonusReason, 'capture');
  assert.equal(getCurrentPlayer(moved.state).color, 'red');

  const yellow0 = moved.state.tokens.find((t) => t.id === 'yellow-0')!;
  assert.equal(yellow0.progress, -1, 'Captured opponent returned to home base');
  assert.equal(moved.state.capturesByColor.red, 1);
});

test('safe squares protect opponent tokens from being captured', () => {
  let state = createInitialGameState(getDefaultPlayers(2));
  // Track index 8 is a star safe square!
  // For Red: progress 8 -> index 8. For Yellow: progress 34 -> (26 + 34) % 52 = 8.
  assert.equal(SAFE_TRACK_INDICES.has(8), true);
  assert.equal(getOuterTrackIndex('yellow', 34), 8);

  state = {
    ...state,
    tokens: state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 5 };
      if (t.id === 'yellow-0') return { ...t, progress: 34 };
      return t;
    }),
  };

  const rolled = applyDiceRoll(state, 3); // Red lands on index 8
  const moved = applyTokenMove(rolled.state, 'red-0');
  assert.ok(moved);
  assert.equal(moved.capturedTokens.length, 0, 'No capture on safe star square');
  assert.equal(moved.grantedExtraTurn, false);
  assert.equal(getCurrentPlayer(moved.state).color, 'yellow');

  const yellow0 = moved.state.tokens.find((t) => t.id === 'yellow-0')!;
  assert.equal(yellow0.progress, 34, 'Yellow remains safely on star square');
});

test('home-lane entry coordinates match each colour and require exact dice roll to finish', () => {
  // Verify home-lane step 1 (progress 51) for all 4 colours
  assert.deepEqual(getGridCoordForProgress('red', 51), { row: 7, col: 1 });
  assert.deepEqual(getGridCoordForProgress('green', 51), { row: 1, col: 7 });
  assert.deepEqual(getGridCoordForProgress('yellow', 51), { row: 7, col: 13 });
  assert.deepEqual(getGridCoordForProgress('blue', 51), { row: 13, col: 7 });

  // Verify entry arrow cells at progress 50
  assert.deepEqual(getGridCoordForProgress('red', HOME_ENTRY_PROGRESS), { row: 7, col: 0 });
  assert.deepEqual(getGridCoordForProgress('green', HOME_ENTRY_PROGRESS), { row: 0, col: 7 });
  assert.deepEqual(getGridCoordForProgress('yellow', HOME_ENTRY_PROGRESS), { row: 7, col: 14 });
  assert.deepEqual(getGridCoordForProgress('blue', HOME_ENTRY_PROGRESS), { row: 14, col: 7 });

  // Exact finish math
  assert.equal(getDestinationProgress(54, 2), FINISH_PROGRESS);
  assert.equal(getDestinationProgress(54, 3), null, 'Cannot overshoot final home');
  assert.equal(getDestinationProgress(55, 1), FINISH_PROGRESS);
  assert.equal(getDestinationProgress(55, 2), null);
});

test('winning condition triggers when all 4 tokens reach final home and restarting resets state', () => {
  const base = createInitialGameState(getDefaultPlayers(2));
  const nearWin: GameState = {
    ...base,
    tokens: base.tokens.map((t) => {
      if (t.color === 'red' && t.spotIndex < 3) {
        return { ...t, progress: FINISH_PROGRESS };
      }
      if (t.id === 'red-3') {
        return { ...t, progress: 54 };
      }
      return t;
    }),
  };

  // Rolling 3 overshoots -> no legal move
  assert.deepEqual(getLegalTokenIds(nearWin, 'red', 3), []);

  // Rolling 2 lets red-3 finish exactly and win!
  const rolled = applyDiceRoll(nearWin, 2);
  assert.deepEqual(rolled.legalTokenIds, ['red-3']);

  const moved = applyTokenMove(rolled.state, 'red-3');
  assert.ok(moved);
  assert.equal(moved.reachedFinalHome, true);
  assert.equal(moved.wonGame, true);
  assert.equal(moved.state.phase, 'won');
  assert.equal(moved.state.winnerColor, 'red');

  // Restarting cleanly resets all tokens and state
  const restarted = createInitialGameState(nearWin.players);
  assert.equal(restarted.phase, 'awaiting-roll');
  assert.equal(restarted.winnerColor, null);
  assert.equal(restarted.tokens.every((t) => t.progress === -1), true);
});

test('tracks independent last dice results for all four players in clockwise turn order', () => {
  let state = createInitialGameState(getDefaultPlayers(4));

  // Red rolls 2 (no move -> passes to Green)
  state = applyDiceRoll(state, 2).state;
  assert.equal(state.lastRollByColor.red, 2);
  assert.equal(state.lastRollByColor.green, null);
  assert.equal(getCurrentPlayer(state).color, 'green');

  // Green rolls 4 (no move -> passes to Yellow)
  state = applyDiceRoll(state, 4).state;
  assert.equal(state.lastRollByColor.red, 2);
  assert.equal(state.lastRollByColor.green, 4);
  assert.equal(getCurrentPlayer(state).color, 'yellow');

  // Yellow rolls 5 (no move -> passes to Blue)
  state = applyDiceRoll(state, 5).state;
  assert.equal(state.lastRollByColor.yellow, 5);
  assert.equal(getCurrentPlayer(state).color, 'blue');

  // Blue rolls 3 (no move -> cycles back to Red)
  state = applyDiceRoll(state, 3).state;
  assert.deepEqual(state.lastRollByColor, { red: 2, green: 4, yellow: 5, blue: 3 });
  assert.equal(getCurrentPlayer(state).color, 'red');
});

test('removing a player immediately deletes all 4 tokens, updates turns, recalculates victory, and blocks removing last player', async () => {
  const { canRemovePlayer, removePlayerFromGame } = await import('./ludoEngine');

  // 4-player match: Red (0), Green (1), Yellow (2), Blue (3)
  let state = createInitialGameState(getDefaultPlayers(4));
  assert.equal(canRemovePlayer(state), true);

  // Move turn to Green, then remove Green (the active player!)
  state = applyDiceRoll(state, 2).state; // Red auto-pass -> Green active
  assert.equal(getCurrentPlayer(state).color, 'green');

  const afterRemoveGreen = removePlayerFromGame(state, 'green');
  assert.ok(afterRemoveGreen);
  assert.equal(afterRemoveGreen.wasActivePlayer, true);
  assert.equal(afterRemoveGreen.wonByLastStanding, false);
  assert.deepEqual(
    afterRemoveGreen.state.players.map((p) => p.color),
    ['red', 'yellow', 'blue'],
  );
  assert.equal(
    afterRemoveGreen.state.tokens.filter((t) => t.color === 'green').length,
    0,
    'All 4 Green tokens removed immediately',
  );
  assert.equal(afterRemoveGreen.state.tokens.length, 12);
  assert.deepEqual(afterRemoveGreen.state.removedColors, ['green']);
  assert.equal(getCurrentPlayer(afterRemoveGreen.state).color, 'yellow');
  assert.equal(afterRemoveGreen.state.phase, 'awaiting-roll');

  // Advance turns: Yellow -> Blue -> Red -> Yellow (Green is permanently skipped!)
  let next = applyDiceRoll(afterRemoveGreen.state, 3).state;
  assert.equal(getCurrentPlayer(next).color, 'blue');
  next = applyDiceRoll(next, 2).state;
  assert.equal(getCurrentPlayer(next).color, 'red');
  next = applyDiceRoll(next, 1).state;
  assert.equal(getCurrentPlayer(next).color, 'yellow');

  // Remove a non-active player before active index (Red while Yellow is active)
  const afterRemoveRed = removePlayerFromGame(next, 'red');
  assert.ok(afterRemoveRed);
  assert.equal(afterRemoveRed.wasActivePlayer, false);
  assert.equal(getCurrentPlayer(afterRemoveRed.state).color, 'yellow');
  assert.deepEqual(
    afterRemoveRed.state.players.map((p) => p.color),
    ['yellow', 'blue'],
  );

  // Removing Blue leaves only 1 player (Yellow) -> recalculated victory condition triggers win!
  const afterRemoveBlue = removePlayerFromGame(afterRemoveRed.state, 'blue');
  assert.ok(afterRemoveBlue);
  assert.equal(afterRemoveBlue.wonByLastStanding, true);
  assert.equal(afterRemoveBlue.state.phase, 'won');
  assert.equal(afterRemoveBlue.state.winnerColor, 'yellow');
  assert.equal(afterRemoveBlue.state.players.length, 1);

  // Attempting to remove the last remaining player is strictly prevented
  assert.equal(canRemovePlayer(afterRemoveBlue.state), false);
  assert.equal(removePlayerFromGame(afterRemoveBlue.state, 'yellow'), null);
});

test('auto-selects sole legal token (1 move) and requires manual selection for 2–4 legal moves, including shared squares and exact finish', async () => {
  const { getAutoMoveTokenId } = await import('./ludoEngine');
  const base = createInitialGameState(getDefaultPlayers(4));

  // 0 legal moves (all in base, rolled 1..5) -> null
  for (let r = 1; r <= 5; r++) {
    assert.equal(getAutoMoveTokenId(base, 'red', r), null);
  }

  // 4 legal moves (all 4 in base, rolled 6) -> null (manual selection)
  assert.equal(getAutoMoveTokenId(base, 'red', 6), null);

  // 1 token on track + 3 in base: roll 1..5 -> auto-selects red-0; roll 6 -> 4 legal moves -> null
  const oneOut: GameState = {
    ...base,
    tokens: base.tokens.map((t) => (t.id === 'red-0' ? { ...t, progress: 8 } : t)),
  };
  for (let r = 1; r <= 5; r++) {
    assert.equal(getAutoMoveTokenId(oneOut, 'red', r), 'red-0');
  }
  assert.equal(getAutoMoveTokenId(oneOut, 'red', 6), null);

  // 2 tokens sharing the SAME safe square (progress 8) -> counted as 2 separate tokens -> manual selection (null)
  const twoOnSameSafeSquare: GameState = {
    ...base,
    tokens: base.tokens.map((t) =>
      t.id === 'red-0' || t.id === 'red-1' ? { ...t, progress: 8 } : t,
    ),
  };
  assert.equal(getAutoMoveTokenId(twoOnSameSafeSquare, 'red', 3), null);

  // 3 tokens on board -> manual selection (null)
  const threeOnBoard: GameState = {
    ...base,
    tokens: base.tokens.map((t) =>
      t.id === 'red-0' || t.id === 'red-1' || t.id === 'red-2'
        ? { ...t, progress: 12 }
        : t,
    ),
  };
  assert.equal(getAutoMoveTokenId(threeOnBoard, 'red', 4), null);

  // 2 tokens in home lane: red-0 at 54 (needs <=2), red-1 at 55 (needs 1); others finished
  const homeLaneEdge: GameState = {
    ...base,
    tokens: base.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 54 };
      if (t.id === 'red-1') return { ...t, progress: 55 };
      if (t.id === 'red-2' || t.id === 'red-3') return { ...t, progress: FINISH_PROGRESS };
      return t;
    }),
  };
  // Roll 1 -> BOTH red-0 (54->55) and red-1 (55->56) can move -> manual selection
  assert.equal(getAutoMoveTokenId(homeLaneEdge, 'red', 1), null);
  // Roll 2 -> ONLY red-0 (54->56 exact finish) can move, red-1 would overshoot -> auto-selects red-0!
  assert.equal(getAutoMoveTokenId(homeLaneEdge, 'red', 2), 'red-0');
  // Roll 3..6 -> NEITHER can move without overshooting -> null (no illegal move!)
  for (let r = 3; r <= 6; r++) {
    assert.equal(getAutoMoveTokenId(homeLaneEdge, 'red', r), null);
  }

  // 3 finished + 1 left in base -> roll 6 auto-selects that 1 base token!
  const lastInBase: GameState = {
    ...base,
    tokens: base.tokens.map((t) =>
      t.color === 'red' && t.spotIndex < 3 ? { ...t, progress: FINISH_PROGRESS } : t,
    ),
  };
  assert.equal(getAutoMoveTokenId(lastInBase, 'red', 6), 'red-3');
  assert.equal(getAutoMoveTokenId(lastInBase, 'red', 4), null);
});

test('custom player names are preserved and empty names automatically fall back to default colour names', async () => {
  const { getDefaultPlayerName, normalizePlayers } = await import('./ludoEngine');

  assert.equal(getDefaultPlayerName('red'), 'Red Player');
  assert.equal(getDefaultPlayerName('green'), 'Green Player');
  assert.equal(getDefaultPlayerName('yellow'), 'Yellow Player');
  assert.equal(getDefaultPlayerName('blue'), 'Blue Player');

  const normalized = normalizePlayers([
    { color: 'yellow', name: '   ' },
    { color: 'red', name: '  Aarav  ' },
    { color: 'blue', name: '' },
    { color: 'green', name: 'Diya' },
  ]);

  assert.deepEqual(normalized, [
    { color: 'red', name: 'Aarav' },
    { color: 'green', name: 'Diya' },
    { color: 'yellow', name: 'Yellow Player' },
    { color: 'blue', name: 'Blue Player' },
  ]);
});

test('2-player, 3-player, and 4-player matches lock finishing positions, skip finished players, and rank final player as LOOSER', async () => {
  const { getFinalMatchRankings } = await import('./ludoEngine');

  // --- 2-PLAYER MATCH ---
  let state2 = createInitialGameState([
    { color: 'red', name: 'Aarav' },
    { color: 'yellow', name: '' }, // defaults to Yellow Player
  ]);
  state2 = {
    ...state2,
    tokens: state2.tokens.map((t) =>
      t.color === 'red' ? { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 54 } : t,
    ),
  };
  const r2 = applyDiceRoll(state2, 2);
  const m2 = applyTokenMove(r2.state, 'red-3')!;
  assert.equal(m2.wonGame, true);
  assert.equal(m2.playerFinishedRank, 1);
  assert.equal(m2.state.phase, 'won');
  assert.equal(m2.state.winnerColor, 'red');
  assert.equal(m2.state.loserColor, 'yellow');
  assert.deepEqual(getFinalMatchRankings(m2.state), {
    ranked: [
      { rank: 1, ordinal: '1st', player: { color: 'red', name: 'Aarav' }, label: 'WINNER' },
      { rank: 2, ordinal: '2nd', player: { color: 'yellow', name: 'Yellow Player' }, label: 'LOOSER' },
    ],
    removed: [],
  });

  // --- 3-PLAYER MATCH (continues after 1st finishes until 2nd finishes!) ---
  let state3 = createInitialGameState([
    { color: 'red', name: 'Kiran' },
    { color: 'green', name: 'Meera' },
    { color: 'yellow', name: 'Rohan' },
  ]);
  state3 = {
    ...state3,
    tokens: state3.tokens.map((t) => {
      if (t.color === 'red') return { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 55 };
      if (t.color === 'yellow') return { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 54 };
      return t;
    }),
  };
  // Red finishes 1st -> match MUST continue; Green is next; Red locked at 1st
  const r3a = applyDiceRoll(state3, 1);
  const m3a = applyTokenMove(r3a.state, 'red-3')!;
  assert.equal(m3a.wonGame, false);
  assert.equal(m3a.playerFinishedRank, 1);
  assert.equal(m3a.state.phase, 'awaiting-roll');
  assert.deepEqual(m3a.state.finishedOrder, ['red']);
  assert.equal(m3a.state.winnerColor, null); // Not won yet while match continues
  assert.equal(getCurrentPlayer(m3a.state).color, 'green');

  // Green rolls 2 (no move) -> passes to Yellow; then Yellow rolls 1 (no move) -> skips Red straight back to Green!
  const afterGreenPass = applyDiceRoll(m3a.state, 2).state;
  assert.equal(getCurrentPlayer(afterGreenPass).color, 'yellow');
  const afterYellowFail = applyDiceRoll(afterGreenPass, 5).state; // 54+5 overshoots
  assert.equal(getCurrentPlayer(afterYellowFail).color, 'green', 'Finished Red must be skipped in turn rotation');

  // Pass Green back to Yellow and let Yellow finish 2nd -> match ends with Green as 3rd LOOSER!
  const yellowTurn = applyDiceRoll(afterYellowFail, 3).state;
  assert.equal(getCurrentPlayer(yellowTurn).color, 'yellow');
  const r3b = applyDiceRoll(yellowTurn, 2);
  const m3b = applyTokenMove(r3b.state, 'yellow-3')!;
  assert.equal(m3b.wonGame, true);
  assert.equal(m3b.playerFinishedRank, 2);
  assert.equal(m3b.state.phase, 'won');
  assert.equal(m3b.state.winnerColor, 'red');
  assert.equal(m3b.state.loserColor, 'green');
  assert.deepEqual(getFinalMatchRankings(m3b.state), {
    ranked: [
      { rank: 1, ordinal: '1st', player: { color: 'red', name: 'Kiran' }, label: 'WINNER' },
      { rank: 2, ordinal: '2nd', player: { color: 'yellow', name: 'Rohan' }, label: null },
      { rank: 3, ordinal: '3rd', player: { color: 'green', name: 'Meera' }, label: 'LOOSER' },
    ],
    removed: [],
  });

  // --- 4-PLAYER MATCH (1st, 2nd, 3rd, 4th LOOSER) ---
  let state4 = createInitialGameState([
    { color: 'red', name: 'Alice' },
    { color: 'green', name: 'Bob' },
    { color: 'yellow', name: 'Cara' },
    { color: 'blue', name: 'Dev' },
  ]);
  state4 = {
    ...state4,
    tokens: state4.tokens.map((t) => {
      if (t.color === 'red' || t.color === 'blue' || t.color === 'green') {
        return { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 55 };
      }
      return t;
    }),
  };
  // 1st: Red finishes
  state4 = applyTokenMove(applyDiceRoll(state4, 1).state, 'red-3')!.state;
  assert.equal(state4.phase, 'awaiting-roll');
  assert.deepEqual(state4.finishedOrder, ['red']);
  assert.equal(getCurrentPlayer(state4).color, 'green');

  // Skip Green (roll 3 overshoots), Skip Yellow (roll 2 in base), let Blue finish 2nd
  state4 = applyDiceRoll(state4, 3).state; // -> yellow
  state4 = applyDiceRoll(state4, 2).state; // -> blue
  state4 = applyTokenMove(applyDiceRoll(state4, 1).state, 'blue-3')!.state;
  assert.equal(state4.phase, 'awaiting-roll');
  assert.deepEqual(state4.finishedOrder, ['red', 'blue']);
  assert.equal(getCurrentPlayer(state4).color, 'green', 'Skips finished Red to reach Green');

  // 3rd: Green finishes -> only Yellow remains unfinished -> match ends with Yellow as 4th LOOSER!
  const finalMove4 = applyTokenMove(applyDiceRoll(state4, 1).state, 'green-3')!;
  assert.equal(finalMove4.wonGame, true);
  assert.equal(finalMove4.state.phase, 'won');
  assert.deepEqual(getFinalMatchRankings(finalMove4.state), {
    ranked: [
      { rank: 1, ordinal: '1st', player: { color: 'red', name: 'Alice' }, label: 'WINNER' },
      { rank: 2, ordinal: '2nd', player: { color: 'blue', name: 'Dev' }, label: null },
      { rank: 3, ordinal: '3rd', player: { color: 'green', name: 'Bob' }, label: null },
      { rank: 4, ordinal: '4th', player: { color: 'yellow', name: 'Cara' }, label: 'LOOSER' },
    ],
    removed: [],
  });
});

test('removed players appear separately as Removed (never as LOOSER) and Play Again preserves all original players & custom names', async () => {
  const { getFinalMatchRankings, removePlayerFromGame } = await import('./ludoEngine');

  // 4-player match where Green is removed mid-match, Red finishes 1st, Yellow finishes 2nd -> Blue is 3rd LOOSER, Green is Removed
  let state = createInitialGameState([
    { color: 'red', name: 'Ananya' },
    { color: 'green', name: 'Vikram' },
    { color: 'yellow', name: 'Priya' },
    { color: 'blue', name: 'Kabir' },
  ]);

  const afterRemoveGreen = removePlayerFromGame(state, 'green')!;
  state = {
    ...afterRemoveGreen.state,
    tokens: afterRemoveGreen.state.tokens.map((t) => {
      if (t.color === 'red' || t.color === 'yellow') {
        return { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 55 };
      }
      return t;
    }),
  };

  // Red finishes 1st
  state = applyTokenMove(applyDiceRoll(state, 1).state, 'red-3')!.state;
  assert.equal(state.phase, 'awaiting-roll');
  // Finished Red cannot be removed
  assert.equal(removePlayerFromGame(state, 'red'), null);

  // Yellow finishes 2nd -> Blue is 3rd LOOSER, Vikram (Green) is Removed separately
  const endMove = applyTokenMove(applyDiceRoll(state, 1).state, 'yellow-3')!;
  assert.equal(endMove.wonGame, true);
  assert.deepEqual(getFinalMatchRankings(endMove.state), {
    ranked: [
      { rank: 1, ordinal: '1st', player: { color: 'red', name: 'Ananya' }, label: 'WINNER' },
      { rank: 2, ordinal: '2nd', player: { color: 'yellow', name: 'Priya' }, label: null },
      { rank: 3, ordinal: '3rd', player: { color: 'blue', name: 'Kabir' }, label: 'LOOSER' },
    ],
    removed: [{ color: 'green', name: 'Vikram' }],
  });

  // PLAY AGAIN starts fresh match with all 4 original participating players & custom names, zero stale results
  const freshMatch = createInitialGameState(endMove.state.initialPlayers);
  assert.deepEqual(freshMatch.players, [
    { color: 'red', name: 'Ananya' },
    { color: 'green', name: 'Vikram' },
    { color: 'yellow', name: 'Priya' },
    { color: 'blue', name: 'Kabir' },
  ]);
  assert.equal(freshMatch.phase, 'awaiting-roll');
  assert.equal(freshMatch.currentPlayerIndex, 0);
  assert.equal(freshMatch.turnCount, 1);
  assert.equal(freshMatch.winnerColor, null);
  assert.equal(freshMatch.loserColor, null);
  assert.deepEqual(freshMatch.finishedOrder, []);
  assert.deepEqual(freshMatch.removedColors, []);
  assert.deepEqual(freshMatch.removedPlayers, []);
  assert.equal(freshMatch.tokens.length, 16);
  assert.equal(freshMatch.tokens.every((t) => t.progress === -1), true);
  assert.deepEqual(freshMatch.capturesByColor, { red: 0, green: 0, yellow: 0, blue: 0 });

  // 2-player match where Yellow is removed -> Red wins as 1st WINNER, Yellow is Removed (NOT LOOSER)
  const twoP = createInitialGameState([
    { color: 'red', name: 'Riya' },
    { color: 'yellow', name: 'Arjun' },
  ]);
  const removedTwoP = removePlayerFromGame(twoP, 'yellow')!;
  assert.equal(removedTwoP.wonByLastStanding, true);
  assert.equal(removedTwoP.state.loserColor, null);
  assert.deepEqual(getFinalMatchRankings(removedTwoP.state), {
    ranked: [{ rank: 1, ordinal: '1st', player: { color: 'red', name: 'Riya' }, label: 'WINNER' }],
    removed: [{ color: 'yellow', name: 'Arjun' }],
  });
});




import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGameState, getDefaultPlayers, applyDiceRoll } from '../game/ludoEngine';
import {
  buildControllerPairingUrl,
  buildLiveMatchSnapshot,
  clearStalePendingDice,
  consumePendingDiceForRoll,
  generateCommandId,
  generatePairingCode,
  generateSessionToken,
  getNextVolumeUpDice,
  isValidLiveMatchSnapshot,
  parsePairingPayload,
  shouldAcceptSyncUpdate,
  storePendingDiceSelection,
  validateIncomingPendingSelection,
  type PendingDiceSelectionMessage,
} from './remoteProtocol';

test('Volume Up button cycles strictly 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 1', () => {
  const expected = [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6, 1, 2];
  let current: number | null = null;
  const observed: number[] = [];

  for (let i = 0; i < expected.length; i++) {
    current = getNextVolumeUpDice(current);
    observed.push(current);
  }

  assert.deepEqual(observed, expected);
});

test('QR pairing URL encodes and parses credentials safely without external services', () => {
  const code = generatePairingCode();
  const token = generateSessionToken();
  const wsUrl = 'ws://192.168.43.1:8765';

  const qrUrl = buildControllerPairingUrl('http://192.168.43.1:3000', {
    pairingCode: code,
    token,
    wsUrl,
  });

  const parsed = parsePairingPayload(qrUrl);
  assert.ok(parsed);
  assert.equal(parsed.pairingCode, code);
  assert.equal(parsed.token, token);
  assert.equal(parsed.wsUrl, wsUrl);

  // Rejects unsafe URL schemes
  const unsafeParsed = parsePairingPayload(
    `http://192.168.43.1:3000/?mode=controller&code=${code}&token=${token}&ws=javascript:alert(1)`,
  );
  assert.ok(unsafeParsed);
  assert.equal(unsafeParsed.wsUrl, undefined);
});

test('preselected dice stores pending value without rolling, replaces on new selection, and consumes once', () => {
  const players = getDefaultPlayers(4);
  const state = createInitialGameState(players); // Red active, turnCount 0
  const token = generateSessionToken();
  const seen = new Set<string>();

  const makeSel = (
    overrides: Partial<PendingDiceSelectionMessage> = {},
  ): PendingDiceSelectionMessage => ({
    type: 'pending_dice_select',
    commandId: generateCommandId(1),
    seq: 1,
    token,
    color: 'red',
    value: 6,
    source: 'volume-up',
    sentAt: Date.now(),
    ...overrides,
  });

  const ctx = {
    remoteEnabled: true,
    isPaired: true,
    expectedToken: token,
    inMatch: true,
    isPaused: false,
    isBusy: false,
    gameState: state,
    processedCommandIds: seen,
  };

  // 1. Preselect 6 for Red — stores pending without mutating gameState
  const sel6 = makeSel({ color: 'red', value: 6, commandId: generateCommandId(1) });
  const stored6 = storePendingDiceSelection(sel6, ctx, null);
  assert.equal(stored6.accepted, true);
  assert.equal(stored6.pending?.value, 6);
  assert.equal(stored6.pending?.color, 'red');
  assert.equal(state.diceValue, null); // Main game has NOT rolled yet!
  seen.add(sel6.commandId);

  // 2. Selecting 3 replaces previous pending 6 (only one pending per active turn)
  const sel3 = makeSel({ color: 'red', value: 3, commandId: generateCommandId(2), seq: 2 });
  const stored3 = storePendingDiceSelection(sel3, ctx, stored6.pending);
  assert.equal(stored3.accepted, true);
  assert.equal(stored3.pending?.value, 3);
  seen.add(sel3.commandId);

  // 3. Physical dice tap on Red consumes pending 3 and clears it so it cannot be reused
  const consumed = consumePendingDiceForRoll(stored3.pending, 'red', state);
  assert.equal(consumed.usedPending, true);
  assert.equal(consumed.diceValue, 3);
  assert.equal(consumed.nextPending, null);

  // 4. Subsequent tap with no pending falls back to random (usedPending: false, diceValue: null)
  const fallback = consumePendingDiceForRoll(consumed.nextPending, 'red', state);
  assert.equal(fallback.usedPending, false);
  assert.equal(fallback.diceValue, null);
});

test('pending selection clears automatically when turn changes or game ends and rejects inactive/invalid requests', () => {
  const players = getDefaultPlayers(4);
  const state = createInitialGameState(players); // Red is index 0
  const token = generateSessionToken();
  const seen = new Set<string>();

  const makeSel = (
    overrides: Partial<PendingDiceSelectionMessage> = {},
  ): PendingDiceSelectionMessage => ({
    type: 'pending_dice_select',
    commandId: generateCommandId(10),
    seq: 10,
    token,
    color: 'red',
    value: 5,
    source: 'volume-up',
    sentAt: Date.now(),
    ...overrides,
  });

  const baseCtx = {
    remoteEnabled: true,
    isPaired: true,
    expectedToken: token,
    inMatch: true,
    isPaused: false,
    isBusy: false,
    gameState: state,
    processedCommandIds: seen,
  };

  // Duplicate commandId rejected
  const firstSel = makeSel({ color: 'red', value: 5 });
  const stored = storePendingDiceSelection(firstSel, baseCtx, null);
  assert.equal(stored.accepted, true);
  seen.add(firstSel.commandId);
  assert.equal(validateIncomingPendingSelection(firstSel, baseCtx).valid, false);

  // Inactive players (Green, Yellow, Blue) rejected when Red is active
  for (const inactive of ['green', 'yellow', 'blue'] as const) {
    const res = validateIncomingPendingSelection(makeSel({ color: inactive }), baseCtx);
    assert.equal(res.valid, false);
    assert.match(res.reason ?? '', /active/i);
  }

  // Wrong token, paused, busy, invalid values, and won game rejected
  assert.equal(
    validateIncomingPendingSelection(makeSel({ token: 'wrong-token-value' }), baseCtx).valid,
    false,
  );
  assert.equal(
    validateIncomingPendingSelection(makeSel(), { ...baseCtx, isPaused: true }).valid,
    false,
  );
  assert.equal(
    validateIncomingPendingSelection(makeSel(), { ...baseCtx, isBusy: true }).valid,
    false,
  );
  for (const badVal of [0, 7, -1, 2.5, Number.NaN]) {
    assert.equal(
      validateIncomingPendingSelection(makeSel({ value: badVal }), baseCtx).valid,
      false,
    );
  }

  // Changing turns clears Red's old pending selection
  const afterRedNoMove = applyDiceRoll(state, 2).state; // Turn passes to Green
  assert.equal(afterRedNoMove.players[afterRedNoMove.currentPlayerIndex].color, 'green');
  assert.equal(clearStalePendingDice(stored.pending, afterRedNoMove), null);

  // Even if someone tried to consume Red's old pending on Green's turn, it is cleared and not used
  const staleConsume = consumePendingDiceForRoll(stored.pending, 'green', afterRedNoMove);
  assert.equal(staleConsume.usedPending, false);
  assert.equal(staleConsume.diceValue, null);
  assert.equal(staleConsume.nextPending, null);

  // Ending game clears pending
  const wonState = { ...state, phase: 'won' as const, winnerColor: 'red' as const };
  assert.equal(clearStalePendingDice(stored.pending, wonState), null);
  assert.equal(
    validateIncomingPendingSelection(makeSel(), { ...baseCtx, gameState: wonState }).valid,
    false,
  );
});

test('removed players have remote gameplay commands disabled and GOD MODE messages validate strictly', async () => {
  const { removePlayerFromGame } = await import('../game/ludoEngine');
  const { validateGodModeSetMessage } = await import('./remoteProtocol');

  const initial = createInitialGameState(getDefaultPlayers(4));
  const removed = removePlayerFromGame(initial, 'green')!;
  const token = generateSessionToken();
  const seen = new Set<string>();

  const greenSel: PendingDiceSelectionMessage = {
    type: 'pending_dice_select',
    commandId: generateCommandId(50),
    seq: 50,
    token,
    color: 'green',
    value: 6,
    source: 'fallback-pad',
    sentAt: Date.now(),
  };

  const res = validateIncomingPendingSelection(greenSel, {
    remoteEnabled: true,
    isPaired: true,
    expectedToken: token,
    inMatch: true,
    isPaused: false,
    isBusy: false,
    gameState: removed.state,
    processedCommandIds: seen,
  });

  assert.equal(res.valid, false);
  assert.match(res.reason ?? '', /removed/i);

  // GOD MODE activation / deactivation validation
  assert.equal(
    validateGodModeSetMessage(
      { type: 'god_mode_set', token, color: 'red', sentAt: Date.now() },
      { remoteEnabled: true, isPaired: true, expectedToken: token },
    ).valid,
    true,
  );
  assert.equal(
    validateGodModeSetMessage(
      { type: 'god_mode_set', token, color: null, sentAt: Date.now() },
      { remoteEnabled: true, isPaired: true, expectedToken: token },
    ).valid,
    true,
  );
  assert.equal(
    validateGodModeSetMessage(
      { type: 'god_mode_set', token: 'bad-token', color: 'red', sentAt: Date.now() },
      { remoteEnabled: true, isPaired: true, expectedToken: token },
    ).valid,
    false,
  );
});

test('remote pending dice rejects players who already finished all 4 tokens while allowing active unfinished players', async () => {
  const { FINISH_PROGRESS, applyTokenMove } = await import('../game/ludoEngine');
  let state = createInitialGameState(getDefaultPlayers(3));
  state = {
    ...state,
    tokens: state.tokens.map((t) =>
      t.color === 'red' ? { ...t, progress: t.spotIndex < 3 ? FINISH_PROGRESS : 55 } : t,
    ),
  };
  // Red finishes 1st -> match continues with Green active
  state = applyTokenMove(applyDiceRoll(state, 1).state, 'red-3')!.state;
  assert.equal(state.phase, 'awaiting-roll');
  assert.deepEqual(state.finishedOrder, ['red']);

  const token = generateSessionToken();
  const seen = new Set<string>();
  const redSel: PendingDiceSelectionMessage = {
    type: 'pending_dice_select',
    commandId: generateCommandId(91),
    seq: 91,
    token,
    color: 'red',
    value: 6,
    source: 'fallback-pad',
    sentAt: Date.now(),
  };
  const redRes = validateIncomingPendingSelection(redSel, {
    remoteEnabled: true,
    isPaired: true,
    expectedToken: token,
    inMatch: true,
    isPaused: false,
    isBusy: false,
    gameState: state,
    processedCommandIds: seen,
  });
  assert.equal(redRes.valid, false);
  assert.match(redRes.reason ?? '', /finished/i);

  const greenSel: PendingDiceSelectionMessage = {
    ...redSel,
    commandId: generateCommandId(92),
    seq: 92,
    color: 'green',
    value: 5,
  };
  const greenRes = validateIncomingPendingSelection(greenSel, {
    remoteEnabled: true,
    isPaired: true,
    expectedToken: token,
    inMatch: true,
    isPaused: false,
    isBusy: false,
    gameState: state,
    processedCommandIds: seen,
  });
  assert.equal(greenRes.valid, true);
});

test('live match snapshot builder, validator, and monotonic sync sequence guard work reliably', () => {
  const players = getDefaultPlayers(4);
  players[0] = { ...players[0], name: 'Aarav' };
  const state = createInitialGameState(players);
  const snap = buildLiveMatchSnapshot(state, 'red', 'Aarav rolled 6', 5);

  assert.equal(isValidLiveMatchSnapshot(snap), true);
  assert.equal(snap.syncSeq, 5);
  assert.equal(snap.rollingColor, 'red');
  assert.equal(snap.gameState.players[0].name, 'Aarav');
  assert.equal(snap.gameState.tokens.length, 16);

  // Rejects malformed / fake snapshots
  assert.equal(isValidLiveMatchSnapshot(null), false);
  assert.equal(isValidLiveMatchSnapshot({ syncSeq: 1, gameState: { players: [], tokens: [] } }), false);
  assert.equal(
    isValidLiveMatchSnapshot({
      syncSeq: 2,
      gameState: { ...state, currentPlayerIndex: 99 },
    }),
    false,
  );

  // Monotonic ordering blocks stale out-of-order frames while allowing fresh session resets
  assert.equal(shouldAcceptSyncUpdate(5, 4), true);
  assert.equal(shouldAcceptSyncUpdate(4, 5), false);
  assert.equal(shouldAcceptSyncUpdate(1, 12), true); // Fresh host session reset
  assert.equal(shouldAcceptSyncUpdate(1, 0), true);
});




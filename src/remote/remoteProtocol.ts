import type { PlayerColor } from '../board/boardConfig';
import {
  CLOCKWISE_COLORS,
  getCurrentPlayer,
  type BoardPoint,
  type GameState,
} from '../game/ludoEngine';
import type { AnimationSpeed } from '../game/settings';

export type RemoteConnectionStatus =
  | 'waiting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'pairing-failed';

export interface PairingCredentials {
  pairingCode: string;
  token: string;
  /** Optional direct local WebSocket URL (e.g. ws://192.168.43.1:8765 for Android offline host) */
  wsUrl?: string;
}

/**
 * Pending dice selection sent from Phone 2 to Phone 1.
 * NEVER triggers an automatic roll — only stores the next number until Phone 1 taps its dice.
 */
export interface PendingDiceSelectionMessage {
  type: 'pending_dice_select';
  commandId: string;
  seq: number;
  token: string;
  color: PlayerColor;
  value: number;
  source: 'volume-up' | 'fallback-pad';
  sentAt: number;
}

export interface PendingDiceSelection {
  color: PlayerColor;
  value: number;
  commandId: string;
  turnCount: number;
  selectedAt: number;
}

export interface RemoteCommandAck {
  type: 'command_ack';
  commandId: string;
  accepted: boolean;
  /** True when the number was stored as pending (waiting for main dice tap) */
  pending?: boolean;
  reason?: string;
  color: PlayerColor;
  value: number;
  activeColor?: PlayerColor;
}

/**
 * Sent from Phone 1 to Phone 2 ONLY after the player physically taps the dice
 * on Phone 1 and the roll executes.
 */
export interface RemoteDiceRolledNotification {
  type: 'dice_rolled';
  color: PlayerColor;
  value: number;
  usedPending: boolean;
}

export interface GodModeSetMessage {
  type: 'god_mode_set';
  token: string;
  color: PlayerColor | null;
  sentAt: number;
}

export interface LiveMatchSnapshot {
  syncSeq: number;
  syncedAt: number;
  gameState: GameState;
  rollingColor: PlayerColor | null;
  transientMessage: string | null;
}

export interface LiveTokenAnimationEvent {
  type: 'live_token_anim';
  syncSeq: number;
  tokenId: string;
  color: PlayerColor;
  leftBase: boolean;
  stepCoords: BoardPoint[];
  capturedTokens: Array<{
    id: string;
    color: PlayerColor;
    spotIndex: number;
  }>;
  reachedFinalHome: boolean;
  wonGame: boolean;
  playerFinishedRank: number | null;
  capturedNames: string;
  animationSpeed: AnimationSpeed;
}

export interface SyncRequestMessage {
  type: 'sync_request';
  token: string;
  sentAt: number;
}

export interface RemoteGameSync {
  type: 'game_state_sync';
  activeColor: PlayerColor;
  activePlayerName: string;
  isPaused: boolean;
  phase: GameState['phase'];
  inMatch: boolean;
  hasPendingDice: boolean;
  pendingColor: PlayerColor | null;
  activePlayers?: PlayerColor[];
  removedColors?: PlayerColor[];
  godModeColor?: PlayerColor | null;
  /** Complete authoritative match snapshot for Phone 2's read-only LIVE MATCH view */
  snapshot?: LiveMatchSnapshot;
}

export interface IncomingSelectionValidationContext {
  remoteEnabled: boolean;
  isPaired: boolean;
  expectedToken: string;
  inMatch: boolean;
  isPaused: boolean;
  isBusy: boolean;
  gameState: GameState;
  processedCommandIds: ReadonlySet<string>;
}

export interface IncomingSelectionValidationResult {
  valid: boolean;
  reason?: string;
}

export interface PendingSelectionStoreResult {
  accepted: boolean;
  pending: PendingDiceSelection | null;
  reason?: string;
}

export interface PendingDiceConsumeResult {
  usedPending: boolean;
  diceValue: number | null;
  nextPending: PendingDiceSelection | null;
}

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

/**
 * Generates an unambiguous 6-character manual pairing code (e.g. "K7M4XP").
 */
export function generatePairingCode(): string {
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return code;
}

/**
 * Generates a temporary 128-bit cryptographic session token for secure local pairing.
 */
export function generateSessionToken(): string {
  const bytes = randomBytes(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates a unique command identifier for duplicate prevention.
 */
export function generateCommandId(seq: number): string {
  const rand = Array.from(randomBytes(6), (b) => b.toString(16).padStart(2, '0')).join('');
  return `cmd-${seq}-${rand}`;
}

/**
 * Normalizes a manual pairing code entered by the user.
 */
export function normalizePairingCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/**
 * Exact physical Volume Up dice cycling rule:
 * 1st press -> 1, 2nd -> 2, 3rd -> 3, 4th -> 4, 5th -> 5, 6th -> 6, 7th -> 1 ...
 */
export function getNextVolumeUpDice(currentValue: number | null): number {
  if (
    currentValue === null ||
    !Number.isInteger(currentValue) ||
    currentValue < 1 ||
    currentValue >= 6
  ) {
    return 1;
  }
  return currentValue + 1;
}

export function isValidPlayerColor(value: unknown): value is PlayerColor {
  return typeof value === 'string' && (CLOCKWISE_COLORS as readonly string[]).includes(value);
}

export function isValidDiceValue(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6;
}

/**
 * Constant-time string equality for temporary session token checks.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Validates WebSocket URL schemes strictly to ws:// or wss:// (no javascript: or arbitrary schemes).
 */
export function isSafeWebSocketUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'ws:' || parsed.protocol === 'wss:';
  } catch {
    return false;
  }
}

/**
 * Builds an offline-friendly controller pairing URL encoded inside Phone 1's QR code.
 */
export function buildControllerPairingUrl(
  baseOrigin: string,
  credentials: PairingCredentials,
): string {
  const url = new URL(baseOrigin);
  url.searchParams.set('mode', 'controller');
  url.searchParams.set('code', credentials.pairingCode);
  url.searchParams.set('token', credentials.token);
  if (credentials.wsUrl && isSafeWebSocketUrl(credentials.wsUrl)) {
    url.searchParams.set('ws', credentials.wsUrl);
  }
  return url.toString();
}

/**
 * Parses either a full controller QR URL, a custom URI, or a JSON pairing payload.
 */
export function parsePairingPayload(raw: string): PairingCredentials | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<PairingCredentials & { code?: string }>;
      const code = normalizePairingCode(parsed.pairingCode ?? parsed.code ?? '');
      const token = typeof parsed.token === 'string' ? parsed.token.trim() : '';
      const wsUrl =
        typeof parsed.wsUrl === 'string' && isSafeWebSocketUrl(parsed.wsUrl.trim())
          ? parsed.wsUrl.trim()
          : undefined;
      if (code.length >= 4 && token.length >= 8) {
        return { pairingCode: code, token, wsUrl };
      }
      return null;
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    const code = normalizePairingCode(parsed.searchParams.get('code') ?? '');
    const token = (parsed.searchParams.get('token') ?? '').trim();
    const rawWs = (parsed.searchParams.get('ws') ?? '').trim();
    const wsUrl = rawWs && isSafeWebSocketUrl(rawWs) ? rawWs : undefined;
    if (code.length >= 4 && token.length >= 8) {
      return { pairingCode: code, token, wsUrl };
    }
  } catch {
    // Fall through
  }

  const parts = trimmed.split('|');
  if (parts.length >= 2) {
    const code = normalizePairingCode(parts[0]);
    const token = parts[1].trim();
    const rawWs = parts[2]?.trim();
    const wsUrl = rawWs && isSafeWebSocketUrl(rawWs) ? rawWs : undefined;
    if (code.length >= 4 && token.length >= 8) {
      return { pairingCode: code, token, wsUrl };
    }
  }

  return null;
}

/**
 * Strict main-game security and rules validator for every incoming pending dice selection.
 * Validates pairing, token, active player, game state, duplicate IDs, and dice range (1-6).
 */
export function validateIncomingPendingSelection(
  selection: Partial<PendingDiceSelectionMessage> | null | undefined,
  ctx: IncomingSelectionValidationContext,
): IncomingSelectionValidationResult {
  if (!selection || typeof selection !== 'object') {
    return { valid: false, reason: 'Malformed selection payload' };
  }

  if (!ctx.remoteEnabled) {
    return { valid: false, reason: 'Remote Dice is disabled on Phone 1' };
  }

  if (!ctx.isPaired) {
    return { valid: false, reason: 'Controller is not paired' };
  }

  if (!selection.token || !constantTimeEqual(selection.token, ctx.expectedToken)) {
    return { valid: false, reason: 'Unauthorized controller token' };
  }

  if (typeof selection.commandId !== 'string' || selection.commandId.trim().length < 4) {
    return { valid: false, reason: 'Missing command ID' };
  }

  if (ctx.processedCommandIds.has(selection.commandId)) {
    return { valid: false, reason: 'Duplicate selection ignored' };
  }

  if (!isValidPlayerColor(selection.color)) {
    return { valid: false, reason: 'Invalid player colour' };
  }

  if (!isValidDiceValue(selection.value)) {
    return { valid: false, reason: 'Invalid dice value (must be 1 to 6)' };
  }

  if (!ctx.inMatch) {
    return { valid: false, reason: 'Start a match on Phone 1 first' };
  }

  if (ctx.isPaused) {
    return { valid: false, reason: 'Game is currently paused' };
  }

  if (ctx.gameState.phase === 'won' || ctx.gameState.winnerColor !== null) {
    return { valid: false, reason: 'Game has already ended' };
  }

  if (ctx.isBusy) {
    return { valid: false, reason: 'Dice roll or token animation in progress' };
  }

  if (ctx.gameState.phase !== 'awaiting-roll') {
    return { valid: false, reason: 'Move a token before preselecting next roll' };
  }

  const cmdLabel = selection.color.charAt(0).toUpperCase() + selection.color.slice(1);

  if (ctx.gameState.removedColors?.includes(selection.color)) {
    return {
      valid: false,
      reason: `${cmdLabel} was removed from this match — remote commands disabled`,
    };
  }

  if (ctx.gameState.finishedOrder?.includes(selection.color)) {
    return {
      valid: false,
      reason: `${cmdLabel} has already finished all 4 tokens`,
    };
  }

  if (!ctx.gameState.players.some((p) => p.color === selection.color)) {
    return {
      valid: false,
      reason: `${cmdLabel} is not playing in this match`,
    };
  }

  const activePlayer = getCurrentPlayer(ctx.gameState);
  if (activePlayer.color !== selection.color) {
    const activeLabel =
      activePlayer.color.charAt(0).toUpperCase() + activePlayer.color.slice(1);
    return {
      valid: false,
      reason: `Not ${cmdLabel}'s turn — ${activeLabel} (${activePlayer.name}) is active`,
    };
  }

  return { valid: true };
}

/**
 * Validates incoming GOD MODE activation / deactivation messages from a paired controller.
 */
export function validateGodModeSetMessage(
  msg: Partial<GodModeSetMessage> | null | undefined,
  ctx: {
    remoteEnabled: boolean;
    isPaired: boolean;
    expectedToken: string;
  },
): IncomingSelectionValidationResult {
  if (!msg || typeof msg !== 'object') {
    return { valid: false, reason: 'Malformed GOD MODE payload' };
  }
  if (!ctx.remoteEnabled) {
    return { valid: false, reason: 'Remote Dice is disabled on Phone 1' };
  }
  if (!ctx.isPaired) {
    return { valid: false, reason: 'Controller is not paired' };
  }
  if (!msg.token || !constantTimeEqual(msg.token, ctx.expectedToken)) {
    return { valid: false, reason: 'Unauthorized controller token' };
  }
  if (msg.color !== null && !isValidPlayerColor(msg.color)) {
    return { valid: false, reason: 'Invalid GOD MODE player colour' };
  }
  return { valid: true };
}

/**
 * Pure Action A helper: stores a single pending dice selection for the active turn
 * (replacing any previous pending selection). NEVER triggers a dice roll.
 */
export function storePendingDiceSelection(
  selection: PendingDiceSelectionMessage,
  ctx: IncomingSelectionValidationContext,
  currentPending: PendingDiceSelection | null,
): PendingSelectionStoreResult {
  const validation = validateIncomingPendingSelection(selection, ctx);
  if (!validation.valid) {
    return {
      accepted: false,
      pending: currentPending,
      reason: validation.reason,
    };
  }

  return {
    accepted: true,
    pending: {
      color: selection.color,
      value: selection.value,
      commandId: selection.commandId,
      turnCount: ctx.gameState.turnCount,
      selectedAt: selection.sentAt || Date.now(),
    },
  };
}

/**
 * Pure Action B helper: atomically consumes a pending dice result when the player
 * physically taps their dice on Phone 1, ensuring it matches the active player and turn
 * and can NEVER be reused.
 */
export function consumePendingDiceForRoll(
  pending: PendingDiceSelection | null,
  playerColor: PlayerColor,
  gameState: GameState,
): PendingDiceConsumeResult {
  if (!pending) {
    return { usedPending: false, diceValue: null, nextPending: null };
  }

  const activePlayer = getCurrentPlayer(gameState);
  const matchesActive =
    pending.color === playerColor &&
    activePlayer.color === playerColor &&
    pending.turnCount === gameState.turnCount &&
    gameState.phase === 'awaiting-roll' &&
    isValidDiceValue(pending.value);

  if (!matchesActive) {
    // Stale or mismatched pending result is cleared safely; caller falls back to random roll
    return { usedPending: false, diceValue: null, nextPending: null };
  }

  return {
    usedPending: true,
    diceValue: pending.value,
    nextPending: null,
  };
}

/**
 * Clears any stale pending dice result whenever the active turn, player, or phase changes.
 */
export function clearStalePendingDice(
  pending: PendingDiceSelection | null,
  gameState: GameState,
): PendingDiceSelection | null {
  if (!pending) return null;
  if (gameState.phase !== 'awaiting-roll' || gameState.winnerColor !== null) {
    return null;
  }
  const activePlayer = getCurrentPlayer(gameState);
  if (pending.color !== activePlayer.color || pending.turnCount !== gameState.turnCount) {
    return null;
  }
  return pending;
}

export function getConnectionStatusLabel(status: RemoteConnectionStatus): string {
  switch (status) {
    case 'waiting':
      return 'Waiting for connection';
    case 'connected':
      return 'Connected';
    case 'disconnected':
      return 'Disconnected';
    case 'reconnecting':
      return 'Reconnecting';
    case 'pairing-failed':
      return 'Pairing failed';
  }
}

/**
 * Builds an authoritative, serializable live-match snapshot from Phone 1's actual GameState.
 */
export function buildLiveMatchSnapshot(
  gameState: GameState,
  rollingColor: PlayerColor | null,
  transientMessage: string | null,
  syncSeq: number,
): LiveMatchSnapshot {
  return {
    syncSeq,
    syncedAt: Date.now(),
    gameState,
    rollingColor,
    transientMessage,
  };
}

/**
 * Runtime guard validating incoming LiveMatchSnapshot payloads before Phone 2 renders them.
 */
export function isValidLiveMatchSnapshot(raw: unknown): raw is LiveMatchSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const snap = raw as Partial<LiveMatchSnapshot>;
  if (typeof snap.syncSeq !== 'number' || !Number.isFinite(snap.syncSeq) || snap.syncSeq < 0) {
    return false;
  }
  const gs = snap.gameState as Partial<GameState> | undefined;
  if (!gs || typeof gs !== 'object') return false;
  if (!Array.isArray(gs.players) || gs.players.length === 0) return false;
  if (!Array.isArray(gs.tokens)) return false;
  if (
    typeof gs.currentPlayerIndex !== 'number' ||
    gs.currentPlayerIndex < 0 ||
    gs.currentPlayerIndex >= gs.players.length
  ) {
    return false;
  }
  if (gs.phase !== 'awaiting-roll' && gs.phase !== 'awaiting-move' && gs.phase !== 'won') {
    return false;
  }
  return true;
}

/**
 * Ensures monotonic snapshot application while cleanly resetting if Phone 1 starts a fresh host session.
 */
export function shouldAcceptSyncUpdate(
  incomingSeq: number | undefined,
  lastAppliedSeq: number,
): boolean {
  if (typeof incomingSeq !== 'number' || !Number.isFinite(incomingSeq)) return true;
  if (lastAppliedSeq <= 0) return true;
  if (incomingSeq <= 1 && lastAppliedSeq > 1) return true;
  return incomingSeq >= lastAppliedSeq;
}


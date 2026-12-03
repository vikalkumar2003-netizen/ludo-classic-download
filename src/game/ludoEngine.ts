import {
  BOARD_SIZE,
  HOME_BASES,
  HOME_LANES,
  MAIN_TRACK_COORDS,
  PLAYER_THEMES,
  SECONDARY_STAR_INDICES,
  START_TRACK_INDICES,
  type GridCoord,
  type PlayerColor,
} from '../board/boardConfig';

export const CLOCKWISE_COLORS: readonly PlayerColor[] = [
  'red',
  'green',
  'yellow',
  'blue',
] as const;

export const TOKENS_PER_PLAYER = 4;
export const OUTER_TRACK_LENGTH = 52;
export const HOME_ENTRY_PROGRESS = 50; // Last outer square before entering coloured home lane
export const FINISH_PROGRESS = 56; // 51..55 are the 5 home lane squares; 56 is centre home

export const SAFE_TRACK_INDICES: ReadonlySet<number> = new Set<number>([
  START_TRACK_INDICES.red,
  START_TRACK_INDICES.green,
  START_TRACK_INDICES.yellow,
  START_TRACK_INDICES.blue,
  ...SECONDARY_STAR_INDICES,
]);

export interface PlayerConfig {
  color: PlayerColor;
  name: string;
}

export interface TokenState {
  id: string;
  color: PlayerColor;
  spotIndex: number; // 0..3 inside home base
  /**
   * -1 = inside home base
   * 0..50 = outer movement track (steps from player's start square)
   * 51..55 = coloured home lane
   * 56 = final home triangle (finished)
   */
  progress: number;
}

export type GamePhase =
  | 'awaiting-roll'
  | 'awaiting-move'
  | 'won';

export type BonusTurnReason = 'rolled-six' | 'capture' | 'reached-home' | null;

export interface BoardPoint {
  xPct: number;
  yPct: number;
}

export interface GameState {
  /** Exact participating lineup (with custom names & colours) that started the match. */
  initialPlayers: PlayerConfig[];
  players: PlayerConfig[];
  removedColors: PlayerColor[];
  /** Preserves custom name & colour of any players removed mid-match. */
  removedPlayers: PlayerConfig[];
  /** Ordered list of player colours who finished all 4 tokens (locked immediately on finish). */
  finishedOrder: PlayerColor[];
  /** Last remaining unfinished player when match concludes naturally (labeled LOOSER). */
  loserColor: PlayerColor | null;
  tokens: TokenState[];
  currentPlayerIndex: number;
  phase: GamePhase;
  diceValue: number | null;
  lastRoll: number | null;
  lastRollPlayerColor: PlayerColor | null;
  lastRollByColor: Record<PlayerColor, number | null>;
  consecutiveSixes: number;
  turnCount: number;
  capturesByColor: Record<PlayerColor, number>;
  winnerColor: PlayerColor | null;
  statusMessage: string;
  lastBonusReason: BonusTurnReason;
}

export interface RankedPlayerEntry {
  rank: number;
  ordinal: string;
  player: PlayerConfig;
  label: 'WINNER' | 'LOOSER' | null;
}

export interface MatchRankingSummary {
  ranked: RankedPlayerEntry[];
  removed: PlayerConfig[];
}

export interface RemovePlayerOutcome {
  state: GameState;
  removedPlayer: PlayerConfig;
  wasActivePlayer: boolean;
  wonByLastStanding: boolean;
}

export interface RollOutcome {
  state: GameState;
  rolled: number;
  legalTokenIds: string[];
  autoPassed: boolean;
  threeSixesFoul: boolean;
}

export interface MoveOutcome {
  state: GameState;
  movedTokenId: string;
  fromProgress: number;
  toProgress: number;
  stepCoords: BoardPoint[];
  capturedTokens: TokenState[];
  enteredHomeLane: boolean;
  reachedFinalHome: boolean;
  leftBase: boolean;
  grantedExtraTurn: boolean;
  bonusReason: BonusTurnReason;
  /** 1-based finishing rank locked on this move if player just finished their 4th token, else null. */
  playerFinishedRank: number | null;
  wonGame: boolean;
}

export function getDefaultPlayerName(color: PlayerColor): string {
  return `${PLAYER_THEMES[color].name} Player`;
}

export function formatRankOrdinal(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

export function getDefaultPlayers(count: 2 | 3 | 4): PlayerConfig[] {
  if (count === 2) {
    return [
      { color: 'red', name: getDefaultPlayerName('red') },
      { color: 'yellow', name: getDefaultPlayerName('yellow') },
    ];
  }
  if (count === 3) {
    return [
      { color: 'red', name: getDefaultPlayerName('red') },
      { color: 'green', name: getDefaultPlayerName('green') },
      { color: 'yellow', name: getDefaultPlayerName('yellow') },
    ];
  }
  return [
    { color: 'red', name: getDefaultPlayerName('red') },
    { color: 'green', name: getDefaultPlayerName('green') },
    { color: 'yellow', name: getDefaultPlayerName('yellow') },
    { color: 'blue', name: getDefaultPlayerName('blue') },
  ];
}

/**
 * Orders players clockwise around the board (Red -> Green -> Yellow -> Blue)
 * while validating uniqueness and falling back to default colour names when empty.
 */
export function normalizePlayers(rawPlayers: PlayerConfig[]): PlayerConfig[] {
  const seen = new Set<PlayerColor>();
  const unique: PlayerConfig[] = [];

  for (const p of rawPlayers) {
    if (!CLOCKWISE_COLORS.includes(p.color) || seen.has(p.color)) continue;
    seen.add(p.color);
    const trimmed = p.name.trim();
    unique.push({
      color: p.color,
      name: trimmed.length > 0 ? trimmed.slice(0, 18) : getDefaultPlayerName(p.color),
    });
  }

  if (unique.length < 2) {
    return getDefaultPlayers(2);
  }

  return unique.sort(
    (a, b) => CLOCKWISE_COLORS.indexOf(a.color) - CLOCKWISE_COLORS.indexOf(b.color),
  );
}

export function createInitialGameState(rawPlayers: PlayerConfig[]): GameState {
  const players = normalizePlayers(rawPlayers);
  const tokens: TokenState[] = [];

  for (const player of players) {
    for (let spotIndex = 0; spotIndex < TOKENS_PER_PLAYER; spotIndex++) {
      tokens.push({
        id: `${player.color}-${spotIndex}`,
        color: player.color,
        spotIndex,
        progress: -1,
      });
    }
  }

  return {
    initialPlayers: players.map((p) => ({ ...p })),
    players: players.map((p) => ({ ...p })),
    removedColors: [],
    removedPlayers: [],
    finishedOrder: [],
    loserColor: null,
    tokens,
    currentPlayerIndex: 0,
    phase: 'awaiting-roll',
    diceValue: null,
    lastRoll: null,
    lastRollPlayerColor: null,
    lastRollByColor: { red: null, green: null, yellow: null, blue: null },
    consecutiveSixes: 0,
    turnCount: 1,
    capturesByColor: { red: 0, green: 0, yellow: 0, blue: 0 },
    winnerColor: null,
    statusMessage: `${players[0].name}'s turn — tap dice to roll`,
    lastBonusReason: null,
  };
}

export function rollRandomDie(rng: () => number = Math.random): number {
  const val = Math.floor(rng() * 6) + 1;
  return Math.max(1, Math.min(6, val));
}

export function getCurrentPlayer(state: GameState): PlayerConfig {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function isPlayerFinished(state: GameState, color: PlayerColor): boolean {
  return state.finishedOrder.includes(color);
}

export function getUnfinishedPlayers(state: GameState): PlayerConfig[] {
  return state.players.filter((p) => !state.finishedOrder.includes(p.color));
}

export function getPlayerFinishRank(state: GameState, color: PlayerColor): number | null {
  const idx = state.finishedOrder.indexOf(color);
  return idx === -1 ? null : idx + 1;
}

/**
 * Finds the next clockwise player index who has NOT yet finished all 4 tokens.
 */
function getNextUnfinishedPlayerIndex(
  players: readonly PlayerConfig[],
  fromIndex: number,
  finishedOrder: readonly PlayerColor[],
): number {
  if (players.length === 0) return 0;
  for (let offset = 1; offset <= players.length; offset++) {
    const candidateIdx = (fromIndex + offset) % players.length;
    if (!finishedOrder.includes(players[candidateIdx].color)) {
      return candidateIdx;
    }
  }
  return fromIndex % players.length;
}

/**
 * Builds the exact final ranking summary for a completed match:
 * - 1st player to finish receives `1st` and label `WINNER`.
 * - Subsequent finished players receive `2nd`, `3rd`, etc.
 * - The last remaining unfinished player receives the final position and label `LOOSER`.
 * - Removed players are listed separately and NEVER confused with normally finished or last-place players.
 */
export function getFinalMatchRankings(state: GameState): MatchRankingSummary {
  const byColor = new Map<PlayerColor, PlayerConfig>();
  for (const p of state.initialPlayers) byColor.set(p.color, p);
  for (const p of state.players) byColor.set(p.color, p);
  for (const p of state.removedPlayers) byColor.set(p.color, p);

  const ranked: RankedPlayerEntry[] = [];
  const placedColors = new Set<PlayerColor>();

  for (const color of state.finishedOrder) {
    if (placedColors.has(color)) continue;
    const player = byColor.get(color) ?? { color, name: getDefaultPlayerName(color) };
    const rank = ranked.length + 1;
    ranked.push({
      rank,
      ordinal: formatRankOrdinal(rank),
      player,
      label: rank === 1 ? 'WINNER' : null,
    });
    placedColors.add(color);
  }

  if (state.loserColor && !placedColors.has(state.loserColor)) {
    const loserPlayer = byColor.get(state.loserColor) ?? {
      color: state.loserColor,
      name: getDefaultPlayerName(state.loserColor),
    };
    const rank = ranked.length + 1;
    ranked.push({
      rank,
      ordinal: formatRankOrdinal(rank),
      player: loserPlayer,
      label: 'LOOSER',
    });
    placedColors.add(state.loserColor);
  }

  const removed: PlayerConfig[] = [];
  const seenRemoved = new Set<PlayerColor>();
  for (const rp of state.removedPlayers) {
    if (seenRemoved.has(rp.color)) continue;
    seenRemoved.add(rp.color);
    removed.push(rp);
  }
  for (const rc of state.removedColors) {
    if (seenRemoved.has(rc)) continue;
    seenRemoved.add(rc);
    removed.push(byColor.get(rc) ?? { color: rc, name: getDefaultPlayerName(rc) });
  }

  return { ranked, removed };
}

export function getOuterTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > HOME_ENTRY_PROGRESS) {
    return null;
  }
  return (START_TRACK_INDICES[color] + progress) % OUTER_TRACK_LENGTH;
}

export function isTrackIndexSafe(trackIndex: number): boolean {
  return SAFE_TRACK_INDICES.has(trackIndex);
}

export function getGridCoordForProgress(color: PlayerColor, progress: number): GridCoord | null {
  if (progress < 0 || progress >= FINISH_PROGRESS) {
    return null;
  }
  if (progress <= HOME_ENTRY_PROGRESS) {
    const idx = getOuterTrackIndex(color, progress)!;
    return MAIN_TRACK_COORDS[idx];
  }
  const laneStep = progress - (HOME_ENTRY_PROGRESS + 1); // 0..4
  return HOME_LANES[color][laneStep] ?? null;
}

/**
 * Exact percentage center (0..100) of a 15x15 grid cell.
 */
export function gridCoordToBoardPoint(coord: GridCoord): BoardPoint {
  return {
    xPct: ((coord.col + 0.5) / BOARD_SIZE) * 100,
    yPct: ((coord.row + 0.5) / BOARD_SIZE) * 100,
  };
}

/**
 * Exact percentage center (0..100) of each circular token spot inside the 6x6 HomeBase.
 * Matches HomeBase.tsx geometry: p-[12%] yard padding, p-[14%] white box padding, gap-[14%].
 */
export function getBaseSpotBoardPoint(color: PlayerColor, spotIndex: number): BoardPoint {
  const base = HOME_BASES.find((b) => b.color === color)!;
  const yardLeftPct = (base.colStart / BOARD_SIZE) * 100;
  const yardTopPct = (base.rowStart / BOARD_SIZE) * 100;
  const yardSizePct = (base.colSpan / BOARD_SIZE) * 100; // 40%

  // Inner white court is 76% of yard (12% margin each side); inside it: border + 14% padding + 14% gap => centers at 34.6% & 65.4%
  const colFrac = spotIndex % 2 === 0 ? 0.346 : 0.654;
  const rowFrac = spotIndex < 2 ? 0.346 : 0.654;

  return {
    xPct: yardLeftPct + yardSizePct * colFrac,
    yPct: yardTopPct + yardSizePct * rowFrac,
  };
}

/**
 * Exact percentage coordinates inside the player's centre finish triangle for finished tokens.
 */
export function getFinishedTokenBoardPoint(color: PlayerColor, finishRankIndex: number): BoardPoint {
  const spread = [-2.2, -0.75, 0.75, 2.2];
  const offset = spread[finishRankIndex % 4] ?? 0;

  switch (color) {
    case 'red':
      // Left triangle
      return { xPct: 43.3, yPct: 50 + offset };
    case 'green':
      // Top triangle
      return { xPct: 50 + offset, yPct: 43.3 };
    case 'yellow':
      // Right triangle
      return { xPct: 56.7, yPct: 50 + offset };
    case 'blue':
      // Bottom triangle
      return { xPct: 50 + offset, yPct: 56.7 };
  }
}

export function getTokenBoardPoint(
  token: TokenState,
  finishedIndexInColor = 0,
): BoardPoint {
  if (token.progress === -1) {
    return getBaseSpotBoardPoint(token.color, token.spotIndex);
  }
  if (token.progress >= FINISH_PROGRESS) {
    return getFinishedTokenBoardPoint(token.color, finishedIndexInColor);
  }
  const coord = getGridCoordForProgress(token.color, token.progress)!;
  return gridCoordToBoardPoint(coord);
}

export function getDestinationProgress(currentProgress: number, diceValue: number): number | null {
  if (diceValue < 1 || diceValue > 6) return null;

  if (currentProgress === -1) {
    return diceValue === 6 ? 0 : null;
  }

  if (currentProgress >= FINISH_PROGRESS) {
    return null;
  }

  const next = currentProgress + diceValue;
  if (next > FINISH_PROGRESS) {
    return null;
  }

  return next;
}

export function canTokenMove(token: TokenState, diceValue: number): boolean {
  return getDestinationProgress(token.progress, diceValue) !== null;
}

export function getLegalTokenIds(
  state: GameState,
  color: PlayerColor,
  diceValue: number,
): string[] {
  return state.tokens
    .filter((t) => t.color === color && canTokenMove(t, diceValue))
    .map((t) => t.id);
}

/**
 * Returns the sole legal token ID when exactly one token belonging to `color`
 * can legally move with `diceValue` (counting tokens sharing the same square separately).
 * Returns null when zero or multiple (2–4) tokens can legally move.
 */
export function getAutoMoveTokenId(
  state: GameState,
  color: PlayerColor,
  diceValue: number,
): string | null {
  const legalIds = getLegalTokenIds(state, color, diceValue);
  return legalIds.length === 1 ? legalIds[0] : null;
}

/**
 * Returns the legal destination grid cell or center-finish indicator for a token.
 */
export function getLegalDestinationInfo(
  state: GameState,
  tokenId: string,
  diceValue: number,
): {
  tokenId: string;
  destinationProgress: number;
  coord: GridCoord | null; // null means final centre home
  willCapture: boolean;
} | null {
  const token = state.tokens.find((t) => t.id === tokenId);
  if (!token) return null;
  const dest = getDestinationProgress(token.progress, diceValue);
  if (dest === null) return null;

  const coord = getGridCoordForProgress(token.color, dest);
  let willCapture = false;

  if (dest >= 0 && dest <= HOME_ENTRY_PROGRESS) {
    const destTrackIdx = getOuterTrackIndex(token.color, dest)!;
    if (!isTrackIndexSafe(destTrackIdx)) {
      willCapture = state.tokens.some(
        (other) =>
          other.color !== token.color &&
          other.progress >= 0 &&
          other.progress <= HOME_ENTRY_PROGRESS &&
          getOuterTrackIndex(other.color, other.progress) === destTrackIdx,
      );
    }
  }

  return { tokenId, destinationProgress: dest, coord, willCapture };
}

/**
 * Applies a dice roll for the active player.
 * Handles 3-consecutive-6s foul and automatic turn pass when no legal move exists.
 */
export function applyDiceRoll(state: GameState, diceValue: number): RollOutcome {
  if (state.phase !== 'awaiting-roll') {
    return {
      state,
      rolled: state.diceValue ?? diceValue,
      legalTokenIds:
        state.phase === 'awaiting-move' && state.diceValue
          ? getLegalTokenIds(state, getCurrentPlayer(state).color, state.diceValue)
          : [],
      autoPassed: false,
      threeSixesFoul: false,
    };
  }

  const clampedRoll = Math.max(1, Math.min(6, Math.round(diceValue)));
  const currentPlayer = getCurrentPlayer(state);
  const nextConsecutiveSixes = clampedRoll === 6 ? state.consecutiveSixes + 1 : 0;
  const nextLastRollByColor: Record<PlayerColor, number | null> = {
    ...state.lastRollByColor,
    [currentPlayer.color]: clampedRoll,
  };

  // Classic Indian Ludo rule: rolling three 6s in a row forfeits the third turn
  if (nextConsecutiveSixes >= 3) {
    const nextIndex = getNextUnfinishedPlayerIndex(
      state.players,
      state.currentPlayerIndex,
      state.finishedOrder,
    );
    const nextPlayer = state.players[nextIndex];
    return {
      state: {
        ...state,
        currentPlayerIndex: nextIndex,
        phase: 'awaiting-roll',
        diceValue: null,
        lastRoll: clampedRoll,
        lastRollPlayerColor: currentPlayer.color,
        lastRollByColor: nextLastRollByColor,
        consecutiveSixes: 0,
        turnCount: state.turnCount + 1,
        lastBonusReason: null,
        statusMessage: `Three 6s in a row! ${nextPlayer.name}'s turn`,
      },
      rolled: clampedRoll,
      legalTokenIds: [],
      autoPassed: true,
      threeSixesFoul: true,
    };
  }

  const legalTokenIds = getLegalTokenIds(state, currentPlayer.color, clampedRoll);

  if (legalTokenIds.length === 0) {
    const nextIndex = getNextUnfinishedPlayerIndex(
      state.players,
      state.currentPlayerIndex,
      state.finishedOrder,
    );
    const nextPlayer = state.players[nextIndex];
    return {
      state: {
        ...state,
        currentPlayerIndex: nextIndex,
        phase: 'awaiting-roll',
        diceValue: null,
        lastRoll: clampedRoll,
        lastRollPlayerColor: currentPlayer.color,
        lastRollByColor: nextLastRollByColor,
        consecutiveSixes: 0,
        turnCount: state.turnCount + 1,
        lastBonusReason: null,
        statusMessage: `No legal move for ${currentPlayer.name} — ${nextPlayer.name}'s turn`,
      },
      rolled: clampedRoll,
      legalTokenIds: [],
      autoPassed: true,
      threeSixesFoul: false,
    };
  }

  return {
    state: {
      ...state,
      phase: 'awaiting-move',
      diceValue: clampedRoll,
      lastRoll: clampedRoll,
      lastRollPlayerColor: currentPlayer.color,
      lastRollByColor: nextLastRollByColor,
      consecutiveSixes: nextConsecutiveSixes,
      lastBonusReason: null,
      statusMessage: `${currentPlayer.name} rolled ${clampedRoll} — select a token`,
    },
    rolled: clampedRoll,
    legalTokenIds,
    autoPassed: false,
    threeSixesFoul: false,
  };
}

/**
 * Computes ordered cell-by-cell waypoints for smooth hopping animation.
 */
export function computeStepWaypoints(
  token: TokenState,
  toProgress: number,
  finishedCountAlready: number,
): BoardPoint[] {
  if (token.progress === -1 && toProgress === 0) {
    const startCoord = getGridCoordForProgress(token.color, 0)!;
    return [gridCoordToBoardPoint(startCoord)];
  }

  const points: BoardPoint[] = [];
  for (let p = token.progress + 1; p <= toProgress; p++) {
    if (p >= FINISH_PROGRESS) {
      points.push(getFinishedTokenBoardPoint(token.color, finishedCountAlready));
    } else {
      const coord = getGridCoordForProgress(token.color, p)!;
      points.push(gridCoordToBoardPoint(coord));
    }
  }
  return points;
}

/**
 * Executes a legal token move, handles captures, safe squares, home entry,
 * extra turns, and winner detection.
 */
export function applyTokenMove(state: GameState, tokenId: string): MoveOutcome | null {
  if (state.phase !== 'awaiting-move' || state.diceValue === null) {
    return null;
  }

  const currentPlayer = getCurrentPlayer(state);
  const diceValue = state.diceValue;
  const token = state.tokens.find((t) => t.id === tokenId);

  if (!token || token.color !== currentPlayer.color) {
    return null;
  }

  const toProgress = getDestinationProgress(token.progress, diceValue);
  if (toProgress === null) {
    return null;
  }

  const fromProgress = token.progress;
  const leftBase = fromProgress === -1 && toProgress === 0;
  const enteredHomeLane = fromProgress <= HOME_ENTRY_PROGRESS && toProgress > HOME_ENTRY_PROGRESS && toProgress < FINISH_PROGRESS;
  const reachedFinalHome = toProgress === FINISH_PROGRESS;

  const finishedBefore = state.tokens.filter(
    (t) => t.color === currentPlayer.color && t.progress === FINISH_PROGRESS,
  ).length;

  const stepCoords = computeStepWaypoints(token, toProgress, finishedBefore);

  // Check for captures on unprotected outer track squares
  const capturedTokens: TokenState[] = [];
  const destTrackIdx = getOuterTrackIndex(token.color, toProgress);

  if (destTrackIdx !== null && !isTrackIndexSafe(destTrackIdx)) {
    for (const other of state.tokens) {
      if (other.color === token.color) continue;
      const otherIdx = getOuterTrackIndex(other.color, other.progress);
      if (otherIdx === destTrackIdx) {
        capturedTokens.push(other);
      }
    }
  }

  const capturedIds = new Set(capturedTokens.map((t) => t.id));

  const nextTokens = state.tokens.map((t) => {
    if (t.id === token.id) {
      return { ...t, progress: toProgress };
    }
    if (capturedIds.has(t.id)) {
      return { ...t, progress: -1 };
    }
    return t;
  });

  const nextCapturesByColor: Record<PlayerColor, number> = {
    ...state.capturesByColor,
    [currentPlayer.color]: state.capturesByColor[currentPlayer.color] + capturedTokens.length,
  };

  // Check player completion: all 4 tokens of current player reached final home
  const finishedAfter = nextTokens.filter(
    (t) => t.color === currentPlayer.color && t.progress === FINISH_PROGRESS,
  ).length;

  if (finishedAfter === TOKENS_PER_PLAYER) {
    const nextFinishedOrder = state.finishedOrder.includes(currentPlayer.color)
      ? state.finishedOrder
      : [...state.finishedOrder, currentPlayer.color];
    const playerFinishedRank = nextFinishedOrder.indexOf(currentPlayer.color) + 1;
    const unfinishedRemaining = state.players.filter(
      (p) => !nextFinishedOrder.includes(p.color),
    );

    // Match concludes when at most 1 unfinished player remains (assigned last place & LOOSER)
    if (unfinishedRemaining.length <= 1) {
      const firstWinnerColor = nextFinishedOrder[0] ?? currentPlayer.color;
      const firstWinner =
        state.players.find((p) => p.color === firstWinnerColor) ?? currentPlayer;
      const loserColor = unfinishedRemaining.length === 1 ? unfinishedRemaining[0].color : null;

      return {
        state: {
          ...state,
          tokens: nextTokens,
          finishedOrder: nextFinishedOrder,
          loserColor,
          phase: 'won',
          diceValue: null,
          consecutiveSixes: 0,
          capturesByColor: nextCapturesByColor,
          winnerColor: firstWinnerColor,
          lastBonusReason: null,
          statusMessage: `${firstWinner.name} wins LUDO CLASSIC!`,
        },
        movedTokenId: token.id,
        fromProgress,
        toProgress,
        stepCoords,
        capturedTokens,
        enteredHomeLane,
        reachedFinalHome,
        leftBase,
        grantedExtraTurn: false,
        bonusReason: null,
        playerFinishedRank,
        wonGame: true,
      };
    }

    // 2+ players still remain unfinished -> lock current player's finishing rank and continue match
    const nextPlayerIndex = getNextUnfinishedPlayerIndex(
      state.players,
      state.currentPlayerIndex,
      nextFinishedOrder,
    );
    const nextPlayer = state.players[nextPlayerIndex];
    const ordinal = formatRankOrdinal(playerFinishedRank);

    return {
      state: {
        ...state,
        tokens: nextTokens,
        finishedOrder: nextFinishedOrder,
        currentPlayerIndex: nextPlayerIndex,
        phase: 'awaiting-roll',
        diceValue: null,
        consecutiveSixes: 0,
        turnCount: state.turnCount + 1,
        capturesByColor: nextCapturesByColor,
        lastBonusReason: null,
        statusMessage: `${currentPlayer.name} finished ${ordinal}! ${nextPlayer.name}'s turn`,
      },
      movedTokenId: token.id,
      fromProgress,
      toProgress,
      stepCoords,
      capturedTokens,
      enteredHomeLane,
      reachedFinalHome,
      leftBase,
      grantedExtraTurn: false,
      bonusReason: null,
      playerFinishedRank,
      wonGame: false,
    };
  }

  // Extra turn priority: capture > reached final home > rolled 6
  let bonusReason: BonusTurnReason = null;
  if (capturedTokens.length > 0) {
    bonusReason = 'capture';
  } else if (reachedFinalHome) {
    bonusReason = 'reached-home';
  } else if (diceValue === 6) {
    bonusReason = 'rolled-six';
  }

  const grantedExtraTurn = bonusReason !== null;
  const nextPlayerIndex = grantedExtraTurn
    ? state.currentPlayerIndex
    : getNextUnfinishedPlayerIndex(
        state.players,
        state.currentPlayerIndex,
        state.finishedOrder,
      );
  const nextPlayer = state.players[nextPlayerIndex];

  // Reset consecutive sixes unless the extra turn came from rolling a 6
  const nextConsecutiveSixes = bonusReason === 'rolled-six' ? state.consecutiveSixes : 0;

  let statusMessage = `${nextPlayer.name}'s turn — tap dice to roll`;
  if (bonusReason === 'capture') {
    const capturedColor = capturedTokens[0].color;
    const capturedPlayer = state.players.find((p) => p.color === capturedColor);
    const capturedName = capturedPlayer?.name ?? getDefaultPlayerName(capturedColor);
    statusMessage = `${currentPlayer.name} captured ${capturedName}! Bonus roll`;
  } else if (bonusReason === 'reached-home') {
    statusMessage = `${currentPlayer.name} reached home! Bonus roll`;
  } else if (bonusReason === 'rolled-six') {
    statusMessage = `${currentPlayer.name} rolled a 6 — bonus roll!`;
  }

  return {
    state: {
      ...state,
      tokens: nextTokens,
      currentPlayerIndex: nextPlayerIndex,
      phase: 'awaiting-roll',
      diceValue: null,
      consecutiveSixes: nextConsecutiveSixes,
      turnCount: grantedExtraTurn ? state.turnCount : state.turnCount + 1,
      capturesByColor: nextCapturesByColor,
      lastBonusReason: bonusReason,
      statusMessage,
    },
    movedTokenId: token.id,
    fromProgress,
    toProgress,
    stepCoords,
    capturedTokens,
    enteredHomeLane,
    reachedFinalHome,
    leftBase,
    grantedExtraTurn,
    bonusReason,
    playerFinishedRank: null,
    wonGame: false,
  };
}

/**
 * Returns true if at least two active unfinished players remain and the match is still running.
 * Prevents removing the last remaining unfinished player.
 */
export function canRemovePlayer(state: GameState): boolean {
  return state.phase !== 'won' && getUnfinishedPlayers(state).length > 1;
}

/**
 * Immediately removes an unfinished player and all four of their tokens from an active match,
 * records them separately in `removedPlayers` (never confused with normally finished or last-place players),
 * updates the clockwise turn sequence, skips their future turns permanently,
 * and recalculates the match completion condition.
 */
export function removePlayerFromGame(
  state: GameState,
  colorToRemove: PlayerColor,
): RemovePlayerOutcome | null {
  if (!canRemovePlayer(state)) {
    return null;
  }

  // Players who have already finished all 4 tokens have locked rankings and cannot be removed
  if (state.finishedOrder.includes(colorToRemove)) {
    return null;
  }

  const removedIdx = state.players.findIndex((p) => p.color === colorToRemove);
  if (removedIdx === -1) {
    return null;
  }

  const removedPlayer = state.players[removedIdx];
  const nextPlayers = state.players.filter((p) => p.color !== colorToRemove);
  const nextTokens = state.tokens.filter((t) => t.color !== colorToRemove);
  const nextRemovedColors = state.removedColors.includes(colorToRemove)
    ? state.removedColors
    : [...state.removedColors, colorToRemove];
  const nextRemovedPlayers = state.removedPlayers.some((p) => p.color === colorToRemove)
    ? state.removedPlayers
    : [...state.removedPlayers, removedPlayer];

  const wasActivePlayer = removedIdx === state.currentPlayerIndex;
  const unfinishedRemaining = nextPlayers.filter(
    (p) => !state.finishedOrder.includes(p.color),
  );

  // Recalculate match completion when at most 1 unfinished player remains
  if (unfinishedRemaining.length <= 1) {
    if (state.finishedOrder.length > 0) {
      // At least one player already finished naturally -> lock rankings & assign sole unfinished player as LOOSER
      const firstWinnerColor = state.finishedOrder[0];
      const firstWinner =
        nextPlayers.find((p) => p.color === firstWinnerColor) ??
        state.initialPlayers.find((p) => p.color === firstWinnerColor) ?? {
          color: firstWinnerColor,
          name: getDefaultPlayerName(firstWinnerColor),
        };
      const loserColor = unfinishedRemaining.length === 1 ? unfinishedRemaining[0].color : null;

      return {
        state: {
          ...state,
          players: nextPlayers,
          removedColors: nextRemovedColors,
          removedPlayers: nextRemovedPlayers,
          loserColor,
          tokens: nextTokens,
          currentPlayerIndex: 0,
          phase: 'won',
          diceValue: null,
          consecutiveSixes: 0,
          winnerColor: firstWinnerColor,
          lastBonusReason: null,
          statusMessage: `${firstWinner.name} wins LUDO CLASSIC!`,
        },
        removedPlayer,
        wasActivePlayer,
        wonByLastStanding: true,
      };
    }

    // No one had finished yet -> sole surviving unfinished player wins by last standing (removed players stay separate, NOT LOOSER)
    const soleSurvivor = unfinishedRemaining[0] ?? nextPlayers[0];
    return {
      state: {
        ...state,
        players: nextPlayers,
        removedColors: nextRemovedColors,
        removedPlayers: nextRemovedPlayers,
        finishedOrder: [soleSurvivor.color],
        loserColor: null,
        tokens: nextTokens,
        currentPlayerIndex: 0,
        phase: 'won',
        diceValue: null,
        consecutiveSixes: 0,
        winnerColor: soleSurvivor.color,
        lastBonusReason: null,
        statusMessage: `${soleSurvivor.name} wins LUDO CLASSIC!`,
      },
      removedPlayer,
      wasActivePlayer,
      wonByLastStanding: true,
    };
  }

  let nextPlayerIndex: number;
  if (removedIdx < state.currentPlayerIndex) {
    nextPlayerIndex = state.currentPlayerIndex - 1;
  } else if (removedIdx === state.currentPlayerIndex) {
    // Advance clockwise starting at the slot that slid into `removedIdx`, skipping any finished players
    const candidateIdx = removedIdx % nextPlayers.length;
    nextPlayerIndex = state.finishedOrder.includes(nextPlayers[candidateIdx].color)
      ? getNextUnfinishedPlayerIndex(nextPlayers, candidateIdx, state.finishedOrder)
      : candidateIdx;
  } else {
    nextPlayerIndex = state.currentPlayerIndex;
  }

  const nextActivePlayer = nextPlayers[nextPlayerIndex];

  if (wasActivePlayer) {
    return {
      state: {
        ...state,
        players: nextPlayers,
        removedColors: nextRemovedColors,
        removedPlayers: nextRemovedPlayers,
        tokens: nextTokens,
        currentPlayerIndex: nextPlayerIndex,
        phase: 'awaiting-roll',
        diceValue: null,
        consecutiveSixes: 0,
        turnCount: state.turnCount + 1,
        lastBonusReason: null,
        statusMessage: `${removedPlayer.name} removed — ${nextActivePlayer.name}'s turn`,
      },
      removedPlayer,
      wasActivePlayer: true,
      wonByLastStanding: false,
    };
  }

  return {
    state: {
      ...state,
      players: nextPlayers,
      removedColors: nextRemovedColors,
      removedPlayers: nextRemovedPlayers,
      tokens: nextTokens,
      currentPlayerIndex: nextPlayerIndex,
      statusMessage:
        state.phase === 'awaiting-move' && state.diceValue !== null
          ? `${removedPlayer.name} removed — ${nextActivePlayer.name}, select a token (${state.diceValue})`
          : `${removedPlayer.name} removed — ${nextActivePlayer.name}'s turn`,
    },
    removedPlayer,
    wasActivePlayer: false,
    wonByLastStanding: false,
  };
}


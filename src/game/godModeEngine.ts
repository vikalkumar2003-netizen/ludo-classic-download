import type { PlayerColor } from '../board/boardConfig';
import {
  FINISH_PROGRESS,
  HOME_ENTRY_PROGRESS,
  OUTER_TRACK_LENGTH,
  TOKENS_PER_PLAYER,
  getDestinationProgress,
  getLegalTokenIds,
  getOuterTrackIndex,
  isTrackIndexSafe,
  rollRandomDie,
  type GameState,
  type TokenState,
} from './ludoEngine';

const ALL_DICE_VALUES = [1, 2, 3, 4, 5, 6] as const;

/**
 * Checks whether a token at a given outer track index is within 1..6 steps ahead
 * of any opponent token on the outer track (meaning an opponent could capture it).
 */
function isExposedToOpponent(
  tokens: readonly TokenState[],
  ownerColor: PlayerColor,
  trackIndex: number,
): boolean {
  if (isTrackIndexSafe(trackIndex)) return false;

  for (const other of tokens) {
    if (other.color === ownerColor) continue;
    if (other.progress < 0 || other.progress > HOME_ENTRY_PROGRESS) continue;
    const otherIdx = getOuterTrackIndex(other.color, other.progress);
    if (otherIdx === null) continue;
    const dist = (trackIndex - otherIdx + OUTER_TRACK_LENGTH) % OUTER_TRACK_LENGTH;
    if (dist >= 1 && dist <= 6 && other.progress + dist <= HOME_ENTRY_PROGRESS) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates whether a candidate roll allows `color` to capture any token belonging to `targetColor`.
 */
function canRollCaptureColor(
  state: GameState,
  rollerColor: PlayerColor,
  diceValue: number,
  targetColor: PlayerColor,
): boolean {
  const rollerTokens = state.tokens.filter((t) => t.color === rollerColor);
  for (const token of rollerTokens) {
    const dest = getDestinationProgress(token.progress, diceValue);
    if (dest === null || dest < 0 || dest > HOME_ENTRY_PROGRESS) continue;
    const destTrackIdx = getOuterTrackIndex(rollerColor, dest);
    if (destTrackIdx === null || isTrackIndexSafe(destTrackIdx)) continue;

    const hitsTarget = state.tokens.some(
      (other) =>
        other.color === targetColor &&
        other.progress >= 0 &&
        other.progress <= HOME_ENTRY_PROGRESS &&
        getOuterTrackIndex(other.color, other.progress) === destTrackIdx,
    );
    if (hitsTarget) return true;
  }
  return false;
}

/**
 * Checks if rolling `diceValue` lets `color` finish their final (4th) token and win the match.
 */
function canRollWinMatch(
  state: GameState,
  color: PlayerColor,
  diceValue: number,
): boolean {
  const colorTokens = state.tokens.filter((t) => t.color === color);
  const finishedCount = colorTokens.filter((t) => t.progress === FINISH_PROGRESS).length;
  if (finishedCount < TOKENS_PER_PLAYER - 1) return false;

  return colorTokens.some(
    (t) =>
      t.progress < FINISH_PROGRESS &&
      getDestinationProgress(t.progress, diceValue) === FINISH_PROGRESS,
  );
}

/**
 * Computes total progress score for a player (used to measure race lead).
 */
function getPlayerTotalProgress(state: GameState, color: PlayerColor): number {
  let total = 0;
  for (const token of state.tokens) {
    if (token.color !== color) continue;
    total += token.progress === -1 ? 0 : token.progress + 1;
  }
  return total;
}

/**
 * Picks a weighted random item from a list of `{ value, weight }` options.
 */
function pickWeighted(
  entries: readonly { value: number; weight: number }[],
  rng: () => number,
): number {
  const totalWeight = entries.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  if (totalWeight <= 0) {
    return entries[0]?.value ?? rollRandomDie(rng);
  }
  let r = rng() * totalWeight;
  for (const entry of entries) {
    r -= Math.max(0, entry.weight);
    if (r <= 0) return entry.value;
  }
  return entries[entries.length - 1].value;
}

/**
 * Scores a candidate dice roll (1..6) for the GOD MODE player so they receive
 * a strong, decisive, yet natural-looking advantage without ever violating Ludo rules.
 */
function pickGodPlayerRoll(
  state: GameState,
  godColor: PlayerColor,
  rng: () => number,
): number {
  const godTokens = state.tokens.filter((t) => t.color === godColor);
  const inBaseCount = godTokens.filter((t) => t.progress === -1).length;
  const activeOnBoardCount = godTokens.filter(
    (t) => t.progress >= 0 && t.progress < FINISH_PROGRESS,
  ).length;
  const finishedCount = godTokens.filter((t) => t.progress === FINISH_PROGRESS).length;

  // Never allow a 3-consecutive-6s foul for the GOD MODE player
  const allowedRolls =
    state.consecutiveSixes >= 2
      ? ([1, 2, 3, 4, 5] as const)
      : ALL_DICE_VALUES;

  // Score each candidate roll by the best move it unlocks
  const scored = allowedRolls.map((roll) => {
    const legalIds = getLegalTokenIds(state, godColor, roll);
    if (legalIds.length === 0) {
      return { value: roll, score: -100 };
    }

    let bestMoveScore = 0;
    for (const tokenId of legalIds) {
      const token = godTokens.find((t) => t.id === tokenId)!;
      const dest = getDestinationProgress(token.progress, roll)!;
      let moveScore = 10 + roll * 4;

      // 1. Finishing a token (especially winning the 4th token!)
      if (dest === FINISH_PROGRESS) {
        moveScore += finishedCount === TOKENS_PER_PLAYER - 1 ? 420 : 190;
      }

      // 2. Entering the protected home lane
      if (token.progress <= HOME_ENTRY_PROGRESS && dest > HOME_ENTRY_PROGRESS && dest < FINISH_PROGRESS) {
        moveScore += 110;
      }

      // 3. Releasing a token from home base
      if (token.progress === -1 && dest === 0) {
        // Strong priority when no tokens are out yet, high priority when < 2 out, steady otherwise
        if (activeOnBoardCount === 0) {
          moveScore += 240;
        } else if (activeOnBoardCount === 1 && inBaseCount > 0) {
          moveScore += 95;
        } else {
          moveScore += 55;
        }
      }

      // 4. Bonus roll from 6 (kept slightly balanced so 4s and 5s still appear naturally)
      if (roll === 6 && token.progress >= 0) {
        moveScore += 32;
      }

      // 5. Capturing an opponent token (huge swing + bonus roll!)
      if (dest >= 0 && dest <= HOME_ENTRY_PROGRESS) {
        const destIdx = getOuterTrackIndex(godColor, dest)!;
        if (!isTrackIndexSafe(destIdx)) {
          const capturedOpponents = state.tokens.filter(
            (other) =>
              other.color !== godColor &&
              other.progress >= 0 &&
              other.progress <= HOME_ENTRY_PROGRESS &&
              getOuterTrackIndex(other.color, other.progress) === destIdx,
          );
          if (capturedOpponents.length > 0) {
            const maxVictimProgress = Math.max(...capturedOpponents.map((o) => o.progress));
            moveScore += 145 + maxVictimProgress * 1.5;
          }
        } else {
          // Safe star square bonus
          moveScore += 42;
        }

        // Escape danger if currently exposed
        if (token.progress >= 0 && token.progress <= HOME_ENTRY_PROGRESS) {
          const curIdx = getOuterTrackIndex(godColor, token.progress)!;
          if (isExposedToOpponent(state.tokens, godColor, curIdx)) {
            moveScore += 52;
          }
        }

        // Slight penalty if landing unprotected right ahead of an opponent
        if (isExposedToOpponent(state.tokens, godColor, destIdx)) {
          moveScore -= 28;
        }
      }

      // 6. Advancing tokens that are already inside the home lane toward finish
      if (token.progress > HOME_ENTRY_PROGRESS && dest < FINISH_PROGRESS) {
        moveScore += 35 + dest * 0.6;
      }

      if (moveScore > bestMoveScore) {
        bestMoveScore = moveScore;
      }
    }

    return { value: roll, score: bestMoveScore };
  });

  const playable = scored.filter((item) => item.score > 0);
  if (playable.length === 0) {
    // Edge case: e.g., consecutiveSixes === 2 and all unfinished tokens are in base (only 6 is legal).
    // Even then, roll a non-6 to pass cleanly rather than fouling, or pick best available.
    return allowedRolls[Math.floor(rng() * allowedRolls.length)];
  }

  // Sort descending by tactical value
  playable.sort((a, b) => b.score - a.score);
  const topScore = playable[0].score;

  // Immediate winning roll or critical exact finish / release when stuck in base
  if (topScore >= 200) {
    const elite = playable.filter((item) => item.score >= topScore - 15);
    return elite[Math.floor(rng() * elite.length)].value;
  }

  // Natural-feeling top-tier weighted selection so dice values look varied (3/4/5/6) while clearly dominating
  const topCandidates = playable.slice(0, Math.min(3, playable.length));
  const weighted = topCandidates.map((item, idx) => {
    const gap = topScore - item.score;
    const baseWeight = idx === 0 ? 60 : idx === 1 ? 28 : 12;
    const adjusted = Math.max(4, baseWeight - gap * 0.45);
    return { value: item.value, weight: adjusted };
  });

  return pickWeighted(weighted, rng);
}

/**
 * Picks a legal 1..6 dice roll for a non-GOD-MODE opponent while keeping normal
 * Ludo rules and visuals intact, avoiding captures of the GOD MODE player, and
 * strictly preventing any opponent from completing their winning 4th token.
 */
function pickOpponentRollUnderGodMode(
  state: GameState,
  opponentColor: PlayerColor,
  godColor: PlayerColor,
  rng: () => number,
): number {
  const godProgress = getPlayerTotalProgress(state, godColor);
  const oppProgress = getPlayerTotalProgress(state, opponentColor);
  const oppFinished = state.tokens.filter(
    (t) => t.color === opponentColor && t.progress === FINISH_PROGRESS,
  ).length;
  const oppActiveOnBoard = state.tokens.filter(
    (t) => t.color === opponentColor && t.progress >= 0 && t.progress < FINISH_PROGRESS,
  ).length;

  // Hard rule: NEVER allow an opponent to roll a number that wins the match
  const nonWinningRolls = ALL_DICE_VALUES.filter(
    (roll) => !canRollWinMatch(state, opponentColor, roll),
  );

  // Mathematically, a single unfinished token can finish on at most 1 value in 1..6,
  // so nonWinningRolls always has >= 5 values. Keep a safe fallback just in case.
  const safePool = nonWinningRolls.length > 0 ? nonWinningRolls : [...ALL_DICE_VALUES];

  // Prefer rolls that also cannot capture the GOD MODE player's tokens
  const nonCapturingGod = safePool.filter(
    (roll) => !canRollCaptureColor(state, opponentColor, roll, godColor),
  );
  const candidates = nonCapturingGod.length > 0 ? nonCapturingGod : safePool;

  const opponentAhead = oppProgress >= godProgress - 12 || oppFinished >= 2;

  const weighted = candidates.map((roll) => {
    let weight = 18;

    // Suppress opponent 6s so they don't chain bonus turns and overtake GOD MODE
    if (roll === 6) {
      if (oppFinished >= 2 || opponentAhead) {
        weight = 2;
      } else if (oppActiveOnBoard === 0) {
        // Let opponents occasionally enter the board so the match looks authentic
        weight = 14;
      } else {
        weight = 6;
      }
    } else if (roll === 5) {
      weight = opponentAhead ? 7 : 13;
    } else if (roll === 4) {
      weight = opponentAhead ? 11 : 16;
    } else {
      // Natural mix of 1, 2, 3
      weight = opponentAhead ? 26 : 20;
    }

    // If opponent is on 3 finished tokens, strongly prefer overshooting rolls so they stall naturally at the finish line
    if (oppFinished === TOKENS_PER_PLAYER - 1) {
      const legalIds = getLegalTokenIds(state, opponentColor, roll);
      if (legalIds.length === 0) {
        weight += 28;
      }
    }

    return { value: roll, weight };
  });

  return pickWeighted(weighted, rng);
}

/**
 * Pure dice-selection engine for GOD MODE.
 * - If GOD MODE is not active (`godModeColor === null`) or the selected colour is not
 *   participating in the current match, falls back to standard uniform random 1..6 dice.
 * - Otherwise, gives `godModeColor` a decisive, natural-looking advantage and guarantees
 *   no opponent can finish their 4th token before `godModeColor` wins.
 */
export function rollMatchDie(
  state: GameState,
  activeColor: PlayerColor,
  godModeColor: PlayerColor | null,
  rng: () => number = Math.random,
): number {
  if (!godModeColor) {
    return rollRandomDie(rng);
  }

  const godPlayerActive = state.players.some((p) => p.color === godModeColor);
  if (!godPlayerActive || state.finishedOrder.includes(godModeColor)) {
    return rollRandomDie(rng);
  }

  if (activeColor === godModeColor) {
    return pickGodPlayerRoll(state, godModeColor, rng);
  }

  return pickOpponentRollUnderGodMode(state, activeColor, godModeColor, rng);
}

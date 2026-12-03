import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Crown,
  Eye,
  Radio,
  RefreshCw,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import {
  CLOCKWISE_COLORS,
  FINISH_PROGRESS,
  formatRankOrdinal,
  getBaseSpotBoardPoint,
  getCurrentPlayer,
  getFinalMatchRankings,
  getFinishedTokenBoardPoint,
  getPlayerFinishRank,
  type BoardPoint,
  type PlayerConfig,
} from '../game/ludoEngine';
import { getAnimationTimings } from '../game/settings';
import type {
  LiveMatchSnapshot,
  LiveTokenAnimationEvent,
  RemoteConnectionStatus,
} from '../remote/remoteProtocol';
import { BoardEffectsLayer, type BoardEffectBurst } from './BoardEffectsLayer';
import { LudoBoard } from './LudoBoard';
import { TokenLayer } from './TokenLayer';

interface LiveMatchViewProps {
  status: RemoteConnectionStatus;
  inMatch: boolean;
  isPaused: boolean;
  snapshot: LiveMatchSnapshot | null;
  liveAnimEvent: LiveTokenAnimationEvent | null;
  godModeColor: PlayerColor | null;
  selectedColor: PlayerColor;
  pendingSelection: { color: PlayerColor; value: number } | null;
  lastFeedback: { kind: 'pending' | 'rolled' | 'error' | 'info'; message: string } | null;
  onSelectColor: (color: PlayerColor) => void;
  onSelectPendingNumber: (value: number) => void;
  onBackToRemote: () => void;
}

const COLOR_STYLES: Record<
  PlayerColor,
  {
    dot: string;
    ring: string;
    text: string;
    pill: string;
  }
> = {
  red: {
    dot: 'bg-[#E52421]',
    ring: 'border-[#FF7A76] shadow-[0_0_16px_rgba(229,36,33,0.45)]',
    text: 'text-[#FCA5A5]',
    pill: 'bg-[#E52421] text-white',
  },
  green: {
    dot: 'bg-[#1EA849]',
    ring: 'border-[#6EE795] shadow-[0_0_16px_rgba(30,168,73,0.45)]',
    text: 'text-[#86EFAC]',
    pill: 'bg-[#1EA849] text-white',
  },
  yellow: {
    dot: 'bg-[#F7C600]',
    ring: 'border-[#FEF08A] shadow-[0_0_16px_rgba(247,198,0,0.45)]',
    text: 'text-[#FDE047]',
    pill: 'bg-[#F7C600] text-[#08132B]',
  },
  blue: {
    dot: 'bg-[#1E75E6]',
    ring: 'border-[#7BB8FF] shadow-[0_0_16px_rgba(30,117,230,0.45)]',
    text: 'text-[#93C5FD]',
    pill: 'bg-[#1E75E6] text-white',
  },
};

const EMPTY_SET: ReadonlySet<string> = new Set();
const NOOP = () => {};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function LivePlayerBadge({
  color,
  player,
  removedPlayerName,
  isActive,
  isRolling,
  isRemoved,
  finishRank,
  homeCount,
  lastRoll,
  align,
}: {
  color: PlayerColor;
  player: PlayerConfig | null;
  removedPlayerName: string | null;
  isActive: boolean;
  isRolling: boolean;
  isRemoved: boolean;
  finishRank: number | null;
  homeCount: number;
  lastRoll: number | null;
  align: 'left' | 'right';
}) {
  const style = COLOR_STYLES[color];
  const theme = PLAYER_THEMES[color];

  if (!player) {
    return (
      <div
        data-testid={`live-pod-${color}`}
        data-active="false"
        data-removed={isRemoved ? 'true' : 'false'}
        className="flex min-h-[42px] items-center justify-center rounded-lg border border-white/6 bg-[#08132B]/45 px-2 py-1 text-[10px] font-semibold text-slate-500"
      >
        <span className="truncate">
          {isRemoved ? `${removedPlayerName ?? theme.name} · Removed` : `${theme.name} · Inactive`}
        </span>
      </div>
    );
  }

  return (
    <div
      data-testid={`live-pod-${color}`}
      data-active={isActive ? 'true' : 'false'}
      data-removed={isRemoved ? 'true' : 'false'}
      className={`flex min-h-[42px] items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-all ${
        align === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      } ${
        isActive
          ? `${style.ring} bg-[#132954]`
          : 'border-white/10 bg-[#09152E]/90 opacity-85'
      }`}
    >
      <div
        className={`flex min-w-0 items-center gap-1.5 ${
          align === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot} ring-2 ring-white/25`}
        />
        <div className="min-w-0">
          <div
            data-testid={`live-player-name-${color}`}
            className="truncate text-[11px] font-extrabold text-white"
          >
            {player.name}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-300">
            <span className={style.text}>{homeCount}/4</span>
            {finishRank !== null ? (
              <span className="font-extrabold text-[#FDE68A]">
                {formatRankOrdinal(finishRank)}
              </span>
            ) : isActive ? (
              <span className="font-bold text-[#FDE68A]">Turn</span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Latest Dice Result Indicator (Read-Only) */}
      <div
        data-testid={`live-dice-${color}`}
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-black tabular-nums ${
          isRolling
            ? 'animate-pulse border-[#FDE68A] bg-[#D9A74A] text-[#08132B]'
            : isActive && lastRoll !== null
              ? 'border-[#FDE68A]/70 bg-white text-[#0F172A]'
              : 'border-white/15 bg-[#0F2044] text-slate-200'
        }`}
      >
        {isRolling ? '…' : lastRoll ?? '—'}
      </div>
    </div>
  );
}

/**
 * Read-Only Synchronized LIVE MATCH View on Phone 2 (Remote Controller).
 * Displays the actual authoritative match running on Phone 1 with smooth token
 * animations, captures, home finishes, player removal, final rankings, and a
 * compact remote dice preselector dock so Phone 2 retains full controller access.
 */
export function LiveMatchView({
  status,
  inMatch,
  isPaused,
  snapshot,
  liveAnimEvent,
  godModeColor,
  selectedColor,
  pendingSelection,
  lastFeedback,
  onSelectColor,
  onSelectPendingNumber,
  onBackToRemote,
}: LiveMatchViewProps) {
  const [animatedOverrides, setAnimatedOverrides] = useState<Record<string, BoardPoint>>({});
  const [hoppingTokenId, setHoppingTokenId] = useState<string | null>(null);
  const [leavingBaseTokenId, setLeavingBaseTokenId] = useState<string | null>(null);
  const [capturedTokenIds, setCapturedTokenIds] = useState<ReadonlySet<string>>(EMPTY_SET);
  const [effects, setEffects] = useState<BoardEffectBurst[]>([]);
  const [hideRankingsOverlay, setHideRankingsOverlay] = useState<boolean>(false);

  const animSessionRef = useRef<number>(0);
  const effectIdRef = useRef<number>(1);
  const lastPlayedAnimSeqRef = useRef<number>(0);

  const isConnected = status === 'connected';
  const gameState = snapshot?.gameState ?? null;

  // Reset rankings toggle whenever a new match starts or match isn't won
  useEffect(() => {
    if (!gameState || gameState.phase !== 'won') {
      setHideRankingsOverlay(false);
    }
  }, [gameState?.phase]);

  // Clear in-progress token animations if connection drops or fresh authoritative state arrives after move
  useEffect(() => {
    if (!isConnected) {
      animSessionRef.current += 1;
      setAnimatedOverrides({});
      setHoppingTokenId(null);
      setLeavingBaseTokenId(null);
      setCapturedTokenIds(EMPTY_SET);
      setEffects([]);
    }
  }, [isConnected]);

  // Play real-time smooth token movement, capture & home sparkle animations broadcast by Phone 1
  useEffect(() => {
    if (!liveAnimEvent || !isConnected) return;
    if (liveAnimEvent.syncSeq <= lastPlayedAnimSeqRef.current) return;
    lastPlayedAnimSeqRef.current = liveAnimEvent.syncSeq;

    const mySession = ++animSessionRef.current;
    const timings = getAnimationTimings(liveAnimEvent.animationSpeed);

    const spawnEffect = (effect: Omit<BoardEffectBurst, 'id'>, durationMs = 1100) => {
      const id = effectIdRef.current++;
      setEffects((prev) => [...prev, { ...effect, id }]);
      window.setTimeout(() => {
        setEffects((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    };

    void (async () => {
      const { tokenId, color, leftBase, stepCoords, capturedTokens } = liveAnimEvent;

      if (leftBase && stepCoords.length > 0) {
        setLeavingBaseTokenId(tokenId);
        setAnimatedOverrides({ [tokenId]: stepCoords[0] });
        await sleep(timings.leaveBaseMs);
        if (animSessionRef.current !== mySession) return;
        setLeavingBaseTokenId(null);
      } else {
        for (let i = 0; i < stepCoords.length; i++) {
          setHoppingTokenId(tokenId);
          setAnimatedOverrides({ [tokenId]: stepCoords[i] });
          await sleep(timings.hopStepMs);
          if (animSessionRef.current !== mySession) return;
          setHoppingTokenId(null);
          await sleep(timings.hopGapMs);
          if (animSessionRef.current !== mySession) return;
        }
      }

      if (capturedTokens.length > 0 && stepCoords.length > 0) {
        const landingPoint = stepCoords[stepCoords.length - 1];
        spawnEffect(
          {
            kind: 'capture',
            point: landingPoint,
            color,
            label: liveAnimEvent.capturedNames
              ? `Captured ${liveAnimEvent.capturedNames}!`
              : 'Captured!',
          },
          1050,
        );

        setCapturedTokenIds(new Set(capturedTokens.map((ct) => ct.id)));
        const returnOverrides: Record<string, BoardPoint> = {
          [tokenId]: landingPoint,
        };
        for (const ct of capturedTokens) {
          returnOverrides[ct.id] = getBaseSpotBoardPoint(ct.color, ct.spotIndex);
        }
        setAnimatedOverrides(returnOverrides);

        await sleep(timings.captureReturnMs);
        if (animSessionRef.current !== mySession) return;
        setCapturedTokenIds(EMPTY_SET);
      }

      if (liveAnimEvent.reachedFinalHome) {
        const homePoint = getFinishedTokenBoardPoint(color, 0);
        const burstLabel = liveAnimEvent.wonGame
          ? 'MATCH COMPLETE!'
          : liveAnimEvent.playerFinishedRank !== null
            ? `${formatRankOrdinal(liveAnimEvent.playerFinishedRank).toUpperCase()} PLACE!`
            : 'HOME!';
        spawnEffect(
          {
            kind: 'home-sparkle',
            point: homePoint,
            color,
            label: burstLabel,
          },
          1200,
        );
        await sleep(320);
        if (animSessionRef.current !== mySession) return;
      }

      setAnimatedOverrides({});
    })();
  }, [liveAnimEvent, isConnected]);

  const playerByColor = useMemo(() => {
    const map: Record<PlayerColor, PlayerConfig | null> = {
      red: null,
      green: null,
      yellow: null,
      blue: null,
    };
    if (!gameState) return map;
    for (const p of gameState.players) {
      map[p.color] = p;
    }
    return map;
  }, [gameState]);

  const homeCountByColor = useMemo(() => {
    const counts: Record<PlayerColor, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
    if (!gameState) return counts;
    for (const t of gameState.tokens) {
      if (t.progress === FINISH_PROGRESS) {
        counts[t.color] += 1;
      }
    }
    return counts;
  }, [gameState]);

  const activePlayer = gameState ? getCurrentPlayer(gameState) : null;
  const removedColorSet = useMemo(
    () => new Set(gameState?.removedColors ?? []),
    [gameState?.removedColors],
  );
  const isSelectedColorRemoved = removedColorSet.has(selectedColor);
  const finalRankings = useMemo(
    () => (gameState && gameState.phase === 'won' ? getFinalMatchRankings(gameState) : null),
    [gameState],
  );

  const liveStatusText = snapshot?.transientMessage ?? gameState?.statusMessage ?? '';

  return (
    <section
      data-testid="live-match-view"
      aria-label="Live Match View (Read-Only)"
      className="relative z-10 flex h-[96dvh] w-full max-w-[460px] flex-col items-center justify-between gap-2 px-2 py-1"
    >
      {/* Top Bar: BACK TO REMOTE + Live Badge */}
      <header className="flex w-full shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="live-match-back-btn"
          onClick={onBackToRemote}
          className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#FDE68A]/45 bg-[#0F2044]/95 px-3 text-xs font-extrabold tracking-wide text-[#FDE68A] transition-colors hover:bg-[#193469]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>BACK TO REMOTE</span>
        </button>

        <div className="flex items-center gap-1.5">
          {godModeColor && (
            <span
              data-testid="live-match-god-mode-badge"
              className="flex items-center gap-1 rounded-lg border border-[#FDE68A]/55 bg-[#D9A74A]/20 px-2 py-1 text-[10px] font-extrabold text-[#FDE68A]"
            >
              <Crown className="h-3 w-3" aria-hidden="true" />
              <span>{PLAYER_THEMES[godModeColor].name.toUpperCase()}</span>
            </span>
          )}
          <span
            data-testid="live-match-sync-badge"
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-extrabold uppercase ${
              isConnected
                ? 'border-[#4ADE80]/50 bg-[#1EA849]/20 text-[#86EFAC]'
                : 'border-[#FBBF24]/50 bg-[#D97706]/20 text-[#FDE68A]'
            }`}
          >
            <Radio className="h-3 w-3" aria-hidden="true" />
            <span>{isConnected ? 'LIVE' : status === 'reconnecting' ? 'RECONNECTING' : 'OFFLINE'}</span>
          </span>
        </div>
      </header>

      {/* Main Live Match Content Area */}
      <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-1.5 overflow-hidden">
        {!isConnected ? (
          /* Honest Reconnecting / Disconnected View — Never shows outdated tokens as live */
          <div
            data-testid="live-match-reconnecting-overlay"
            role="status"
            aria-live="polite"
            className="flex w-full max-w-[360px] flex-col items-center gap-3 rounded-2xl border border-[#FDE68A]/35 bg-[#0F2044]/95 p-6 text-center shadow-[0_24px_56px_rgba(2,6,23,0.8)]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#FBBF24]/45 bg-[#D97706]/20 text-[#FDE68A]">
              {status === 'reconnecting' || status === 'waiting' ? (
                <RefreshCw className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <WifiOff className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <h2 className="font-display text-lg font-extrabold tracking-wider text-[#FDE68A]">
              {status === 'reconnecting' || status === 'waiting'
                ? 'RECONNECTING...'
                : 'LIVE VIEW DISCONNECTED'}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {status === 'reconnecting' || status === 'waiting'
                ? 'Temporarily lost synchronization with the main game phone. Latest match positions will sync automatically once reconnected.'
                : 'Reconnect to Phone 1 from the Remote Controller to resume live match viewing.'}
            </p>
            <button
              type="button"
              onClick={onBackToRemote}
              className="mt-1 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 text-xs font-extrabold text-[#08132B]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>BACK TO REMOTE</span>
            </button>
          </div>
        ) : !inMatch || !gameState ? (
          /* Connected to Phone 1, waiting for match to start */
          <div
            data-testid="live-match-waiting-screen"
            className="flex w-full max-w-[360px] flex-col items-center gap-3 rounded-2xl border border-white/15 bg-[#0F2044]/95 p-6 text-center shadow-[0_24px_56px_rgba(2,6,23,0.8)]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#FDE68A]/35 bg-[#132954] text-[#FDE68A]">
              <Eye className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-base font-extrabold tracking-wider text-[#FDE68A]">
              NO ACTIVE MATCH YET
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              Connected to Phone 1. Start or resume a Ludo match on the main phone to watch the
              board live here.
            </p>
          </div>
        ) : (
          /* Authoritative Synchronized Live Board */
          <>
            {/* Top Player Row: RED (top-left) & GREEN (top-right) */}
            <div className="grid w-full max-w-[420px] grid-cols-2 gap-1.5">
              {(['red', 'green'] as const).map((color, idx) => (
                <LivePlayerBadge
                  key={color}
                  color={color}
                  player={playerByColor[color]}
                  removedPlayerName={
                    gameState.removedPlayers?.find((p) => p.color === color)?.name ?? null
                  }
                  isActive={
                    gameState.phase !== 'won' &&
                    activePlayer?.color === color &&
                    !removedColorSet.has(color)
                  }
                  isRolling={snapshot?.rollingColor === color}
                  isRemoved={removedColorSet.has(color)}
                  finishRank={getPlayerFinishRank(gameState, color)}
                  homeCount={homeCountByColor[color]}
                  lastRoll={gameState.lastRollByColor[color]}
                  align={idx === 0 ? 'left' : 'right'}
                />
              ))}
            </div>

            {/* Traditional Square Ludo Board (Read-Only Synchronized Mirror) */}
            <div className="relative flex items-center justify-center">
              <LudoBoard
                activeColor={gameState.phase !== 'won' ? activePlayer?.color : undefined}
                shellClassName="ludo-live-board-shell"
              >
                <BoardEffectsLayer
                  destinations={[]}
                  hoveredTokenId={null}
                  effects={effects}
                />
                <TokenLayer
                  tokens={gameState.tokens}
                  activeColor={activePlayer?.color ?? 'red'}
                  legalTokenIds={EMPTY_SET}
                  animatedOverrides={animatedOverrides}
                  hoppingTokenId={hoppingTokenId}
                  leavingBaseTokenId={leavingBaseTokenId}
                  capturedTokenIds={capturedTokenIds}
                  shakingTokenId={null}
                  readOnly
                  onSelectToken={NOOP}
                  onHoverToken={NOOP}
                />
              </LudoBoard>

              {/* Pause indicator badge if main phone is paused */}
              {isPaused && gameState.phase !== 'won' && (
                <div
                  data-testid="live-match-paused-badge"
                  className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-[#040B1A]/65 backdrop-blur-[1px]"
                >
                  <span className="rounded-xl border border-[#FDE68A]/55 bg-[#0F2044]/95 px-4 py-2 text-xs font-extrabold tracking-widest text-[#FDE68A] uppercase shadow-lg">
                    Main Game Paused
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Player Row: BLUE (bottom-left) & YELLOW (bottom-right) */}
            <div className="grid w-full max-w-[420px] grid-cols-2 gap-1.5">
              {(['blue', 'yellow'] as const).map((color, idx) => (
                <LivePlayerBadge
                  key={color}
                  color={color}
                  player={playerByColor[color]}
                  removedPlayerName={
                    gameState.removedPlayers?.find((p) => p.color === color)?.name ?? null
                  }
                  isActive={
                    gameState.phase !== 'won' &&
                    activePlayer?.color === color &&
                    !removedColorSet.has(color)
                  }
                  isRolling={snapshot?.rollingColor === color}
                  isRemoved={removedColorSet.has(color)}
                  finishRank={getPlayerFinishRank(gameState, color)}
                  homeCount={homeCountByColor[color]}
                  lastRoll={gameState.lastRollByColor[color]}
                  align={idx === 0 ? 'left' : 'right'}
                />
              ))}
            </div>

            {/* Live Turn / Event Status Line */}
            <div className="flex w-full max-w-[420px] items-center justify-between gap-2 px-1">
              <p
                data-testid="live-match-status-message"
                className="min-w-0 flex-1 truncate text-center text-[11px] font-semibold text-slate-200"
              >
                {liveStatusText}
              </p>
              {gameState.phase === 'won' && hideRankingsOverlay && (
                <button
                  type="button"
                  data-testid="live-match-show-rankings-btn"
                  onClick={() => setHideRankingsOverlay(false)}
                  className="shrink-0 cursor-pointer rounded-md border border-[#FDE68A]/50 bg-[#D9A74A]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE68A]"
                >
                  Rankings
                </button>
              )}
            </div>

            {/* Read-Only Final Rankings Overlay when Match Completes */}
            {gameState.phase === 'won' && finalRankings && !hideRankingsOverlay && (
              <div
                data-testid="live-match-final-rankings"
                role="region"
                aria-label="Synchronized Final Match Rankings"
                className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#040B1A]/90 p-3 backdrop-blur-xs"
              >
                <div className="flex max-h-full w-full max-w-[360px] flex-col overflow-y-auto rounded-2xl border border-[#FDE68A]/45 bg-[#0F2044] p-4 text-center shadow-[0_24px_60px_rgba(2,6,23,0.9)]">
                  <div className="mx-auto mb-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#D9A74A] text-[#08132B]">
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-lg font-black tracking-[0.1em] text-[#FDE68A]">
                    FINAL RANKINGS
                  </h2>

                  <ol className="mt-3 flex flex-col gap-1.5 text-left">
                    {finalRankings.ranked.map((entry) => {
                      const style = COLOR_STYLES[entry.player.color];
                      const isWinner = entry.rank === 1;
                      const isLoser = entry.label === 'LOOSER';
                      return (
                        <li
                          key={entry.player.color}
                          data-testid={`live-ranking-row-${entry.player.color}`}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                            isWinner
                              ? 'border-[#FDE68A]/65 bg-[#D9A74A]/18'
                              : 'border-white/10 bg-[#09152E]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[11px] font-black ${
                                isWinner
                                  ? 'bg-[#D9A74A] text-[#08132B]'
                                  : 'bg-[#0F2044] text-slate-200'
                              }`}
                            >
                              {entry.ordinal}
                            </span>
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                            <span className="truncate text-xs font-extrabold text-white">
                              {entry.player.name}
                            </span>
                          </div>
                          {isWinner && (
                            <span className="shrink-0 rounded-md border border-[#FDE68A]/60 bg-[#D9A74A]/25 px-2 py-0.5 text-[10px] font-black text-[#FDE68A]">
                              WINNER
                            </span>
                          )}
                          {isLoser && (
                            <span className="shrink-0 rounded-md border border-[#FF7A76]/45 bg-[#E52421]/20 px-2 py-0.5 text-[10px] font-black text-[#FCA5A5]">
                              LOOSER
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>

                  {finalRankings.removed.length > 0 && (
                    <div className="mt-2.5 border-t border-white/10 pt-2 text-left">
                      <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        Removed Players
                      </div>
                      <ul className="flex flex-col gap-1">
                        {finalRankings.removed.map((player) => (
                          <li
                            key={player.color}
                            data-testid={`live-removed-row-${player.color}`}
                            className="flex items-center justify-between rounded-lg border border-white/8 bg-[#081226] px-2.5 py-1.5 text-[11px] text-slate-300"
                          >
                            <span className="truncate font-bold">{player.name}</span>
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                              Removed
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      data-testid="live-match-inspect-board-btn"
                      onClick={() => setHideRankingsOverlay(true)}
                      className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-slate-200 hover:bg-white/15"
                    >
                      View Board
                    </button>
                    <button
                      type="button"
                      onClick={onBackToRemote}
                      className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-3 text-xs font-extrabold text-[#08132B]"
                    >
                      Back to Remote
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Compact Persistent Remote Dice Preselector Dock (Compatible with Preselected Mode) */}
      <div
        data-testid="live-match-remote-dock"
        className="w-full max-w-[420px] shrink-0 rounded-xl border border-[#FDE68A]/25 bg-[#0F2044]/95 px-2.5 py-2 shadow-[0_12px_30px_rgba(2,6,23,0.65)]"
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {/* Quick Colour Selector */}
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Quick remote colour selector">
            {CLOCKWISE_COLORS.map((color) => {
              const style = COLOR_STYLES[color];
              const isSelected = selectedColor === color;
              const isRemoved = removedColorSet.has(color);
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isRemoved}
                  data-testid={`live-dock-color-${color}`}
                  onClick={() => onSelectColor(color)}
                  className={`flex h-6 cursor-pointer items-center justify-center rounded-md px-2 text-[10px] font-extrabold uppercase transition-all ${
                    isRemoved
                      ? 'cursor-not-allowed bg-slate-800 text-slate-500 line-through opacity-50'
                      : `${style.pill} ${isSelected ? 'ring-2 ring-white' : 'opacity-55 hover:opacity-90'}`
                  }`}
                >
                  {color.slice(0, 1)}
                </button>
              );
            })}
          </div>

          <span
            data-testid="live-dock-pending-status"
            className={`flex min-w-0 items-center gap-1 truncate text-[10px] font-bold ${
              pendingSelection ? 'text-[#FDE68A]' : 'text-slate-400'
            }`}
          >
            {pendingSelection ? (
              <>
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Pending {pendingSelection.value} ({PLAYER_THEMES[pendingSelection.color].name})
                </span>
              </>
            ) : lastFeedback?.kind === 'error' ? (
              <span className="truncate text-[#FCA5A5]">{lastFeedback.message}</span>
            ) : (
              <span>Preselect 1–6 (tap dice on Phone 1)</span>
            )}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-1">
          {[1, 2, 3, 4, 5, 6].map((num) => (
            <button
              key={num}
              type="button"
              data-testid={`live-dock-num-${num}`}
              disabled={!isConnected || isSelectedColorRemoved}
              onClick={() => onSelectPendingNumber(num)}
              className={`flex h-9 items-center justify-center rounded-lg border text-sm font-black tabular-nums transition-all ${
                isConnected && !isSelectedColorRemoved
                  ? pendingSelection?.value === num
                    ? 'cursor-pointer border-[#FDE68A] bg-[#D9A74A] text-[#08132B]'
                    : 'cursor-pointer border-white/15 bg-[#132954] text-white hover:border-[#FDE68A]/60 active:scale-95'
                  : 'cursor-not-allowed border-white/8 bg-white/5 text-slate-500'
              }`}
            >
              {num}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

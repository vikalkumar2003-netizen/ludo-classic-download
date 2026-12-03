import { motion } from 'motion/react';
import { Crown, Home, RotateCcw, Trophy } from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import { getFinalMatchRankings, type GameState } from '../game/ludoEngine';

interface WinnerModalProps {
  gameState: GameState;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

const COLOR_STYLE: Record<
  PlayerColor,
  { bg: string; text: string; border: string; glow: string }
> = {
  red: {
    bg: 'bg-[#E52421]',
    text: 'text-[#FCA5A5]',
    border: 'border-[#FF7A76]/55',
    glow: 'from-[#E52421]/28',
  },
  green: {
    bg: 'bg-[#1EA849]',
    text: 'text-[#86EFAC]',
    border: 'border-[#6EE795]/55',
    glow: 'from-[#1EA849]/28',
  },
  yellow: {
    bg: 'bg-[#F7C600]',
    text: 'text-[#FDE047]',
    border: 'border-[#FEF08A]/65',
    glow: 'from-[#F7C600]/26',
  },
  blue: {
    bg: 'bg-[#1E75E6]',
    text: 'text-[#93C5FD]',
    border: 'border-[#7BB8FF]/55',
    glow: 'from-[#1E75E6]/28',
  },
};

const CONFETTI_PIECES = [
  { left: '6%', delay: '0s', color: '#E52421' },
  { left: '17%', delay: '0.45s', color: '#F7C600' },
  { left: '29%', delay: '0.15s', color: '#1EA849' },
  { left: '42%', delay: '0.65s', color: '#1E75E6' },
  { left: '54%', delay: '0.25s', color: '#FDE68A' },
  { left: '66%', delay: '0.8s', color: '#E52421' },
  { left: '78%', delay: '0.35s', color: '#1EA849' },
  { left: '90%', delay: '0.55s', color: '#F7C600' },
] as const;

/**
 * Final Match Ranking Screen displaying all participating players in their exact finishing order:
 * 1st (WINNER with subtle visual highlight), 2nd, 3rd, last remaining player (LOOSER),
 * removed players shown separately as Removed, and PLAY AGAIN + Main Menu buttons.
 */
export function WinnerModal({ gameState, onPlayAgain, onMainMenu }: WinnerModalProps) {
  if (gameState.phase !== 'won' || !gameState.winnerColor) return null;

  const { ranked, removed } = getFinalMatchRankings(gameState);
  const winnerEntry = ranked[0];
  if (!winnerEntry) return null;

  const winnerAccent = COLOR_STYLE[winnerEntry.player.color];
  const winnerTheme = PLAYER_THEMES[winnerEntry.player.color];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="winner-heading"
      data-testid="winner-modal"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gradient-to-b ${winnerAccent.glow} via-[#07132B]/96 to-[#040B1A] px-4 py-6`}
    >
      {/* Subtle celebration confetti */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {CONFETTI_PIECES.map((piece, idx) => (
          <span
            key={idx}
            style={{
              left: piece.left,
              animationDelay: piece.delay,
              backgroundColor: piece.color,
            }}
            className="animate-ludo-confetti absolute -top-4 h-3 w-3 rounded-xs"
          />
        ))}
      </div>

      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-10 my-auto w-full max-w-[430px] rounded-2xl border ${winnerAccent.border} bg-[#0F2044]/95 p-5 text-center shadow-[0_32px_84px_rgba(2,6,23,0.9)] sm:p-6`}
      >
        <div className="flex flex-col items-center">
          {/* Compact Champion Emblem */}
          <div
            className={`mb-3 flex h-16 w-16 items-center justify-center rounded-2xl ${winnerAccent.bg} shadow-[0_12px_28px_rgba(0,0,0,0.45)] ring-4 ring-[#FDE68A]/75`}
          >
            <Trophy className="h-8 w-8 text-white" aria-hidden="true" />
          </div>

          <p className="text-[11px] font-bold tracking-[0.2em] text-[#FDE68A]/85 uppercase">
            Match Complete
          </p>
          <h2
            id="winner-heading"
            data-testid="ranking-screen-title"
            className="font-display mt-1 text-2xl font-black tracking-[0.08em] text-[#FDE68A] sm:text-3xl"
          >
            FINAL RANKINGS
          </h2>
          <p data-testid="winner-name" className="mt-1 text-sm font-bold text-white">
            {winnerEntry.player.name}{' '}
            <span data-testid="winner-color" className={winnerAccent.text}>
              ({winnerTheme.name})
            </span>
          </p>

          {/* Final Finishing Order List */}
          <ol
            data-testid="final-ranking-list"
            aria-label="Final player rankings"
            className="mt-5 flex w-full flex-col gap-2 text-left"
          >
            {ranked.map((entry) => {
              const pStyle = COLOR_STYLE[entry.player.color];
              const pTheme = PLAYER_THEMES[entry.player.color];
              const isWinner = entry.rank === 1;
              const isLoser = entry.label === 'LOOSER';

              return (
                <li
                  key={entry.player.color}
                  data-testid={`ranking-row-${entry.player.color}`}
                  data-rank={entry.rank}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                    isWinner
                      ? 'border-[#FDE68A]/65 bg-gradient-to-r from-[#D9A74A]/22 via-[#D9A74A]/12 to-[#09152E] shadow-[0_6px_22px_rgba(217,167,74,0.22)]'
                      : 'border-white/10 bg-[#09152E]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* Clear Ranking Position Number */}
                    <span
                      data-testid={`rank-position-${entry.player.color}`}
                      className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${
                        isWinner
                          ? 'bg-[#D9A74A] text-[#08132B] shadow-sm'
                          : 'border border-white/12 bg-[#0F2044] text-slate-200'
                      }`}
                    >
                      {entry.ordinal}
                    </span>

                    {/* Player Colour Dot + Name + Colour Label */}
                    <span
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 rounded-full ${pStyle.bg} ring-2 ring-white/25`}
                    />
                    <div className="min-w-0">
                      <div
                        data-testid={`rank-player-name-${entry.player.color}`}
                        className={`truncate text-sm font-extrabold ${
                          isWinner ? 'text-[#FDE68A]' : 'text-white'
                        }`}
                      >
                        {entry.player.name}
                      </div>
                      <div className={`text-[11px] font-bold ${pStyle.text}`}>
                        {pTheme.name}
                      </div>
                    </div>
                  </div>

                  {/* WINNER / LOOSER Label */}
                  {isWinner && (
                    <span
                      data-testid={`rank-label-${entry.player.color}`}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-[#FDE68A]/65 bg-[#D9A74A]/25 px-2.5 py-1 text-[11px] font-black tracking-wider text-[#FDE68A]"
                    >
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>WINNER</span>
                    </span>
                  )}

                  {isLoser && (
                    <span
                      data-testid={`rank-label-${entry.player.color}`}
                      className="shrink-0 rounded-lg border border-[#FF7A76]/45 bg-[#E52421]/18 px-2.5 py-1 text-[11px] font-black tracking-wider text-[#FCA5A5]"
                    >
                      LOOSER
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Removed Players Shown Separately (Never Confused With Finished or Last-Place Player) */}
          {removed.length > 0 && (
            <div
              data-testid="removed-players-section"
              className="mt-4 w-full border-t border-white/12 pt-3 text-left"
            >
              <div className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Removed Players
              </div>
              <ul className="flex flex-col gap-1.5">
                {removed.map((player) => {
                  const pStyle = COLOR_STYLE[player.color];
                  const pTheme = PLAYER_THEMES[player.color];
                  return (
                    <li
                      key={player.color}
                      data-testid={`removed-ranking-row-${player.color}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#081226]/90 px-3.5 py-2.5 opacity-85"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`h-3 w-3 shrink-0 rounded-full ${pStyle.bg} opacity-75`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-200">
                            {player.name}
                          </div>
                          <div className={`text-[10px] font-semibold ${pStyle.text} opacity-80`}>
                            {pTheme.name}
                          </div>
                        </div>
                      </div>
                      <span
                        data-testid={`removed-label-${player.color}`}
                        className="shrink-0 rounded-md border border-white/15 bg-white/6 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase"
                      >
                        Removed
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Primary PLAY AGAIN & Secondary Main Menu Actions Below Rankings */}
          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              data-start="true"
              data-testid="play-again-btn"
              onClick={onPlayAgain}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 py-2.5 text-sm font-black tracking-wide whitespace-nowrap text-[#08132B] shadow-[0_8px_20px_rgba(217,167,74,0.3)] transition-transform hover:brightness-105 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>PLAY AGAIN</span>
            </button>
            <button
              type="button"
              data-testid="main-menu-btn"
              onClick={onMainMenu}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/8 px-4 py-2.5 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-white/15 active:scale-[0.98]"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

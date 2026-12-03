import { AnimatePresence, motion } from 'motion/react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import { formatRankOrdinal, type PlayerConfig } from '../game/ludoEngine';
import { Dice3D } from './Dice3D';

interface PlayerDicePodProps {
  color: PlayerColor;
  player: PlayerConfig | null;
  align: 'left' | 'right';
  isActiveTurn: boolean;
  canRoll: boolean;
  isAwaitingMove: boolean;
  diceValue: number;
  lastResult: number | null;
  rollCount: number;
  isRolling: boolean;
  isShaking: boolean;
  isPaused?: boolean;
  isRemoved?: boolean;
  finishRank?: number | null;
  homeCount: number;
  onRoll: (color: PlayerColor) => void;
}

const POD_STYLES: Record<
  PlayerColor,
  {
    swatchBg: string;
    activeBorder: string;
    activeRing: string;
    activeGlow: string;
    accentText: string;
    diceRing: string;
  }
> = {
  red: {
    swatchBg: 'bg-[#E52421]',
    activeBorder: 'border-[#FF5B57]',
    activeRing: 'ring-[#E52421]/65',
    activeGlow: 'shadow-[0_0_20px_rgba(229,36,33,0.42)]',
    accentText: 'text-[#FCA5A5]',
    diceRing: 'ring-[#FF5B57]',
  },
  green: {
    swatchBg: 'bg-[#1EA849]',
    activeBorder: 'border-[#4ADE80]',
    activeRing: 'ring-[#1EA849]/65',
    activeGlow: 'shadow-[0_0_20px_rgba(30,168,73,0.42)]',
    accentText: 'text-[#86EFAC]',
    diceRing: 'ring-[#4ADE80]',
  },
  yellow: {
    swatchBg: 'bg-[#F7C600]',
    activeBorder: 'border-[#FDE047]',
    activeRing: 'ring-[#F7C600]/65',
    activeGlow: 'shadow-[0_0_20px_rgba(247,198,0,0.42)]',
    accentText: 'text-[#FDE047]',
    diceRing: 'ring-[#FDE047]',
  },
  blue: {
    swatchBg: 'bg-[#1E75E6]',
    activeBorder: 'border-[#60A5FA]',
    activeRing: 'ring-[#1E75E6]/65',
    activeGlow: 'shadow-[0_0_20px_rgba(30,117,230,0.42)]',
    accentText: 'text-[#93C5FD]',
    diceRing: 'ring-[#60A5FA]',
  },
};

/**
 * Corner player pod positioned directly outside its corresponding home base.
 * Preserves each player's fixed dice box position while dynamically displaying
 * the 3D dice ONLY inside the active player's box (leaving the other three empty).
 */
export function PlayerDicePod({
  color,
  player,
  align,
  isActiveTurn,
  canRoll,
  isAwaitingMove,
  diceValue,
  lastResult,
  rollCount,
  isRolling,
  isShaking,
  isPaused = false,
  isRemoved = false,
  finishRank = null,
  homeCount,
  onRoll,
}: PlayerDicePodProps) {
  if (isRemoved) {
    return (
      <div
        data-testid={`player-pod-removed-${color}`}
        aria-hidden="true"
        className="pointer-events-none min-h-[68px] select-none"
      />
    );
  }

  const theme = PLAYER_THEMES[color];
  const style = POD_STYLES[color];
  const isParticipating = player !== null;
  const isFinished = finishRank !== null;
  const showDice = isParticipating && !isFinished && isActiveTurn;

  const turnLabel = !isParticipating
    ? 'Not playing'
    : isFinished
      ? finishRank === 1
        ? '1st · WINNER'
        : `${formatRankOrdinal(finishRank)} Finished`
      : isPaused && isActiveTurn
        ? 'Paused'
        : isRolling
          ? 'Rolling...'
          : isActiveTurn && isAwaitingMove
            ? 'Pick token'
            : isActiveTurn && canRoll
              ? 'Tap dice'
              : isActiveTurn
                ? 'Moving...'
                : 'Waiting';

  const diceBox = (
    <div
      data-testid={`dice-box-${color}`}
      data-has-dice={showDice ? 'true' : 'false'}
      className={`relative flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${
        showDice
          ? 'bg-[#09152E]'
          : 'border border-dashed border-white/12 bg-[#071024]/80 shadow-[inset_0_2px_6px_rgba(2,6,23,0.65)]'
      }`}
    >
      <AnimatePresence mode="wait">
        {showDice && (
          <motion.button
            key={`active-dice-${color}`}
            type="button"
            data-testid={`roll-dice-${color}`}
            aria-label={
              canRoll && player
                ? `Roll ${theme.name} dice for ${player.name}`
                : `${theme.name} dice locked`
            }
            disabled={!canRoll}
            onClick={() => onRoll(color)}
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.72, pointerEvents: 'none' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`relative flex h-full w-full items-center justify-center rounded-xl bg-[#09152E] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE68A] ${
              canRoll
                ? `cursor-pointer ring-2 ${style.diceRing} shadow-[0_0_16px_rgba(253,230,138,0.28)] hover:scale-[1.05] active:scale-[0.95]`
                : 'cursor-not-allowed ring-1 ring-white/15'
            }`}
          >
            <Dice3D
              color={color}
              value={diceValue}
              rollCount={rollCount}
              isRolling={isRolling}
            />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );

  const infoBlock = (
    <div
      className={`flex min-w-0 flex-1 flex-col justify-center ${
        align === 'right' ? 'items-end text-right' : 'items-start text-left'
      }`}
    >
      <div
        className={`flex max-w-full items-center gap-1.5 ${
          align === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.swatchBg}`}
        />
        <span
          data-testid={`player-name-${color}`}
          className="truncate text-xs font-bold text-white sm:text-sm"
        >
          {player ? player.name : theme.name}
        </span>
      </div>

      <div
        className={`mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold sm:text-[11px] ${
          align === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <span
          className={
            isFinished
              ? finishRank === 1
                ? 'font-extrabold text-[#FDE68A]'
                : 'font-bold text-[#86EFAC]'
              : isActiveTurn
                ? 'text-[#FDE68A]'
                : 'text-slate-400'
          }
        >
          {turnLabel}
        </span>
        {isParticipating && (
          <>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="tabular-nums text-slate-300">{homeCount}/4</span>
          </>
        )}
      </div>

      {isParticipating && (
        <div
          data-testid={`dice-result-${color}`}
          className={`mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold tabular-nums text-slate-400 sm:text-[11px] ${
            align === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span className={`font-bold ${style.accentText}`}>{theme.name}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            Roll:{' '}
            <span className={isActiveTurn ? style.accentText : 'text-slate-200'}>
              {isRolling ? '·' : lastResult !== null ? lastResult : '—'}
            </span>
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div
      data-testid={`player-pod-${color}`}
      data-active={isActiveTurn ? 'true' : 'false'}
      data-participating={isParticipating ? 'true' : 'false'}
      className={`flex min-w-0 items-center gap-2 rounded-xl border px-2 py-1.5 transition-all duration-200 sm:gap-2.5 sm:px-2.5 ${
        isActiveTurn
          ? `${style.activeBorder} ${style.activeGlow} bg-[#132954] ring-1 ${style.activeRing}`
          : isParticipating
            ? 'border-white/12 bg-[#0D1C3B]/92 opacity-90'
            : 'border-white/8 bg-[#0A152D]/60 opacity-45'
      } ${isShaking ? 'animate-ludo-shake' : ''}`}
    >
      {align === 'left' ? (
        <>
          {diceBox}
          {infoBlock}
        </>
      ) : (
        <>
          {infoBlock}
          {diceBox}
        </>
      )}
    </div>
  );
}

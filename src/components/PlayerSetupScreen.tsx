import { useState } from 'react';
import { ArrowLeft, Crown, ShieldOff } from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import {
  CLOCKWISE_COLORS,
  getDefaultPlayerName,
  getDefaultPlayers,
  type GameState,
  type PlayerConfig,
} from '../game/ludoEngine';
import { FourColorDiamond } from './BoardIcons';

interface PlayerSetupScreenProps {
  savedGame: GameState | null;
  godModeColor: PlayerColor | null;
  onDisableGodMode: () => void;
  onStartGame: (players: PlayerConfig[]) => void;
  onResumeGame: () => void;
  onBack?: () => void;
}

const COLOR_SWATCH_STYLE: Record<
  PlayerColor,
  { bg: string; ring: string; labelText: string }
> = {
  red: { bg: 'bg-[#E52421]', ring: 'ring-[#FF7A76]', labelText: 'text-[#FCA5A5]' },
  green: { bg: 'bg-[#1EA849]', ring: 'ring-[#6EE795]', labelText: 'text-[#86EFAC]' },
  yellow: { bg: 'bg-[#F7C600]', ring: 'ring-[#FEF08A]', labelText: 'text-[#FDE047]' },
  blue: { bg: 'bg-[#1E75E6]', ring: 'ring-[#7BB8FF]', labelText: 'text-[#93C5FD]' },
};

const PLAYER_COUNTS: readonly (2 | 3 | 4)[] = [2, 3, 4] as const;

/**
 * Portrait mobile-game player setup screen supporting 2, 3, or 4 players
 * with clean separate custom name inputs for each participating colour
 * (RED, GREEN, YELLOW, BLUE) and automatic default colour names when left empty.
 */
export function PlayerSetupScreen({
  savedGame,
  godModeColor,
  onDisableGodMode,
  onStartGame,
  onResumeGame,
  onBack,
}: PlayerSetupScreenProps) {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [selectedColors, setSelectedColors] = useState<PlayerColor[]>(() =>
    getDefaultPlayers(4).map((p) => p.color),
  );
  const [namesByColor, setNamesByColor] = useState<Record<PlayerColor, string>>({
    red: '',
    green: '',
    yellow: '',
    blue: '',
  });

  const godModeInLineup = godModeColor ? selectedColors.includes(godModeColor) : false;

  function handleSelectCount(count: 2 | 3 | 4) {
    setPlayerCount(count);
    setSelectedColors(getDefaultPlayers(count).map((p) => p.color));
  }

  function handleNameChange(color: PlayerColor, name: string) {
    setNamesByColor((prev) => ({ ...prev, [color]: name }));
  }

  function handleColorPick(index: number, chosenColor: PlayerColor) {
    setSelectedColors((prev) => {
      const currentColor = prev[index];
      if (currentColor === chosenColor) return prev;
      const otherIndex = prev.findIndex((c, i) => i !== index && c === chosenColor);
      return prev.map((c, i) => {
        if (i === index) return chosenColor;
        if (i === otherIndex) return currentColor;
        return c;
      });
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const configured: PlayerConfig[] = selectedColors.map((color) => {
      const trimmed = namesByColor[color].trim();
      return {
        color,
        name: trimmed.length > 0 ? trimmed.slice(0, 18) : getDefaultPlayerName(color),
      };
    });
    onStartGame(configured);
  }

  return (
    <section
      data-testid="player-setup-screen"
      aria-label="Player Setup"
      className="relative z-10 flex w-full max-w-[440px] flex-col items-center gap-4 px-3"
    >
      {/* Header with Back Navigation */}
      <header className="flex w-full items-center justify-between gap-2">
        {onBack ? (
          <button
            type="button"
            data-testid="setup-back-btn"
            aria-label="Back to previous menu"
            onClick={onBack}
            className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <span className="w-[42px]" aria-hidden="true" />
        )}

        <div className="flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-2">
            <FourColorDiamond />
            <h1 className="font-display text-xl font-extrabold tracking-[0.14em] text-[#FDE68A] drop-shadow-[0_2px_8px_rgba(3,8,20,0.85)] sm:text-2xl">
              PASS &amp; PLAY
            </h1>
            <FourColorDiamond />
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-300">
            Select players, custom names and colours
          </p>
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      {/* Setup Card */}
      <form
        onSubmit={handleSubmit}
        className="w-full rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)] sm:p-5"
      >
        {/* 2P / 3P / 4P Segmented Control */}
        <div className="mb-4">
          <span className="mb-2 block text-xs font-semibold tracking-wide text-slate-300">
            Number of Players
          </span>
          <div
            role="group"
            aria-label="Number of players"
            className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#08132B] p-1"
          >
            {PLAYER_COUNTS.map((count) => {
              const active = playerCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  data-testid={`player-count-${count}`}
                  aria-pressed={active}
                  onClick={() => handleSelectCount(count)}
                  className={`min-h-[42px] cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#D9A74A] text-[#08132B] shadow-sm'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {count} Players
                </button>
              );
            })}
          </div>
        </div>

        {/* Participating Player Custom Name Fields (RED, GREEN, YELLOW, BLUE) */}
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-slate-300">
            Player Names
          </span>
          <span className="text-[11px] text-slate-400">
            Leave blank for default name
          </span>
        </div>

        <div className="space-y-2.5">
          {selectedColors.map((playerColor, index) => {
            const inputId = `player-name-${playerColor}`;
            const swatch = COLOR_SWATCH_STYLE[playerColor];
            const colorTitle = PLAYER_THEMES[playerColor].name;
            const defaultName = getDefaultPlayerName(playerColor);

            return (
              <div
                key={`slot-${index}`}
                data-testid={`setup-player-row-${playerColor}`}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0A1734] px-3 py-2 focus-within:border-[#FDE68A]/55"
              >
                <span
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 rounded-full ${swatch.bg} ring-2 ${swatch.ring}`}
                />

                <div className="min-w-0 flex-1">
                  <label
                    htmlFor={inputId}
                    className={`block text-[10px] font-extrabold tracking-[0.12em] uppercase ${swatch.labelText}`}
                  >
                    {colorTitle}
                  </label>
                  <input
                    id={inputId}
                    data-testid={`player-name-input-${playerColor}`}
                    type="text"
                    maxLength={18}
                    value={namesByColor[playerColor]}
                    onChange={(e) => handleNameChange(playerColor, e.target.value)}
                    placeholder={defaultName}
                    className="w-full bg-transparent text-sm font-semibold text-white placeholder-slate-400/80 focus:outline-none"
                  />
                </div>

                {/* 4 Traditional Colour Swatches */}
                <div
                  role="group"
                  aria-label={`Colour for ${namesByColor[playerColor].trim() || defaultName}`}
                  className="flex shrink-0 items-center gap-1.5"
                >
                  {CLOCKWISE_COLORS.map((color) => {
                    const selected = playerColor === color;
                    const cStyle = COLOR_SWATCH_STYLE[color];
                    return (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Select ${PLAYER_THEMES[color].name} for slot ${index + 1}`}
                        aria-pressed={selected}
                        onClick={() => handleColorPick(index, color)}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-transform ${cStyle.bg} ${
                          selected
                            ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0A1734]'
                            : 'opacity-45 hover:scale-105 hover:opacity-85'
                        }`}
                      >
                        {selected && (
                          <span className="h-2 w-2 rounded-full bg-white shadow-sm" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Pre-match GOD MODE Indicator Banner */}
        {godModeColor && (
          <div
            data-testid="prematch-god-mode-banner"
            role="status"
            className="mt-4 flex items-center justify-between gap-2.5 rounded-xl border border-[#FDE68A]/55 bg-[#D9A74A]/16 px-3.5 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D9A74A]/25 text-[#FDE68A]">
                <Crown className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-wide text-[#FDE68A]">
                  GOD MODE ENABLED · {PLAYER_THEMES[godModeColor].name.toUpperCase()}
                </div>
                <p className="text-[11px] text-slate-200">
                  {godModeInLineup
                    ? `${namesByColor[godModeColor].trim() || getDefaultPlayerName(godModeColor)} is active for this match`
                    : `Include ${PLAYER_THEMES[godModeColor].name} in players above or disable GOD MODE`}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="setup-disable-god-mode-btn"
              onClick={onDisableGodMode}
              className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/25 px-2.5 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#E52421]/40"
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disable</span>
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="submit"
            data-start="true"
            data-testid="start-game-btn"
            className="min-h-[48px] w-full cursor-pointer rounded-xl bg-[#D9A74A] px-5 py-3 text-sm font-bold tracking-wide text-[#08132B] shadow-[0_8px_20px_rgba(217,167,74,0.3)] transition-transform hover:bg-[#E5B85B] active:scale-[0.98]"
          >
            Start Game
          </button>

          {savedGame && savedGame.phase !== 'won' && (
            <button
              type="button"
              data-testid="resume-game-btn"
              onClick={onResumeGame}
              className="min-h-[44px] w-full cursor-pointer rounded-xl border border-[#FDE68A]/35 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#FDE68A] transition-colors hover:bg-white/10"
            >
              Resume Saved Game ({savedGame.players.length} Players · Turn {savedGame.turnCount})
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

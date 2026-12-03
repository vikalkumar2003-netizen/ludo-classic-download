import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Crown,
  Home,
  Play,
  RotateCcw,
  ShieldOff,
  UserMinus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import type { PlayerConfig } from '../game/ludoEngine';

interface PauseModalProps {
  players: PlayerConfig[];
  finishedOrder: readonly PlayerColor[];
  homeCountByColor: Record<PlayerColor, number>;
  canRemovePlayer: boolean;
  godModeColor: PlayerColor | null;
  onRemovePlayer: (color: PlayerColor) => void;
  onDisableGodMode: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

const SWATCH_BG: Record<PlayerColor, string> = {
  red: 'bg-[#E52421]',
  green: 'bg-[#1EA849]',
  yellow: 'bg-[#F7C600]',
  blue: 'bg-[#1E75E6]',
};

const TEXT_ACCENT: Record<PlayerColor, string> = {
  red: 'text-[#FCA5A5]',
  green: 'text-[#86EFAC]',
  yellow: 'text-[#FDE047]',
  blue: 'text-[#93C5FD]',
};

/**
 * Stylish gameplay Pause Menu blocking all board/dice interactions until resumed.
 * Supports Resume, Remove Player (with confirmation popup), Host GOD MODE disable, Restart, and Main Menu.
 */
export function PauseModal({
  players,
  finishedOrder,
  homeCountByColor,
  canRemovePlayer,
  godModeColor,
  onRemovePlayer,
  onDisableGodMode,
  onResume,
  onRestart,
  onMainMenu,
}: PauseModalProps) {
  const [view, setView] = useState<'main' | 'remove-list'>('main');
  const [confirmColor, setConfirmColor] = useState<PlayerColor | null>(null);

  const removablePlayers = players.filter((p) => !finishedOrder.includes(p.color));
  const playerToConfirm = confirmColor
    ? removablePlayers.find((p) => p.color === confirmColor) ?? null
    : null;
  const godModePlayer = godModeColor
    ? players.find((p) => p.color === godModeColor) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-heading"
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B1A]/82 px-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[380px] rounded-2xl border border-[#FDE68A]/35 bg-[#0F2044] p-6 text-center shadow-[0_28px_72px_rgba(2,6,23,0.88)]"
      >
        {playerToConfirm ? (
          /* Confirmation Popup before Player Removal */
          <div data-testid="remove-player-confirm-dialog" className="flex flex-col items-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#FF7A76]/45 bg-[#E52421]/20 text-[#FCA5A5]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>

            <h2
              id="pause-menu-heading"
              className="font-display text-xl font-extrabold tracking-[0.1em] text-[#FDE68A]"
            >
              REMOVE PLAYER?
            </h2>

            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-white/12 bg-[#09152E] px-3 py-1.5">
              <span
                aria-hidden="true"
                className={`h-3 w-3 rounded-full ${SWATCH_BG[playerToConfirm.color]}`}
              />
              <span className="text-sm font-bold text-white">{playerToConfirm.name}</span>
              <span className={`text-xs font-bold ${TEXT_ACCENT[playerToConfirm.color]}`}>
                ({PLAYER_THEMES[playerToConfirm.color].name})
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              All 4 tokens and the dice for{' '}
              <strong className="text-white">{playerToConfirm.name}</strong> will be permanently
              removed from this match.
              {removablePlayers.length === 2 && (
                <span className="mt-1 block font-semibold text-[#FDE68A]">
                  {finishedOrder.length > 0
                    ? 'Only one unfinished player will remain and the match will conclude immediately.'
                    : 'Only one player will remain and will win the match immediately.'}
                </span>
              )}
            </p>

            <div className="mt-5 flex w-full gap-2.5">
              <button
                type="button"
                data-testid="cancel-remove-player-btn"
                onClick={() => setConfirmColor(null)}
                className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/8 px-3 py-2 text-sm font-bold text-slate-200 transition-colors hover:bg-white/15"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-remove-player-btn"
                onClick={() => {
                  const target = playerToConfirm.color;
                  setConfirmColor(null);
                  setView('main');
                  onRemovePlayer(target);
                }}
                className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#E52421] px-3 py-2 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(229,36,33,0.35)] transition-transform hover:brightness-110 active:scale-[0.98]"
              >
                <UserMinus className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : view === 'remove-list' ? (
          /* Active Players List for Removal */
          <div data-testid="remove-player-panel">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="remove-player-back-btn"
                aria-label="Back to Pause Menu"
                onClick={() => setView('main')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#09152E] text-slate-200 hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2
                id="pause-menu-heading"
                className="font-display text-xl font-extrabold tracking-[0.12em] text-[#FDE68A]"
              >
                REMOVE PLAYER
              </h2>
              <span className="w-9" aria-hidden="true" />
            </div>

            <p className="mt-1.5 text-xs text-slate-300">
              Select an active player to remove from the current match
            </p>

            <div className="mt-4 flex flex-col gap-2">
              {removablePlayers.map((player) => {
                const theme = PLAYER_THEMES[player.color];
                const homeCount = homeCountByColor[player.color] ?? 0;
                return (
                  <div
                    key={player.color}
                    data-testid={`remove-player-row-${player.color}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#09152E] px-3 py-2.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 shrink-0 rounded-full ${SWATCH_BG[player.color]} ring-2 ring-white/25`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">{player.name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <span className={TEXT_ACCENT[player.color]}>{theme.name}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="tabular-nums text-slate-400">{homeCount}/4 Home</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`select-remove-player-${player.color}`}
                      disabled={!canRemovePlayer}
                      aria-label={`Remove ${player.name} (${theme.name})`}
                      onClick={() => setConfirmColor(player.color)}
                      className={`flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                        canRemovePlayer
                          ? 'cursor-pointer border-[#FF7A76]/55 bg-[#E52421]/20 text-[#FCA5A5] hover:bg-[#E52421]/35'
                          : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
                      }`}
                    >
                      <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {!canRemovePlayer && (
              <p className="mt-3 text-xs font-semibold text-[#FDE68A]">
                Cannot remove the last remaining player.
              </p>
            )}
          </div>
        ) : (
          /* Standard Pause Menu */
          <>
            <h2
              id="pause-menu-heading"
              className="font-display text-2xl font-extrabold tracking-[0.14em] text-[#FDE68A]"
            >
              GAME PAUSED
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-300">
              Your tokens and dice progress are safely preserved
            </p>

            {/* Host GOD MODE indicator & disable option when active */}
            {godModeColor && (
              <div
                data-testid="pause-god-mode-banner"
                className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#FDE68A]/45 bg-[#D9A74A]/14 px-3 py-2 text-left"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Crown className="h-4 w-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold tracking-wider text-[#FDE68A] uppercase">
                      GOD MODE Active
                    </div>
                    <div className="truncate text-xs font-bold text-white">
                      {godModePlayer
                        ? `${godModePlayer.name} (${PLAYER_THEMES[godModeColor].name})`
                        : PLAYER_THEMES[godModeColor].name}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="pause-disable-god-mode-btn"
                  onClick={onDisableGodMode}
                  className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/25 px-2.5 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#E52421]/40"
                >
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Disable</span>
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="pause-resume-btn"
                onClick={onResume}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 py-3 text-sm font-extrabold text-[#08132B] shadow-[0_8px_20px_rgba(217,167,74,0.3)] transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Resume Game</span>
              </button>

              <button
                type="button"
                data-testid="pause-remove-player-btn"
                disabled={!canRemovePlayer}
                onClick={() => setView('remove-list')}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors ${
                  canRemovePlayer
                    ? 'cursor-pointer border-[#FF7A76]/45 bg-[#E52421]/18 text-[#FCA5A5] hover:bg-[#E52421]/28 active:scale-[0.98]'
                    : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
                }`}
              >
                <UserMinus className="h-4 w-4" aria-hidden="true" />
                <span>REMOVE PLAYER</span>
              </button>

              <button
                type="button"
                data-testid="pause-restart-btn"
                onClick={onRestart}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#FDE68A]/30 bg-white/8 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/14 active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
                <span>Restart Game</span>
              </button>

              <button
                type="button"
                data-testid="pause-menu-btn"
                onClick={onMainMenu}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#09152E] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white active:scale-[0.98]"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Return to Main Menu</span>
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

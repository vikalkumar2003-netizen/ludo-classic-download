import {
  BookOpen,
  Crown,
  Globe,
  Info,
  Play,
  RotateCcw,
  Settings,
  ShieldOff,
  Users,
} from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import type { GameState } from '../game/ludoEngine';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  savedGame: GameState | null;
  godModeColor: PlayerColor | null;
  onDisableGodMode: () => void;
  onOpenPlayMenu: () => void;
  onOpenOfflineSetup: () => void;
  onOpenOnlineNotice: () => void;
  onResumeGame: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onOpenAbout: () => void;
}

/**
 * Bespoke royal LUDO CLASSIC emblem showcasing the four traditional colours,
 * golden crown crest, and mini 3D map-pin silhouette.
 */
function LudoLogoCrest() {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="h-24 w-24 drop-shadow-[0_14px_28px_rgba(2,6,23,0.75)] sm:h-28 sm:w-28"
    >
      <defs>
        <linearGradient id="logo-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>
      </defs>

      {/* Outer gold board frame */}
      <rect
        x="10"
        y="14"
        width="100"
        height="100"
        rx="22"
        fill="url(#logo-gold)"
        stroke="#FEF9C3"
        strokeWidth="2"
      />
      <rect x="17" y="21" width="86" height="86" rx="15" fill="#1E293B" />

      {/* Four classic Ludo colour quadrants */}
      <rect x="20" y="24" width="38" height="38" rx="9" fill="#E52421" />
      <rect x="62" y="24" width="38" height="38" rx="9" fill="#1EA849" />
      <rect x="20" y="66" width="38" height="38" rx="9" fill="#1E75E6" />
      <rect x="62" y="66" width="38" height="38" rx="9" fill="#F7C600" />

      {/* Four white inner dots echoing home base token spots */}
      <circle cx="39" cy="43" r="10" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="39" cy="43" r="5.5" fill="#E52421" />

      <circle cx="81" cy="43" r="10" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="81" cy="43" r="5.5" fill="#1EA849" />

      <circle cx="39" cy="85" r="10" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="39" cy="85" r="5.5" fill="#1E75E6" />

      <circle cx="81" cy="85" r="10" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="81" cy="85" r="5.5" fill="#F7C600" />

      {/* Central white diamond + golden crown star */}
      <polygon
        points="60,44 76,64 60,84 44,64"
        fill="#FFFDF5"
        stroke="#1E293B"
        strokeWidth="2.4"
      />
      <path
        d="M60 53.5l2.7 5.5 6 .88-4.35 4.24 1.03 5.98L60 67.25l-5.38 2.85 1.03-5.98-4.35-4.24 6-.88L60 53.5z"
        fill="#EAB308"
        stroke="#854D0E"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Professional mobile-game Home Screen for LUDO CLASSIC.
 */
export function HomeScreen({
  savedGame,
  godModeColor,
  onDisableGodMode,
  onOpenPlayMenu,
  onOpenOfflineSetup,
  onOpenOnlineNotice,
  onResumeGame,
  onOpenSettings,
  onOpenHowToPlay,
  onOpenAbout,
}: HomeScreenProps) {
  return (
    <section
      data-testid="home-screen"
      aria-label="LUDO CLASSIC Home Screen"
      className="relative z-10 flex w-full max-w-[430px] flex-col items-center justify-center gap-5 px-3 py-4"
    >
      {/* Royal Title & Emblem Lockup */}
      <header className="flex flex-col items-center text-center">
        <LudoLogoCrest />
        <h1 className="font-display mt-3 text-3xl font-black tracking-[0.16em] text-[#FDE68A] drop-shadow-[0_4px_12px_rgba(2,6,23,0.9)] sm:text-4xl">
          LUDO CLASSIC
        </h1>
        <p className="mt-1 text-xs font-medium tracking-wide text-slate-300 sm:text-sm">
          Traditional Indian Board Game
        </p>
      </header>

      {/* Primary Action Stack */}
      <div className="flex w-full flex-col gap-3 rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_24px_56px_rgba(2,6,23,0.75)] sm:p-5">
        {godModeColor && (
          <div
            data-testid="home-god-mode-banner"
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#FDE68A]/55 bg-[#D9A74A]/16 px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Crown className="h-4 w-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
              <span className="truncate text-xs font-extrabold tracking-wide text-[#FDE68A]">
                GOD MODE ENABLED · {PLAYER_THEMES[godModeColor].name.toUpperCase()}
              </span>
            </div>
            <button
              type="button"
              data-testid="home-disable-god-mode-btn"
              onClick={onDisableGodMode}
              className="flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/25 px-2 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#E52421]/40"
            >
              <ShieldOff className="h-3 w-3" aria-hidden="true" />
              <span>Disable</span>
            </button>
          </div>
        )}

        <button
          type="button"
          data-start="true"
          data-testid="home-play-btn"
          onClick={onOpenPlayMenu}
          className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-5 py-3 text-base font-extrabold tracking-wide text-[#08132B] shadow-[0_10px_24px_rgba(217,167,74,0.35),inset_0_1px_1px_rgba(255,251,235,0.85)] transition-transform hover:brightness-105 active:scale-[0.98]"
        >
          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          <span>Play</span>
        </button>

        {savedGame && savedGame.phase !== 'won' && (
          <button
            type="button"
            data-testid="resume-game-btn"
            onClick={onResumeGame}
            className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#FDE68A]/45 bg-[#193469] px-4 py-2.5 text-sm font-bold text-[#FDE68A] transition-colors hover:bg-[#204080] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>
              Resume Match ({savedGame.players.length} Players · Turn {savedGame.turnCount})
            </span>
          </button>
        )}

        <div className="grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-2">
          <button
            type="button"
            data-testid="home-offline-btn"
            onClick={onOpenOfflineSetup}
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#4ADE80]/40 bg-[#15803D]/25 px-3.5 py-2.5 text-sm font-bold text-[#DCFCE7] transition-colors hover:bg-[#15803D]/40 active:scale-[0.98]"
          >
            <Users className="h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span className="whitespace-nowrap">Offline Pass &amp; Play</span>
          </button>

          <button
            type="button"
            data-testid="home-online-btn"
            onClick={onOpenOnlineNotice}
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#60A5FA]/35 bg-[#1D4ED8]/20 px-3.5 py-2.5 text-sm font-bold text-[#DBEAFE] transition-colors hover:bg-[#1D4ED8]/35 active:scale-[0.98]"
          >
            <Globe className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
            <span className="whitespace-nowrap">Online Multiplayer</span>
          </button>
        </div>

        <PWAInstallButton variant="home" />
      </div>

      {/* Bottom Secondary Utility Navigation */}
      <nav
        aria-label="Game options"
        className="grid w-full grid-cols-3 gap-2.5"
      >
        <button
          type="button"
          data-testid="home-settings-btn"
          onClick={onOpenSettings}
          className="flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0F2044]/90 px-2 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FDE68A]/40 hover:text-[#FDE68A] active:scale-[0.98]"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          data-testid="home-howto-btn"
          onClick={onOpenHowToPlay}
          className="flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0F2044]/90 px-2 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FDE68A]/40 hover:text-[#FDE68A] active:scale-[0.98]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>How to Play</span>
        </button>

        <button
          type="button"
          data-testid="home-about-btn"
          onClick={onOpenAbout}
          className="flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0F2044]/90 px-2 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FDE68A]/40 hover:text-[#FDE68A] active:scale-[0.98]"
        >
          <Info className="h-4 w-4" aria-hidden="true" />
          <span>About</span>
        </button>
      </nav>
    </section>
  );
}

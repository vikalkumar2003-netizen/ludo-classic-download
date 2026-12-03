import {
  ArrowLeft,
  ChevronRight,
  Music,
  RotateCcw,
  Smartphone,
  Sparkles,
  Vibrate,
  Volume2,
} from 'lucide-react';
import type { AnimationSpeed, GameSettings } from '../game/settings';
import {
  getConnectionStatusLabel,
  type RemoteConnectionStatus,
} from '../remote/remoteProtocol';
import { FourColorDiamond } from './BoardIcons';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsScreenProps {
  settings: GameSettings;
  remoteStatus: RemoteConnectionStatus;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSettings: () => void;
  onOpenRemoteDice: () => void;
  onBack: () => void;
}

const SPEED_OPTIONS: readonly { value: AnimationSpeed; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
  { value: 'reduced', label: 'Reduced' },
] as const;

interface ToggleRowProps {
  testId: string;
  label: string;
  description: string;
  checked: boolean;
  icon: React.ReactNode;
  onToggle: () => void;
}

function ToggleRow({
  testId,
  label,
  description,
  checked,
  icon,
  onToggle,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0A1734] px-3.5 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#132954] text-[#FDE68A]">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white">{label}</div>
          <p className="text-[11px] text-slate-400">{description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        data-testid={testId}
        aria-checked={checked}
        aria-label={`${label}: ${checked ? 'ON' : 'OFF'}`}
        onClick={onToggle}
        className={`relative flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors ${
          checked
            ? 'border-[#4ADE80]/70 bg-[#1EA849]'
            : 'border-white/15 bg-slate-800'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

/**
 * Persistent Settings screen with Sound, Music, Vibration, Animation preferences,
 * clearly labelled future Remote Dice preview, and Reset Settings action.
 */
export function SettingsScreen({
  settings,
  remoteStatus,
  onUpdateSettings,
  onResetSettings,
  onOpenRemoteDice,
  onBack,
}: SettingsScreenProps) {
  const remoteSummary = settings.remoteDiceEnabled
    ? getConnectionStatusLabel(remoteStatus)
    : 'Off';
  return (
    <section
      data-testid="settings-screen"
      aria-label="Game Settings"
      className="relative z-10 flex max-h-[94dvh] w-full max-w-[460px] flex-col gap-3.5 px-3"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="settings-back-btn"
          aria-label="Back to Main Menu"
          onClick={onBack}
          className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <FourColorDiamond />
          <h1 className="font-display text-xl font-extrabold tracking-[0.14em] text-[#FDE68A] sm:text-2xl">
            SETTINGS
          </h1>
          <FourColorDiamond />
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      {/* Settings List */}
      <div className="flex flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)] sm:p-5">
        <ToggleRow
          testId="setting-sound-toggle"
          label="Sound Effects"
          description="Dice rolls, token hops, captures and victory chimes"
          checked={settings.soundEnabled}
          icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
          onToggle={() =>
            onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
          }
        />

        <ToggleRow
          testId="setting-music-toggle"
          label="Background Music"
          description="Soft ambient tabletop soundtrack during play"
          checked={settings.musicEnabled}
          icon={<Music className="h-4 w-4" aria-hidden="true" />}
          onToggle={() =>
            onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
          }
        />

        <ToggleRow
          testId="setting-vibration-toggle"
          label="Vibration"
          description="Gentle haptic feedback on supported mobile devices"
          checked={settings.vibrationEnabled}
          icon={<Vibrate className="h-4 w-4" aria-hidden="true" />}
          onToggle={() =>
            onUpdateSettings({
              ...settings,
              vibrationEnabled: !settings.vibrationEnabled,
            })
          }
        />

        {/* Animation Speed Preferences */}
        <div className="rounded-xl border border-white/10 bg-[#0A1734] px-3.5 py-3">
          <div className="mb-2.5 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#132954] text-[#FDE68A]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Animations</div>
              <p className="text-[11px] text-slate-400">
                Choose dice roll and token hopping speed
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Animation speed preference"
            className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#071127] p-1"
          >
            {SPEED_OPTIONS.map((opt) => {
              const active = settings.animationSpeed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-testid={`setting-anim-${opt.value}`}
                  aria-pressed={active}
                  onClick={() =>
                    onUpdateSettings({ ...settings, animationSpeed: opt.value })
                  }
                  className={`min-h-[38px] cursor-pointer rounded-md px-2 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#D9A74A] text-[#08132B]'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings -> Remote Dice (Two-Phone Remote Dice Controller) */}
        <button
          type="button"
          data-testid="setting-remote-dice-btn"
          onClick={onOpenRemoteDice}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#FDE68A]/35 bg-gradient-to-r from-[#0E224C] to-[#132954] px-3.5 py-3 text-left transition-colors hover:border-[#FDE68A]/65 hover:brightness-105"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D9A74A]/18 text-[#FDE68A]">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">Remote Dice</div>
              <p className="text-[11px] text-slate-300">
                Pair a second phone over Wi-Fi or hotspot
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              data-testid="setting-remote-dice-status"
              className={`text-[11px] font-bold ${
                settings.remoteDiceEnabled && remoteStatus === 'connected'
                  ? 'text-[#4ADE80]'
                  : settings.remoteDiceEnabled
                    ? 'text-[#FDE68A]'
                    : 'text-slate-400'
              }`}
            >
              {remoteSummary}
            </span>
            <ChevronRight className="h-4 w-4 text-slate-300" aria-hidden="true" />
          </div>
        </button>

        {/* Install Android / Mobile App */}
        <PWAInstallButton variant="settings" />

        {/* Reset Settings */}
        <button
          type="button"
          data-testid="reset-settings-btn"
          onClick={onResetSettings}
          className="mt-1 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:bg-white/10 hover:text-[#FDE68A]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset Settings</span>
        </button>
      </div>
    </section>
  );
}

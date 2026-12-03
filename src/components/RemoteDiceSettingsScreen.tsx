import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Crown,
  KeyRound,
  Link2Off,
  QrCode,
  RefreshCw,
  ShieldOff,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import {
  buildControllerPairingUrl,
  getConnectionStatusLabel,
  type PairingCredentials,
  type RemoteConnectionStatus,
} from '../remote/remoteProtocol';
import { isNativeAndroidHost } from '../remote/remoteBridge';
import { FourColorDiamond } from './BoardIcons';

interface RemoteDiceSettingsScreenProps {
  enabled: boolean;
  status: RemoteConnectionStatus;
  statusDetail: string;
  credentials: PairingCredentials;
  lanAddresses: string[];
  godModeColor: PlayerColor | null;
  onDisableGodMode: () => void;
  onToggleEnabled: () => void;
  onPairNewDevice: () => void;
  onDisconnectController: () => void;
  onOpenControllerOnThisDevice: () => void;
  onBack: () => void;
}

const STATUS_DOT: Record<RemoteConnectionStatus, string> = {
  waiting: 'bg-[#F7C600]',
  connected: 'bg-[#1EA849]',
  disconnected: 'bg-slate-400',
  reconnecting: 'bg-[#F59E0B]',
  'pairing-failed': 'bg-[#E52421]',
};

const STATUS_TEXT: Record<RemoteConnectionStatus, string> = {
  waiting: 'text-[#FDE68A]',
  connected: 'text-[#4ADE80]',
  disconnected: 'text-slate-300',
  reconnecting: 'text-[#FBBF24]',
  'pairing-failed': 'text-[#FCA5A5]',
};

/**
 * Phone 1 — Settings -> Remote Dice screen.
 * Provides Enable Remote Dice, Pair New Device, Generate QR Code (100% offline),
 * Show Pairing Code, Connection Status, Disconnect Controller, and Instructions.
 */
export function RemoteDiceSettingsScreen({
  enabled,
  status,
  statusDetail,
  credentials,
  lanAddresses,
  godModeColor,
  onDisableGodMode,
  onToggleEnabled,
  onPairNewDevice,
  onDisconnectController,
  onOpenControllerOnThisDevice,
  onBack,
}: RemoteDiceSettingsScreenProps) {
  const [showQr, setShowQr] = useState(true);
  const [showPairingCode, setShowPairingCode] = useState(true);
  const [showInstructions, setShowInstructions] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'token' | 'url' | null>(null);

  const isNativeHost = isNativeAndroidHost();

  const preferredOrigin = (() => {
    if (typeof window === 'undefined') return 'http://localhost:3000';
    // Prefer local Wi-Fi/hotspot IPv4 address when running on localhost so Phone 2 can open it directly
    if (
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
      lanAddresses.length > 0
    ) {
      const portPart = window.location.port ? `:${window.location.port}` : '';
      return `${window.location.protocol}//${lanAddresses[0]}${portPart}`;
    }
    return window.location.origin;
  })();

  const qrPairingUrl = buildControllerPairingUrl(preferredOrigin, credentials);

  useEffect(() => {
    let cancelled = false;
    if (!enabled || !showQr) {
      setQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(qrPairingUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#08132B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, showQr, qrPairingUrl]);

  async function handleCopy(field: 'code' | 'token' | 'url', value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <section
      data-testid="remote-dice-settings-screen"
      aria-label="Remote Dice Settings"
      className="relative z-10 flex max-h-[95dvh] w-full max-w-[490px] flex-col gap-3 px-3"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="remote-settings-back-btn"
          aria-label="Back to Settings"
          onClick={onBack}
          className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <FourColorDiamond />
          <h1 className="font-display text-lg font-extrabold tracking-[0.12em] text-[#FDE68A] sm:text-xl">
            REMOTE DICE
          </h1>
          <FourColorDiamond />
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      {/* Main Scrollable Card */}
      <div className="flex flex-col gap-3 overflow-y-auto rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)] sm:p-5">
        {/* 1. Enable Remote Dice Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0A1734] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#132954] text-[#FDE68A]">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">Enable Remote Dice</div>
              <p className="text-[11px] text-slate-400">
                Allow Phone 2 to roll the active player&apos;s dice locally
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            data-testid="remote-enable-toggle"
            aria-checked={enabled}
            aria-label={`Enable Remote Dice: ${enabled ? 'ON' : 'OFF'}`}
            onClick={onToggleEnabled}
            className={`relative flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors ${
              enabled
                ? 'border-[#4ADE80]/70 bg-[#1EA849]'
                : 'border-white/15 bg-slate-800'
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                enabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 2. Connection Status */}
        <div
          data-testid="remote-connection-status-box"
          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#09152E] px-3.5 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                enabled ? STATUS_DOT[status] : 'bg-slate-600'
              }`}
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Connection Status
              </div>
              <div
                data-testid="remote-host-status"
                className={`text-sm font-bold ${
                  enabled ? STATUS_TEXT[status] : 'text-slate-400'
                }`}
              >
                {enabled ? getConnectionStatusLabel(status) : 'Disabled'}
              </div>
              {enabled && statusDetail && (
                <p className="truncate text-[11px] text-slate-400">{statusDetail}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-400">
            <Wifi className="h-3.5 w-3.5 text-[#FDE68A]/80" aria-hidden="true" />
            <span>{isNativeHost ? 'Local Android WS' : 'Local Wi-Fi WS'}</span>
          </div>
        </div>

        {/* Host GOD MODE Status & Disable Control when activated from Remote Controller */}
        {godModeColor && (
          <div
            data-testid="remote-settings-god-mode-banner"
            className="flex items-center justify-between gap-2.5 rounded-xl border border-[#FDE68A]/50 bg-[#D9A74A]/15 px-3.5 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Crown className="h-4 w-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-wide text-[#FDE68A]">
                  GOD MODE ENABLED · {PLAYER_THEMES[godModeColor].name.toUpperCase()}
                </div>
                <p className="text-[11px] text-slate-300">
                  Active for the current / upcoming match
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="remote-settings-disable-god-mode-btn"
              onClick={onDisableGodMode}
              className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/25 px-2.5 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#E52421]/40"
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disable GOD MODE</span>
            </button>
          </div>
        )}

        {/* 3. Action Controls (Pair New Device, Generate QR Code, Show Pairing Code, Disconnect Controller) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="remote-pair-new-btn"
            disabled={!enabled}
            onClick={onPairNewDevice}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              enabled
                ? 'cursor-pointer border-[#FDE68A]/45 bg-[#132954] text-[#FDE68A] hover:bg-[#19356B]'
                : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pair New Device</span>
          </button>

          <button
            type="button"
            data-testid="remote-generate-qr-btn"
            disabled={!enabled}
            onClick={() => setShowQr((prev) => !prev)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              enabled
                ? showQr
                  ? 'cursor-pointer border-[#FDE68A]/60 bg-[#D9A74A] text-[#08132B]'
                  : 'cursor-pointer border-white/15 bg-white/8 text-white hover:bg-white/14'
                : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showQr ? 'Hide QR Code' : 'Generate QR Code'}</span>
          </button>

          <button
            type="button"
            data-testid="remote-show-code-btn"
            disabled={!enabled}
            onClick={() => setShowPairingCode((prev) => !prev)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              enabled
                ? showPairingCode
                  ? 'cursor-pointer border-[#60A5FA]/55 bg-[#1E75E6]/25 text-[#93C5FD]'
                  : 'cursor-pointer border-white/15 bg-white/8 text-white hover:bg-white/14'
                : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showPairingCode ? 'Hide Pairing Code' : 'Show Pairing Code'}</span>
          </button>

          <button
            type="button"
            data-testid="remote-disconnect-btn"
            disabled={!enabled || status !== 'connected'}
            onClick={onDisconnectController}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              enabled && status === 'connected'
                ? 'cursor-pointer border-[#FF7A76]/55 bg-[#E52421]/20 text-[#FCA5A5] hover:bg-[#E52421]/30'
                : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
            }`}
          >
            <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Disconnect Controller</span>
          </button>
        </div>

        {/* 4. Offline QR Code Display */}
        {enabled && showQr && (
          <div
            data-testid="remote-qr-panel"
            className="flex flex-col items-center rounded-xl border border-white/12 bg-[#09152E] p-3.5 text-center"
          >
            <p className="mb-2 text-xs font-bold text-[#FDE68A]">
              Scan with Phone 2 (Works Offline on Same Wi-Fi / Hotspot)
            </p>
            <div className="flex h-[184px] w-[184px] items-center justify-center rounded-xl bg-white p-2 shadow-md">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Remote Dice Pairing QR Code"
                  data-testid="remote-qr-image"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs font-semibold text-slate-500">Generating QR...</span>
              )}
            </div>
            {credentials.wsUrl && (
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                Local Socket: {credentials.wsUrl}
              </p>
            )}
          </div>
        )}

        {/* 5. Manual Pairing Code & Temporary Security Token */}
        {enabled && showPairingCode && (
          <div
            data-testid="remote-pairing-code-panel"
            className="flex flex-col gap-2 rounded-xl border border-white/12 bg-[#09152E] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Manual Pairing Code
                </div>
                <div
                  data-testid="remote-pairing-code-value"
                  className="font-mono text-2xl font-black tracking-[0.22em] text-[#FDE68A]"
                >
                  {credentials.pairingCode}
                </div>
              </div>
              <button
                type="button"
                aria-label="Copy pairing code"
                onClick={() => void handleCopy('code', credentials.pairingCode)}
                className="flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/14"
              >
                {copiedField === 'code' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedField === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Temporary Session Token
                </div>
                <div
                  data-testid="remote-pairing-token-value"
                  className="truncate font-mono text-xs text-slate-300"
                >
                  {credentials.token}
                </div>
              </div>
              <button
                type="button"
                aria-label="Copy session token"
                onClick={() => void handleCopy('token', credentials.token)}
                className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 text-[11px] font-semibold text-slate-200 hover:bg-white/14"
              >
                {copiedField === 'token' ? (
                  <Check className="h-3 w-3 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedField === 'token' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {lanAddresses.length > 0 && (
              <div className="border-t border-white/10 pt-2 text-[11px] text-slate-400">
                Same-network address:{' '}
                <span className="font-mono text-slate-200">{preferredOrigin}</span>
              </div>
            )}
          </div>
        )}

        {/* 6. Instructions Disclosure */}
        <div className="rounded-xl border border-white/10 bg-[#0A1734]">
          <button
            type="button"
            data-testid="remote-instructions-toggle"
            aria-expanded={showInstructions}
            onClick={() => setShowInstructions((prev) => !prev)}
            className="flex min-h-[42px] w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-100"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
              <span>Instructions &amp; Android Volume Up Setup</span>
            </span>
            <span className="text-[11px] text-[#FDE68A]">
              {showInstructions ? 'Hide' : 'Read'}
            </span>
          </button>

          {showInstructions && (
            <ol
              data-testid="remote-instructions-body"
              className="space-y-2 border-t border-white/10 px-3.5 py-3 text-xs leading-relaxed text-slate-300"
            >
              <li>
                <strong className="text-white">1. Connect both phones locally:</strong> Connect
                Phone 1 and Phone 2 to the same Wi-Fi network or Phone 1&apos;s mobile hotspot. No
                internet connection is required.
              </li>
              <li>
                <strong className="text-white">2. Pair Phone 2:</strong> Open the LUDO CLASSIC
                Remote Controller app on Phone 2 and scan the QR code above or enter the Pairing
                Code and Session Token manually.
              </li>
              <li>
                <strong className="text-white">3. Choose player colour:</strong> Select Red, Green,
                Yellow, or Blue on Phone 2. Only the active player&apos;s dice accepts remote rolls.
              </li>
              <li>
                <strong className="text-white">4. Preselected Volume Up control:</strong> In the
                native Android Remote Controller app, each Volume Up press cycles{' '}
                <span className="font-mono text-[#FDE68A]">1 → 2 → 3 → 4 → 5 → 6 → 1</span> and
                preselects the next dice result. The dice rolls only when the player physically taps
                their dice on Phone 1. Normal Android volume controls are automatically restored
                when disconnected or inactive.
              </li>
              <li>
                <strong className="text-white">5. Safe fallback:</strong> If Phone 2 disconnects at
                any time, Phone 1 keeps running normally and you can tap the on-board dice for
                standard random rolls.
              </li>
            </ol>
          )}
        </div>

        {/* Utility link to launch Controller interface directly on a second device/tab */}
        <button
          type="button"
          data-testid="open-controller-mode-btn"
          onClick={onOpenControllerOnThisDevice}
          className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Switch This Device to Phone 2 Controller Interface</span>
        </button>
      </div>
    </section>
  );
}

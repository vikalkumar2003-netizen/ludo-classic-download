import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Link2,
  Link2Off,
  Radio,
  ShieldOff,
  Volume2,
  X,
} from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';
import { CLOCKWISE_COLORS } from '../game/ludoEngine';
import {
  isNativeAndroidController,
  RemoteDiceControllerTransport,
} from '../remote/remoteBridge';
import {
  generateCommandId,
  getConnectionStatusLabel,
  getNextVolumeUpDice,
  isSafeWebSocketUrl,
  isValidLiveMatchSnapshot,
  normalizePairingCode,
  parsePairingPayload,
  shouldAcceptSyncUpdate,
  type LiveMatchSnapshot,
  type LiveTokenAnimationEvent,
  type PairingCredentials,
  type PendingDiceSelectionMessage,
  type RemoteCommandAck,
  type RemoteConnectionStatus,
  type RemoteDiceRolledNotification,
  type RemoteGameSync,
} from '../remote/remoteProtocol';
import { FourColorDiamond } from './BoardIcons';
import { LiveMatchView } from './LiveMatchView';

interface RemoteControllerScreenProps {
  initialCredentials: PairingCredentials | null;
  onExitControllerMode: () => void;
}

const COLOR_BUTTON_STYLES: Record<
  PlayerColor,
  {
    bg: string;
    selectedRing: string;
    text: string;
  }
> = {
  red: {
    bg: 'bg-[#E52421]',
    selectedRing: 'ring-4 ring-white shadow-[0_0_24px_rgba(229,36,33,0.65)]',
    text: 'text-[#FCA5A5]',
  },
  green: {
    bg: 'bg-[#1EA849]',
    selectedRing: 'ring-4 ring-white shadow-[0_0_24px_rgba(30,168,73,0.65)]',
    text: 'text-[#86EFAC]',
  },
  yellow: {
    bg: 'bg-[#F7C600]',
    selectedRing: 'ring-4 ring-white shadow-[0_0_24px_rgba(247,198,0,0.65)]',
    text: 'text-[#FDE047]',
  },
  blue: {
    bg: 'bg-[#1E75E6]',
    selectedRing: 'ring-4 ring-white shadow-[0_0_24px_rgba(30,117,230,0.65)]',
    text: 'text-[#93C5FD]',
  },
};

const PIP_POSITIONS: Record<number, readonly [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function ControllerDiceFace({ value }: { value: number | null }) {
  const pips = value ? PIP_POSITIONS[value] ?? [] : [];
  return (
    <div
      data-testid="controller-dice-face"
      className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-slate-200 bg-gradient-to-br from-white via-[#F8FAFC] to-[#E2E8F0] shadow-[0_14px_30px_rgba(2,6,23,0.55),inset_0_2px_4px_rgba(255,255,255,0.9)]"
    >
      {value ? (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          {pips.map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="9.5" fill="#0F172A" />
          ))}
        </svg>
      ) : (
        <span className="text-2xl font-black text-slate-400">—</span>
      )}
    </div>
  );
}

/**
 * Phone 2 — Dedicated Mobile-Friendly Remote Dice Controller Interface (Preselected Mode).
 * Selects and stores a pending dice number on Phone 1 WITHOUT auto-rolling.
 * The actual dice animation and roll occur ONLY when the player physically taps the dice on Phone 1.
 */
export function RemoteControllerScreen({
  initialCredentials,
  onExitControllerMode,
}: RemoteControllerScreenProps) {
  const [status, setStatus] = useState<RemoteConnectionStatus>('disconnected');
  const [statusDetail, setStatusDetail] = useState<string>('Enter pairing code or scan QR');
  const [selectedColor, setSelectedColor] = useState<PlayerColor>('red');
  const [cycleDice, setCycleDice] = useState<number | null>(null);
  const [pendingSelection, setPendingSelection] = useState<{
    color: PlayerColor;
    value: number;
  } | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    kind: 'pending' | 'rolled' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [gameSync, setGameSync] = useState<RemoteGameSync | null>(null);
  const [viewMode, setViewMode] = useState<'remote' | 'live-match'>('remote');
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMatchSnapshot | null>(null);
  const [liveAnimEvent, setLiveAnimEvent] = useState<LiveTokenAnimationEvent | null>(null);

  // GOD MODE controller state
  const [godModeColor, setGodModeColor] = useState<PlayerColor | null>(null);
  const [showGodModePanel, setShowGodModePanel] = useState<boolean>(false);
  const [godModeDraftColor, setGodModeDraftColor] = useState<PlayerColor>('red');
  const [godModeConfirmColor, setGodModeConfirmColor] = useState<PlayerColor | null>(null);

  // Pairing inputs
  const [codeInput, setCodeInput] = useState<string>(initialCredentials?.pairingCode ?? '');
  const [tokenInput, setTokenInput] = useState<string>(initialCredentials?.token ?? '');
  const [wsInput, setWsInput] = useState<string>(initialCredentials?.wsUrl ?? '');
  const [pairingError, setPairingError] = useState<string | null>(null);

  // Offline Camera QR Scanner state
  const [isScanningQr, setIsScanningQr] = useState<boolean>(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanRafRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Mutable refs for zero-latency physical Volume Up events from Android bridge
  const transportRef = useRef<RemoteDiceControllerTransport | null>(null);
  const statusRef = useRef<RemoteConnectionStatus>(status);
  const selectedColorRef = useRef<PlayerColor>(selectedColor);
  const cycleDiceRef = useRef<number | null>(cycleDice);
  const activeTokenRef = useRef<string>(initialCredentials?.token ?? '');
  const seqRef = useRef<number>(0);
  const lastPressTimeRef = useRef<number>(0);
  const lastSyncSeqRef = useRef<number>(0);

  statusRef.current = status;
  selectedColorRef.current = selectedColor;
  cycleDiceRef.current = cycleDice;

  const isNativeAndroid = isNativeAndroidController();
  const isConnected = status === 'connected';

  const sendPendingNumber = useCallback(
    (value: number, source: 'volume-up' | 'fallback-pad') => {
      if (statusRef.current !== 'connected' || !transportRef.current) {
        setLastFeedback({
          kind: 'error',
          message: 'Connect to Phone 1 before selecting a number',
        });
        return;
      }

      const now = Date.now();
      if (source === 'volume-up' && now - lastPressTimeRef.current < 110) {
        return;
      }
      lastPressTimeRef.current = now;

      cycleDiceRef.current = value;
      setCycleDice(value);

      seqRef.current += 1;
      const seq = seqRef.current;
      const color = selectedColorRef.current;
      if (gameSync?.removedColors?.includes(color)) {
        setLastFeedback({
          kind: 'error',
          message: `${PLAYER_THEMES[color].name} was removed from this match — remote commands disabled`,
        });
        return;
      }
      const selectionMsg: PendingDiceSelectionMessage = {
        type: 'pending_dice_select',
        commandId: generateCommandId(seq),
        seq,
        token: activeTokenRef.current,
        color,
        value,
        source,
        sentAt: now,
      };

      const sent = transportRef.current.sendPendingSelection(selectionMsg);
      if (sent) {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(25);
        }
        setLastFeedback({
          kind: 'info',
          message: `Sending pending ${value} for ${PLAYER_THEMES[color].name}...`,
        });
      } else {
        setPendingSelection(null);
        setLastFeedback({
          kind: 'error',
          message: 'Connection unavailable — waiting to reconnect',
        });
      }
    },
    [gameSync],
  );

  const handleSetGodMode = useCallback((color: PlayerColor | null) => {
    if (statusRef.current !== 'connected' || !transportRef.current) {
      setLastFeedback({
        kind: 'error',
        message: 'Connect to Phone 1 before activating GOD MODE',
      });
      return;
    }

    const sent = transportRef.current.sendGodModeSet({
      type: 'god_mode_set',
      token: activeTokenRef.current,
      color,
      sentAt: Date.now(),
    });

    if (sent) {
      setGodModeColor(color);
      setGodModeConfirmColor(null);
      setShowGodModePanel(false);
      setLastFeedback({
        kind: 'info',
        message: color
          ? `GOD MODE activated for ${PLAYER_THEMES[color].name.toUpperCase()}`
          : 'GOD MODE disabled',
      });
    } else {
      setLastFeedback({
        kind: 'error',
        message: 'Unable to reach Phone 1 — check connection',
      });
    }
  }, []);

  const handleVolumeUpTrigger = useCallback(() => {
    const nextValue = getNextVolumeUpDice(cycleDiceRef.current);
    sendPendingNumber(nextValue, 'volume-up');
  }, [sendPendingNumber]);

  const connectWithCredentials = useCallback((creds: PairingCredentials) => {
    const normalizedCode = normalizePairingCode(creds.pairingCode);
    const trimmedToken = creds.token.trim();
    const trimmedWs = creds.wsUrl?.trim() ?? '';

    if (normalizedCode.length < 4) {
      setPairingError('Enter a valid pairing code from Phone 1');
      return;
    }
    if (trimmedToken.length < 8) {
      setPairingError('Enter the temporary security token from Phone 1');
      return;
    }
    if (trimmedWs && !isSafeWebSocketUrl(trimmedWs)) {
      setPairingError('Local Host Address must start with ws:// or wss://');
      return;
    }

    setPairingError(null);
    setLastFeedback(null);
    setPendingSelection(null);
    activeTokenRef.current = trimmedToken;
    setCodeInput(normalizedCode);
    setTokenInput(trimmedToken);
    setWsInput(trimmedWs);

    transportRef.current?.connect({
      pairingCode: normalizedCode,
      token: trimmedToken,
      wsUrl: trimmedWs || undefined,
    });
  }, []);

  const handleQrPayload = useCallback(
    (rawPayload: string) => {
      const parsed = parsePairingPayload(rawPayload);
      if (!parsed) {
        setScannerError('QR code is not a valid LUDO CLASSIC pairing code');
        return;
      }
      stopCameraScanner();
      connectWithCredentials(parsed);
    },
    [connectWithCredentials],
  );

  // Initialize real transport once
  useEffect(() => {
    const transport = new RemoteDiceControllerTransport({
      onStatusChange: (nextStatus, detail) => {
        setStatus(nextStatus);
        if (detail) setStatusDetail(detail);
        if (nextStatus === 'connected') {
          lastSyncSeqRef.current = 0;
          transport.requestFullSync(activeTokenRef.current);
        } else {
          lastSyncSeqRef.current = 0;
          setPendingSelection(null);
          setLiveSnapshot(null);
          setLiveAnimEvent(null);
          setGodModeColor(null);
          setShowGodModePanel(false);
          setGodModeConfirmColor(null);
          transport.setNativeVolumeIntercept(false);
        }
      },
      onAck: (ack: RemoteCommandAck) => {
        if (ack.accepted) {
          setPendingSelection({ color: ack.color, value: ack.value });
          setLastFeedback({
            kind: 'pending',
            message: 'Number selected. Tap the dice on the main game to roll.',
          });
        } else {
          setLastFeedback({
            kind: 'error',
            message: ack.reason ?? 'Selection rejected by main game',
          });
        }
      },
      onDiceRolled: (rolled: RemoteDiceRolledNotification) => {
        setPendingSelection(null);
        setLastFeedback({
          kind: 'rolled',
          message: `${PLAYER_THEMES[rolled.color].name} rolled ${rolled.value} on the main game`,
        });
      },
      onGameSync: (sync) => {
        setGameSync(sync);
        if (!sync.hasPendingDice) {
          setPendingSelection(null);
        }
        if (sync.godModeColor !== undefined) {
          setGodModeColor(sync.godModeColor ?? null);
        }
        if (
          sync.snapshot &&
          isValidLiveMatchSnapshot(sync.snapshot) &&
          shouldAcceptSyncUpdate(sync.snapshot.syncSeq, lastSyncSeqRef.current)
        ) {
          lastSyncSeqRef.current = sync.snapshot.syncSeq;
          setLiveSnapshot(sync.snapshot);
        } else if (!sync.inMatch) {
          setLiveSnapshot(null);
          setLiveAnimEvent(null);
        }
      },
      onLiveTokenAnim: (anim) => {
        if (shouldAcceptSyncUpdate(anim.syncSeq, lastSyncSeqRef.current)) {
          setLiveAnimEvent(anim);
        }
      },
      onNativeVolumeUp: () => {
        handleVolumeUpTrigger();
      },
      onNativeQrScanned: (rawPayload) => {
        handleQrPayload(rawPayload);
      },
    });

    transportRef.current = transport;

    if (initialCredentials) {
      connectWithCredentials(initialCredentials);
    }

    return () => {
      stopCameraScanner();
      transport.destroy();
      transportRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep Android Volume Up interception strictly active ONLY while connected and visible
  useEffect(() => {
    const transport = transportRef.current;
    if (!transport) return;

    function syncIntercept() {
      const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
      transport?.setNativeVolumeIntercept(status === 'connected' && visible);
    }

    syncIntercept();
    document.addEventListener('visibilitychange', syncIntercept);
    return () => {
      document.removeEventListener('visibilitychange', syncIntercept);
      transport.setNativeVolumeIntercept(false);
    };
  }, [status]);

  useEffect(() => {
    if (!isConnected) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.repeat) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (e.key === 'AudioVolumeUp' || e.key === 'VolumeUp') {
        e.preventDefault();
        handleVolumeUpTrigger();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isConnected, handleVolumeUpTrigger]);

  function stopCameraScanner() {
    if (scanRafRef.current !== null) {
      window.cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    setIsScanningQr(false);
  }

  async function handleStartQrScan() {
    setScannerError(null);

    if (transportRef.current?.requestNativeQrScan()) {
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScannerError('Camera QR scanning is unavailable in this browser — use manual pairing below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      setIsScanningQr(true);

      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play();

        const scanFrame = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !mediaStreamRef.current) return;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imageData = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height);
              if (decoded?.data) {
                handleQrPayload(decoded.data);
                return;
              }
            }
          }
          scanRafRef.current = window.requestAnimationFrame(scanFrame);
        };

        scanRafRef.current = window.requestAnimationFrame(scanFrame);
      });
    } catch {
      stopCameraScanner();
      setScannerError('Camera permission denied — enter the pairing code manually below.');
    }
  }

  function handleDisconnect() {
    transportRef.current?.disconnect();
    setCycleDice(null);
    cycleDiceRef.current = null;
    setPendingSelection(null);
    setGodModeColor(null);
    setShowGodModePanel(false);
    setGodModeConfirmColor(null);
    setGameSync(null);
    setLiveSnapshot(null);
    setLiveAnimEvent(null);
    setViewMode('remote');
    lastSyncSeqRef.current = 0;
    setLastFeedback({
      kind: 'info',
      message: 'Disconnected — normal volume controls restored',
    });
  }

  function handleOpenLiveMatch() {
    setViewMode('live-match');
    if (statusRef.current === 'connected' && transportRef.current) {
      transportRef.current.requestFullSync(activeTokenRef.current);
    }
  }

  const removedColorSet = new Set(gameSync?.removedColors ?? []);
  const isSelectedColorRemoved = removedColorSet.has(selectedColor);
  const selectedTheme = PLAYER_THEMES[selectedColor];
  const selectedStyle = COLOR_BUTTON_STYLES[selectedColor];
  const nextCycleValue = getNextVolumeUpDice(cycleDice);
  const displayedNumber = pendingSelection?.value ?? cycleDice;

  if (viewMode === 'live-match') {
    return (
      <LiveMatchView
        status={status}
        inMatch={Boolean(gameSync?.inMatch)}
        isPaused={Boolean(gameSync?.isPaused)}
        snapshot={liveSnapshot}
        liveAnimEvent={liveAnimEvent}
        godModeColor={godModeColor}
        selectedColor={selectedColor}
        pendingSelection={pendingSelection}
        lastFeedback={lastFeedback}
        onSelectColor={(color) => setSelectedColor(color)}
        onSelectPendingNumber={(num) => sendPendingNumber(num, 'fallback-pad')}
        onBackToRemote={() => setViewMode('remote')}
      />
    );
  }

  return (
    <section
      data-testid="remote-controller-screen"
      aria-label="LUDO CLASSIC Remote Dice Controller"
      className="relative z-10 flex max-h-[96dvh] w-full max-w-[440px] flex-col gap-3 px-3"
    >
      {/* Logo & Header */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="controller-exit-btn"
          aria-label="Return to Main Game"
          onClick={() => {
            handleDisconnect();
            onExitControllerMode();
          }}
          className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <FourColorDiamond />
            <h1 className="font-display text-lg font-black tracking-[0.14em] text-[#FDE68A]">
              LUDO CLASSIC
            </h1>
            <FourColorDiamond />
          </div>
          <span className="text-[10px] font-bold tracking-[0.16em] text-slate-300 uppercase">
            Remote Dice Controller
          </span>
        </div>

        <span className="w-[40px]" aria-hidden="true" />
      </header>

      {/* Main Scrollable Controller Body */}
      <div className="flex flex-col gap-3 overflow-y-auto rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)]">
        {/* Connection Status Bar */}
        <div
          data-testid="controller-status-banner"
          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09152E] px-3.5 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Radio
              className={`h-4 w-4 shrink-0 ${
                status === 'connected'
                  ? 'text-[#4ADE80]'
                  : status === 'pairing-failed'
                    ? 'text-[#FCA5A5]'
                    : 'text-[#FDE68A]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div
                data-testid="controller-connection-status"
                className={`text-sm font-extrabold ${
                  status === 'connected'
                    ? 'text-[#4ADE80]'
                    : status === 'pairing-failed'
                      ? 'text-[#FCA5A5]'
                      : status === 'reconnecting'
                        ? 'text-[#FBBF24]'
                        : 'text-[#FDE68A]'
                }`}
              >
                {getConnectionStatusLabel(status)}
              </div>
              <p className="truncate text-[11px] text-slate-400">{statusDetail}</p>
            </div>
          </div>

          {isConnected && (
            <button
              type="button"
              data-testid="controller-disconnect-btn"
              onClick={handleDisconnect}
              className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/20 px-2.5 text-xs font-bold text-[#FCA5A5] hover:bg-[#E52421]/30"
            >
              <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disconnect</span>
            </button>
          )}
        </div>

        {/* LIVE MATCH View Launch Button */}
        <button
          type="button"
          data-testid="controller-live-match-btn"
          disabled={!isConnected}
          onClick={handleOpenLiveMatch}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-extrabold tracking-wide transition-all ${
            isConnected
              ? 'cursor-pointer border-[#4ADE80]/55 bg-gradient-to-r from-[#15803D]/35 to-[#1EA849]/25 text-[#DCFCE7] shadow-[0_8px_20px_rgba(30,168,73,0.2)] hover:border-[#4ADE80]/85 hover:brightness-110 active:scale-[0.98]'
              : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
          }`}
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>LIVE MATCH</span>
          {isConnected && gameSync?.inMatch && (
            <span className="ml-1 rounded-md bg-[#1EA849]/35 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-[#86EFAC] uppercase">
              SYNCED
            </span>
          )}
        </button>

        {/* Pairing Section when not connected */}
        {!isConnected && (
          <div
            data-testid="controller-pairing-form"
            className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#0A1734] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#FDE68A]">Pair with Phone 1</span>
              <button
                type="button"
                data-testid="controller-scan-qr-btn"
                onClick={() => void handleStartQrScan()}
                className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#FDE68A]/45 bg-[#132954] px-2.5 text-xs font-bold text-[#FDE68A] hover:bg-[#19356B]"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Scan QR Code</span>
              </button>
            </div>

            {isScanningQr && (
              <div className="relative overflow-hidden rounded-xl border border-[#FDE68A]/40 bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="aspect-square w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                <button
                  type="button"
                  onClick={stopCameraScanner}
                  aria-label="Close QR scanner"
                  className="absolute top-2 right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/75 text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {scannerError && (
              <p className="text-[11px] font-medium text-[#FCA5A5]">{scannerError}</p>
            )}

            <div className="grid grid-cols-1 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-300">Pairing Code</span>
                <input
                  type="text"
                  data-testid="controller-code-input"
                  value={codeInput}
                  onChange={(e) => setCodeInput(normalizePairingCode(e.target.value))}
                  placeholder="e.g. K7M4XP"
                  maxLength={8}
                  className="min-h-[42px] rounded-lg border border-white/15 bg-[#071127] px-3 font-mono text-sm font-bold tracking-[0.2em] text-white uppercase focus:border-[#FDE68A] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  Temporary Session Token
                </span>
                <input
                  type="text"
                  data-testid="controller-token-input"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value.trim())}
                  placeholder="Paste token from Phone 1"
                  className="min-h-[40px] rounded-lg border border-white/15 bg-[#071127] px-3 font-mono text-xs text-slate-200 focus:border-[#FDE68A] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  Local Host Address (Optional — Android Hotspot e.g. ws://192.168.43.1:8765)
                </span>
                <input
                  type="text"
                  data-testid="controller-ws-input"
                  value={wsInput}
                  onChange={(e) => setWsInput(e.target.value.trim())}
                  placeholder="Leave blank to use current Wi-Fi server"
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#071127] px-3 font-mono text-xs text-slate-300 focus:border-[#FDE68A] focus:outline-none"
                />
              </label>
            </div>

            {pairingError && (
              <p
                data-testid="controller-pairing-error"
                className="text-xs font-semibold text-[#FCA5A5]"
              >
                {pairingError}
              </p>
            )}

            <button
              type="button"
              data-testid="controller-connect-btn"
              onClick={() =>
                connectWithCredentials({
                  pairingCode: codeInput,
                  token: tokenInput,
                  wsUrl: wsInput || undefined,
                })
              }
              className="mt-0.5 flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 py-2.5 text-sm font-extrabold text-[#08132B] transition-transform hover:brightness-105 active:scale-[0.98]"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Connect to Phone 1</span>
            </button>
          </div>
        )}

        {/* Selected Player Colour */}
        <div className="rounded-xl border border-white/10 bg-[#0A1734] p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Selected Player Colour
              </div>
              <div
                data-testid="controller-selected-color"
                className={`text-base font-extrabold ${selectedStyle.text}`}
              >
                {selectedTheme.name}
              </div>
            </div>
            {gameSync && gameSync.inMatch && (
              <div
                data-testid="controller-active-turn-hint"
                className="rounded-lg border border-white/12 bg-[#071127] px-2.5 py-1 text-right text-[11px]"
              >
                <span className="text-slate-400">Active turn: </span>
                <span className="font-bold text-[#FDE68A]">
                  {PLAYER_THEMES[gameSync.activeColor].name}
                </span>
              </div>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Select player colour to control"
            className="grid grid-cols-4 gap-2"
          >
            {CLOCKWISE_COLORS.map((color) => {
              const selected = selectedColor === color;
              const isRemoved = removedColorSet.has(color);
              const style = COLOR_BUTTON_STYLES[color];
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isRemoved}
                  data-testid={`controller-color-${color}`}
                  data-removed={isRemoved ? 'true' : 'false'}
                  onClick={() => setSelectedColor(color)}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl px-1 py-2 text-xs font-extrabold transition-transform ${
                    isRemoved
                      ? 'cursor-not-allowed border border-white/10 bg-slate-800/70 text-slate-500 line-through opacity-55'
                      : `cursor-pointer ${style.bg} active:scale-95 ${
                          color === 'yellow' ? 'text-[#08132B]' : 'text-white'
                        } ${selected ? style.selectedRing : 'opacity-70 hover:opacity-95'}`
                  }`}
                >
                  <span>{PLAYER_THEMES[color].name}</span>
                  {isRemoved && (
                    <span className="text-[9px] font-bold tracking-wider text-slate-400 no-underline uppercase">
                      Removed
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Pending Dice Number & Waiting-for-Tap Status */}
        <div className="flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-[#09152E] p-4 text-center">
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Selected Pending Number
            </span>
            <span
              data-testid="controller-pending-status"
              className={`flex items-center gap-1 text-[11px] font-bold ${
                pendingSelection
                  ? 'text-[#FDE68A]'
                  : isConnected
                    ? 'text-slate-400'
                    : 'text-slate-500'
              }`}
            >
              {pendingSelection ? (
                <>
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Waiting for main dice tap</span>
                </>
              ) : (
                <span>No pending number</span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-5">
            <ControllerDiceFace value={displayedNumber} />
            <div className="text-left">
              <div
                data-testid="controller-current-dice-number"
                className="font-display text-5xl font-black tabular-nums text-[#FDE68A]"
              >
                {displayedNumber ?? '—'}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-300">
                Next Volume Up: <span className="font-extrabold text-white">{nextCycleValue}</span>
              </div>
            </div>
          </div>

          {/* Primary On-Screen Volume Up Cycle Control (preselects 1->2->3->4->5->6->1 without rolling) */}
          <button
            type="button"
            data-testid="controller-volume-up-btn"
            disabled={!isConnected || isSelectedColorRemoved}
            onClick={handleVolumeUpTrigger}
            className={`flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold transition-transform ${
              isConnected && !isSelectedColorRemoved
                ? 'cursor-pointer bg-gradient-to-b from-[#F2C35B] to-[#C88E26] text-[#08132B] shadow-[0_10px_24px_rgba(200,142,38,0.3)] hover:brightness-105 active:scale-[0.98]'
                : 'cursor-not-allowed border border-white/10 bg-white/6 text-slate-500'
            }`}
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            <span>
              {isSelectedColorRemoved
                ? `${selectedTheme.name} Removed — Commands Disabled`
                : `Volume Up Press — Preselect (${nextCycleValue})`}
            </span>
          </button>

          {/* Fallback On-Screen 1–6 Direct Number Controls */}
          <div className="w-full">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              On-Screen Number Controls (Preselect 1–6)
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  data-testid={`controller-fallback-${num}`}
                  disabled={!isConnected || isSelectedColorRemoved}
                  onClick={() => sendPendingNumber(num, 'fallback-pad')}
                  className={`flex min-h-[44px] items-center justify-center rounded-lg border text-base font-black tabular-nums transition-all ${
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

          {/* Live Pending / Roll / Rejection Status Feedback */}
          {lastFeedback && (
            <div
              data-testid="controller-feedback"
              role="status"
              aria-live="polite"
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                lastFeedback.kind === 'pending'
                  ? 'border-[#FDE68A]/45 bg-[#D9A74A]/15 text-[#FDE68A]'
                  : lastFeedback.kind === 'rolled'
                    ? 'border-[#4ADE80]/40 bg-[#1EA849]/15 text-[#86EFAC]'
                    : lastFeedback.kind === 'error'
                      ? 'border-[#FF7A76]/45 bg-[#E52421]/15 text-[#FCA5A5]'
                      : 'border-white/15 bg-white/6 text-slate-200'
              }`}
            >
              {lastFeedback.kind === 'pending' ? (
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : lastFeedback.kind === 'rolled' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : lastFeedback.kind === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{lastFeedback.message}</span>
            </div>
          )}
        </div>

        {/* GOD MODE Control Card */}
        <div
          data-testid="controller-god-mode-section"
          className="flex flex-col gap-2.5 rounded-xl border border-[#FDE68A]/35 bg-[#0A1734] p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
              <div>
                <div className="text-xs font-extrabold tracking-wider text-[#FDE68A] uppercase">
                  GOD MODE
                </div>
                <div
                  data-testid="controller-god-mode-status"
                  className="text-[11px] font-semibold text-slate-300"
                >
                  {godModeColor ? (
                    <>
                      Selected:{' '}
                      <span className={`font-extrabold ${COLOR_BUTTON_STYLES[godModeColor].text}`}>
                        {PLAYER_THEMES[godModeColor].name.toUpperCase()}
                      </span>
                    </>
                  ) : (
                    'Inactive — normal fair dice'
                  )}
                </div>
              </div>
            </div>

            {godModeColor && (
              <button
                type="button"
                data-testid="controller-god-mode-disable-btn"
                disabled={!isConnected}
                onClick={() => handleSetGodMode(null)}
                className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#FF7A76]/55 bg-[#E52421]/20 px-2.5 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#E52421]/35 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Disable</span>
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="controller-god-mode-btn"
            disabled={!isConnected}
            onClick={() => {
              setGodModeDraftColor(godModeColor ?? selectedColor);
              setGodModeConfirmColor(null);
              setShowGodModePanel(true);
            }}
            className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-extrabold tracking-wide transition-all ${
              isConnected
                ? godModeColor
                  ? 'cursor-pointer border-[#FDE68A] bg-[#D9A74A]/22 text-[#FDE68A] hover:bg-[#D9A74A]/32'
                  : 'cursor-pointer border-[#FDE68A]/50 bg-[#132954] text-[#FDE68A] hover:bg-[#19356B] active:scale-[0.98]'
                : 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
            }`}
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            <span>
              {godModeColor
                ? `GOD MODE (${PLAYER_THEMES[godModeColor].name.toUpperCase()}) — Change Colour`
                : 'GOD MODE'}
            </span>
          </button>
        </div>

        {/* Physical Volume Up Instructions & Native Interception Notice */}
        <div
          data-testid="controller-volume-instructions"
          className="rounded-xl border border-white/10 bg-[#0A1734] px-3.5 py-3 text-xs leading-relaxed text-slate-300"
        >
          <div className="mb-1 flex items-center gap-1.5 font-bold text-[#FDE68A]">
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preselected Dice Mode · Physical Volume Up</span>
          </div>
          <p>
            Every press cycles{' '}
            <span className="font-mono font-bold text-white">1 → 2 → 3 → 4 → 5 → 6 → 1</span> and
            preselects that number for the active player. The dice rolls{' '}
            <strong className="text-white">only</strong> when tapped on Phone 1.
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {isNativeAndroid
              ? isConnected
                ? 'Native Android Volume Up interception is ACTIVE. Normal volume controls are automatically restored when you disconnect or leave this screen.'
                : 'Normal Android volume controls are currently active. Volume Up is intercepted only while connected to Phone 1.'
              : 'Mobile browsers reserve hardware volume buttons for system audio. Install the included Android Remote Controller APK for native physical Volume Up interception, or use the on-screen controls above.'}
          </p>
        </div>
      </div>

      {/* GOD MODE Colour Selector & Activation Confirmation Modal */}
      {showGodModePanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="god-mode-modal-heading"
          data-testid="god-mode-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B1A]/85 px-4"
        >
          <div className="w-full max-w-[380px] rounded-2xl border border-[#FDE68A]/45 bg-[#0F2044] p-5 text-center shadow-[0_28px_72px_rgba(2,6,23,0.9)]">
            {godModeConfirmColor ? (
              <div data-testid="god-mode-confirm-popup">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#FDE68A]/50 bg-[#D9A74A]/20 text-[#FDE68A]">
                  <Crown className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2
                  id="god-mode-modal-heading"
                  className="font-display text-xl font-extrabold tracking-[0.12em] text-[#FDE68A]"
                >
                  ACTIVATE GOD MODE?
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  Confirm activating <strong className="text-[#FDE68A]">GOD MODE</strong> for{' '}
                  <strong className={COLOR_BUTTON_STYLES[godModeConfirmColor].text}>
                    {PLAYER_THEMES[godModeConfirmColor].name.toUpperCase()}
                  </strong>
                  . This player will receive a strong match advantage and guaranteed victory while
                  preserving normal Ludo dice animations and token gameplay.
                </p>

                <div className="mt-5 flex gap-2.5">
                  <button
                    type="button"
                    data-testid="god-mode-cancel-confirm-btn"
                    onClick={() => setGodModeConfirmColor(null)}
                    className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/8 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-white/15"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="god-mode-confirm-btn"
                    onClick={() => handleSetGodMode(godModeConfirmColor)}
                    className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-3 py-2 text-sm font-extrabold text-[#08132B] hover:brightness-105"
                  >
                    <Crown className="h-4 w-4" aria-hidden="true" />
                    <span>Activate</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <span className="w-8" aria-hidden="true" />
                  <div className="flex items-center gap-1.5">
                    <Crown className="h-5 w-5 text-[#FDE68A]" aria-hidden="true" />
                    <h2
                      id="god-mode-modal-heading"
                      className="font-display text-xl font-extrabold tracking-[0.12em] text-[#FDE68A]"
                    >
                      GOD MODE
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close GOD MODE panel"
                    data-testid="god-mode-close-btn"
                    onClick={() => setShowGodModePanel(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#09152E] text-slate-300 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-300">
                  Select exactly one player colour for guaranteed victory in the current match
                </p>

                <div
                  role="radiogroup"
                  aria-label="Select GOD MODE player colour"
                  className="mt-4 grid grid-cols-2 gap-2.5"
                >
                  {CLOCKWISE_COLORS.map((color) => {
                    const isPicked = godModeDraftColor === color;
                    const isRemoved = removedColorSet.has(color);
                    const style = COLOR_BUTTON_STYLES[color];
                    return (
                      <button
                        key={color}
                        type="button"
                        role="radio"
                        aria-checked={isPicked}
                        disabled={isRemoved}
                        data-testid={`god-mode-color-${color}`}
                        onClick={() => setGodModeDraftColor(color)}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl px-3 py-2.5 text-sm font-black tracking-wider uppercase transition-transform ${
                          isRemoved
                            ? 'cursor-not-allowed border border-white/10 bg-slate-800/70 text-slate-500 opacity-50'
                            : `cursor-pointer ${style.bg} active:scale-95 ${
                                color === 'yellow' ? 'text-[#08132B]' : 'text-white'
                              } ${isPicked ? style.selectedRing : 'opacity-75 hover:opacity-100'}`
                        }`}
                      >
                        <span>{PLAYER_THEMES[color].name.toUpperCase()}</span>
                        {isRemoved && (
                          <span className="text-[10px] font-bold text-slate-400">Removed</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="god-mode-proceed-btn"
                    disabled={removedColorSet.has(godModeDraftColor)}
                    onClick={() => setGodModeConfirmColor(godModeDraftColor)}
                    className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 py-2.5 text-sm font-extrabold text-[#08132B] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Crown className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Activate for {PLAYER_THEMES[godModeDraftColor].name.toUpperCase()}
                    </span>
                  </button>

                  {godModeColor && (
                    <button
                      type="button"
                      data-testid="god-mode-modal-disable-btn"
                      onClick={() => handleSetGodMode(null)}
                      className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#FF7A76]/55 bg-[#E52421]/20 px-4 py-2 text-xs font-bold text-[#FCA5A5] hover:bg-[#E52421]/30"
                    >
                      <ShieldOff className="h-4 w-4" aria-hidden="true" />
                      <span>Disable GOD MODE</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

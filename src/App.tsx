import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_THEMES, type PlayerColor } from './board/boardConfig';
import { AboutScreen } from './components/AboutScreen';
import {
  BoardEffectsLayer,
  type BoardEffectBurst,
  type DestinationHighlight,
} from './components/BoardEffectsLayer';
import { FourColorDiamond } from './components/BoardIcons';
import { ComingSoonModal } from './components/ComingSoonModal';
import { HomeScreen } from './components/HomeScreen';
import { HowToPlayScreen } from './components/HowToPlayScreen';
import { LudoBoard } from './components/LudoBoard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { PlayerDicePod } from './components/PlayerDicePod';
import { PlayerSetupScreen } from './components/PlayerSetupScreen';
import { PlayMenuScreen } from './components/PlayMenuScreen';
import { RemoteControllerScreen } from './components/RemoteControllerScreen';
import { RemoteDiceSettingsScreen } from './components/RemoteDiceSettingsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { TokenLayer } from './components/TokenLayer';
import { WinnerModal } from './components/WinnerModal';
import { rollMatchDie } from './game/godModeEngine';
import {
  FINISH_PROGRESS,
  applyDiceRoll,
  applyTokenMove,
  canRemovePlayer,
  createInitialGameState,
  formatRankOrdinal,
  getAutoMoveTokenId,
  getBaseSpotBoardPoint,
  getCurrentPlayer,
  getDefaultPlayerName,
  getDefaultPlayers,
  getFinishedTokenBoardPoint,
  getLegalDestinationInfo,
  getLegalTokenIds,
  getPlayerFinishRank,
  removePlayerFromGame,
  type BoardPoint,
  type GameState,
  type PlayerConfig,
} from './game/ludoEngine';
import {
  getAnimationTimings,
  loadSettings,
  resetSettings,
  saveSettings,
  type GameSettings,
} from './game/settings';
import { soundEngine } from './game/soundEffects';
import {
  clearSavedGameState,
  loadSavedGameState,
  saveGameState,
} from './game/storage';
import { RemoteDiceHostTransport } from './remote/remoteBridge';
import {
  buildLiveMatchSnapshot,
  clearStalePendingDice,
  consumePendingDiceForRoll,
  generatePairingCode,
  generateSessionToken,
  parsePairingPayload,
  storePendingDiceSelection,
  validateGodModeSetMessage,
  type GodModeSetMessage,
  type PairingCredentials,
  type PendingDiceSelection,
  type PendingDiceSelectionMessage,
  type RemoteConnectionStatus,
} from './remote/remoteProtocol';

type AppScreen =
  | 'home'
  | 'play-menu'
  | 'player-setup'
  | 'settings'
  | 'remote-dice-settings'
  | 'remote-controller'
  | 'how-to-play'
  | 'about'
  | 'playing';

interface SingleDiceVisual {
  value: number;
  lastResult: number | null;
  rollCount: number;
  isRolling: boolean;
}

type DiceVisualMap = Record<PlayerColor, SingleDiceVisual>;

function createInitialDiceMap(
  lastRollByColor?: Record<PlayerColor, number | null>,
): DiceVisualMap {
  return {
    red: {
      value: lastRollByColor?.red ?? 1,
      lastResult: lastRollByColor?.red ?? null,
      rollCount: 0,
      isRolling: false,
    },
    green: {
      value: lastRollByColor?.green ?? 1,
      lastResult: lastRollByColor?.green ?? null,
      rollCount: 0,
      isRolling: false,
    },
    yellow: {
      value: lastRollByColor?.yellow ?? 1,
      lastResult: lastRollByColor?.yellow ?? null,
      rollCount: 0,
      isRolling: false,
    },
    blue: {
      value: lastRollByColor?.blue ?? 1,
      lastResult: lastRollByColor?.blue ?? null,
      rollCount: 0,
      isRolling: false,
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function getInitialControllerLaunch(): {
  isController: boolean;
  credentials: PairingCredentials | null;
} {
  if (typeof window === 'undefined') {
    return { isController: false, credentials: null };
  }
  const params = new URLSearchParams(window.location.search);
  const isController = params.get('mode') === 'controller';
  if (!isController) {
    return { isController: false, credentials: null };
  }
  return {
    isController: true,
    credentials: parsePairingPayload(window.location.href),
  };
}

function createFreshCredentials(): PairingCredentials {
  return {
    pairingCode: generatePairingCode(),
    token: generateSessionToken(),
  };
}

export default function App() {
  const initialController = useMemo(() => getInitialControllerLaunch(), []);
  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadSavedGameState());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [screen, setScreen] = useState<AppScreen>(() =>
    initialController.isController
      ? 'remote-controller'
      : shouldAutostart()
        ? 'playing'
        : 'home',
  );
  const [setupReturnTarget, setSetupReturnTarget] = useState<'home' | 'play-menu'>('home');
  const [showOnlineNotice, setShowOnlineNotice] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Stage 5: Phone 1 Remote Dice Host state (ephemeral session credentials kept in memory)
  const [remoteCredentials, setRemoteCredentials] = useState<PairingCredentials>(() =>
    createFreshCredentials(),
  );
  const [remoteStatus, setRemoteStatus] = useState<RemoteConnectionStatus>('disconnected');
  const [remoteStatusDetail, setRemoteStatusDetail] = useState<string>(
    'Enable Remote Dice to pair Phone 2',
  );
  const [lanAddresses, setLanAddresses] = useState<string[]>([]);

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(getDefaultPlayers(4)),
  );

  // Independent visual state for each of the four player dice (Red, Green, Yellow, Blue)
  const [diceByColor, setDiceByColor] = useState<DiceVisualMap>(() =>
    createInitialDiceMap(),
  );
  const [isAnimatingMove, setIsAnimatingMove] = useState<boolean>(false);

  const [animatedOverrides, setAnimatedOverrides] = useState<Record<string, BoardPoint>>({});
  const [hoppingTokenId, setHoppingTokenId] = useState<string | null>(null);
  const [leavingBaseTokenId, setLeavingBaseTokenId] = useState<string | null>(null);
  const [capturedTokenIds, setCapturedTokenIds] = useState<ReadonlySet<string>>(new Set());
  const [shakingTokenId, setShakingTokenId] = useState<string | null>(null);
  const [shakingPodColor, setShakingPodColor] = useState<PlayerColor | null>(null);
  const [hoveredTokenId, setHoveredTokenId] = useState<string | null>(null);
  const [transientMessage, setTransientMessage] = useState<string | null>(null);
  const [effects, setEffects] = useState<BoardEffectBurst[]>([]);

  // Concurrency guards & async cancellation token so rapid tapping never corrupts state
  const busyRef = useRef<boolean>(false);
  const pausedRef = useRef<boolean>(false);
  const sessionIdRef = useRef<number>(1);
  const effectIdRef = useRef<number>(1);
  const screenRef = useRef<AppScreen>(screen);
  const gameStateRef = useRef<GameState>(gameState);
  const settingsRef = useRef<GameSettings>(settings);
  const remoteStatusRef = useRef<RemoteConnectionStatus>(remoteStatus);
  const remoteCredentialsRef = useRef<PairingCredentials>(remoteCredentials);
  const hostTransportRef = useRef<RemoteDiceHostTransport | null>(null);
  const processedRemoteCommandsRef = useRef<Set<string>>(new Set());
  // Shared pending dice state for Preselected Mode — kept off-board so Phone 1 never reveals it early
  const [pendingDice, setPendingDice] = useState<PendingDiceSelection | null>(null);
  const pendingDiceRef = useRef<PendingDiceSelection | null>(null);
  // GOD MODE state — only operates when explicitly activated for the match
  const [godModeColor, setGodModeColor] = useState<PlayerColor | null>(null);
  const godModeColorRef = useRef<PlayerColor | null>(null);
  // Preserves starting lineup for Play Again if players are removed mid-match
  const matchInitialPlayersRef = useRef<PlayerConfig[]>(getDefaultPlayers(4));
  // Monotonic sequence counter for authoritative live-match snapshots & animation frames
  const syncSeqRef = useRef<number>(0);
  const rollingColorRef = useRef<PlayerColor | null>(null);
  const transientMessageRef = useRef<string | null>(null);

  screenRef.current = screen;
  gameStateRef.current = gameState;
  settingsRef.current = settings;
  pausedRef.current = isPaused;
  remoteStatusRef.current = remoteStatus;
  remoteCredentialsRef.current = remoteCredentials;
  pendingDiceRef.current = pendingDice;
  godModeColorRef.current = godModeColor;
  transientMessageRef.current = transientMessage;

  const setPendingDiceSync = useCallback((next: PendingDiceSelection | null) => {
    pendingDiceRef.current = next;
    setPendingDice(next);
  }, []);

  const setGodModeColorSync = useCallback((next: PlayerColor | null) => {
    godModeColorRef.current = next;
    setGodModeColor(next);
  }, []);

  const rollingColor: PlayerColor | null = diceByColor.red.isRolling
    ? 'red'
    : diceByColor.green.isRolling
      ? 'green'
      : diceByColor.yellow.isRolling
        ? 'yellow'
        : diceByColor.blue.isRolling
          ? 'blue'
          : null;
  rollingColorRef.current = rollingColor;

  const isAnyDiceRolling = rollingColor !== null;

  // Sync audio, background music, and vibration preferences with soundEngine
  useEffect(() => {
    soundEngine.setSoundEnabled(settings.soundEnabled);
    soundEngine.setVibrationEnabled(settings.vibrationEnabled);
    soundEngine.setMusicEnabled(settings.musicEnabled && !isPaused);
  }, [settings, isPaused]);

  // Mirror high-level game state on document.body for reliable testability
  useEffect(() => {
    if (screen !== 'playing') {
      document.body.dataset.state = 'title';
    } else if (gameState.phase === 'won') {
      document.body.dataset.state = 'gameover';
    } else if (isPaused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, gameState.phase, isPaused]);

  // Persist settled active game state to localStorage & clear GOD MODE once a match ends
  useEffect(() => {
    if (screen !== 'playing') return;
    if (isAnyDiceRolling || isAnimatingMove) return;
    if (gameState.phase === 'won') {
      clearSavedGameState();
      setSavedGame(null);
      if (godModeColorRef.current !== null) {
        setGodModeColorSync(null);
      }
    } else {
      saveGameState(gameState);
      setSavedGame(gameState);
    }
  }, [screen, gameState, isAnyDiceRolling, isAnimatingMove, setGodModeColorSync]);

  const navigateTo = useCallback((target: AppScreen) => {
    soundEngine.unlockAudioFromGesture();
    soundEngine.playUiTap();
    setScreen(target);
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    soundEngine.unlockAudioFromGesture();
    setSettings(next);
    saveSettings(next);
    if (next.soundEnabled) {
      soundEngine.setSoundEnabled(true);
      soundEngine.playUiTap();
    }
  }, []);

  const handleResetSettings = useCallback(() => {
    soundEngine.unlockAudioFromGesture();
    const defaults = resetSettings();
    setSettings(defaults);
    soundEngine.setSoundEnabled(defaults.soundEnabled);
    soundEngine.playUiTap();
  }, []);

  const spawnEffect = useCallback(
    (effect: Omit<BoardEffectBurst, 'id'>, durationMs = 1100) => {
      const id = effectIdRef.current++;
      setEffects((prev) => [...prev, { ...effect, id }]);
      window.setTimeout(() => {
        setEffects((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    },
    [],
  );

  const resetVisualState = useCallback(
    (lastRollByColor?: Record<PlayerColor, number | null>) => {
      sessionIdRef.current += 1;
      busyRef.current = false;
      setIsPaused(false);
      setPendingDiceSync(null);
      setDiceByColor(createInitialDiceMap(lastRollByColor));
      setIsAnimatingMove(false);
      setAnimatedOverrides({});
      setHoppingTokenId(null);
      setLeavingBaseTokenId(null);
      setCapturedTokenIds(new Set());
      setShakingTokenId(null);
      setShakingPodColor(null);
      setHoveredTokenId(null);
      setTransientMessage(null);
      setEffects([]);
    },
    [setPendingDiceSync],
  );

  const handleStartGame = useCallback(
    (selectedPlayers: PlayerConfig[]) => {
      soundEngine.unlockAudioFromGesture();
      soundEngine.playUiTap();
      const fresh = createInitialGameState(selectedPlayers);
      matchInitialPlayersRef.current = fresh.players;
      resetVisualState(fresh.lastRollByColor);
      setGameState(fresh);
      saveGameState(fresh);
      setSavedGame(fresh);
      setScreen('playing');
    },
    [resetVisualState],
  );

  const handleResumeSavedGame = useCallback(() => {
    soundEngine.unlockAudioFromGesture();
    soundEngine.playUiTap();
    const loaded = loadSavedGameState();
    if (!loaded) return;
    matchInitialPlayersRef.current =
      loaded.initialPlayers.length >= 2 ? loaded.initialPlayers : loaded.players;
    resetVisualState(loaded.lastRollByColor);
    setGameState(loaded);
    setScreen('playing');
  }, [resetVisualState]);

  const handleRestartGame = useCallback(() => {
    soundEngine.unlockAudioFromGesture();
    soundEngine.playUiTap();
    const initialLineup = gameStateRef.current.initialPlayers;
    const lineup =
      initialLineup.length >= 2
        ? initialLineup
        : matchInitialPlayersRef.current.length >= 2
          ? matchInitialPlayersRef.current
          : gameStateRef.current.players;
    const fresh = createInitialGameState(lineup);
    matchInitialPlayersRef.current = fresh.initialPlayers;
    // GOD MODE is always disabled by default for a fresh match and requires fresh activation
    setGodModeColorSync(null);
    resetVisualState(fresh.lastRollByColor);
    gameStateRef.current = fresh;
    setGameState(fresh);
    saveGameState(fresh);
    setSavedGame(fresh);
    soundEngine.resumeMusicIfEnabled();
  }, [resetVisualState, setGodModeColorSync]);

  const handleReturnToMainMenu = useCallback(() => {
    soundEngine.playUiTap();
    // Save active in-progress state cleanly before leaving so player can resume later
    if (gameStateRef.current.phase !== 'won') {
      saveGameState(gameStateRef.current);
    } else {
      setGodModeColorSync(null);
    }
    resetVisualState();
    setSavedGame(loadSavedGameState());
    setScreen('home');
  }, [resetVisualState, setGodModeColorSync]);

  const handleDisableGodMode = useCallback(() => {
    soundEngine.playUiTap();
    setGodModeColorSync(null);
  }, [setGodModeColorSync]);

  const handleRemovePlayer = useCallback(
    (colorToRemove: PlayerColor) => {
      const outcome = removePlayerFromGame(gameStateRef.current, colorToRemove);
      if (!outcome) return;

      soundEngine.playUiTap();

      // Safely abort any paused in-flight dice roll or token hop animation so removal never leaves stale state
      sessionIdRef.current += 1;
      busyRef.current = false;
      pausedRef.current = false;
      setIsPaused(false);
      setIsAnimatingMove(false);
      setAnimatedOverrides({});
      setHoppingTokenId(null);
      setLeavingBaseTokenId(null);
      setCapturedTokenIds(new Set());
      setShakingTokenId(null);
      setShakingPodColor(null);
      setHoveredTokenId(null);
      setTransientMessage(null);
      setEffects([]);

      // Stop any active rolling flags cleanly and clear removed player's dice state
      setDiceByColor((prev) => ({
        red: { ...prev.red, isRolling: false, ...(colorToRemove === 'red' ? { lastResult: null } : {}) },
        green: { ...prev.green, isRolling: false, ...(colorToRemove === 'green' ? { lastResult: null } : {}) },
        yellow: { ...prev.yellow, isRolling: false, ...(colorToRemove === 'yellow' ? { lastResult: null } : {}) },
        blue: { ...prev.blue, isRolling: false, ...(colorToRemove === 'blue' ? { lastResult: null } : {}) },
      }));

      // Clear any pending remote selection for the removed player or if turn changed
      if (
        pendingDiceRef.current &&
        (pendingDiceRef.current.color === colorToRemove ||
          outcome.wasActivePlayer ||
          outcome.wonByLastStanding)
      ) {
        setPendingDiceSync(null);
      }

      // If removed player held GOD MODE or match ended by last standing, deactivate GOD MODE cleanly
      if (godModeColorRef.current === colorToRemove || outcome.wonByLastStanding) {
        setGodModeColorSync(null);
      }

      setGameState(outcome.state);
      soundEngine.resumeMusicIfEnabled();

      if (outcome.wonByLastStanding) {
        soundEngine.playVictory();
        clearSavedGameState();
        setSavedGame(null);
      } else {
        saveGameState(outcome.state);
        setSavedGame(outcome.state);
      }
    },
    [setPendingDiceSync, setGodModeColorSync],
  );

  const handlePauseGame = useCallback(() => {
    if (gameStateRef.current.phase === 'won') return;
    soundEngine.playUiTap();
    pausedRef.current = true;
    setIsPaused(true);
    soundEngine.pauseMusic();
  }, []);

  const handleResumeFromPause = useCallback(() => {
    soundEngine.playUiTap();
    pausedRef.current = false;
    setIsPaused(false);
    soundEngine.resumeMusicIfEnabled();
  }, []);

  const sleepWhileActive = useCallback(async (ms: number, session: number): Promise<boolean> => {
    let remaining = ms;
    const tick = 40;
    while (remaining > 0) {
      if (sessionIdRef.current !== session) return false;
      if (pausedRef.current) {
        await sleep(tick);
        continue;
      }
      const step = Math.min(tick, remaining);
      await sleep(step);
      remaining -= step;
    }
    while (pausedRef.current) {
      if (sessionIdRef.current !== session) return false;
      await sleep(tick);
    }
    return sessionIdRef.current === session;
  }, []);

  const handleQuickSoundToggle = useCallback(() => {
    const next = { ...settingsRef.current, soundEnabled: !settingsRef.current.soundEnabled };
    handleUpdateSettings(next);
  }, [handleUpdateSettings]);

  const currentPlayer = getCurrentPlayer(gameState);

  const playerByColor = useMemo(() => {
    const map: Record<PlayerColor, PlayerConfig | null> = {
      red: null,
      green: null,
      yellow: null,
      blue: null,
    };
    for (const p of gameState.players) {
      map[p.color] = p;
    }
    return map;
  }, [gameState.players]);

  const homeCountByColor = useMemo(() => {
    const counts: Record<PlayerColor, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
    for (const t of gameState.tokens) {
      if (t.progress === FINISH_PROGRESS) {
        counts[t.color] += 1;
      }
    }
    return counts;
  }, [gameState.tokens]);

  const legalTokenIds = useMemo(() => {
    if (
      screen !== 'playing' ||
      isPaused ||
      isAnyDiceRolling ||
      isAnimatingMove ||
      gameState.phase !== 'awaiting-move' ||
      gameState.diceValue === null
    ) {
      return new Set<string>();
    }
    return new Set(
      getLegalTokenIds(gameState, currentPlayer.color, gameState.diceValue),
    );
  }, [screen, isPaused, isAnyDiceRolling, isAnimatingMove, gameState, currentPlayer.color]);

  const destinationHighlights = useMemo<DestinationHighlight[]>(() => {
    if (legalTokenIds.size === 0 || gameState.diceValue === null) return [];
    const results: DestinationHighlight[] = [];
    legalTokenIds.forEach((tokenId) => {
      const info = getLegalDestinationInfo(gameState, tokenId, gameState.diceValue!);
      if (info) {
        results.push({
          tokenId,
          color: currentPlayer.color,
          coord: info.coord,
          willCapture: info.willCapture,
        });
      }
    });
    return results;
  }, [legalTokenIds, gameState, currentPlayer.color]);

  /**
   * Shared smooth cell-by-cell token animation & state commit helper used by both
   * manual token selection (2–4 legal moves) and automatic token movement (1 legal move).
   */
  const animateAndCommitTokenMove = useCallback(
    async (stateBeforeMove: GameState, tokenId: string, session: number) => {
      const current = getCurrentPlayer(stateBeforeMove);
      const outcome = applyTokenMove(stateBeforeMove, tokenId);
      if (!outcome) {
        busyRef.current = false;
        return;
      }

      const timings = getAnimationTimings(settingsRef.current.animationSpeed);
      setIsAnimatingMove(true);
      setHoveredTokenId(null);
      setTransientMessage(null);

      // Broadcast real-time token movement, capture & finish animation to paired Phone 2 Live Match View
      if (remoteStatusRef.current === 'connected' && hostTransportRef.current) {
        const capturedNamesForLive = outcome.capturedTokens
          .map(
            (ct) =>
              stateBeforeMove.players.find((p) => p.color === ct.color)?.name ??
              getDefaultPlayerName(ct.color),
          )
          .join(', ');
        syncSeqRef.current += 1;
        hostTransportRef.current.sendLiveTokenAnim({
          type: 'live_token_anim',
          syncSeq: syncSeqRef.current,
          tokenId,
          color: current.color,
          leftBase: outcome.leftBase,
          stepCoords: outcome.stepCoords,
          capturedTokens: outcome.capturedTokens.map((ct) => ({
            id: ct.id,
            color: ct.color,
            spotIndex: ct.spotIndex,
          })),
          reachedFinalHome: outcome.reachedFinalHome,
          wonGame: outcome.wonGame,
          playerFinishedRank: outcome.playerFinishedRank,
          capturedNames: capturedNamesForLive,
          animationSpeed: settingsRef.current.animationSpeed,
        });
      }

      if (outcome.leftBase && outcome.stepCoords.length > 0) {
        setLeavingBaseTokenId(tokenId);
        soundEngine.playLeaveBase();
        setAnimatedOverrides({ [tokenId]: outcome.stepCoords[0] });
        if (!(await sleepWhileActive(timings.leaveBaseMs, session))) return;
        setLeavingBaseTokenId(null);
      } else {
        for (let i = 0; i < outcome.stepCoords.length; i++) {
          setHoppingTokenId(tokenId);
          setAnimatedOverrides({ [tokenId]: outcome.stepCoords[i] });
          soundEngine.playTokenHop(i);
          if (!(await sleepWhileActive(timings.hopStepMs, session))) return;
          setHoppingTokenId(null);
          if (!(await sleepWhileActive(timings.hopGapMs, session))) return;
        }
      }

      if (outcome.capturedTokens.length > 0) {
        const landingPoint = outcome.stepCoords[outcome.stepCoords.length - 1];
        const capturedNames = outcome.capturedTokens
          .map(
            (ct) =>
              stateBeforeMove.players.find((p) => p.color === ct.color)?.name ??
              getDefaultPlayerName(ct.color),
          )
          .join(', ');

        soundEngine.playCapture();
        spawnEffect(
          {
            kind: 'capture',
            point: landingPoint,
            color: current.color,
            label: `Captured ${capturedNames}!`,
          },
          1050,
        );

        const capIds = new Set(outcome.capturedTokens.map((ct) => ct.id));
        setCapturedTokenIds(capIds);
        const returnOverrides: Record<string, BoardPoint> = {
          [tokenId]: landingPoint,
        };
        for (const ct of outcome.capturedTokens) {
          returnOverrides[ct.id] = getBaseSpotBoardPoint(ct.color, ct.spotIndex);
        }
        setAnimatedOverrides(returnOverrides);

        if (!(await sleepWhileActive(timings.captureReturnMs, session))) return;
        setCapturedTokenIds(new Set());
      }

      if (outcome.reachedFinalHome) {
        const finishedIndex = Math.max(
          0,
          outcome.state.tokens.filter(
            (t) => t.color === current.color && t.progress === FINISH_PROGRESS,
          ).length - 1,
        );
        const homePoint = getFinishedTokenBoardPoint(current.color, finishedIndex);

        if (outcome.wonGame) {
          soundEngine.playVictory();
        } else {
          soundEngine.playReachHome();
        }

        const burstLabel = outcome.wonGame
          ? 'MATCH COMPLETE!'
          : outcome.playerFinishedRank !== null
            ? `${formatRankOrdinal(outcome.playerFinishedRank).toUpperCase()} PLACE!`
            : 'HOME!';

        spawnEffect(
          {
            kind: 'home-sparkle',
            point: homePoint,
            color: current.color,
            label: burstLabel,
          },
          1250,
        );

        if (!(await sleepWhileActive(outcome.wonGame ? 480 : 360, session))) return;
      }

      setAnimatedOverrides({});
      gameStateRef.current = outcome.state;
      setGameState(outcome.state);
      setIsAnimatingMove(false);
      busyRef.current = false;
    },
    [spawnEffect, sleepWhileActive],
  );

  /**
   * ACTION B: rollDice(playerColour)
   * Executes ONLY when the player physically taps their individual dice on Phone 1.
   * Atomically checks & consumes any valid pending remote selection for playerColour,
   * or falls back to a normal / GOD MODE roll if none is pending.
   * Automatically selects & moves the token immediately if exactly one legal move exists.
   */
  const rollDice = useCallback(
    async (playerColour: PlayerColor) => {
      const state = gameStateRef.current;
      const activePlayer = getCurrentPlayer(state);

      if (
        pausedRef.current ||
        busyRef.current ||
        state.phase !== 'awaiting-roll' ||
        activePlayer.color !== playerColour
      ) {
        return;
      }

      // Lock immediately to prevent rapid double-taps or selection race conditions
      busyRef.current = true;
      soundEngine.unlockAudioFromGesture();

      // Atomically consume pending selection (clears immediately so it can never be reused)
      const consumed = consumePendingDiceForRoll(
        pendingDiceRef.current,
        playerColour,
        state,
      );
      setPendingDiceSync(consumed.nextPending);

      const session = sessionIdRef.current;
      const timings = getAnimationTimings(settingsRef.current.animationSpeed);
      const rolled =
        consumed.usedPending && consumed.diceValue !== null
          ? consumed.diceValue
          : rollMatchDie(state, playerColour, godModeColorRef.current);

      setTransientMessage(null);
      setDiceByColor((prev) => ({
        ...prev,
        [playerColour]: {
          ...prev[playerColour],
          value: rolled,
          rollCount: prev[playerColour].rollCount + 1,
          isRolling: true,
        },
      }));
      soundEngine.playDiceRoll();

      if (!(await sleepWhileActive(timings.diceRollMs, session))) return;

      setDiceByColor((prev) => ({
        ...prev,
        [playerColour]: {
          ...prev[playerColour],
          value: rolled,
          lastResult: rolled,
          isRolling: false,
        },
      }));

      // Notify Phone 2 ONLY after the main phone has actually rolled the dice
      if (remoteStatusRef.current === 'connected') {
        hostTransportRef.current?.sendDiceRolled({
          type: 'dice_rolled',
          color: playerColour,
          value: rolled,
          usedPending: consumed.usedPending,
        });
      }

      const outcome = applyDiceRoll(gameStateRef.current, rolled);

      if (outcome.autoPassed) {
        setTransientMessage(
          outcome.threeSixesFoul
            ? `${activePlayer.name} rolled three 6s! Turn passed`
            : `${activePlayer.name} rolled ${rolled} — no legal move`,
        );
        setShakingPodColor(playerColour);
        soundEngine.playCannotMove();

        if (!(await sleepWhileActive(timings.noMovePauseMs, session))) return;

        setShakingPodColor(null);
        setTransientMessage(null);
        gameStateRef.current = outcome.state;
        setGameState(outcome.state);
        busyRef.current = false;
        return;
      }

      // RULE 1: If exactly one token can legally move, automatically select & move it with zero extra delay
      const autoTokenId = getAutoMoveTokenId(outcome.state, playerColour, rolled);
      if (autoTokenId) {
        gameStateRef.current = outcome.state;
        setGameState(outcome.state);
        await animateAndCommitTokenMove(outcome.state, autoTokenId, session);
        return;
      }

      // RULE 2: Multiple tokens (2–4) can legally move — highlight all eligible tokens for manual player choice
      gameStateRef.current = outcome.state;
      setGameState(outcome.state);
      busyRef.current = false;
    },
    [sleepWhileActive, setPendingDiceSync, animateAndCommitTokenMove],
  );

  // Discover local Wi-Fi / hotspot IPv4 addresses for offline QR pairing
  useEffect(() => {
    let cancelled = false;
    fetch('/api/local-network')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { addresses?: string[] } | null) => {
        if (!cancelled && data && Array.isArray(data.addresses)) {
          setLanAddresses(data.addresses);
        }
      })
      .catch(() => {
        // Offline / Android WebView asset mode does not need this endpoint
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * ACTION A: selectPendingDiceResult(number, playerColour, meta)
   * Stores a validated pending dice result for the active turn ONLY.
   * NEVER calls rollDice(), NEVER starts dice animation, NEVER reveals the result on Phone 1,
   * NEVER moves tokens, and NEVER changes turns.
   */
  const selectPendingDiceResult = useCallback(
    (
      number: number,
      playerColour: PlayerColor,
      selectionMsg: PendingDiceSelectionMessage,
    ) => {
      const state = gameStateRef.current;
      const activePlayer = getCurrentPlayer(state);

      const normalizedSelection: PendingDiceSelectionMessage = {
        ...selectionMsg,
        value: number,
        color: playerColour,
      };

      const result = storePendingDiceSelection(
        normalizedSelection,
        {
          remoteEnabled: settingsRef.current.remoteDiceEnabled,
          isPaired: remoteStatusRef.current === 'connected',
          expectedToken: remoteCredentialsRef.current.token,
          inMatch: screenRef.current === 'playing',
          isPaused: pausedRef.current,
          isBusy: busyRef.current,
          gameState: state,
          processedCommandIds: processedRemoteCommandsRef.current,
        },
        pendingDiceRef.current,
      );

      if (!result.accepted || !result.pending) {
        hostTransportRef.current?.sendAck({
          type: 'command_ack',
          commandId: selectionMsg.commandId,
          accepted: false,
          pending: false,
          reason: result.reason,
          color: playerColour,
          value: number,
          activeColor: activePlayer.color,
        });
        return;
      }

      // Record command ID to prevent duplicate commands
      const seen = processedRemoteCommandsRef.current;
      if (seen.size > 500) {
        const oldest = seen.values().next().value;
        if (oldest) seen.delete(oldest);
      }
      seen.add(selectionMsg.commandId);

      // Store pending result only (replaces any previous pending selection for this turn)
      setPendingDiceSync(result.pending);

      hostTransportRef.current?.sendAck({
        type: 'command_ack',
        commandId: selectionMsg.commandId,
        accepted: true,
        pending: true,
        color: playerColour,
        value: number,
        activeColor: activePlayer.color,
      });
    },
    [setPendingDiceSync],
  );

  // Automatically clear stale pending results whenever turn changes, phase changes, or game ends
  useEffect(() => {
    const cleaned = clearStalePendingDice(pendingDiceRef.current, gameState);
    if (cleaned !== pendingDiceRef.current) {
      setPendingDiceSync(cleaned);
    }
  }, [gameState, setPendingDiceSync]);

  const handleRemoteGodModeSet = useCallback(
    (msg: GodModeSetMessage) => {
      const validation = validateGodModeSetMessage(msg, {
        remoteEnabled: settingsRef.current.remoteDiceEnabled,
        isPaired: remoteStatusRef.current === 'connected',
        expectedToken: remoteCredentialsRef.current.token,
      });
      if (!validation.valid) return;

      // Prevent activating GOD MODE while final ranking screen is displayed or for a removed/finished colour
      if (
        msg.color !== null &&
        screenRef.current === 'playing' &&
        (gameStateRef.current.phase === 'won' ||
          gameStateRef.current.removedColors.includes(msg.color) ||
          gameStateRef.current.finishedOrder.includes(msg.color))
      ) {
        return;
      }

      setGodModeColorSync(msg.color);
    },
    [setGodModeColorSync],
  );

  const pushAuthoritativeGameSync = useCallback(() => {
    if (remoteStatusRef.current !== 'connected' || !hostTransportRef.current) return;
    const state = gameStateRef.current;
    const active = getCurrentPlayer(state);
    syncSeqRef.current += 1;
    hostTransportRef.current.sendGameSync({
      type: 'game_state_sync',
      activeColor: active.color,
      activePlayerName: active.name,
      isPaused: pausedRef.current,
      phase: state.phase,
      inMatch: screenRef.current === 'playing',
      hasPendingDice: pendingDiceRef.current !== null,
      pendingColor: pendingDiceRef.current?.color ?? null,
      activePlayers: state.players.map((p) => p.color),
      removedColors: state.removedColors,
      godModeColor: godModeColorRef.current,
      snapshot: buildLiveMatchSnapshot(
        state,
        rollingColorRef.current,
        transientMessageRef.current,
        syncSeqRef.current,
      ),
    });
  }, []);

  // Manage Phone 1 Remote Dice host lifecycle whenever enabled (disabled when in Phone 2 mode)
  useEffect(() => {
    if (!settings.remoteDiceEnabled || screen === 'remote-controller') {
      hostTransportRef.current?.stop();
      hostTransportRef.current = null;
      setPendingDiceSync(null);
      setRemoteStatus('disconnected');
      setRemoteStatusDetail('Remote Dice is turned off');
      return;
    }

    const transport = new RemoteDiceHostTransport({
      onStatusChange: (nextStatus, detail) => {
        remoteStatusRef.current = nextStatus;
        setRemoteStatus(nextStatus);
        if (detail) setRemoteStatusDetail(detail);
        if (nextStatus === 'connected') {
          pushAuthoritativeGameSync();
        } else {
          // Safely clear any unconsumed pending selection if Phone 2 disconnects before tap
          setPendingDiceSync(null);
        }
      },
      onPendingDiceSelect: (selection) => {
        selectPendingDiceResult(selection.value, selection.color, selection);
      },
      onGodModeSet: (msg) => {
        handleRemoteGodModeSet(msg);
      },
      onSyncRequest: () => {
        pushAuthoritativeGameSync();
      },
      onNativeWsUrl: (wsUrl) => {
        setRemoteCredentials((prev) =>
          prev.wsUrl === wsUrl ? prev : { ...prev, wsUrl },
        );
      },
    });
    hostTransportRef.current = transport;
    setRemoteStatus('waiting');
    setRemoteStatusDetail('Starting local remote dice session...');
    transport.start(remoteCredentials);

    return () => {
      transport.stop();
      if (hostTransportRef.current === transport) {
        hostTransportRef.current = null;
      }
    };
    // Re-bind only when enabled flag, pairingCode/token, or entering/leaving controller mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.remoteDiceEnabled,
    remoteCredentials.pairingCode,
    remoteCredentials.token,
    screen === 'remote-controller',
    selectPendingDiceResult,
    handleRemoteGodModeSet,
    pushAuthoritativeGameSync,
    setPendingDiceSync,
  ]);

  // Push complete authoritative match snapshot to paired Phone 2 on every state/turn/dice/pause/ranking update
  useEffect(() => {
    if (remoteStatus !== 'connected') return;
    pushAuthoritativeGameSync();
  }, [
    remoteStatus,
    screen,
    isPaused,
    gameState,
    pendingDice,
    godModeColor,
    rollingColor,
    transientMessage,
    pushAuthoritativeGameSync,
  ]);

  const handleToggleRemoteDiceEnabled = useCallback(() => {
    const nextEnabled = !settingsRef.current.remoteDiceEnabled;
    setPendingDiceSync(null);
    if (nextEnabled) {
      processedRemoteCommandsRef.current.clear();
      setRemoteCredentials(createFreshCredentials());
    }
    handleUpdateSettings({
      ...settingsRef.current,
      remoteDiceEnabled: nextEnabled,
    });
  }, [handleUpdateSettings, setPendingDiceSync]);

  const handlePairNewDevice = useCallback(() => {
    soundEngine.playUiTap();
    processedRemoteCommandsRef.current.clear();
    setPendingDiceSync(null);
    setRemoteCredentials(createFreshCredentials());
  }, [setPendingDiceSync]);

  const handleDisconnectRemoteController = useCallback(() => {
    soundEngine.playUiTap();
    setPendingDiceSync(null);
    hostTransportRef.current?.disconnectController();
  }, [setPendingDiceSync]);

  const handleSelectToken = useCallback(
    async (tokenId: string) => {
      const state = gameStateRef.current;
      if (pausedRef.current || busyRef.current || state.phase !== 'awaiting-move') {
        return;
      }

      const current = getCurrentPlayer(state);
      const legalIds =
        state.diceValue !== null
          ? getLegalTokenIds(state, current.color, state.diceValue)
          : [];

      if (!legalIds.includes(tokenId)) {
        soundEngine.playCannotMove();
        setShakingTokenId(tokenId);
        const tapped = state.tokens.find((t) => t.id === tokenId);
        if (tapped && tapped.color === current.color) {
          setTransientMessage(
            tapped.progress === -1
              ? 'Need a 6 to leave home base'
              : 'Exact roll needed to finish — select a glowing token',
          );
        }
        window.setTimeout(() => {
          setShakingTokenId((prev) => (prev === tokenId ? null : prev));
        }, 420);
        return;
      }

      busyRef.current = true;
      const session = sessionIdRef.current;
      await animateAndCommitTokenMove(state, tokenId, session);
    },
    [animateAndCommitTokenMove],
  );

  // Keyboard support during gameplay: Esc/P toggles Pause; Space/Enter rolls when unpaused
  useEffect(() => {
    if (screen !== 'playing') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (gameStateRef.current.phase !== 'won') {
          e.preventDefault();
          if (pausedRef.current) {
            handleResumeFromPause();
          } else {
            handlePauseGame();
          }
        }
        return;
      }
      if (pausedRef.current) return;
      if (e.key === ' ' || e.key === 'Enter') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' || activeTag === 'INPUT') return;
        if (gameStateRef.current.phase === 'awaiting-roll' && !busyRef.current) {
          e.preventDefault();
          const active = getCurrentPlayer(gameStateRef.current);
          void rollDice(active.color);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, rollDice, handlePauseGame, handleResumeFromPause]);

  const canActiveRoll =
    screen === 'playing' &&
    !isPaused &&
    !isAnyDiceRolling &&
    !isAnimatingMove &&
    gameState.phase === 'awaiting-roll';

  const isAwaitingMove =
    !isPaused && gameState.phase === 'awaiting-move' && !isAnimatingMove;
  const displayMessage = transientMessage ?? gameState.statusMessage;

  function renderPod(color: PlayerColor, align: 'left' | 'right') {
    const player = playerByColor[color];
    const isRemoved = gameState.removedColors.includes(color);
    const finishRank = getPlayerFinishRank(gameState, color);
    const isActiveTurn =
      !isRemoved &&
      finishRank === null &&
      gameState.phase !== 'won' &&
      player !== null &&
      currentPlayer.color === color;
    const diceVisual = diceByColor[color];

    return (
      <PlayerDicePod
        color={color}
        player={player}
        align={align}
        isActiveTurn={isActiveTurn}
        canRoll={isActiveTurn && canActiveRoll}
        isAwaitingMove={isActiveTurn && isAwaitingMove}
        diceValue={diceVisual.value}
        lastResult={diceVisual.lastResult}
        rollCount={diceVisual.rollCount}
        isRolling={diceVisual.isRolling}
        isShaking={shakingPodColor === color}
        isPaused={isPaused}
        isRemoved={isRemoved}
        finishRank={finishRank}
        homeCount={homeCountByColor[color]}
        onRoll={(c) => void rollDice(c)}
      />
    );
  }

  return (
    <main
      data-testid="ludo-app-shell"
      className="ludo-stage-bg relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-1 py-1.5 sm:px-4 sm:py-2"
    >
      {/* Subtle geometric Indian jaali lattice backdrop */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full opacity-[0.045]"
      >
        <defs>
          <pattern
            id="ludo-diamond-lattice"
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M22 2 L42 22 L22 42 L2 22 Z"
              fill="none"
              stroke="#FDE68A"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#ludo-diamond-lattice)" />
      </svg>

      {/* Smooth Screen Transitions */}
      <AnimatePresence mode="wait">
        {screen === 'home' && (
          <motion.div
            key="home"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <HomeScreen
              savedGame={savedGame}
              godModeColor={godModeColor}
              onDisableGodMode={handleDisableGodMode}
              onOpenPlayMenu={() => navigateTo('play-menu')}
              onOpenOfflineSetup={() => {
                setSetupReturnTarget('home');
                navigateTo('player-setup');
              }}
              onOpenOnlineNotice={() => {
                soundEngine.unlockAudioFromGesture();
                soundEngine.playUiTap();
                setShowOnlineNotice(true);
              }}
              onResumeGame={handleResumeSavedGame}
              onOpenSettings={() => navigateTo('settings')}
              onOpenHowToPlay={() => navigateTo('how-to-play')}
              onOpenAbout={() => navigateTo('about')}
            />
          </motion.div>
        )}

        {screen === 'play-menu' && (
          <motion.div
            key="play-menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <PlayMenuScreen
              onSelectOffline={() => {
                setSetupReturnTarget('play-menu');
                navigateTo('player-setup');
              }}
              onSelectOnline={() => {
                soundEngine.playUiTap();
                setShowOnlineNotice(true);
              }}
              onBack={() => navigateTo('home')}
            />
          </motion.div>
        )}

        {screen === 'player-setup' && (
          <motion.div
            key="player-setup"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <PlayerSetupScreen
              savedGame={savedGame}
              godModeColor={godModeColor}
              onDisableGodMode={handleDisableGodMode}
              onStartGame={handleStartGame}
              onResumeGame={handleResumeSavedGame}
              onBack={() => navigateTo(setupReturnTarget)}
            />
          </motion.div>
        )}

        {screen === 'settings' && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <SettingsScreen
              settings={settings}
              remoteStatus={remoteStatus}
              onUpdateSettings={handleUpdateSettings}
              onResetSettings={handleResetSettings}
              onOpenRemoteDice={() => navigateTo('remote-dice-settings')}
              onBack={() => navigateTo('home')}
            />
          </motion.div>
        )}

        {screen === 'remote-dice-settings' && (
          <motion.div
            key="remote-dice-settings"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <RemoteDiceSettingsScreen
              enabled={settings.remoteDiceEnabled}
              status={remoteStatus}
              statusDetail={remoteStatusDetail}
              credentials={remoteCredentials}
              lanAddresses={lanAddresses}
              godModeColor={godModeColor}
              onDisableGodMode={handleDisableGodMode}
              onToggleEnabled={handleToggleRemoteDiceEnabled}
              onPairNewDevice={handlePairNewDevice}
              onDisconnectController={handleDisconnectRemoteController}
              onOpenControllerOnThisDevice={() => navigateTo('remote-controller')}
              onBack={() => navigateTo('settings')}
            />
          </motion.div>
        )}

        {screen === 'remote-controller' && (
          <motion.div
            key="remote-controller"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <RemoteControllerScreen
              initialCredentials={initialController.credentials}
              onExitControllerMode={() => navigateTo('home')}
            />
          </motion.div>
        )}

        {screen === 'how-to-play' && (
          <motion.div
            key="how-to-play"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <HowToPlayScreen onBack={() => navigateTo('home')} />
          </motion.div>
        )}

        {screen === 'about' && (
          <motion.div
            key="about"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center justify-center"
          >
            <AboutScreen onBack={() => navigateTo('home')} />
          </motion.div>
        )}

        {screen === 'playing' && (
          <motion.section
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="ludo-play-width relative z-10 flex flex-col items-center justify-center gap-1.5 sm:gap-2"
          >
            {/* Compact Top Bar preserving full board height: Brand + Sound & Pause (no remote status shown on gameplay screen) */}
            <header className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FourColorDiamond />
                <h1 className="font-display text-sm font-extrabold tracking-[0.14em] text-[#FDE68A] drop-shadow-[0_2px_6px_rgba(3,8,20,0.85)] sm:text-lg">
                  LUDO CLASSIC
                </h1>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="toggle-mute-btn"
                  aria-label={settings.soundEnabled ? 'Mute game sounds' : 'Unmute game sounds'}
                  onClick={handleQuickSoundToggle}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#0F2044]/90 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  data-testid="pause-game-btn"
                  aria-label="Pause game"
                  onClick={handlePauseGame}
                  className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#FDE68A]/35 bg-[#0F2044]/95 px-2.5 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#193469]"
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </button>
              </div>
            </header>

            {/* Top Player Dice Row: RED (top-left) & GREEN (top-right) */}
            <div className="grid w-full grid-cols-2 gap-1.5 sm:gap-3">
              {renderPod('red', 'left')}
              {renderPod('green', 'right')}
            </div>

            {/* Preserved Large Perfectly Square Classic Indian Ludo Board + 3D Map-Pin Tokens & Effects */}
            <LudoBoard activeColor={currentPlayer.color}>
              <BoardEffectsLayer
                destinations={destinationHighlights}
                hoveredTokenId={hoveredTokenId}
                effects={effects}
              />
              <TokenLayer
                tokens={gameState.tokens}
                activeColor={currentPlayer.color}
                legalTokenIds={legalTokenIds}
                animatedOverrides={animatedOverrides}
                hoppingTokenId={hoppingTokenId}
                leavingBaseTokenId={leavingBaseTokenId}
                capturedTokenIds={capturedTokenIds}
                shakingTokenId={shakingTokenId}
                onSelectToken={(id) => void handleSelectToken(id)}
                onHoverToken={setHoveredTokenId}
              />
            </LudoBoard>

            {/* Bottom Player Dice Row: BLUE (bottom-left) & YELLOW (bottom-right) */}
            <div className="grid w-full grid-cols-2 gap-1.5 sm:gap-3">
              {renderPod('blue', 'left')}
              {renderPod('yellow', 'right')}
            </div>

            {/* Live concise turn status cue */}
            <p
              data-testid="turn-status-message"
              className="w-full truncate text-center text-xs font-semibold text-slate-200 sm:text-[13px]"
            >
              {displayMessage}
            </p>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Online Multiplayer Coming Soon Notice */}
      {showOnlineNotice && (
        <ComingSoonModal
          onClose={() => {
            soundEngine.playUiTap();
            setShowOnlineNotice(false);
          }}
          onPlayOffline={() => {
            setShowOnlineNotice(false);
            setSetupReturnTarget(screen === 'play-menu' ? 'play-menu' : 'home');
            navigateTo('player-setup');
          }}
        />
      )}

      {/* Gameplay Pause Menu */}
      {screen === 'playing' && isPaused && gameState.phase !== 'won' && (
        <PauseModal
          players={gameState.players}
          finishedOrder={gameState.finishedOrder}
          homeCountByColor={homeCountByColor}
          canRemovePlayer={canRemovePlayer(gameState)}
          godModeColor={godModeColor}
          onRemovePlayer={handleRemovePlayer}
          onDisableGodMode={handleDisableGodMode}
          onResume={handleResumeFromPause}
          onRestart={handleRestartGame}
          onMainMenu={handleReturnToMainMenu}
        />
      )}

      {/* Full-Screen Victory Announcement */}
      {screen === 'playing' && gameState.phase === 'won' && (
        <WinnerModal
          gameState={gameState}
          onPlayAgain={handleRestartGame}
          onMainMenu={handleReturnToMainMenu}
        />
      )}

      {/* Subtle Offline Connectivity Notice (hidden while online) */}
      <OfflineIndicator />
    </main>
  );
}

import {
  CLOCKWISE_COLORS,
  getDefaultPlayerName,
  type GameState,
  type PlayerConfig,
} from './ludoEngine';

const STORAGE_KEY = 'ludo_classic_game_state_v1';

export function saveGameState(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearSavedGameState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadSavedGameState(): GameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;

    if (
      !parsed ||
      !Array.isArray(parsed.players) ||
      parsed.players.length < 2 ||
      parsed.players.length > 4 ||
      !Array.isArray(parsed.tokens) ||
      parsed.tokens.length !== parsed.players.length * 4 ||
      typeof parsed.currentPlayerIndex !== 'number' ||
      parsed.currentPlayerIndex < 0 ||
      parsed.currentPlayerIndex >= parsed.players.length ||
      (parsed.phase !== 'awaiting-roll' &&
        parsed.phase !== 'awaiting-move' &&
        parsed.phase !== 'won')
    ) {
      return null;
    }

    const validColors = parsed.players.every(
      (p) =>
        p &&
        typeof p.name === 'string' &&
        CLOCKWISE_COLORS.includes(p.color),
    );
    if (!validColors) return null;

    const lastRollByColor = parsed.lastRollByColor ?? {
      red: null,
      green: null,
      yellow: null,
      blue: null,
    };

    const removedColors = Array.isArray(parsed.removedColors)
      ? parsed.removedColors.filter((c): c is (typeof CLOCKWISE_COLORS)[number] =>
          CLOCKWISE_COLORS.includes(c),
        )
      : [];

    const removedPlayers: PlayerConfig[] = Array.isArray(parsed.removedPlayers)
      ? parsed.removedPlayers.filter(
          (p): p is PlayerConfig =>
            Boolean(p) && typeof p.name === 'string' && CLOCKWISE_COLORS.includes(p.color),
        )
      : removedColors.map((color) => ({ color, name: getDefaultPlayerName(color) }));

    const finishedOrder = Array.isArray(parsed.finishedOrder)
      ? parsed.finishedOrder.filter((c): c is (typeof CLOCKWISE_COLORS)[number] =>
          CLOCKWISE_COLORS.includes(c),
        )
      : [];

    const initialPlayers: PlayerConfig[] =
      Array.isArray(parsed.initialPlayers) && parsed.initialPlayers.length >= 2
        ? parsed.initialPlayers.filter(
            (p): p is PlayerConfig =>
              Boolean(p) && typeof p.name === 'string' && CLOCKWISE_COLORS.includes(p.color),
          )
        : [...parsed.players, ...removedPlayers];

    const loserColor =
      parsed.loserColor && CLOCKWISE_COLORS.includes(parsed.loserColor)
        ? parsed.loserColor
        : null;

    return {
      ...(parsed as GameState),
      initialPlayers,
      removedColors,
      removedPlayers,
      finishedOrder,
      loserColor,
      lastRollByColor,
    };
  } catch {
    return null;
  }
}

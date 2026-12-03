export type AnimationSpeed = 'normal' | 'fast' | 'reduced';

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  vibrationEnabled: boolean;
  animationSpeed: AnimationSpeed;
  remoteDiceEnabled: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  vibrationEnabled: true,
  animationSpeed: 'normal',
  remoteDiceEnabled: false,
};

const SETTINGS_STORAGE_KEY = 'ludo_classic_settings_v1';

const VALID_SPEEDS: readonly AnimationSpeed[] = ['normal', 'fast', 'reduced'] as const;

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    musicEnabled:
      typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    vibrationEnabled:
      typeof raw.vibrationEnabled === 'boolean'
        ? raw.vibrationEnabled
        : DEFAULT_SETTINGS.vibrationEnabled,
    animationSpeed:
      raw.animationSpeed && VALID_SPEEDS.includes(raw.animationSpeed)
        ? raw.animationSpeed
        : DEFAULT_SETTINGS.animationSpeed,
    remoteDiceEnabled:
      typeof raw.remoteDiceEnabled === 'boolean'
        ? raw.remoteDiceEnabled
        : DEFAULT_SETTINGS.remoteDiceEnabled,
  };
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

export function resetSettings(): GameSettings {
  const defaults = { ...DEFAULT_SETTINGS };
  saveSettings(defaults);
  return defaults;
}

export interface AnimationTimings {
  diceRollMs: number;
  hopStepMs: number;
  hopGapMs: number;
  leaveBaseMs: number;
  captureReturnMs: number;
  noMovePauseMs: number;
}

export function getAnimationTimings(speed: AnimationSpeed): AnimationTimings {
  if (speed === 'fast') {
    return {
      diceRollMs: 410,
      hopStepMs: 105,
      hopGapMs: 15,
      leaveBaseMs: 220,
      captureReturnMs: 300,
      noMovePauseMs: 480,
    };
  }
  if (speed === 'reduced') {
    return {
      diceRollMs: 260,
      hopStepMs: 75,
      hopGapMs: 10,
      leaveBaseMs: 140,
      captureReturnMs: 200,
      noMovePauseMs: 380,
    };
  }
  return {
    diceRollMs: 640,
    hopStepMs: 165,
    hopGapMs: 25,
    leaveBaseMs: 340,
    captureReturnMs: 460,
    noMovePauseMs: 700,
  };
}

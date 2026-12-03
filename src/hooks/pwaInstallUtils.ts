export type InstallPlatform = 'android' | 'ios' | 'desktop';

/**
 * Classifies the user's device platform from user-agent and touch point count
 * so install prompts and manual guidance match Android, iOS, or desktop browsers.
 */
export function detectInstallPlatform(
  userAgent: string,
  maxTouchPoints = 0,
): InstallPlatform {
  const ua = userAgent.toLowerCase();
  if (/android/.test(ua)) {
    return 'android';
  }
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  // iPadOS 13+ reports Macintosh in the user-agent string with multi-touch support
  if (/macintosh/.test(ua) && maxTouchPoints > 1) {
    return 'ios';
  }
  return 'desktop';
}

/**
 * Determines whether the app is already running as an installed standalone PWA
 * or Android Trusted Web Activity.
 */
export function isStandaloneDisplayMode(
  matchMediaStandalone: boolean,
  navigatorStandalone = false,
  referrer = '',
): boolean {
  return (
    matchMediaStandalone ||
    navigatorStandalone === true ||
    referrer.startsWith('android-app://')
  );
}

/**
 * Computes a concise, platform-appropriate CTA label for the in-app install button.
 */
export function getInstallButtonLabel(
  platform: InstallPlatform,
  hasNativePrompt: boolean,
): string {
  if (platform === 'android') {
    return hasNativePrompt ? 'Install Android App' : 'Install on Android';
  }
  if (platform === 'ios') {
    return 'Add to Home Screen';
  }
  return hasNativePrompt ? 'Install App' : 'Install on Phone / Desktop';
}

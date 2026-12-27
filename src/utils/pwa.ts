export type InstallPromptMode = 'hidden' | 'native' | 'ios' | 'manual';

export function isStandaloneDisplay(
  matchesStandaloneMedia: boolean,
  navigatorStandalone?: boolean
): boolean {
  return matchesStandaloneMedia || navigatorStandalone === true;
}

export function isIOSUserAgent(
  userAgent: string,
  platform?: string,
  maxTouchPoints?: number
): boolean {
  if (/iphone|ipad|ipod/i.test(userAgent)) {
    return true;
  }
  // iPadOS 13+ reports Macintosh desktop UA with touch points
  if (platform === 'MacIntel' && typeof maxTouchPoints === 'number' && maxTouchPoints > 1) {
    return true;
  }
  return false;
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /android/i.test(userAgent);
}

export function isInAppBrowser(userAgent: string): boolean {
  return /whatsapp|instagram|fban|fbav|fb_iab|line\/|bytedance|tiktok|musical_ly|; wv\)/i.test(
    userAgent
  );
}

export function shouldShowInstallPrompt(params: {
  isInstalled: boolean;
  isDismissed: boolean;
  isInstallable: boolean;
  isIOS: boolean;
}): InstallPromptMode {
  if (params.isInstalled || params.isDismissed) {
    return 'hidden';
  }
  if (params.isInstallable) {
    return 'native';
  }
  if (params.isIOS) {
    return 'ios';
  }
  return 'manual';
}

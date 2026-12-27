import { useCallback, useEffect, useState } from 'react';
import {
  isAndroidUserAgent,
  isInAppBrowser,
  isIOSUserAgent,
  isStandaloneDisplay,
} from '../utils/pwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __luminaDeferredPrompt?: BeforeInstallPromptEvent | null;
    __luminaAppInstalled?: boolean;
  }
}

export type InstallResult = 'accepted' | 'dismissed' | 'unavailable';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? (window.__luminaDeferredPrompt ?? null) : null
  );
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    const standaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
    const navStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone;
    return Boolean(window.__luminaAppInstalled) || isStandaloneDisplay(standaloneMedia, navStandalone);
  });
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInApp, setIsInApp] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const navStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone;
    const ua = window.navigator.userAgent;

    setIsInstalled(Boolean(window.__luminaAppInstalled) || isStandaloneDisplay(mediaQuery.matches, navStandalone));
    setIsIOS(isIOSUserAgent(ua, window.navigator.platform, window.navigator.maxTouchPoints));
    setIsAndroid(isAndroidUserAgent(ua));
    setIsInApp(isInAppBrowser(ua));

    if (window.__luminaDeferredPrompt) {
      setDeferredPrompt(window.__luminaDeferredPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const event = e as BeforeInstallPromptEvent;
      window.__luminaDeferredPrompt = event;
      setDeferredPrompt(event);
    };

    const handlePromptReady = () => {
      if (window.__luminaDeferredPrompt) {
        setDeferredPrompt(window.__luminaDeferredPrompt);
      }
    };

    const handleAppInstalled = () => {
      window.__luminaDeferredPrompt = null;
      window.__luminaAppInstalled = true;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setIsInstalling(false);
    };

    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('lumina-pwa-prompt-ready', handlePromptReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('lumina-pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  const install = useCallback(async (): Promise<InstallResult> => {
    const promptEvent = deferredPrompt ?? window.__luminaDeferredPrompt ?? null;
    if (!promptEvent) {
      return 'unavailable';
    }

    setIsInstalling(true);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // Chromium consumes beforeinstallprompt after one prompt() call
      window.__luminaDeferredPrompt = null;
      setDeferredPrompt(null);

      if (outcome === 'accepted') {
        window.__luminaAppInstalled = true;
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      window.__luminaDeferredPrompt = null;
      setDeferredPrompt(null);
      return 'unavailable';
    } finally {
      setIsInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isInApp,
    isInstalling,
    install,
  };
}

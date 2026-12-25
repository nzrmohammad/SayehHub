import { designTokens } from '@sayeh/shared';
import { useEffect, useState } from 'react';
import { setInitData } from '../api/client';

export interface TelegramUserInfo {
  first_name?: string;
  username?: string;
  photo_url?: string;
}

interface TelegramWebAppInstance {
  initData: string;
  initDataUnsafe?: {
    user?: TelegramUserInfo;
  };
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

export function useTelegramWebApp(): {
  initData: string;
  tgUser: TelegramUserInfo | null;
  ready: boolean;
  haptic: () => void;
} {
  const [initData, setState] = useState('');
  const [tgUser, setTgUser] = useState<TelegramUserInfo | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const syncFromTelegram = () => {
      const webApp = window.Telegram?.WebApp;
      if (!webApp) return;
      webApp.ready();
      webApp.expand();
      webApp.setHeaderColor?.(designTokens.colors.bg.base);
      webApp.setBackgroundColor?.(designTokens.colors.bg.base);
      const nextInitData = webApp.initData;
      setInitData(nextInitData);
      setState((prev) => (prev === nextInitData ? prev : nextInitData));
      setTgUser(webApp.initDataUnsafe?.user ?? null);
    };

    syncFromTelegram();
    setReady(true);

    // Re-sync when Android/iOS Telegram WebView restores a cached page across account switches.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncFromTelegram();
    };
    window.addEventListener('pageshow', syncFromTelegram);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pageshow', syncFromTelegram);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const haptic = () => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
  };

  return { initData, tgUser, ready, haptic };
}

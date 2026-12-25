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
    const webApp = window.Telegram?.WebApp;
    if (webApp) {
      webApp.ready();
      webApp.expand();
      webApp.setHeaderColor?.(designTokens.colors.bg.base);
      webApp.setBackgroundColor?.(designTokens.colors.bg.base);
      setInitData(webApp.initData);
      setState(webApp.initData);
      setTgUser(webApp.initDataUnsafe?.user ?? null);
    }
    setReady(true);
  }, []);

  const haptic = () => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
  };

  return { initData, tgUser, ready, haptic };
}

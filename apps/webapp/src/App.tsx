import { UI_STRINGS } from '@sayeh/shared';
import { Button, TabBar } from 'glisse';
import {
  Crown,
  LayoutDashboard,
  Link2,
  Megaphone,
  MessageSquare,
  Settings,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient, isPreviewMode } from './api/client';
import { hasAppPin, LockScreen } from './components/LockScreen';
import { EmptyState, GlassCard, LoadingState } from './components/UiPrimitives';
import { useTelegramWebApp } from './hooks/useTelegramWebApp';
import { applyDesignTokens } from './styles/apply-tokens';
import type { SponsorCheckStatus, UserSettings, UserSummary } from './types';

// Code-split each tab so initial mobile load stays fast and light.
const InboxPage = lazy(() =>
  import('./pages/user/InboxPage').then((m) => ({ default: m.InboxPage })),
);
const LinksPage = lazy(() =>
  import('./pages/user/LinksPage').then((m) => ({ default: m.LinksPage })),
);
const StorePage = lazy(() =>
  import('./pages/user/StorePage').then((m) => ({ default: m.StorePage })),
);
const WalletPage = lazy(() =>
  import('./pages/user/WalletPage').then((m) => ({ default: m.WalletPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/user/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

type UserTab = 'inbox' | 'messages' | 'links' | 'store' | 'wallet' | 'settings';

export function App() {
  const { initData, tgUser, ready, haptic } = useTelegramWebApp();
  const [tab, setTab] = useState<UserTab>('inbox');
  const [user, setUser] = useState<UserSummary | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sponsor, setSponsor] = useState<SponsorCheckStatus | null>(null);
  const [hasTenantBot, setHasTenantBot] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<'telegram' | 'banned' | 'server' | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [deleted, setDeleted] = useState(false);
  const [locked, setLocked] = useState(() => hasAppPin());
  const preview = isPreviewMode();

  const lang = settings?.language ?? 'fa';
  const strings = UI_STRINGS[lang];

  useEffect(() => {
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!ready) return;
    if (!initData && !isPreviewMode()) {
      setLoading(false);
      setAuthError('telegram');
      return;
    }

    const status = { cancelled: false };
    setLoading(true);
    setUser(null);
    setSettings(null);
    setIsAdmin(false);
    setSponsor(null);
    setHasTenantBot(false);
    setAuthError(null);

    apiClient
      .getMe()
      .then((res) => {
        if (status.cancelled) return;
        setUser(res.user);
        setSettings(res.settings);
        setIsAdmin(res.isAdmin);
        applyDesignTokens(res.settings.accentTheme);
        setAuthError(null);

        void Promise.allSettled([apiClient.getSponsorStatus(), apiClient.listMyTenants()]).then(
          ([spRes, tnRes]) => {
            if (status.cancelled) return;
            if (spRes.status === 'fulfilled') setSponsor(spRes.value);
            if (tnRes.status === 'fulfilled') setHasTenantBot(tnRes.value.bots.length > 0);
          },
        );
      })
      .catch((err: unknown) => {
        if (status.cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthError('telegram');
        } else if (err instanceof ApiError && err.status === 403) {
          setAuthError('banned');
        } else {
          setAuthError('server');
        }
      })
      .finally(() => {
        if (!status.cancelled) setLoading(false);
      });

    return () => {
      status.cancelled = true;
    };
  }, [ready, initData, reloadTick]);

  const handleCountsChange = useCallback((total: number, unread: number) => {
    setUser((prev) => (prev ? { ...prev, receivedCount: total, unreadCount: unread } : prev));
  }, []);

  const handleSettingsChange = useCallback((next: UserSettings) => {
    setSettings(next);
    applyDesignTokens(next.accentTheme);
  }, []);

  // Standardized max-5-tab bottom bar (Polls live inside Links -> SegmentedControl)
  const navItems = [
    { value: 'settings', label: strings.tabSettings, icon: <Settings size={17} /> },
    ...(hasTenantBot
      ? [
          {
            value: 'wallet',
            label: lang === 'en' ? 'Wallet' : 'کیف پول',
            icon: <Wallet size={17} />,
          },
        ]
      : []),
    { value: 'store', label: strings.tabStore, icon: <Store size={17} /> },
    { value: 'links', label: strings.tabLinks, icon: <Link2 size={17} /> },
    { value: 'messages', label: strings.tabMessages, icon: <MessageSquare size={17} /> },
    { value: 'inbox', label: strings.tabInbox, icon: <LayoutDashboard size={17} /> },
  ];

  if (locked) {
    return (
      <LockScreen
        onUnlock={() => {
          setLocked(false);
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <div className="ambient-backdrop" />
      <main className="app-content">
        <header className="top-header">
          <div>
            <h1 className="brand-title">{strings.brand}</h1>
            {strings.subtitleUser ? <p className="brand-subtitle">{strings.subtitleUser}</p> : null}
          </div>
          <div className="row" style={{ gap: 8 }}>
            {isAdmin ? (
              <button
                type="button"
                className="admin-entry-btn"
                aria-label="پنل مدیریت"
                onClick={() => {
                  window.location.href = '/admin.html';
                }}
              >
                <ShieldCheck size={14} />
                <span>مدیریت</span>
              </button>
            ) : null}
            <span className="badge-accent">
              {preview ? strings.previewBadge : strings.onlineBadge}
            </span>
          </div>
        </header>

        {deleted ? (
          <EmptyState
            title={strings.accountDeletedTitle}
            subtitle={strings.accountDeletedSubtitle}
          />
        ) : loading ? (
          <LoadingState />
        ) : authError === 'banned' ? (
          <EmptyState
            title="دسترسی حساب محدود شده است"
            subtitle="این حساب توسط مدیریت مسدود شده است."
          />
        ) : authError === 'server' ? (
          <GlassCard className="empty-state">
            <div className="stack" style={{ alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>خطا در ارتباط با سرور</strong>
              <span className="text-secondary" style={{ fontSize: 12.5 }}>
                لطفاً چند لحظه بعد دوباره تلاش کن.
              </span>
              <Button
                size="sm"
                variant="filled"
                onClick={() => {
                  setReloadTick((n) => n + 1);
                }}
              >
                تلاش مجدد
              </Button>
            </div>
          </GlassCard>
        ) : authError === 'telegram' || !user || !settings ? (
          <EmptyState
            title={strings.openInTelegramTitle}
            subtitle={strings.openInTelegramSubtitle}
          />
        ) : (
          <Suspense fallback={<LoadingState />}>
            {sponsor?.required && tab !== 'store' ? (
              <GlassCard className="stack sponsor-banner">
                <strong className="row" style={{ fontSize: 13, gap: 6 }}>
                  <Megaphone size={14} className="text-accent" />
                  <span>عضویت در کانال اسپانسر</span>
                </strong>
                <div className="chip-scroll">
                  {sponsor.missingChannels.map((ch) => (
                    <a
                      key={ch.id}
                      href={ch.inviteUrl ?? `https://t.me/${ch.username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="preset-chip"
                      style={{ textDecoration: 'none' }}
                    >
                      {ch.title}
                    </a>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="glass"
                  icon={<Crown size={13} />}
                  onClick={() => {
                    setTab('store');
                  }}
                >
                  حذف عضویت اجباری با Sayeh Pro
                </Button>
              </GlassCard>
            ) : null}
            {tab === 'inbox' || tab === 'messages' ? (
              <InboxPage
                key={user.id}
                mode={tab === 'inbox' ? 'dashboard' : 'messages'}
                onOpenAllMessages={() => {
                  setTab('messages');
                }}
                onCountsChange={handleCountsChange}
                channelUsername={settings.channelUsername}
                anonymizeVoice={settings.anonymizeVoice}
                lang={lang}
              />
            ) : null}
            {tab === 'links' ? <LinksPage key={user.id} /> : null}
            {tab === 'store' ? <StorePage key={user.id} /> : null}
            {tab === 'wallet' && hasTenantBot ? <WalletPage key={user.id} /> : null}
            {tab === 'settings' ? (
              <SettingsPage
                key={user.id}
                acceptsMessages={user.acceptsMessages}
                phoneVerified={Boolean(user.phoneVerified)}
                linkCode={user.linkCode}
                displayName={tgUser?.first_name ?? 'کاربر سایه'}
                username={tgUser?.username ?? null}
                photoUrl={tgUser?.photo_url ?? null}
                settings={settings}
                onSettingsChange={handleSettingsChange}
                onAccountDeleted={() => {
                  setDeleted(true);
                  setUser(null);
                }}
              />
            ) : null}
          </Suspense>
        )}
      </main>

      {!authError && user && !deleted ? (
        <div className={`bottom-nav ${navItems.length >= 6 ? 'bottom-nav--6' : ''}`} dir="ltr">
          <TabBar
            value={tab}
            onValueChange={(value) => {
              haptic();
              setTab(value as UserTab);
            }}
            items={navItems}
          />
        </div>
      ) : null}
    </div>
  );
}

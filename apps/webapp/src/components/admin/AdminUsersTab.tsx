import { toPersianDigits } from '@sayeh/shared';
import { Button, SearchField, Sheet } from 'glisse';
import { Crown, Link2, ShieldBan, Sparkles } from 'lucide-react';
import { apiClient } from '../../api/client';
import type { AdminUserFilter, AdminUserItem, AdminUserSort } from '../../types';
import { EmptyState, formatPersianDate, GlassCard, SectionHeader, StatTile } from '../UiPrimitives';
import { UserAvatar } from './AdminUsersAvatar';

const USER_FILTERS: { id: AdminUserFilter; label: string }[] = [
  { id: 'all', label: 'همه' },
  { id: 'active', label: 'فعال' },
  { id: 'pro', label: 'Pro' },
  { id: 'high_activity', label: 'پرکار ۲۴h' },
  { id: 'banned', label: 'بن‌شده' },
];

const USER_SORTS: { id: AdminUserSort; label: string }[] = [
  { id: 'newest', label: 'جدیدترین' },
  { id: 'most_received', label: 'بیشترین دریافتی' },
  { id: 'most_sent', label: 'بیشترین ارسالی' },
];

export interface AdminUsersTabProps {
  users: AdminUserItem[];
  userQuery: string;
  setUserQuery: (v: string) => void;
  userFilter: AdminUserFilter;
  setUserFilter: (v: AdminUserFilter) => void;
  userSort: AdminUserSort;
  setUserSort: (v: AdminUserSort) => void;
  selectedUserIds: string[];
  setSelectedUserIds: (v: string[]) => void;
  selectedUser: AdminUserItem | null;
  setSelectedUser: (u: AdminUserItem | null) => void;
  setBanTarget: (u: AdminUserItem | null) => void;
  setFeedback: (msg: string) => void;
  loadAll: () => Promise<void>;
}

export function AdminUsersTab(p: AdminUsersTabProps) {
  const {
    users,
    userQuery,
    setUserQuery,
    userFilter,
    setUserFilter,
    userSort,
    setUserSort,
    selectedUserIds,
    setSelectedUserIds,
    selectedUser,
    setSelectedUser,
    setBanTarget,
    setFeedback,
    loadAll,
  } = p;
  const proUsersCount = users.filter((u) => u.isPro).length;
  const highActivityCount = users.filter((u) => u.sentLast24h >= 8).length;
  const toggleSelect = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  return (
    <>
      <div className="stack">
        <SectionHeader title={`مدیریت پیشرفته کاربران (${toPersianDigits(users.length)})`} />

        <GlassCard className="adv-stats-strip">
          <div>
            <span className="adv-stats__val">{toPersianDigits(users.length)}</span>
            <span className="adv-stats__lbl">نتیجه فیلتر</span>
          </div>
          <div>
            <span className="adv-stats__val text-accent">{toPersianDigits(proUsersCount)}</span>
            <span className="adv-stats__lbl">کاربر Pro</span>
          </div>
          <div>
            <span className="adv-stats__val">{toPersianDigits(highActivityCount)}</span>
            <span className="adv-stats__lbl">پرکار ۲۴h</span>
          </div>
        </GlassCard>

        <SearchField
          value={userQuery}
          onValueChange={setUserQuery}
          placeholder="جستجو با آیدی عددی، یوزرنیم یا نام..."
          aria-label="جستجوی کاربر"
        />

        <div className="folder-strip">
          {USER_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-pill ${userFilter === f.id ? 'filter-pill--active' : ''}`}
              onClick={() => {
                setUserFilter(f.id);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="chip-scroll">
          {USER_SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`preset-chip ${userSort === s.id ? 'theme-swatch--active' : ''}`}
              onClick={() => {
                setUserSort(s.id);
              }}
            >
              مرتب‌سازی: {s.label}
            </button>
          ))}
        </div>

        {selectedUserIds.length > 0 ? (
          <GlassCard className="row-between">
            <span style={{ fontSize: 12 }}>
              {toPersianDigits(selectedUserIds.length)} کاربر انتخاب شده
            </span>
            <div className="row">
              <Button
                size="sm"
                destructive
                onClick={() => {
                  void apiClient.bulkBanUsers(selectedUserIds, true).then(() => {
                    setSelectedUserIds([]);
                    setFeedback('کاربران انتخاب‌شده مسدود شدند.');
                    return loadAll();
                  });
                }}
              >
                بن گروهی
              </Button>
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  void apiClient.bulkBanUsers(selectedUserIds, false).then(() => {
                    setSelectedUserIds([]);
                    setFeedback('بن کاربران انتخاب‌شده برداشته شد.');
                    return loadAll();
                  });
                }}
              >
                رفع بن گروهی
              </Button>
            </div>
          </GlassCard>
        ) : null}

        {users.length === 0 ? (
          <EmptyState title="کاربری با این مشخصات پیدا نشد." />
        ) : (
          users.map((u) => (
            <GlassCard key={u.id} className="row-between">
              <div className="row" style={{ flex: 1, minWidth: 0 }}>
                <input
                  type="checkbox"
                  className="bulk-check"
                  checked={selectedUserIds.includes(u.id)}
                  aria-label={`انتخاب ${u.firstName ?? u.telegramId}`}
                  onChange={() => {
                    setSelectedUserIds(toggleSelect(selectedUserIds, u.id));
                  }}
                />
                <div
                  className="row"
                  style={{ cursor: 'pointer', flex: 1, minWidth: 0 }}
                  onClick={() => {
                    setSelectedUser(u);
                  }}
                >
                  <UserAvatar user={u} />
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 5 }}>
                      <strong>{u.firstName ?? u.telegramId}</strong>
                      {u.isPro ? (
                        <span className="tip-badge">
                          <Crown size={10} /> Pro
                        </span>
                      ) : null}
                      {u.sentLast24h >= 8 ? (
                        <span className="activity-badge activity-badge--bulk">
                          {toPersianDigits(u.sentLast24h)}/۲۴h
                        </span>
                      ) : null}
                      {u.isBanned ? <span className="spam-badge">بن</span> : null}
                    </div>
                    <div className="text-secondary" style={{ fontSize: 11 }}>
                      {u.username ? (
                        <>
                          <span className="handle-ltr">@{u.username}</span> •{' '}
                        </>
                      ) : null}
                      دریافتی: {toPersianDigits(u.receivedCount)} • ارسالی:{' '}
                      {toPersianDigits(u.sentCount)}
                    </div>
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  setSelectedUser(u);
                }}
              >
                نمای مدیریت
              </Button>
            </GlassCard>
          ))
        )}
      </div>

      <Sheet
        open={selectedUser !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
        title="نمای مدیریتی کاربر"
        closeButton
        handle
      >
        {selectedUser ? (
          <div className="stack" style={{ padding: 16 }}>
            <div className="row" style={{ gap: 12 }}>
              <UserAvatar user={selectedUser} large />
              <div>
                <div className="row">
                  <strong style={{ fontSize: 17 }}>
                    {selectedUser.firstName ?? selectedUser.telegramId}
                  </strong>
                  {selectedUser.isPro ? (
                    <span className="tip-badge">
                      <Crown size={11} /> Pro
                    </span>
                  ) : null}
                </div>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  {selectedUser.username ? (
                    <>
                      <span className="handle-ltr">@{selectedUser.username}</span>
                      {' • '}
                    </>
                  ) : null}
                  <span className="handle-ltr">{selectedUser.telegramId}</span>
                </div>
                <div className="text-muted" style={{ fontSize: 11 }}>
                  عضویت: {formatPersianDate(selectedUser.createdAt)}
                </div>
              </div>
            </div>

            <div className="health-grid">
              <StatTile label="پیام‌های دریافتی" value={selectedUser.receivedCount} />
              <StatTile label="کل پیام‌های ارسالی" value={selectedUser.sentCount} />
              <StatTile label="ارسالی ۲۴h اخیر" value={selectedUser.sentLast24h} accent />
              <StatTile label="موجودی امتیاز" value={selectedUser.creditBalance} />
              <StatTile
                label={
                  selectedUser.bonusLinkSlots > 0
                    ? `لینک‌ها (+${toPersianDigits(selectedUser.bonusLinkSlots)} هدیه)`
                    : 'لینک‌های ساخته‌شده'
                }
                value={selectedUser.linksCount}
              />
              <StatTile label="گزارش‌های ثبت‌شده" value={selectedUser.openReportsCount} />
            </div>

            <div className="sheet-actions-grid">
              <button
                type="button"
                className={`sheet-action-tile ${selectedUser.isPro ? 'sheet-action-tile--active' : ''}`}
                onClick={() => {
                  const next = !selectedUser.isPro;
                  void apiClient.updateAdminUserPerks(selectedUser.id, { isPro: next }).then(() => {
                    setSelectedUser({ ...selectedUser, isPro: next });
                    setFeedback(next ? 'اشتراک Sayeh Pro فعال شد.' : 'اشتراک Pro برداشته شد.');
                    return loadAll();
                  });
                }}
              >
                <Crown size={15} />
                <span>{selectedUser.isPro ? 'لغو Pro' : 'فعال‌سازی Pro'}</span>
              </button>
              <button
                type="button"
                className="sheet-action-tile"
                onClick={() => {
                  void apiClient
                    .updateAdminUserPerks(selectedUser.id, { addBonusLinks: 5 })
                    .then(() => {
                      setSelectedUser({
                        ...selectedUser,
                        bonusLinkSlots: selectedUser.bonusLinkSlots + 5,
                      });
                      setFeedback('+۵ لینک هدیه به کاربر اضافه شد.');
                      return loadAll();
                    });
                }}
              >
                <Link2 size={15} />
                <span>+۵ لینک</span>
              </button>
              <button
                type="button"
                className="sheet-action-tile"
                onClick={() => {
                  void apiClient
                    .updateAdminUserPerks(selectedUser.id, { creditDelta: 50 })
                    .then(() => {
                      setSelectedUser({
                        ...selectedUser,
                        creditBalance: selectedUser.creditBalance + 50,
                      });
                      setFeedback('+۵۰ امتیاز به کاربر اضافه شد.');
                      return loadAll();
                    });
                }}
              >
                <Sparkles size={15} />
                <span>+۵۰ امتیاز</span>
              </button>
            </div>

            <div className="row">
              <Button
                variant={selectedUser.isBanned ? 'glass' : undefined}
                destructive={!selectedUser.isBanned}
                icon={<ShieldBan size={15} />}
                onClick={() => {
                  if (selectedUser.isBanned) {
                    void apiClient.setAdminUserBanned(selectedUser.id, false).then(() => {
                      setSelectedUser({ ...selectedUser, isBanned: false });
                      setFeedback('بن کاربر برداشته شد.');
                      return loadAll();
                    });
                  } else {
                    setBanTarget(selectedUser);
                    setSelectedUser(null);
                  }
                }}
              >
                {selectedUser.isBanned ? 'رفع مسدودسازی کاربر' : 'مسدودسازی کاربر'}
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

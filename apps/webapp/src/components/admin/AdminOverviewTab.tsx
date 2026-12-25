import { toPersianDigits } from '@sayeh/shared';
import type { AdminStats, DailyPoint, FunnelStep, RevenueStats } from '../../types';
import { SparkBarChart } from '../SparkBarChart';
import { GlassCard, SectionHeader, StatTile } from '../UiPrimitives';

export interface AdminOverviewTabProps {
  stats: AdminStats;
  daily: DailyPoint[];
  revenue: RevenueStats | null;
  funnel: FunnelStep[];
}

export function AdminOverviewTab({ stats, daily, revenue, funnel }: AdminOverviewTabProps) {
  return (
    <div className="stack">
      <div className="stats-grid">
        <StatTile label="کل کاربران" value={stats.totalUsers} />
        <StatTile label="کاربران فعال" value={stats.activeUsers} accent />
        <StatTile label="پیام‌های امروز" value={stats.todayMessages} />
        <StatTile label="گزارش‌های باز" value={stats.openReports} />
        <StatTile label="کاربر جدید امروز" value={stats.todayNewUsers} />
        <StatTile label="کاربران بن‌شده" value={stats.bannedUsers} />
      </div>

      {daily.length > 0 ? (
        <SparkBarChart
          title="رشد پیام‌های ۳۰ روز گذشته"
          data={daily.map((d) => ({ label: d.date.slice(5), value: d.messagesSent }))}
          unit="پیام"
        />
      ) : null}

      {revenue ? (
        <>
          <SectionHeader title="گزارش مالی و اسپانسرها" />
          <div className="stats-grid">
            <StatTile label="اعتبار Stars صادرشده" value={revenue.totalCreditsIssued} />
            <StatTile label="اعتبار خرج‌شده" value={revenue.totalCreditsRedeemed} accent />
            <StatTile label="کاربران Sayeh Pro" value={revenue.activeProUsers} />
            <StatTile label="عضویت از اسپانسر" value={revenue.totalSponsorJoins} />
          </div>
        </>
      ) : null}

      {funnel.length > 0 ? (
        <GlassCard className="stack">
          <strong style={{ fontSize: 14 }}>قیف تبدیل و بازگشت (Funnel)</strong>
          {funnel.map((step) => (
            <div key={step.label} className="poll-bar-wrap">
              <div className="row-between" style={{ fontSize: 12 }}>
                <span>{step.label}</span>
                <span>
                  {toPersianDigits(step.count)} ({toPersianDigits(step.percent)}٪)
                </span>
              </div>
              <div className="poll-bar-track">
                <div className="poll-bar-fill" style={{ width: `${String(step.percent)}%` }} />
              </div>
            </div>
          ))}
        </GlassCard>
      ) : null}
    </div>
  );
}

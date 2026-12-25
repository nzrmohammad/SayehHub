import { toPersianDigits } from '@sayeh/shared';
import { Button, Sheet } from 'glisse';
import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { ShareLinkItem, ShareLinkReport } from '../types';
import { SparkBarChart } from './SparkBarChart';
import { formatPersianDate, GlassCard, LoadingState } from './UiPrimitives';

export function LinkReportSheet(props: {
  link: ShareLinkItem | null;
  botUsername: string;
  onClose: () => void;
  onCopy: (code: string) => void;
}) {
  const { link, botUsername, onClose, onCopy } = props;
  const [report, setReport] = useState<ShareLinkReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!link) {
      setReport(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void apiClient
      .getLinkReport(link.id)
      .then((res) => {
        if (!cancelled) setReport(res.report);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  const isExpired = link?.expiresAt ? new Date(link.expiresAt).getTime() <= Date.now() : false;
  const conversion =
    link && link.clickCount > 0
      ? Math.min(100, Math.round((link.messageCount / link.clickCount) * 100))
      : 0;
  const quotaPct =
    link && link.maxMessages !== null && link.maxMessages > 0
      ? Math.min(100, Math.round((link.messageCount / link.maxMessages) * 100))
      : 0;

  return (
    <Sheet
      open={link !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={link ? `گزارش «${link.label ?? link.code}»` : 'گزارش لینک'}
      closeButton
      handle
    >
      {link ? (
        <div className="sheet-stack">
          <div className="sheet-url-box">
            <button
              type="button"
              className="link-copy-btn"
              aria-label="کپی لینک"
              onClick={() => {
                onCopy(link.code);
              }}
            >
              <Copy size={14} />
            </button>
            <span className="mono-code link-copy-url">
              {`https://t.me/${botUsername}?start=${link.code}`}
            </span>
          </div>

          <GlassCard className="adv-stats-strip">
            <div>
              <span className="adv-stats__val">{toPersianDigits(link.clickCount)}</span>
              <span className="adv-stats__lbl">کلیک</span>
            </div>
            <div>
              <span className="adv-stats__val">{toPersianDigits(link.messageCount)}</span>
              <span className="adv-stats__lbl">پیام</span>
            </div>
            <div>
              <span className="adv-stats__val text-accent">{toPersianDigits(conversion)}٪</span>
              <span className="adv-stats__lbl">نرخ تبدیل</span>
            </div>
          </GlassCard>

          {loading ? (
            <LoadingState />
          ) : report ? (
            <>
              <GlassCard className="adv-stats-strip">
                <div>
                  <span className="adv-stats__val">{toPersianDigits(report.uniqueSenders)}</span>
                  <span className="adv-stats__lbl">فرستنده یکتا</span>
                </div>
                <div>
                  <span className="adv-stats__val">{toPersianDigits(report.unreadCount)}</span>
                  <span className="adv-stats__lbl">خوانده‌نشده</span>
                </div>
                <div>
                  <span className="adv-stats__val">{toPersianDigits(report.unansweredCount)}</span>
                  <span className="adv-stats__lbl">بی‌پاسخ</span>
                </div>
              </GlassCard>

              <SparkBarChart
                title="روند ۷ روز گذشته این لینک"
                data={report.dailySeries.map((d) => ({ label: d.date.slice(5), value: d.count }))}
                unit="پیام"
              />

              <GlassCard className="adv-stats-strip">
                <div>
                  <span className="adv-stats__val">
                    {report.peakHour !== null ? `${toPersianDigits(report.peakHour)}:۰۰` : '—'}
                  </span>
                  <span className="adv-stats__lbl">شلوغ‌ترین ساعت</span>
                </div>
                <div>
                  <span className="adv-stats__val text-accent">
                    {report.topTag ? `#${report.topTag}` : '—'}
                  </span>
                  <span className="adv-stats__lbl">برچسب غالب</span>
                </div>
                <div>
                  <span className="adv-stats__val">{report.topReaction ?? '—'}</span>
                  <span className="adv-stats__lbl">واکنش محبوب</span>
                </div>
              </GlassCard>

              <GlassCard className="stack">
                <div className="sheet-section-label" style={{ marginBottom: 0 }}>
                  تفکیک نوع پیام‌ها
                </div>
                <div className="chip-wrap" style={{ fontSize: 12 }}>
                  <span className="tag-badge">
                    متن: {toPersianDigits(report.mediaBreakdown.text)}
                  </span>
                  <span className="tag-badge">
                    ویس: {toPersianDigits(report.mediaBreakdown.voice)}
                  </span>
                  <span className="tag-badge">
                    عکس: {toPersianDigits(report.mediaBreakdown.photo)}
                  </span>
                  <span className="tag-badge">
                    آهنگ: {toPersianDigits(report.mediaBreakdown.music)}
                  </span>
                  {report.mediaBreakdown.other > 0 ? (
                    <span className="tag-badge">
                      سایر: {toPersianDigits(report.mediaBreakdown.other)}
                    </span>
                  ) : null}
                </div>
              </GlassCard>
            </>
          ) : null}

          <GlassCard className="stack">
            <div className="row-between" style={{ fontSize: 12.5 }}>
              <span className="text-secondary">وضعیت</span>
              <span
                className={isExpired ? 'spam-badge' : link.isActive ? 'badge-accent' : 'tip-badge'}
              >
                {isExpired ? 'منقضی شده' : link.isActive ? 'فعال' : 'متوقف'}
              </span>
            </div>
            <div className="row-between" style={{ fontSize: 12.5 }}>
              <span className="text-secondary">انقضا</span>
              <span>{link.expiresAt ? formatPersianDate(link.expiresAt) : 'بدون انقضا'}</span>
            </div>
            {link.maxMessages !== null ? (
              <div className="poll-bar-wrap">
                <div className="row-between" style={{ fontSize: 12 }}>
                  <span className="text-secondary">سقف پیام</span>
                  <span>
                    {toPersianDigits(link.messageCount)} / {toPersianDigits(link.maxMessages)}
                  </span>
                </div>
                <div className="poll-bar-track">
                  <div className="poll-bar-fill" style={{ width: `${String(quotaPct)}%` }} />
                </div>
              </div>
            ) : (
              <div className="row-between" style={{ fontSize: 12.5 }}>
                <span className="text-secondary">سقف پیام</span>
                <span>نامحدود</span>
              </div>
            )}
          </GlassCard>

          <div className="sheet-msg-box">
            <div className="sheet-section-label" style={{ marginBottom: 0 }}>
              متن بالای لینک
            </div>
            <p className="msg-body" style={{ margin: 0, fontSize: 13 }}>
              {link.prompt}
            </p>
          </div>

          <Button
            variant="glass"
            icon={<Copy size={14} />}
            onClick={() => {
              onCopy(link.code);
            }}
          >
            کپی لینک اشتراک‌گذاری
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}

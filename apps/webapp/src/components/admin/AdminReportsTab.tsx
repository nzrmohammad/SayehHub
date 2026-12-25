import { FA_MESSAGES, toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet } from 'glisse';
import { Bot, Check, Scale, ShieldAlert, ShieldBan } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../../api/client';
import type { AdminReportDetail, AdminReportSummary, LegalCaseRecord } from '../../types';
import { EmptyState, formatPersianDate, GlassCard, SectionHeader } from '../UiPrimitives';

export interface AdminReportsTabProps {
  reports: AdminReportSummary[];
  reportStatusFilter: 'OPEN' | 'ACTION_TAKEN' | 'DISMISSED' | 'ALL';
  setReportStatusFilter: (v: 'OPEN' | 'ACTION_TAKEN' | 'DISMISSED' | 'ALL') => void;
  reportReasonFilter: string | undefined;
  setReportReasonFilter: (v: string | undefined) => void;
  selectedReportIds: string[];
  setSelectedReportIds: (v: string[]) => void;
  selectedReport: AdminReportDetail | null;
  setSelectedReport: (v: AdminReportDetail | null) => void;
  legalJustification: string;
  setLegalJustification: (v: string) => void;
  legalRecord: LegalCaseRecord | null;
  setLegalRecord: (v: LegalCaseRecord | null) => void;
  setFeedback: (msg: string) => void;
  loadAll: () => Promise<void>;
  handleOpenReport: (id: string) => Promise<void>;
}

export function AdminReportsTab(p: AdminReportsTabProps) {
  const {
    reports,
    reportStatusFilter,
    setReportStatusFilter,
    reportReasonFilter,
    setReportReasonFilter,
    selectedReportIds,
    setSelectedReportIds,
    selectedReport,
    setSelectedReport,
    legalJustification,
    setLegalJustification,
    legalRecord,
    setLegalRecord,
    setFeedback,
    loadAll,
    handleOpenReport,
  } = p;
  const [busy, setBusy] = useState(false);
  const toggleSelect = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  return (
    <>
      <div className="stack">
        <SectionHeader title={`مدیریت گزارش‌ها (${toPersianDigits(reports.length)})`} />

        <div className="folder-strip">
          {(
            [
              ['OPEN', 'باز'],
              ['ACTION_TAKEN', 'اقدام‌شده'],
              ['DISMISSED', 'ردشده'],
              ['ALL', 'همه'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-pill ${reportStatusFilter === id ? 'filter-pill--active' : ''}`}
              onClick={() => {
                setReportStatusFilter(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="chip-scroll">
          <button
            type="button"
            className={`preset-chip ${!reportReasonFilter ? 'theme-swatch--active' : ''}`}
            onClick={() => {
              setReportReasonFilter(undefined);
            }}
          >
            همه دلایل
          </button>
          <button
            type="button"
            className={`preset-chip ${reportReasonFilter === 'AUTO_DUPLICATE_SPAM' ? 'theme-swatch--active' : ''}`}
            onClick={() => {
              setReportReasonFilter('AUTO_DUPLICATE_SPAM');
            }}
          >
            اسپم خودکار
          </button>
          <button
            type="button"
            className={`preset-chip ${reportReasonFilter === 'USER_REPORT' ? 'theme-swatch--active' : ''}`}
            onClick={() => {
              setReportReasonFilter('USER_REPORT');
            }}
          >
            گزارش کاربر
          </button>
        </div>

        {selectedReportIds.length > 0 ? (
          <GlassCard className="row-between">
            <span style={{ fontSize: 12 }}>
              {toPersianDigits(selectedReportIds.length)} گزارش انتخاب شده
            </span>
            <div className="row">
              <Button
                size="sm"
                destructive
                onClick={() => {
                  void apiClient.bulkBanReports(selectedReportIds).then(() => {
                    setSelectedReportIds([]);
                    setFeedback('فرستنده‌های گزارش‌شده مسدود شدند.');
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
                  void apiClient.bulkDismissReports(selectedReportIds).then(() => {
                    setSelectedReportIds([]);
                    setFeedback('گزارش‌های انتخاب‌شده بسته شدند.');
                    return loadAll();
                  });
                }}
              >
                بستن گروهی
              </Button>
            </div>
          </GlassCard>
        ) : null}

        {reports.length === 0 ? (
          <EmptyState title="گزارشی با این فیلتر پیدا نشد." />
        ) : (
          reports.map((report) => (
            <GlassCard key={report.id}>
              <div className="row-between">
                <div className="row">
                  <input
                    type="checkbox"
                    className="bulk-check"
                    checked={selectedReportIds.includes(report.id)}
                    aria-label="انتخاب گزارش"
                    onChange={() => {
                      setSelectedReportIds(toggleSelect(selectedReportIds, report.id));
                    }}
                  />
                  <strong
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      void handleOpenReport(report.id);
                    }}
                  >
                    {report.reason === 'AUTO_DUPLICATE_SPAM' ? (
                      <span className="row" style={{ gap: 5 }}>
                        <Bot size={14} className="text-accent" />
                        <span>اسپم تکراری خودکار</span>
                      </span>
                    ) : (
                      <span className="row" style={{ gap: 5 }}>
                        <ShieldAlert size={14} className="danger-text" />
                        <span>گزارش تخلف</span>
                      </span>
                    )}
                  </strong>
                  {report.senderSentLast24h && report.senderSentLast24h >= 8 ? (
                    <span className="activity-badge activity-badge--bulk">
                      {toPersianDigits(report.senderSentLast24h)} ارسال/۲۴h
                    </span>
                  ) : null}
                </div>
                <span className="text-muted" style={{ fontSize: 12 }}>
                  {formatPersianDate(report.createdAt)}
                </span>
              </div>
              <p
                className="msg-body"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  void handleOpenReport(report.id);
                }}
              >
                {report.snippet}
              </p>
            </GlassCard>
          ))
        )}
      </div>

      <Sheet
        open={selectedReport !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedReport(null);
            setLegalRecord(null);
            setLegalJustification('');
          }
        }}
        title="بررسی گزارش تخلف"
        closeButton
        handle
      >
        {selectedReport ? (
          <div className="stack" style={{ padding: 16 }}>
            <div className="mono-code">report: {selectedReport.id}</div>
            <div className="mono-code">message: {selectedReport.messageId}</div>
            <p className="msg-body">
              {selectedReport.text ?? `[${FA_MESSAGES.mediaLabels[selectedReport.mediaType]}]`}
            </p>

            <GlassCard className="stack">
              <strong className="row" style={{ fontSize: 12, gap: 6 }}>
                <Scale size={14} className="text-accent" />
                <span>پرونده مستند حقوقی (فقط ادمین ارشد)</span>
              </strong>
              <span className="text-secondary" style={{ fontSize: 11, lineHeight: 1.6 }}>
                برای حفظ حریم خصوصی، این دسترسی فقط با ثبت دلیل قانونی در <code>AuditLog</code>{' '}
                غیرقابل‌تغییر و ارسال هشدار به تاپیک مدیران مجاز است.
              </span>
              {legalRecord ? (
                <div className="stack" style={{ gap: 4, fontSize: 12 }}>
                  <div className="mono-code">case: {legalRecord.caseId}</div>
                  <div>
                    شناسه عددی فرستنده:{' '}
                    <span className="mono-code">{legalRecord.senderTelegramId}</span>
                  </div>
                  {legalRecord.senderUsername ? (
                    <div>
                      یوزرنیم: <span className="handle-ltr">@{legalRecord.senderUsername}</span>
                    </div>
                  ) : null}
                  <div className="text-muted" style={{ fontSize: 11 }}>
                    ثبت در AuditLog: {formatPersianDate(legalRecord.auditLoggedAt)}
                  </div>
                </div>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  <Input
                    value={legalJustification}
                    onValueChange={setLegalJustification}
                    placeholder="علت دسترسی قانونی (مثلاً: تهدید جدی / شکایت رسمی)"
                  />
                  <Button
                    size="sm"
                    variant="glass"
                    disabled={legalJustification.trim().length < 5}
                    onClick={() => {
                      void apiClient
                        .getLegalCaseRecord(selectedReport.id, legalJustification.trim())
                        .then((res) => {
                          setLegalRecord(res.record);
                          setFeedback(`پرونده ${res.record.caseId} با موفقیت در AuditLog ثبت شد.`);
                        })
                        .catch(() => {
                          setFeedback(
                            'دسترسی به پرونده ناموفق بود (دلیل باید حداقل ۵ کاراکتر باشد).',
                          );
                        });
                    }}
                  >
                    مشاهده پرونده با ثبت لاگ
                  </Button>
                </div>
              )}
            </GlassCard>

            <div className="row">
              <Button
                destructive
                icon={<ShieldBan size={15} />}
                loading={busy}
                onClick={() => {
                  setBusy(true);
                  void apiClient
                    .banFromReport(selectedReport.id)
                    .then(() => {
                      setSelectedReport(null);
                      setFeedback('فرستنده مسدود شد و گزارش بسته شد.');
                      return loadAll();
                    })
                    .finally(() => {
                      setBusy(false);
                    });
                }}
              >
                مسدودسازی فرستنده
              </Button>
              <Button
                variant="glass"
                icon={<Check size={15} />}
                loading={busy}
                onClick={() => {
                  setBusy(true);
                  void apiClient
                    .dismissReport(selectedReport.id)
                    .then(() => {
                      setSelectedReport(null);
                      setFeedback('گزارش رد و بسته شد.');
                      return loadAll();
                    })
                    .finally(() => {
                      setBusy(false);
                    });
                }}
              >
                رد و بستن گزارش
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

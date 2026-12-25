import { LIMITS, toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet } from 'glisse';
import { BarChart3, Copy, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  EmptyState,
  GlassCard,
  InlineError,
  InlineSuccess,
  LoadingState,
  SectionHeader,
} from '../../components/UiPrimitives';
import type { PollItem } from '../../types';

export function PollsPage() {
  const [polls, setPolls] = useState<PollItem[]>([]);
  const [botUsername, setBotUsername] = useState<string>(LIMITS.DEFAULT_BOT_USERNAME);
  const [question, setQuestion] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.listPolls();
      setPolls(res.polls);
      setBotUsername(res.botUsername);
    } catch {
      setError('خطا در دریافت نظرسنجی‌ها.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    const options = [opt1.trim(), opt2.trim(), opt3.trim()].filter((o) => o.length > 0);
    if (!question.trim() || options.length < 2) return;
    setError(null);
    setFeedback(null);
    try {
      await apiClient.createPoll(question.trim(), options);
      setQuestion('');
      setOpt1('');
      setOpt2('');
      setOpt3('');
      setCreateOpen(false);
      setFeedback('نظرسنجی ناشناس ساخته شد!');
      await load();
    } catch {
      setError('ساخت نظرسنجی ناموفق بود.');
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="stack">
      <SectionHeader
        title={`نظرسنجی‌های ناشناس (${toPersianDigits(polls.length)})`}
        trailing={
          <Button
            size="sm"
            variant="filled"
            icon={<Plus size={14} />}
            onClick={() => {
              setCreateOpen(true);
            }}
          >
            نظرسنجی جدید
          </Button>
        }
      />
      {error ? <InlineError message={error} /> : null}
      {feedback ? <InlineSuccess message={feedback} /> : null}

      <Sheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="ساخت نظرسنجی ناشناس جدید"
        closeButton
        handle
      >
        <div className="stack" style={{ padding: 16 }}>
          <Input
            value={question}
            onValueChange={setQuestion}
            placeholder="سوال نظرسنجی (مثلاً: ظاهر جدید پیجم چطوره؟)"
          />
          <Input value={opt1} onValueChange={setOpt1} placeholder="گزینه اول" />
          <Input value={opt2} onValueChange={setOpt2} placeholder="گزینه دوم" />
          <Input value={opt3} onValueChange={setOpt3} placeholder="گزینه سوم (اختیاری)" />
          <Button
            variant="filled"
            icon={<Plus size={15} />}
            disabled={!question.trim() || !opt1.trim() || !opt2.trim()}
            onClick={() => {
              void handleCreate();
            }}
          >
            ساخت نظرسنجی ناشناس
          </Button>
        </div>
      </Sheet>

      {polls.length === 0 ? (
        <EmptyState
          title="هنوز نظرسنجی نساخته‌ای"
          subtitle="یک سوال با ۲ تا ۳ گزینه بساز و لینک رأی‌گیری بی‌نام را توی استوری بگذار!"
        />
      ) : (
        polls.map((poll) => {
          const pollUrl = `https://t.me/${botUsername}?start=${poll.code}`;
          return (
            <GlassCard key={poll.id} className="stack">
              <div className="row-between">
                <strong className="row" style={{ gap: 6 }}>
                  <BarChart3 size={15} className="text-accent" />
                  <span>{poll.question}</span>
                </strong>
                <span className="badge-accent">{toPersianDigits(poll.totalVotes)} رأی</span>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                {poll.options.map((opt) => {
                  const pct =
                    poll.totalVotes > 0 ? Math.round((opt.voteCount / poll.totalVotes) * 100) : 0;
                  return (
                    <div key={opt.id} className="poll-bar-wrap">
                      <div className="row-between" style={{ fontSize: 12 }}>
                        <span>{opt.label}</span>
                        <span>{toPersianDigits(pct)}٪</span>
                      </div>
                      <div className="poll-bar-track">
                        <div className="poll-bar-fill" style={{ width: `${String(pct)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="row-between">
                <span className="mono-code">{pollUrl}</span>
                <div className="row">
                  <Button
                    size="sm"
                    variant="glass"
                    icon={<Copy size={13} />}
                    onClick={() => {
                      void navigator.clipboard.writeText(pollUrl).catch(() => undefined);
                      setFeedback('لینک نظرسنجی کپی شد!');
                    }}
                  >
                    کپی
                  </Button>
                  <Button
                    size="sm"
                    destructive
                    icon={<Trash2 size={13} />}
                    onClick={() => {
                      setDeleteTargetId(poll.id);
                    }}
                  />
                </div>
              </div>
            </GlassCard>
          );
        })
      )}

      <ConfirmDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTargetId(null);
        }}
        title="حذف نظرسنجی"
        description="آیا از حذف این نظرسنجی و نتایج آن مطمئن هستی؟"
        confirmLabel="بله، حذف شود"
        onConfirm={() => {
          if (!deleteTargetId) return;
          void apiClient
            .deletePoll(deleteTargetId)
            .then(() => {
              setDeleteTargetId(null);
              setFeedback('نظرسنجی حذف شد.');
              return load();
            })
            .catch(() => {
              setError('حذف نظرسنجی ناموفق بود.');
            });
        }}
      />
    </div>
  );
}

import { toPersianDigits } from '@sayeh/shared';
import { Spinner } from 'glisse';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function GlassCard(props: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}) {
  const isClickable = Boolean(props.onClick);
  return (
    <div
      className={`glass-card ${isClickable ? 'glass-card--interactive' : ''} ${props.className ?? ''}`}
      onClick={props.onClick}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                props.onClick?.();
              }
            }
          : undefined
      }
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
    >
      {props.children}
    </div>
  );
}

export function StatTile(props: { label: string; value: number; accent?: boolean }) {
  return (
    <GlassCard className="stat-tile">
      <span className={`stat-tile__value ${props.accent ? 'text-accent' : ''}`}>
        {toPersianDigits(props.value)}
      </span>
      <span className="stat-tile__label">{props.label}</span>
    </GlassCard>
  );
}

export function EmptyState(props: { title: string; subtitle?: string }) {
  return (
    <GlassCard className="empty-state">
      <p className="empty-state__title">{props.title}</p>
      {props.subtitle ? <p className="empty-state__subtitle">{props.subtitle}</p> : null}
    </GlassCard>
  );
}

export function LoadingState() {
  return (
    <GlassCard className="empty-state">
      <div className="row" style={{ justifyContent: 'center' }}>
        <Spinner size="md" />
        <span className="text-secondary">در حال بارگذاری...</span>
      </div>
    </GlassCard>
  );
}

export function InlineError(props: { message: string }) {
  return <div className="inline-error">{props.message}</div>;
}

export function InlineSuccess(props: { message: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 2600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [props.message]);

  if (!visible) return null;

  return createPortal(
    <div
      className="sayeh-toast"
      role="status"
      aria-live="polite"
      onClick={() => {
        setVisible(false);
      }}
    >
      <CheckCircle2 size={16} className="sayeh-toast__icon" />
      <span>{props.message.replace(/^✅\s*/, '')}</span>
    </div>,
    document.body,
  );
}

export function SectionHeader(props: { title: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="section-header">
      <h2 className="section-title">{props.title}</h2>
      {props.trailing}
    </div>
  );
}

export function formatPersianDate(iso: string): string {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(new Date(iso));
}

export function formatPersianDateParts(iso: string): { date: string; time: string } {
  const value = new Date(iso);
  return {
    date: new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeZone: 'Asia/Tehran',
    }).format(value),
    time: new Intl.DateTimeFormat('fa-IR', {
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(value),
  };
}

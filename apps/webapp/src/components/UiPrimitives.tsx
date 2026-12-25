import { toPersianDigits } from '@sayeh/shared';
import { Glass, Spinner } from 'glisse';
import type { ReactNode } from 'react';

export function GlassCard(props: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}) {
  return (
    <Glass
      variant="regular"
      interactive={props.interactive ?? Boolean(props.onClick)}
      className={`glass-card ${props.onClick ? 'glass-card--interactive' : ''} ${props.className ?? ''}`}
      onClick={props.onClick}
      role={props.onClick ? 'button' : undefined}
      tabIndex={props.onClick ? 0 : undefined}
    >
      {props.children}
    </Glass>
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
  return <div className="inline-success">{props.message}</div>;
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

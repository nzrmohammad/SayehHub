import { ChevronDown, ChevronUp } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { GlassCard } from './UiPrimitives';

export type SettingsTab = 'account' | 'appearance' | 'notifications' | 'security';

export function AccordionSection({
  title,
  subtitle,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  icon: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <GlassCard className="accordion-card">
      <button
        type="button"
        className="accordion-card__head"
        onClick={() => {
          setOpen((v) => !v);
        }}
      >
        <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
          <span className="text-accent" style={{ display: 'inline-flex', flexShrink: 0 }}>
            {icon}
          </span>
          <div>
            <strong style={{ fontSize: 13.5, display: 'block' }}>{title}</strong>
            {subtitle ? (
              <span className="text-secondary" style={{ fontSize: 11 }}>
                {subtitle}
              </span>
            ) : null}
          </div>
        </div>
        {open ? (
          <ChevronUp size={16} className="text-secondary" />
        ) : (
          <ChevronDown size={16} className="text-secondary" />
        )}
      </button>
      {open ? <div className="accordion-card__body stack">{children}</div> : null}
    </GlassCard>
  );
}

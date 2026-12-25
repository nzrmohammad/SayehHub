import { MESSAGE_TAGS } from '@sayeh/shared';
import { Button, Sheet } from 'glisse';
import type { HistoryFilter } from '../types';

export function InboxFilterSheet(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filter: HistoryFilter;
  setFilter: (v: HistoryFilter) => void;
  activeTag: string | null;
  setActiveTag: (v: string | null) => void;
  folders: { id: HistoryFilter; label: string }[];
}) {
  const { open, onOpenChange, filter, setFilter, activeTag, setActiveTag, folders } = props;
  const hasFilter = filter !== 'all' || activeTag !== null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="فیلتر پیام‌ها" closeButton handle>
      <div className="sheet-stack">
        <div>
          <div className="sheet-section-label">وضعیت و دسته‌بندی</div>
          <div className="chip-wrap">
            {folders.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`preset-chip ${filter === f.id ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setFilter(f.id);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-divider" />

        <div>
          <div className="sheet-section-label">برچسب</div>
          <div className="sheet-option-grid">
            {MESSAGE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`preset-chip ${activeTag === tag ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setActiveTag(activeTag === tag ? null : tag);
                }}
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>

        <div className="row-between" style={{ gap: 8 }}>
          {hasFilter ? (
            <Button
              size="sm"
              variant="glass"
              onClick={() => {
                setFilter('all');
                setActiveTag(null);
                onOpenChange(false);
              }}
            >
              پاک کردن فیلترها
            </Button>
          ) : (
            <span />
          )}
          <Button
            size="sm"
            variant="filled"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            اعمال
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

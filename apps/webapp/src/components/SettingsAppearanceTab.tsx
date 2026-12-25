import { designTokens, toPersianDigits, type AccentThemeId } from '@sayeh/shared';
import { Button, Input } from 'glisse';
import { Crown, Palette, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { QuickReplyItem, UserSettings } from '../types';
import { AccordionSection } from './SettingsAccordion';
import { GlassCard } from './UiPrimitives';

export interface SettingsAppearanceTabProps {
  settings: UserSettings;
  isPro: boolean;
  quickReplies: QuickReplyItem[];
  newQuickReply: string;
  setNewQuickReply: (v: string) => void;
  setError: (msg: string | null) => void;
  onPatchSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onAddQuickReply: (text: string) => Promise<void>;
  onDeleteQuickReply: (id: string) => Promise<void>;
}

export function SettingsAppearanceTab(p: SettingsAppearanceTabProps) {
  const { settings, isPro, quickReplies, newQuickReply, setNewQuickReply, setError } = p;
  const props = { settings };
  const stars = { isPro };
  const handlePatchSettings = p.onPatchSettings;
  const apiClient = {
    addQuickReply: p.onAddQuickReply,
    deleteQuickReply: p.onDeleteQuickReply,
  };

  return (
    <div className="stack">
      <GlassCard className="row-between">
        <div>
          <strong>زبان مینی‌اپ</strong>
          <div className="text-secondary" style={{ fontSize: 12 }}>
            {props.settings.language === 'fa' ? 'فارسی (RTL)' : 'English (LTR)'}
          </div>
        </div>
        <div className="row">
          <button
            type="button"
            className={`filter-pill ${props.settings.language === 'fa' ? 'filter-pill--active' : ''}`}
            onClick={() => {
              void handlePatchSettings({ language: 'fa' });
            }}
          >
            فارسی
          </button>
          <button
            type="button"
            className={`filter-pill ${props.settings.language === 'en' ? 'filter-pill--active' : ''}`}
            onClick={() => {
              void handlePatchSettings({ language: 'en' });
            }}
          >
            EN
          </button>
        </div>
      </GlassCard>

      <AccordionSection
        title="رنگ تم مینی‌اپ"
        subtitle="انتخاب تم رنگی و تم‌های اختصاصی Pro"
        icon={<Palette size={16} />}
        defaultOpen
      >
        <div className="theme-swatch-row">
          {(Object.keys(designTokens.accentThemes) as AccentThemeId[]).map((themeId) => {
            const t = designTokens.accentThemes[themeId];
            const active = props.settings.accentTheme === themeId;
            const lockedPro = 'isPro' in t && t.isPro && !stars.isPro;
            return (
              <button
                key={themeId}
                type="button"
                className={`theme-swatch ${active ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  if (lockedPro) {
                    setError('این تم ویژه کاربران Sayeh Pro است.');
                    return;
                  }
                  void handlePatchSettings({ accentTheme: themeId });
                }}
              >
                <span className="theme-swatch__dot" style={{ background: t.primary }} />
                <span>{t.label}</span>
                {lockedPro ? <Crown size={12} className="text-accent" /> : null}
              </button>
            );
          })}
        </div>
      </AccordionSection>

      <AccordionSection
        title={`پاسخ‌های آماده (${toPersianDigits(quickReplies.length)}/۸)`}
        subtitle="دکمه‌های ارسال سریع در صفحه پیام‌ها"
        icon={<Sparkles size={16} />}
      >
        <div className="row">
          <Input
            value={newQuickReply}
            onValueChange={setNewQuickReply}
            placeholder="مثلاً: ممنون از انرژی خوبت"
            style={{ flex: 1 }}
          />
          <Button
            variant="filled"
            icon={<Plus size={15} />}
            disabled={!newQuickReply.trim()}
            onClick={() => {
              void apiClient.addQuickReply(newQuickReply.trim());
            }}
          >
            افزودن
          </Button>
        </div>
        <div className="row">
          {quickReplies.map((qr) => (
            <Button
              key={qr.id}
              size="sm"
              variant="glass"
              icon={<Trash2 size={13} />}
              onClick={() => {
                void apiClient.deleteQuickReply(qr.id);
              }}
            >
              {qr.text}
            </Button>
          ))}
        </div>
      </AccordionSection>
    </div>
  );
}

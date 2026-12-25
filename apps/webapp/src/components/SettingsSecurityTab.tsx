import { formatAnonymousAlias, toPersianDigits } from '@sayeh/shared';
import { Button, Input, Switch } from 'glisse';
import { Bell, Lock, Moon, Plus, Radio, Shield, ShieldCheck, Trash2 } from 'lucide-react';
import type { BlockedAliasItem, BlockedWordItem, UserSettings } from '../types';
import { AccordionSection } from './SettingsAccordion';
import { EmptyState, GlassCard } from './UiPrimitives';

const MEDIA_TOGGLES: {
  key: 'allowPhoto' | 'allowVoice' | 'allowVideo' | 'allowSticker' | 'allowAudio' | 'allowDocument';
  label: string;
}[] = [
  { key: 'allowPhoto', label: 'دریافت عکس' },
  { key: 'allowVoice', label: 'دریافت ویس' },
  { key: 'allowVideo', label: 'دریافت ویدیو' },
  { key: 'allowSticker', label: 'دریافت استیکر' },
  { key: 'allowAudio', label: 'دریافت فایل صوتی' },
  { key: 'allowDocument', label: 'دریافت سند و فایل' },
];

const SECURITY_TOGGLES: {
  key: 'blockLinks' | 'gateNewSenders' | 'raidProtection' | 'anonymizeVoice';
  label: string;
  desc: string;
}[] = [
  { key: 'blockLinks', label: 'مسدودسازی پیام‌های حاوی لینک', desc: 'جلوگیری از اسپم تبلیغاتی' },
  { key: 'gateNewSenders', label: 'دروازه فرستنده جدید', desc: 'نیاز به تأیید دستی پیام اول' },
  { key: 'raidProtection', label: 'محافظت ضد هجوم (Raid)', desc: 'مکث خودکار لینک در هجوم پیام' },
  { key: 'anonymizeVoice', label: 'تغییر صدای ویس', desc: 'تغییر زیر و بمی ویس هنگام پخش' },
];

export interface SettingsSecurityTabProps {
  subTab: 'notifications' | 'security';
  settings: UserSettings;
  autoReplyDraft: string;
  setAutoReplyDraft: (v: string) => void;
  pinEnabled: boolean;
  setPinEnabled: (v: boolean) => void;
  pinDraft: string;
  setPinDraft: (v: string) => void;
  words: BlockedWordItem[];
  maxWords: number;
  newWord: string;
  setNewWord: (v: string) => void;
  blocked: BlockedAliasItem[];
  setFeedback: (v: string) => void;
  onPatchSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onAddWord: () => Promise<void>;
  onDeleteWord: (id: string) => Promise<void>;
  onToggleBlockAlias: (aliasId: string) => Promise<void>;
  onSetPin: (pin: string) => Promise<void>;
  onClearPin: () => void;
}

export function SettingsSecurityTab(p: SettingsSecurityTabProps) {
  const {
    subTab,
    settings,
    autoReplyDraft,
    setAutoReplyDraft,
    pinEnabled,
    setPinEnabled,
    pinDraft,
    setPinDraft,
    words,
    maxWords,
    newWord,
    setNewWord,
    blocked,
    setFeedback,
  } = p;
  const quietEnabled = settings.quietStartHour !== null && settings.quietEndHour !== null;
  const props = { settings };
  const handlePatchSettings = p.onPatchSettings;
  const handleAddWord = p.onAddWord;
  const apiClient = {
    deleteBlockedWord: p.onDeleteWord,
    toggleBlockAlias: p.onToggleBlockAlias,
  };
  const load = () => Promise.resolve(undefined);

  return (
    <>
      {subTab === 'notifications' ? (
        <div className="stack">
          <GlassCard className="row-between">
            <div className="row" style={{ flexWrap: 'nowrap', flex: 1, minWidth: 0 }}>
              <Moon size={16} className="text-accent" style={{ flexShrink: 0 }} />
              <div>
                <strong>ساعت سکوت شبانه (۱ تا ۸ صبح)</strong>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  پیام‌ها ذخیره می‌شوند، فقط نوتیفیکیشن نمی‌آید
                </div>
              </div>
            </div>
            <Switch
              checked={quietEnabled}
              aria-label="ساعت سکوت"
              onCheckedChange={(checked) => {
                void handlePatchSettings(
                  checked
                    ? { quietStartHour: 1, quietEndHour: 8 }
                    : { quietStartHour: null, quietEndHour: null },
                );
              }}
            />
          </GlassCard>

          <AccordionSection
            title="پاسخ خودکار (حالت سفر / Away)"
            subtitle={props.settings.autoReplyEnabled ? 'فعال' : 'غیرفعال'}
            icon={<Bell size={16} />}
            defaultOpen
          >
            <div className="row-between">
              <span style={{ fontSize: 13 }}>ارسال پاسخ آماده هنگام دریافت پیام جدید</span>
              <Switch
                checked={props.settings.autoReplyEnabled}
                aria-label="پاسخ خودکار"
                onCheckedChange={(checked) => {
                  void handlePatchSettings({ autoReplyEnabled: checked });
                }}
              />
            </div>
            <div className="row">
              <Input
                value={autoReplyDraft}
                onValueChange={setAutoReplyDraft}
                placeholder="مثلاً: الان آنلاین نیستم، امشب می‌خونمت!"
                style={{ flex: 1 }}
              />
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  void handlePatchSettings({ autoReplyText: autoReplyDraft.trim() || null });
                }}
              >
                ذخیره
              </Button>
            </div>
          </AccordionSection>

          <AccordionSection
            title="نوع پیام‌های مجاز"
            subtitle="کنترل دریافت عکس، ویس، ویدیو و فایل"
            icon={<Radio size={16} />}
            defaultOpen
          >
            {MEDIA_TOGGLES.map((item) => (
              <div key={item.key} className="row-between">
                <span style={{ fontSize: 13 }}>{item.label}</span>
                <Switch
                  checked={props.settings[item.key]}
                  aria-label={item.label}
                  onCheckedChange={(checked) => {
                    void handlePatchSettings({ [item.key]: checked });
                  }}
                />
              </div>
            ))}
          </AccordionSection>
        </div>
      ) : null}

      {/* ── Tab 4: امنیت (Security) ── */}
      {subTab === 'security' ? (
        <div className="stack">
          <AccordionSection
            title="قفل امنیتی مینی‌اپ (PIN / بیومتریک)"
            subtitle={pinEnabled ? 'قفل ۴ رقمی فعال است' : 'تنظیم رمز ۴ رقمی برای این دستگاه'}
            icon={<Lock size={16} />}
            defaultOpen
          >
            {pinEnabled ? (
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  p.onClearPin();
                  setPinEnabled(false);
                  setFeedback('قفل رمز برداشته شد.');
                }}
              >
                غیرفعال‌کردن قفل رمز
              </Button>
            ) : (
              <div className="row">
                <Input
                  value={pinDraft}
                  onValueChange={(v) => {
                    setPinDraft(v.replace(/\D/g, '').slice(0, 4));
                  }}
                  placeholder="رمز ۴ رقمی (مثلاً 1234)"
                  style={{ flex: 1 }}
                />
                <Button
                  size="sm"
                  variant="filled"
                  disabled={pinDraft.length !== 4}
                  onClick={() => {
                    void p.onSetPin(pinDraft).then(() => {
                      setPinEnabled(true);
                      setPinDraft('');
                      setFeedback('قفل امنیتی ۴ رقمی فعال شد.');
                    });
                  }}
                >
                  فعال‌سازی
                </Button>
              </div>
            )}
          </AccordionSection>

          <AccordionSection
            title="محافظت هوشمند و ضداسپم"
            subtitle="دروازه تأیید، ضدهجوم، ضدلینک و تغییر صدای ویس"
            icon={<ShieldCheck size={16} />}
            defaultOpen
          >
            {SECURITY_TOGGLES.map((item) => (
              <div key={item.key} className="row-between">
                <div>
                  <strong style={{ fontSize: 13 }}>{item.label}</strong>
                  <div className="text-secondary" style={{ fontSize: 11 }}>
                    {item.desc}
                  </div>
                </div>
                <Switch
                  checked={props.settings[item.key]}
                  aria-label={item.label}
                  onCheckedChange={(checked) => {
                    void handlePatchSettings({ [item.key]: checked });
                  }}
                />
              </div>
            ))}
          </AccordionSection>

          <AccordionSection
            title={`فیلتر کلمات ممنوعه (${toPersianDigits(words.length)}/${toPersianDigits(maxWords)})`}
            subtitle="مسدودسازی خودکار پیام‌های دارای این کلمات"
            icon={<Shield size={16} />}
          >
            <div className="row">
              <Input
                value={newWord}
                onValueChange={setNewWord}
                placeholder="کلمه یا عبارت ممنوعه..."
                style={{ flex: 1 }}
              />
              <Button
                variant="filled"
                icon={<Plus size={15} />}
                disabled={!newWord.trim()}
                onClick={() => {
                  void handleAddWord();
                }}
              >
                افزودن
              </Button>
            </div>
            {words.length === 0 ? (
              <p className="text-secondary" style={{ margin: 0, fontSize: 12 }}>
                هنوز کلمه‌ای اضافه نشده است.
              </p>
            ) : (
              <div className="row">
                {words.map((w) => (
                  <Button
                    key={w.id}
                    size="sm"
                    variant="glass"
                    icon={<Trash2 size={13} />}
                    onClick={() => {
                      void apiClient.deleteBlockedWord(w.id).then(load);
                    }}
                  >
                    {w.word}
                  </Button>
                ))}
              </div>
            )}
          </AccordionSection>

          <AccordionSection
            title={`فرستنده‌های بلاک‌شده (${toPersianDigits(blocked.length)})`}
            subtitle="مدیریت افراد مسدودشده بدون نمایش هویت"
            icon={<Shield size={16} />}
          >
            {blocked.length === 0 ? (
              <EmptyState title="لیست بلاک‌شده‌ها خالی است." />
            ) : (
              blocked.map((item) => (
                <div key={item.aliasId} className="row-between">
                  <strong>{formatAnonymousAlias(item.aliasNumber)}</strong>
                  <Button
                    size="sm"
                    variant="glass"
                    onClick={() => {
                      void apiClient.toggleBlockAlias(item.aliasId).then(load);
                    }}
                  >
                    رفع بلاک
                  </Button>
                </div>
              ))
            )}
          </AccordionSection>
        </div>
      ) : null}
    </>
  );
}

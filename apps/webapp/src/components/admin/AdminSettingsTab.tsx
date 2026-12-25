import { type FeatureFlags } from '@sayeh/shared';
import { Button, Input, Switch } from 'glisse';
import { Flag, MessageSquareText, Send, Wrench } from 'lucide-react';
import { apiClient } from '../../api/client';
import type {
  AutoModRules,
  DynamicCopyConfig,
  PaymentGatewayConfig,
  StorePackageItem,
  TenantBotItem,
  TopicLogConfig,
} from '../../types';
import {
  AdminGatewaysSection,
  AdminPackagesSection,
  AdminRolesSection,
} from '../AdminFinancePanels';
import { AdminAutoModSection, AdminCmsSection, AdminTenantsSection } from '../AdminOpsExtras';
import { GlassCard, SectionHeader } from '../UiPrimitives';

export type SettingsSection =
  | 'general'
  | 'packages'
  | 'gateways'
  | 'tenants'
  | 'roles'
  | 'flags'
  | 'automod'
  | 'cms'
  | 'topics';

const FLAG_LABELS: { key: keyof FeatureFlags; label: string; desc: string }[] = [
  { key: 'requireSponsorJoin', label: 'عضویت اجباری اسپانسر', desc: 'کاربران Pro معاف هستند' },
  { key: 'allowVoice', label: 'پیام‌های صوتی (Voice)', desc: 'امکان ارسال ویس' },
  { key: 'allowPhoto', label: 'پیام‌های تصویری (Photo)', desc: 'امکان ارسال عکس' },
  { key: 'allowReveal', label: 'درخواست آشکارسازی', desc: 'درخواست محترمانه و رضایت‌محور' },
  { key: 'allowPolls', label: 'نظرسنجی‌های ناشناس', desc: 'ساخت و رأی‌گیری نظرسنجی' },
  { key: 'allowRegistration', label: 'ثبت‌نام کاربر جدید', desc: 'بستن موقت عضویت در زمان هجوم' },
  { key: 'allowStarsTips', label: 'انعام و Stars', desc: 'انعام پیام و اشتراک Sayeh Pro' },
];

export interface AdminSettingsTabProps {
  settingsSection: SettingsSection;
  setSettingsSection: (s: SettingsSection) => void;
  maintenance: boolean;
  setMaintenance: (v: boolean) => void;
  packages: StorePackageItem[];
  gateways: PaymentGatewayConfig | null;
  setGateways: (g: PaymentGatewayConfig) => void;
  roles: {
    telegramId: string;
    role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
    label: string;
  }[];
  tenants: TenantBotItem[];
  flags: FeatureFlags | null;
  setFlags: (f: FeatureFlags) => void;
  autoMod: AutoModRules | null;
  setAutoMod: (a: AutoModRules) => void;
  cms: DynamicCopyConfig | null;
  setCms: (c: DynamicCopyConfig) => void;
  topics: TopicLogConfig | null;
  setTopics: (t: TopicLogConfig) => void;
  setFeedback: (msg: string) => void;
  loadAll: () => Promise<void>;
}

export function AdminSettingsTab(p: AdminSettingsTabProps) {
  const {
    settingsSection,
    setSettingsSection,
    maintenance,
    setMaintenance,
    packages,
    gateways,
    setGateways,
    roles,
    tenants,
    flags,
    setFlags,
    autoMod,
    setAutoMod,
    cms,
    setCms,
    topics,
    setTopics,
    setFeedback,
    loadAll,
  } = p;
  return (
    <>
      <div className="stack">
        <SectionHeader title="تنظیمات کل سیستم" />
        <div className="chip-wrap">
          {(
            [
              ['general', 'عمومی'],
              ['packages', 'بسته‌ها'],
              ['gateways', 'درگاه‌ها'],
              ['tenants', 'ربات‌ها'],
              ['roles', 'نقش‌ها'],
              ['flags', 'فلگ‌ها'],
              ['automod', 'ضداسپم'],
              ['cms', 'متن‌ها'],
              ['topics', 'تاپیک‌ها'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-pill ${settingsSection === id ? 'filter-pill--active' : ''}`}
              onClick={() => {
                setSettingsSection(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {settingsSection === 'general' ? (
          <div className="stack">
            <GlassCard className="row-between">
              <div className="row">
                <Wrench size={16} className="text-accent" />
                <div>
                  <strong>حالت تعمیرات (Maintenance)</strong>
                  <div className="text-secondary" style={{ fontSize: 12 }}>
                    {maintenance ? 'بات برای کاربران عادی متوقف است' : 'بات برای همه فعال است'}
                  </div>
                </div>
              </div>
              <Switch
                checked={maintenance}
                aria-label="حالت تعمیرات"
                onCheckedChange={(checked) => {
                  void apiClient.setAdminConfig({ maintenanceMode: checked }).then((res) => {
                    setMaintenance(res.maintenanceMode);
                    setFeedback(checked ? 'حالت تعمیرات فعال شد.' : 'حالت تعمیرات غیرفعال شد.');
                  });
                }}
              />
            </GlassCard>
            <GlassCard className="stack">
              <strong style={{ fontSize: 13 }}>مدیریت ربات‌های اختصاصی (Multi-Tenant)</strong>
              <div className="text-secondary" style={{ fontSize: 12, lineHeight: 1.7 }}>
                معماری آماده اتصال به دامنه HTTPS و Webhook است. با فعال‌سازی حالت ابری، کاربران
                می‌توانند توکن BotFather خودشان را با رمزنگاری AES-256-GCM متصل کنند و زیر قوانین
                سراسری سایه مدیریت شوند.
              </div>
            </GlassCard>
          </div>
        ) : null}

        {settingsSection === 'packages' ? (
          <AdminPackagesSection
            packages={packages}
            onReload={loadAll}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'gateways' && gateways ? (
          <AdminGatewaysSection
            gateways={gateways}
            onChange={setGateways}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'roles' ? (
          <AdminRolesSection
            roles={roles}
            onReload={loadAll}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'tenants' ? (
          <AdminTenantsSection
            tenants={tenants}
            onReload={loadAll}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'flags' && flags ? (
          <div className="stack">
            <SectionHeader
              title={
                <span className="row" style={{ gap: 6 }}>
                  <Flag size={15} className="text-accent" />
                  <span>Feature Flags (بدون نیاز به ری‌استارت)</span>
                </span>
              }
            />
            <GlassCard className="stack">
              {FLAG_LABELS.map((item) => (
                <div key={item.key} className="row-between">
                  <div>
                    <strong style={{ fontSize: 13 }}>{item.label}</strong>
                    <div className="text-secondary" style={{ fontSize: 11 }}>
                      {item.desc}
                    </div>
                  </div>
                  <Switch
                    checked={flags[item.key]}
                    aria-label={item.label}
                    onCheckedChange={(checked) => {
                      void apiClient
                        .setAdminConfig({ featureFlags: { [item.key]: checked } })
                        .then((res) => {
                          setFlags(res.featureFlags);
                          setFeedback(`وضعیت «${item.label}» ذخیره شد.`);
                        });
                    }}
                  />
                </div>
              ))}
            </GlassCard>
          </div>
        ) : null}

        {settingsSection === 'automod' && autoMod ? (
          <AdminAutoModSection
            rules={autoMod}
            onChange={setAutoMod}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'cms' && cms ? (
          <AdminCmsSection
            copy={cms}
            onChange={setCms}
            onNotify={(msg) => {
              setFeedback(msg);
            }}
          />
        ) : null}

        {settingsSection === 'topics' && topics ? (
          <div className="stack">
            <SectionHeader
              title={
                <span className="row" style={{ gap: 6 }}>
                  <MessageSquareText size={15} className="text-accent" />
                  <span>سوپرگروه و تاپیک‌های مدیریت</span>
                </span>
              }
            />
            <GlassCard className="stack">
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: 13 }}>ارسال خودکار رویدادها به تاپیک</strong>
                  <div className="text-secondary" style={{ fontSize: 11 }}>
                    فقط گزارش‌ها، اسپم خودکار، پرداخت‌ها و سلامت سیستم — بدون نمایش پیام خصوصی
                    کاربران.
                  </div>
                </div>
                <Switch
                  checked={topics.enabled}
                  aria-label="فعال‌سازی تاپیک‌ها"
                  onCheckedChange={(checked) => {
                    void apiClient.patchAdminTopics({ enabled: checked }).then(setTopics);
                  }}
                />
              </div>
              <div className="stack" style={{ gap: 4 }}>
                <label className="text-secondary" style={{ fontSize: 11 }}>
                  آیدی عددی سوپرگروه (مثال: <span className="handle-ltr">-1001234567890</span>)
                </label>
                <Input
                  value={topics.logGroupId ?? ''}
                  onValueChange={(v) => {
                    setTopics({ ...topics, logGroupId: v || null });
                  }}
                  placeholder="-1001234567890"
                  dir="ltr"
                />
              </div>
              <div className="health-grid">
                <Input
                  value={topics.reportsTopicId ? String(topics.reportsTopicId) : ''}
                  onValueChange={(v) => {
                    setTopics({
                      ...topics,
                      reportsTopicId: Number(v) > 0 ? Number(v) : null,
                    });
                  }}
                  placeholder="Topic گزارش‌ها"
                />
                <Input
                  value={topics.spamTopicId ? String(topics.spamTopicId) : ''}
                  onValueChange={(v) => {
                    setTopics({
                      ...topics,
                      spamTopicId: Number(v) > 0 ? Number(v) : null,
                    });
                  }}
                  placeholder="Topic اسپم"
                />
                <Input
                  value={topics.paymentsTopicId ? String(topics.paymentsTopicId) : ''}
                  onValueChange={(v) => {
                    setTopics({
                      ...topics,
                      paymentsTopicId: Number(v) > 0 ? Number(v) : null,
                    });
                  }}
                  placeholder="Topic پرداخت‌ها"
                />
                <Input
                  value={topics.systemTopicId ? String(topics.systemTopicId) : ''}
                  onValueChange={(v) => {
                    setTopics({
                      ...topics,
                      systemTopicId: Number(v) > 0 ? Number(v) : null,
                    });
                  }}
                  placeholder="Topic سیستم"
                />
              </div>
              <div className="row">
                <Button
                  variant="filled"
                  onClick={() => {
                    void apiClient.patchAdminTopics(topics).then(() => {
                      setFeedback('تنظیمات تاپیک‌ها ذخیره شد.');
                    });
                  }}
                >
                  ذخیره تنظیمات
                </Button>
                <Button
                  variant="glass"
                  icon={<Send size={13} />}
                  onClick={() => {
                    void apiClient.testAdminTopics().then((res) => {
                      setFeedback(
                        res.ok
                          ? 'پیام تستی به تاپیک سیستم ارسال شد!'
                          : 'ابتدا تاپیک‌ها را فعال و آیدی گروه را وارد کن.',
                      );
                    });
                  }}
                >
                  تست اتصال
                </Button>
              </div>
            </GlassCard>
          </div>
        ) : null}
      </div>
    </>
  );
}

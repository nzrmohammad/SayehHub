import { toPersianDigits } from '@sayeh/shared';
import { Check, Crown, ShieldAlert } from 'lucide-react';

export interface SettingsProfileHeroProps {
  displayName?: string;
  username?: string;
  photoUrl?: string;
  acceptsMessages: boolean;
  phoneVerified: boolean;
  botUsername?: string;
  isPro: boolean;
  completionPct: number;
}

export function SettingsProfileHero(props: SettingsProfileHeroProps) {
  const heroName = props.displayName ?? 'کاربر سایه';
  const heroInitial = heroName.slice(0, 1).toUpperCase();
  const completionPct = props.completionPct;

  return (
    <section className="profile-hero">
      <div className="profile-hero__avatar-wrap">
        {props.photoUrl ? (
          <img src={props.photoUrl} alt={heroName} className="profile-hero__avatar" />
        ) : (
          <div className="profile-hero__avatar">{heroInitial}</div>
        )}
        {props.phoneVerified ? (
          <span className="profile-hero__check" aria-label="حساب تأییدشده">
            <Check size={13} strokeWidth={3} />
          </span>
        ) : null}
      </div>

      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        <span className="profile-hero__name">{heroName}</span>
        {props.username ? (
          <span className="profile-hero__handle handle-ltr">@{props.username}</span>
        ) : null}
      </div>

      <div className="profile-hero__badges">
        <span className={`hero-pill ${props.acceptsMessages ? '' : 'hero-pill--muted'}`}>
          ● {props.acceptsMessages ? 'کاربر فعال' : 'دریافت متوقف'}
        </span>
        {props.isPro ? (
          <span className="hero-pill hero-pill--pro">
            <Crown size={12} /> Sayeh Pro
          </span>
        ) : props.phoneVerified ? (
          <span className="hero-pill">
            <Check size={12} /> حساب تأییدشده
          </span>
        ) : (
          <a
            href={`https://t.me/${props.botUsername ?? 'SayehHubBot'}?start=verify`}
            target="_blank"
            rel="noreferrer"
            className="hero-pill hero-pill--muted"
            style={{ textDecoration: 'none' }}
          >
            <ShieldAlert size={12} /> تأییدنشده • اشتراک شماره
          </a>
        )}
      </div>

      <div className="hero-progress">
        <div className="row-between" style={{ fontSize: 12 }}>
          <strong>تکمیل پروفایل</strong>
          <span className="text-accent" style={{ fontWeight: 700 }}>
            {toPersianDigits(completionPct)}٪
          </span>
        </div>
        <div className="poll-bar-track">
          <div className="poll-bar-fill" style={{ width: `${String(completionPct)}%` }} />
        </div>
      </div>
    </section>
  );
}

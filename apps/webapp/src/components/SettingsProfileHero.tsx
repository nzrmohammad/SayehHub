import { toPersianDigits } from '@sayeh/shared';
import { Check, Crown } from 'lucide-react';

export interface SettingsProfileHeroProps {
  displayName?: string;
  username?: string;
  photoUrl?: string;
  acceptsMessages: boolean;
  isPro: boolean;
  completionPct: number;
}

export function SettingsProfileHero(props: SettingsProfileHeroProps) {
  const heroName = props.displayName ?? 'کاربر سایه';
  const heroInitial = heroName.slice(0, 1).toUpperCase();
  const stars = { isPro: props.isPro };
  const completionPct = props.completionPct;

  return (
    <section className="profile-hero">
      <div className="profile-hero__avatar-wrap">
        {props.photoUrl ? (
          <img src={props.photoUrl} alt={heroName} className="profile-hero__avatar" />
        ) : (
          <div className="profile-hero__avatar">{heroInitial}</div>
        )}
        <span className="profile-hero__check" aria-hidden="true">
          <Check size={13} strokeWidth={3} />
        </span>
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
        {stars.isPro ? (
          <span className="hero-pill hero-pill--pro">
            <Crown size={12} /> Sayeh Pro
          </span>
        ) : (
          <span className="hero-pill">
            <Check size={12} /> حساب تأییدشده
          </span>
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

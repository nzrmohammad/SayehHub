import { Button } from 'glisse';
import { Fingerprint, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';

const PIN_KEY = 'sayeh_app_pin_hash';

function simpleHash(pin: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < pin.length; i += 1) {
    h ^= pin.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `pin_${(h >>> 0).toString(16)}`;
}

export function hasAppPin(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_KEY));
  } catch {
    return false;
  }
}

export function saveAppPin(pin: string | null): void {
  try {
    if (!pin) {
      localStorage.removeItem(PIN_KEY);
    } else {
      localStorage.setItem(PIN_KEY, simpleHash(pin));
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface BiometricApi {
  isInited?: boolean;
  isBiometricAvailable?: boolean;
  init?: (cb?: () => void) => void;
  authenticate?: (params: { reason?: string }, cb: (ok: boolean) => void) => void;
}

function getTelegramBiometric(): BiometricApi | undefined {
  const tg = (window as unknown as { Telegram?: { WebApp?: { BiometricManager?: BiometricApi } } })
    .Telegram?.WebApp?.BiometricManager;
  return tg;
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    const bio = getTelegramBiometric();
    if (!bio?.init) return;
    bio.init(() => {
      setBioAvailable(Boolean(bio.isBiometricAvailable));
    });
  }, []);

  const tryUnlock = (nextPin: string) => {
    const saved = localStorage.getItem(PIN_KEY);
    if (saved && simpleHash(nextPin) === saved) {
      setError(false);
      onUnlock();
      return;
    }
    setError(true);
    setPin('');
  };

  const pushDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const next = `${pin}${digit}`;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      setTimeout(() => {
        tryUnlock(next);
      }, 90);
    }
  };

  const handleBiometric = () => {
    const bio = getTelegramBiometric();
    bio?.authenticate?.({ reason: 'ورود امن به صندوق سایه' }, (ok) => {
      if (ok) onUnlock();
    });
  };

  return (
    <div className="lock-screen">
      <div className="lock-screen__card glass-card">
        <div className="lock-screen__icon">
          <Lock size={26} />
        </div>
        <h2 style={{ margin: 0, fontSize: 18 }}>قفل صندوق سایه</h2>
        <p className="text-secondary" style={{ margin: '4px 0 0', fontSize: 13 }}>
          {error ? 'رمز اشتباه است، دوباره تلاش کن' : 'رمز ۴ رقمی خود را وارد کن'}
        </p>

        <div className="pin-dots" aria-label="وضعیت رمز">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`pin-dot ${i < pin.length ? 'pin-dot--filled' : ''} ${error ? 'pin-dot--error' : ''}`}
            />
          ))}
        </div>

        <div className="pin-pad" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              className="pin-key"
              onClick={() => {
                pushDigit(d);
              }}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            className="pin-key pin-key--muted"
            onClick={() => {
              setPin((p) => p.slice(0, -1));
            }}
          >
            ⌫
          </button>
          <button
            type="button"
            className="pin-key"
            onClick={() => {
              pushDigit('0');
            }}
          >
            0
          </button>
          {bioAvailable ? (
            <button
              type="button"
              className="pin-key"
              onClick={handleBiometric}
              aria-label="بیومتریک"
            >
              <Fingerprint size={18} />
            </button>
          ) : (
            <span />
          )}
        </div>

        {bioAvailable ? (
          <Button
            variant="glass"
            size="sm"
            icon={<Fingerprint size={14} />}
            onClick={handleBiometric}
          >
            باز کردن با اثر انگشت / Face ID
          </Button>
        ) : null}
      </div>
    </div>
  );
}

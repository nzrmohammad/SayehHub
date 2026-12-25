import { describe, expect, it } from 'vitest';
import { parseDepositSms } from './bank-sms-parser.js';

describe('parseDepositSms', () => {
  it('parses Persian Rial deposit SMS and converts to Toman', () => {
    const parsed = parseDepositSms('واریز به حساب مبلغ ۵۰۰,۰۰۰ ریال از کارت ۶۰۳۷');
    expect(parsed?.amountToman).toBe(50_000);
    expect(parsed?.isRialConverted).toBe(true);
  });

  it('parses unique-amount Toman deposit SMS', () => {
    const parsed = parseDepositSms('انتقال به حساب شما +50,137 تومان');
    expect(parsed?.amountToman).toBe(50_137);
    expect(parsed?.isRialConverted).toBe(false);
  });

  it('rejects withdrawal SMS and ignores +98 phone numbers', () => {
    expect(parseDepositSms('برداشت مبلغ ۲۰۰,۰۰۰ ریال خرید')).toBeNull();
    expect(parseDepositSms('برداشت ۵۰,۰۰۰ تومان - انتقال به کارت ۶۰۳۷')).toBeNull();
    expect(parseDepositSms('تماس از +989123456789')).toBeNull();
  });
});

/**
 * TypeScript port of the battle-tested Iranian bank deposit SMS parser
 * from Multi_Downloader (`bank_sms_parser.py`).
 */

const PERSIAN_ARABIC_DIGITS: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

const STRONG_DEPOSIT_KEYWORDS = ['واریز', 'بستانکار', 'مبلغ+', 'افزایش موجودی'];
const DEPOSIT_KEYWORDS = [...STRONG_DEPOSIT_KEYWORDS, 'انتقال به'];
const WITHDRAW_KEYWORDS = ['برداشت', 'کسر', 'خرید', 'انتقال از', 'بدهکار'];

const PLUS_AMOUNT_RE =
  /(?:^|[\s:])\+\s*(?!98\d{8,11}\b)([0-9][0-9,]{3,})(?:\s*(ریال|تومان|rial|toman))?(?=\s|$)/gi;
const LABELED_AMOUNT_RE =
  /(?:مبلغ|واریز|بستانکار)\s*[:+-]?\s*([0-9][0-9,]{3,})(?:\s*(ریال|تومان|rial|toman))?/gi;
const UNIT_AMOUNT_RE = /([0-9][0-9,]{3,})\s*(ریال|تومان|rial|toman)/gi;
const AMOUNT_RE = /([0-9][0-9,]{3,})(?:\s*(ریال|تومان|rial|toman))?/gi;
const RIAL_RE = /ریال|rial/i;
const TOMAN_RE = /تومان|toman/i;

export interface ParsedBankSMS {
  amountToman: number;
  isRialConverted: boolean;
  rawText: string;
}

function normalizeDigits(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_ARABIC_DIGITS[ch] ?? ch);
}

function pickAmountAndUnit(norm: string): { value: number; unit: string } | null {
  for (const base of [PLUS_AMOUNT_RE, LABELED_AMOUNT_RE, UNIT_AMOUNT_RE, AMOUNT_RE]) {
    const pattern = new RegExp(base.source, base.flags);
    for (const match of norm.matchAll(pattern)) {
      const rawNum = match[1];
      if (!rawNum) continue;
      const val = Number(rawNum.replaceAll(',', ''));
      if (Number.isFinite(val) && val >= 1_000 && val <= 5_000_000_000) {
        return { value: Math.floor(val), unit: (match[2] ?? '').trim() };
      }
    }
  }
  return null;
}

/**
 * Extracts deposit amount in Toman from an Iranian bank deposit SMS.
 * Returns null if the SMS is a withdrawal, phone-number noise (+98...), or unrecognized.
 */
export function parseDepositSms(text: string): ParsedBankSMS | null {
  if (!text.trim()) return null;
  const norm = normalizeDigits(text.trim());

  const hasStrongDeposit =
    STRONG_DEPOSIT_KEYWORDS.some((kw) => norm.includes(kw)) ||
    new RegExp(PLUS_AMOUNT_RE.source, 'i').test(norm);
  const hasDeposit = hasStrongDeposit || DEPOSIT_KEYWORDS.some((kw) => norm.includes(kw));
  const hasWithdraw = WITHDRAW_KEYWORDS.some((kw) => norm.includes(kw));
  // Guard against outgoing transfer SMS like "برداشت ... انتقال به کارت ..."
  if (hasWithdraw && !hasStrongDeposit) return null;
  if (!hasDeposit) return null;

  const picked = pickAmountAndUnit(norm);
  if (!picked) return null;

  const isRial = picked.unit
    ? RIAL_RE.test(picked.unit)
    : RIAL_RE.test(norm) && !TOMAN_RE.test(norm);
  const amountToman = isRial ? Math.floor(picked.value / 10) : picked.value;
  if (amountToman <= 0) return null;

  return { amountToman, isRialConverted: isRial, rawText: norm.slice(0, 240) };
}

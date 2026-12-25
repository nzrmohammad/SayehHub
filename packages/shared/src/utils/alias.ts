const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;

export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/**
 * Formats a recipient-scoped anonymous sender label (e.g. `ناشناس #۱۴`).
 */
export function formatAnonymousAlias(aliasNumber: number): string {
  return `ناشناس #${toPersianDigits(aliasNumber)}`;
}

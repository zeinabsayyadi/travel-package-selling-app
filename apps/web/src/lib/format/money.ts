const wholeTomanFormatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
const persianDigits = '۰۱۲۳۴۵۶۷۸۹';

export function formatMoney(amount: string, currencyCode: string): string {
  if (!/^\-?\d+$/.test(amount)) return 'قیمت نامشخص';
  let value: bigint;
  try {
    value = BigInt(amount);
  } catch {
    return 'قیمت نامشخص';
  }

  if (currencyCode === 'TOM') return `${wholeTomanFormatter.format(value)} تومان`;

  const currency = currencyCode.trim().toUpperCase();
  let fractionDigits: number;
  try {
    fractionDigits =
      new Intl.NumberFormat('en', {
        style: 'currency',
        currency,
      }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return `${wholeTomanFormatter.format(value)} ${currency || 'واحد'}`;
  }

  const zero = BigInt(0);
  const negative = value < zero;
  const absolute = negative ? -value : value;
  const divisor = BigInt(10) ** BigInt(fractionDigits);
  const whole = absolute / divisor;
  const remainder = absolute % divisor;
  const sign = negative ? '−' : '';
  const localizedWhole = wholeTomanFormatter.format(whole);
  const code = currency || 'واحد';
  if (fractionDigits === 0 || remainder === zero) return `${sign}${localizedWhole} ${code}`;

  const fraction = remainder.toString().padStart(fractionDigits, '0');
  const localizedFraction = [...fraction]
    .map((digit) => persianDigits[digit.charCodeAt(0) - 48])
    .join('');
  return `${sign}${localizedWhole}٫${localizedFraction} ${code}`;
}

const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
const arabicDigits = '٠١٢٣٤٥٦٧٨٩';

function latinizeDigits(value: string): string {
  return [...value].map((character) => {
    const persianIndex = persianDigits.indexOf(character);
    if (persianIndex >= 0) return String(persianIndex);
    const arabicIndex = arabicDigits.indexOf(character);
    return arabicIndex >= 0 ? String(arabicIndex) : character;
  }).join('');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeIranianPhone(phone: string): string | null {
  let normalized = latinizeDigits(phone).replace(/[\s()-]/g, '');
  if (normalized.startsWith('00')) normalized = `+${normalized.slice(2)}`;
  if (normalized.startsWith('09')) normalized = `+98${normalized.slice(1)}`;
  if (normalized.startsWith('989')) normalized = `+${normalized}`;

  return /^\+989\d{9}$/.test(normalized) ? normalized : null;
}

export function normalizeLoginIdentifier(identifier: string):
  | { kind: 'email'; value: string }
  | { kind: 'phone'; value: string }
  | null {
  if (identifier.includes('@')) {
    return { kind: 'email', value: normalizeEmail(identifier) };
  }
  const phone = normalizeIranianPhone(identifier);
  return phone ? { kind: 'phone', value: phone } : null;
}

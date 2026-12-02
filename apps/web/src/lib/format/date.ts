const persianDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
  dateStyle: 'long',
  timeZone: 'Asia/Tehran',
});

const persianDateTime = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Tehran',
});

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatJalaliDate(value: string | null | undefined): string | null {
  const date = parseDate(value);
  return date ? persianDate.format(date) : null;
}

export function formatJalaliDateTime(value: string | null | undefined): string | null {
  const date = parseDate(value);
  return date ? persianDateTime.format(date) : null;
}

export function formatPersianNumber(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(value);
}

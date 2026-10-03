const JAKARTA_TIME_ZONE = 'Asia/Jakarta';

function calendarDateInJakarta(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JAKARTA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year ?? ''}-${values.month ?? ''}-${values.day ?? ''}`;
}

export function isTransactionVisibleToday(createdAt: string, now = new Date()): boolean {
  const createdDate = calendarDateInJakarta(createdAt);
  return createdDate !== '' && createdDate === calendarDateInJakarta(now);
}

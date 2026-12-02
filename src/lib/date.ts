const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Formats a date as YYYY-MM-DD using the device's local timezone. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateKey(value: string): boolean {
  if (!DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/**
 * Today's key. In development, `?date=YYYY-MM-DD` overrides it so day changes can be simulated.
 */
export function getTodayKey(now: Date = new Date()): string {
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const override = new URLSearchParams(window.location.search).get('date');
    if (override && isDateKey(override)) return override;
  }
  return toDateKey(now);
}

/** "2 de dezembro de 2026" */
export function formatDateKey(
  key: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'long' },
): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const text = new Intl.DateTimeFormat('pt-BR', options).format(new Date(y, m - 1, d));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Formatting helpers shared by the new admin modules.
 */

/**
 * Formats a number as Uruguayan pesos, e.g. `$ 1.500`.
 *
 * @param value - Numeric amount
 * @returns Formatted currency string
 */
export function formatMoney(value: number | undefined | null): string {
  return `$ ${Math.round(Number(value) || 0).toLocaleString('es-UY')}`;
}

/**
 * Formats a `YYYY-MM-DD` date key as `dd/mm/yyyy`.
 *
 * @param dateKey - Date key string
 * @returns Formatted date or the original value
 */
export function formatDateKey(dateKey: string | undefined): string {
  if (!dateKey) return '';
  const [year, month, day] = dateKey.split('-');
  if (!year || !month || !day) return dateKey;
  return `${Number(day)}/${Number(month)}/${year}`;
}

/**
 * Formats a timestamp as a short relative time string in Spanish.
 *
 * @param timestamp - Unix timestamp in milliseconds
 * @returns Relative time like `hace 5 min` or a short date
 */
export function formatRelativeTime(timestamp: number | undefined): string {
  if (!timestamp) return '';
  const minutes = Math.round((Date.now() - timestamp) / 60000);
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const date = new Date(timestamp);
  return `${date.toLocaleDateString('es-UY', { day: 'numeric', month: 'short' })} ${date.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit' })}`;
}

/**
 * Returns today's date key in America/Montevideo (`YYYY-MM-DD`).
 *
 * @returns Local date key
 */
export function getTodayKeyUY(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montevideo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values: Record<string, string> = {};
  parts.forEach((part) => {
    values[part.type] = part.value;
  });
  return `${values.year}-${values.month}-${values.day}`;
}

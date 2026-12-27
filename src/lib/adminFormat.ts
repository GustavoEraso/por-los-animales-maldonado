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
 * Builds a wa.me URL for a Uruguayan phone number, optionally with prefilled text.
 *
 * @param phone - Raw phone string
 * @param message - Optional prefilled message
 * @returns WhatsApp URL or empty string when the phone is invalid
 */
export function getWhatsAppUrl(phone: string | undefined, message?: string): string {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('598')) {
    // Keep country code as-is.
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length < 8) return '';
  const fullNumber = digits.startsWith('598') ? digits : `598${digits}`;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${fullNumber}${query}`;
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

/**
 * Normalizes a Firestore value into a finite total cost.
 *
 * Legacy documents may store the total as a numeric string, so both numbers
 * and numeric strings are accepted. Anything else returns `null`.
 *
 * @param value - Raw value read from Firestore
 * @returns A finite number, or `null` when the value is not usable
 */
export function normalizeTotalCost(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsedValue = Number(value);
    return Number.isFinite(parsedValue) ? parsedValue : null;
  }

  return null;
}

/**
 * Formats a total cost for public and admin display.
 *
 * @param totalCost - Numeric total cost
 * @returns Formatted amount using the Uruguayan locale
 */
export function formatTotalCost(totalCost: number): string {
  return `$${totalCost.toLocaleString('es-UY')}`;
}

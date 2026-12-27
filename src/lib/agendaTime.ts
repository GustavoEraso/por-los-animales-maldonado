import type { TurnoType } from '@/types';

/** Fixed publication time slots used by the agenda. */
export const AGENDA_SLOTS: string[] = [
  '08:00',
  '09:30',
  '11:00',
  '12:30',
  '14:00',
  '15:30',
  '17:00',
  '18:30',
  '20:00',
  '21:30',
  '23:00',
];

const TIMEZONE = 'America/Montevideo';

/**
 * Returns the current date key, minutes since midnight and time label in
 * America/Montevideo so agenda logic is independent of the browser timezone.
 *
 * @returns Current agenda clock values
 */
export function getAgendaNow(): { fecha: string; minutes: number; hora: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());

  const values: Record<string, string> = {};
  parts.forEach((part) => {
    values[part.type] = part.value;
  });

  return {
    fecha: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
    hora: `${values.hour}:${values.minute}`,
  };
}

/**
 * Adds a number of days to a `YYYY-MM-DD` date key.
 *
 * @param dateKey - Base date key
 * @param amount - Number of days to add (may be negative)
 * @returns Resulting date key
 */
export function addDaysToDateKey(dateKey: string, amount: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day + amount);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Converts an `HH:mm` time into minutes since midnight.
 *
 * @param time - Time string
 * @returns Minutes since midnight
 */
export function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = String(time || '')
    .split(':')
    .map(Number);
  return (Number.isFinite(hours) ? hours : 0) * 60 + (Number.isFinite(minutes) ? minutes : 0);
}

/**
 * Builds the deterministic document ID for a publication slot.
 *
 * @param fecha - Date key (`YYYY-MM-DD`)
 * @param hora - Time (`HH:mm`)
 * @returns Slot document ID
 */
export function getTurnoId(fecha: string, hora: string): string {
  return `${fecha}_${hora.replace(':', '')}`;
}

/**
 * Returns a friendly label for a day chip.
 *
 * @param dateKey - Date key
 * @param offsetFromToday - Offset from today in days
 * @returns Short label
 */
export function getDayChipLabel(dateKey: string, offsetFromToday: number): string {
  if (offsetFromToday === 0) return 'Hoy';
  if (offsetFromToday === 1) return 'Mañana';
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-UY', {
    weekday: 'short',
    day: 'numeric',
  });
}

/**
 * Returns a long date label for history headers.
 *
 * @param dateKey - Date key
 * @returns Long localized date
 */
export function getLongDateLabel(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-UY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Returns whether a slot time is already in the past for the selected day.
 *
 * @param dateKey - Slot date key
 * @param time - Slot time
 * @param now - Current Montevideo agenda clock
 * @returns True when the slot is in the past
 */
export function isSlotPast(
  dateKey: string,
  time: string,
  now: { fecha: string; minutes: number }
): boolean {
  if (dateKey < now.fecha) return true;
  if (dateKey > now.fecha) return false;
  return parseTimeToMinutes(time) < now.minutes;
}

/**
 * Returns whether a turno counts as published. Past reserved slots count as
 * published automatically unless explicitly marked as `nopub`.
 *
 * @param turno - Turno document
 * @param now - Current Montevideo agenda clock
 * @returns True when the slot should show as published
 */
export function isTurnoPublished(
  turno: Pick<TurnoType, 'estado' | 'fecha' | 'hora'>,
  now: { fecha: string; minutes: number }
): boolean {
  if (turno.estado === 'nopub') return false;
  if (turno.estado === 'publicado') return true;
  return isSlotPast(turno.fecha, turno.hora, now);
}

/**
 * Returns the relative published state used by the agenda UI.
 *
 * @param turno - Turno document
 * @param now - Current Montevideo agenda clock
 * @returns `published`, `nopub` or `pending`
 */
export function getTurnoDisplayState(
  turno: Pick<TurnoType, 'estado' | 'fecha' | 'hora'>,
  now: { fecha: string; minutes: number }
): 'published' | 'nopub' | 'scheduled' | 'pending' {
  if (turno.estado === 'nopub') return 'nopub';
  if (turno.estado === 'publicado') return 'published';
  if (turno.fecha < now.fecha) return 'published';
  if (turno.fecha === now.fecha && parseTimeToMinutes(turno.hora) < now.minutes) {
    return 'published';
  }
  if (turno.estado === 'programado') return 'scheduled';
  return 'pending';
}

import { normalizeManager, type AdoptedAnimalFollowup } from '@/lib/data/seguimientos';
import type { UserType } from '@/types';

/** Window considered "due soon" for a follow-up. */
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export type FollowupDateState = 'closed' | 'none' | 'overdue' | 'soon' | 'ok';

/**
 * Resolves the visual state of a follow-up date.
 *
 * @param followup - Follow-up record to inspect
 * @param now - Current timestamp in milliseconds
 * @returns `closed`, `none`, `overdue`, `soon` or `ok`
 */
export const getFollowupDateState = (
  followup: AdoptedAnimalFollowup,
  now: number
): FollowupDateState => {
  if (followup.followUpStatus === 'closed') return 'closed';
  if (!followup.nextFollowUpDate) return 'none';
  if (followup.nextFollowUpDate <= now) return 'overdue';
  if (followup.nextFollowUpDate - now <= SEVEN_DAYS_MS) return 'soon';
  return 'ok';
};

/**
 * Returns the row/card accent classes for an overdue or soon follow-up.
 *
 * @param followup - Follow-up record to inspect
 * @param now - Current timestamp in milliseconds
 * @returns Tailwind classes for the overdue/soon state, or an empty string
 */
export const getFollowupRowStyle = (followup: AdoptedAnimalFollowup, now: number): string => {
  const state = getFollowupDateState(followup, now);
  if (state === 'overdue' || state === 'soon') return 'bg-signal/10 border-l-4 border-signal';
  return '';
};

/**
 * Returns the text color class for a follow-up date state.
 *
 * @param state - Follow-up date state
 * @returns Tailwind text color class
 */
export const getFollowupDateTextClass = (state: FollowupDateState): string => {
  switch (state) {
    case 'overdue':
      return 'text-signal';
    case 'soon':
      return 'text-ink/70';
    case 'ok':
      return 'text-green-forest';
    case 'none':
      return 'text-ink/50';
    case 'closed':
      return 'text-ink/60';
  }
};

export interface FollowupBadgeDisplay {
  label: string;
  className: string;
}

/**
 * Returns the label and badge classes for the sterilization state.
 *
 * @param isSterilized - Sterilization value stored on the follow-up
 * @returns Label and badge classes
 */
export const getSterilizationDisplay = (
  isSterilized: AdoptedAnimalFollowup['isSterilized']
): FollowupBadgeDisplay => {
  if (isSterilized === 'si') {
    return { label: 'Sí', className: 'bg-green-forest/15 text-ink' };
  }
  if (isSterilized === 'no') {
    return { label: 'No', className: 'bg-signal/15 text-signal' };
  }
  return { label: '?', className: 'bg-paper text-ink/70' };
};

/**
 * Returns the label and badge classes for the vaccination state.
 *
 * @param vaccinations - Vaccination records stored on the follow-up
 * @returns Label and badge classes
 */
export const getVaccinationDisplay = (
  vaccinations: AdoptedAnimalFollowup['vaccinations']
): FollowupBadgeDisplay => {
  if (vaccinations.length > 0) {
    return { label: `Sí (${vaccinations.length})`, className: 'bg-sun/25 text-ink' };
  }
  return { label: 'No', className: 'bg-paper text-ink/70' };
};

/**
 * Resolves manager emails to display names, falling back to the raw email.
 *
 * @param emails - Manager emails stored on the follow-up
 * @param users - Authorized users used to resolve names
 * @returns Display names in the same order as the stored emails
 */
export const getManagerNames = (emails: string[] | undefined, users: UserType[]): string[] => {
  return normalizeManager(emails).map(
    (email) => users.find((user) => user.id === email)?.name ?? email
  );
};

export interface ContactDisplay {
  label: string;
  value: string;
  href: string | null;
  copyValue: string;
  isPhone: boolean;
  isEmail: boolean;
}

/**
 * Normalizes a stored contact into the values needed to render it.
 *
 * @param contact - Contact stored on the follow-up record
 * @returns Label, value, href and copy value
 */
export const getContactDisplay = (
  contact: AdoptedAnimalFollowup['contacts'][number]
): ContactDisplay => {
  const value = String(contact.value);
  const isPhone = contact.type === 'celular';
  const isEmail = contact.type === 'email';
  const copyValue = isPhone ? value.replace(/[^0-9+]/g, '') : value;

  const href = isPhone
    ? copyValue
      ? `https://wa.me/${copyValue}`
      : null
    : isEmail && value
      ? `mailto:${value}`
      : null;

  const label = contact.label || (isPhone ? 'Cel.' : isEmail ? 'Email' : 'Otro');

  return { label, value, href, copyValue, isPhone, isEmail };
};

'use client';

import Link from 'next/link';
import { PetsIcon } from '@/components/Icons';
import { formatedDateOnly } from '@/lib/dateUtils';
import type { AdoptedAnimalFollowup } from '@/lib/data/seguimientos';
import type { EventType, UserType } from '@/types';
import FollowupActions from './FollowupActions';
import FollowupContacts from './FollowupContacts';
import { FOLLOWUP_OUTCOME_DISPLAY } from '@/lib/followUpOutcomes';
import {
  getFollowupDateState,
  getFollowupDateTextClass,
  getManagerNames,
  getSterilizationDisplay,
  getVaccinationDisplay,
} from './followupPresentation';

interface FollowupMobileCardProps {
  followup: AdoptedAnimalFollowup;
  now: number;
  users: UserType[];
  eventModalLoading: boolean;
  onOpenEvent: (followup: AdoptedAnimalFollowup, eventType?: EventType) => void;
  onToggleStatus: (animalId: string, currentStatus: 'active' | 'closed') => void;
}

interface StatusBadgeProps {
  children: React.ReactNode;
  className: string;
}

/**
 * Compact rounded badge used for the follow-up card state indicators.
 */
function StatusBadge({ children, className }: StatusBadgeProps): React.ReactElement {
  return (
    <span
      className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

interface CompactFieldProps {
  label: string;
  children: React.ReactNode;
}

/**
 * Inline label + value used to keep the mobile card compact.
 */
function CompactField({ label, children }: CompactFieldProps): React.ReactElement {
  return (
    <p className="min-w-0 text-xs leading-tight">
      <span className="font-semibold text-ink/50">{label}: </span>
      <span className="text-ink">{children}</span>
    </p>
  );
}

/**
 * Mobile card for a single adoption follow-up.
 *
 * Shows every column from the desktop table (pet, adopter, contacts, managers,
 * dates, sterilization, vaccinations and next follow-up) plus all five actions.
 *
 * @example
 * <FollowupMobileCard
 *   followup={followup}
 *   now={now}
 *   users={users}
 *   eventModalLoading={eventModalLoading}
 *   onOpenEvent={openEventModalForAnimal}
 *   onToggleStatus={toggleFollowUpStatus}
 * />
 */
export default function FollowupMobileCard({
  followup,
  now,
  users,
  eventModalLoading,
  onOpenEvent,
  onToggleStatus,
}: FollowupMobileCardProps): React.ReactElement {
  const dateState = getFollowupDateState(followup, now);
  const isClosed = dateState === 'closed';
  const isPastDue = dateState === 'overdue';
  const isDueSoon = dateState === 'soon';
  const sterilization = getSterilizationDisplay(followup.isSterilized);
  const vaccination = getVaccinationDisplay(followup.vaccinations);
  const caseManagers = getManagerNames(followup.caseManager, users);
  const followUpManagers = getManagerNames(followup.followUpManager, users);
  const titleId = `followup-card-title-${followup.animalId}`;

  return (
    <article
      aria-labelledby={titleId}
      className={`flex flex-col gap-2.5 rounded-sticker border-2 border-ink/10 bg-paper-light p-3 shadow-sticker-sm ${
        isClosed ? 'opacity-60' : ''
      } ${isPastDue || isDueSoon ? 'border-l-4 border-l-signal' : ''}`}
    >
      <header className="flex items-start gap-2.5">
        {followup.animalImageUrl ? (
          <img
            src={followup.animalImageUrl}
            alt={followup.animalName}
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-forest text-paper-light">
            <PetsIcon size={18} />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-1">
            <Link
              id={titleId}
              href={`/plam-admin/animales/${followup.animalId}`}
              prefetch={false}
              className="break-words font-display text-base font-extrabold text-ink hover:underline"
            >
              {followup.animalName}
            </Link>
            {followup.newName && (
              <span className="text-xs text-ink/60">&ldquo;{followup.newName}&rdquo;</span>
            )}
          </div>

          <p className="text-[11px] text-ink/50">
            ID <code className="break-all font-mono text-ink/60">{followup.animalId}</code>
            {followup.litterName && <> · Camada {followup.litterName}</>}
          </p>

          <div className="mt-1 flex flex-wrap gap-1">
            {isClosed && <StatusBadge className="bg-ink/10 text-ink/70">Cerrado</StatusBadge>}
            <StatusBadge className={sterilization.className}>
              Castrado: {sterilization.label}
            </StatusBadge>
            <StatusBadge className={vaccination.className}>
              Vacunas: {vaccination.label}
            </StatusBadge>
            {followup.lastFollowUpOutcome && (
              <StatusBadge
                className={FOLLOWUP_OUTCOME_DISPLAY[followup.lastFollowUpOutcome].className}
              >
                {FOLLOWUP_OUTCOME_DISPLAY[followup.lastFollowUpOutcome].label}
              </StatusBadge>
            )}
          </div>
        </div>
      </header>

      <div>
        <p className="text-xs leading-tight">
          <span className="font-semibold text-ink/50">Adoptante: </span>
          <span className="font-medium text-ink">{followup.contactName || '—'}</span>
        </p>
        <div className="mt-1">
          <FollowupContacts contacts={followup.contacts} variant="card" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        <CompactField label="Responsable">{caseManagers.join(', ') || '—'}</CompactField>
        <CompactField label="Resp. seg.">{followUpManagers.join(', ') || '—'}</CompactField>
        <CompactField label="Adopción">
          {followup.adoptionDate ? formatedDateOnly(followup.adoptionDate) : '—'}
        </CompactField>
        <CompactField label="Próximo">
          {isClosed ? (
            '—'
          ) : (
            <>
              <span className={getFollowupDateTextClass(dateState)}>
                {followup.nextFollowUpDate
                  ? formatedDateOnly(followup.nextFollowUpDate)
                  : 'Sin fecha'}
              </span>
              {isPastDue && (
                <span className="ml-1 rounded-full bg-signal/15 px-1 py-0.5 text-[10px] text-signal">
                  Vencido
                </span>
              )}
              {isDueSoon && (
                <span className="ml-1 rounded-full bg-sun/25 px-1 py-0.5 text-[10px] text-ink/80">
                  Pronto
                </span>
              )}
            </>
          )}
        </CompactField>
      </div>

      <div className="border-t-2 border-ink/5 pt-2">
        <FollowupActions
          followup={followup}
          variant="card"
          disabled={eventModalLoading}
          onOpenEvent={onOpenEvent}
          onToggleStatus={onToggleStatus}
        />
      </div>
    </article>
  );
}

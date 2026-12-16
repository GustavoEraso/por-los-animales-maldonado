'use client';

import Link from 'next/link';
import {
  CalendarIcon,
  EyeIcon,
  LockClosedIcon,
  LockOpenIcon,
  SterilizationIcon,
  VaccinationIcon,
} from '@/components/Icons';
import type { AdoptedAnimalFollowup } from '@/lib/data/seguimientos';
import type { EventType } from '@/types';

interface FollowupActionsProps {
  followup: AdoptedAnimalFollowup;
  /** Icon-only actions for the desktop table, or labelled actions for mobile cards. */
  variant?: 'table' | 'card';
  disabled?: boolean;
  onOpenEvent: (followup: AdoptedAnimalFollowup, eventType?: EventType) => void;
  onToggleStatus: (animalId: string, currentStatus: 'active' | 'closed') => void;
}

/**
 * Renders the five follow-up actions (sterilization, vaccination, follow-up
 * event, animal file and close/reopen) for a table row or a mobile card.
 *
 * @example
 * <FollowupActions
 *   followup={followup}
 *   variant="card"
 *   onOpenEvent={openEventModalForAnimal}
 *   onToggleStatus={toggleFollowUpStatus}
 * />
 */
export default function FollowupActions({
  followup,
  variant = 'table',
  disabled = false,
  onOpenEvent,
  onToggleStatus,
}: FollowupActionsProps): React.ReactElement {
  const isClosed = followup.followUpStatus === 'closed';
  const isCard = variant === 'card';

  if (isCard) {
    return (
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onOpenEvent(followup, 'followup')}
          disabled={disabled}
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-green-forest bg-green-forest px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight text-paper-light transition-colors hover:bg-green-dark disabled:pointer-events-none disabled:opacity-50"
        >
          <CalendarIcon size={16} />
          Seguimiento
        </button>

        <button
          type="button"
          onClick={() => onOpenEvent(followup, 'sterilization')}
          disabled={disabled}
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-ink/15 bg-paper-light px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight text-signal transition-colors hover:border-signal/40 hover:bg-signal/10 disabled:pointer-events-none disabled:opacity-50"
        >
          <SterilizationIcon size={16} />
          Esterilización
        </button>

        <button
          type="button"
          onClick={() => onOpenEvent(followup, 'vaccination')}
          disabled={disabled}
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-ink/15 bg-paper-light px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight text-ink transition-colors hover:border-ink/30 hover:bg-paper disabled:pointer-events-none disabled:opacity-50"
        >
          <VaccinationIcon size={16} />
          Vacunación
        </button>

        <Link
          href={`/plam-admin/animales/${followup.animalId}`}
          prefetch={false}
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-ink/15 bg-paper-light px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight text-ink transition-colors hover:border-green-forest/40 hover:bg-green-forest/10"
        >
          <EyeIcon size={16} />
          Ver ficha
        </Link>

        <button
          type="button"
          onClick={() => onToggleStatus(followup.animalId, followup.followUpStatus)}
          className={`col-span-2 flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${
            isClosed
              ? 'border-green-forest/30 bg-green-forest/10 text-green-forest hover:bg-green-forest/15'
              : 'border-signal/20 bg-signal/10 text-signal hover:bg-signal/15'
          }`}
          title={isClosed ? 'Reabrir seguimiento' : 'Cerrar seguimiento'}
        >
          {isClosed ? <LockOpenIcon size={16} /> : <LockClosedIcon size={16} />}
          {isClosed ? 'Reabrir' : 'Cerrar'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      <button
        type="button"
        onClick={() => onOpenEvent(followup, 'sterilization')}
        disabled={disabled}
        className="p-1 rounded-2xl hover:bg-signal hover:text-paper-light transition-colors text-signal"
        title="Registrar esterilización"
      >
        <SterilizationIcon size={16} />
      </button>
      <button
        type="button"
        onClick={() => onOpenEvent(followup, 'vaccination')}
        disabled={disabled}
        className="p-1 rounded-2xl hover:bg-ink hover:text-paper-light transition-colors text-ink"
        title="Registrar vacunación"
      >
        <VaccinationIcon size={16} />
      </button>
      <button
        type="button"
        onClick={() => onOpenEvent(followup, 'followup')}
        disabled={disabled}
        className="p-1 rounded-2xl hover:bg-ink/90 hover:text-paper-light transition-colors text-green-forest"
        title="Registrar evento de seguimiento"
      >
        <CalendarIcon size={16} />
      </button>
      <Link
        href={`/plam-admin/animales/${followup.animalId}`}
        prefetch={false}
        className="p-1 rounded-2xl hover:bg-green-forest hover:text-paper-light transition-colors"
        title="Ver ficha completa"
      >
        <EyeIcon size={16} />
      </Link>
      <button
        type="button"
        onClick={() => onToggleStatus(followup.animalId, followup.followUpStatus)}
        className={`p-1 rounded-2xl transition-colors ${
          isClosed
            ? 'hover:bg-green-dark hover:text-paper-light text-green-forest'
            : 'hover:bg-ink/60 hover:text-paper-light text-ink/60'
        }`}
        title={isClosed ? 'Reabrir seguimiento' : 'Cerrar seguimiento'}
      >
        {isClosed ? <LockOpenIcon size={16} /> : <LockClosedIcon size={16} />}
      </button>
    </div>
  );
}

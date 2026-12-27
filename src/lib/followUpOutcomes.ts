import type { FollowUpOutcome } from '@/types';

/** Labels and classes for follow-up outcome badges. */
export const FOLLOWUP_OUTCOME_DISPLAY: Record<
  FollowUpOutcome,
  { label: string; className: string }
> = {
  sinresp: { label: 'Sin respuesta', className: 'bg-signal/15 text-signal' },
  resp: { label: 'Respondió', className: 'bg-green-forest/15 text-green-forest' },
  castr: { label: 'Confirmó castración', className: 'bg-green-forest/15 text-green-forest' },
  visita: { label: 'Visita o fotos', className: 'bg-sun/40 text-ink' },
  alerta: { label: 'Alerta', className: 'bg-signal/15 text-signal' },
  otro: { label: 'Otro', className: 'bg-paper text-ink/70' },
};

/** Selectable follow-up outcome options shown in the event modal. */
export const FOLLOWUP_OUTCOME_OPTIONS: Array<{ value: FollowUpOutcome; label: string }> = [
  { value: 'sinresp', label: 'Le escribí y no respondió' },
  { value: 'resp', label: 'Respondió, todo bien' },
  { value: 'castr', label: 'Confirmó la castración' },
  { value: 'visita', label: 'Visita o fotos del animal' },
  { value: 'alerta', label: 'Problema o preocupación' },
  { value: 'otro', label: 'Otro' },
];

/** All valid follow-up outcome strings. */
export const FOLLOWUP_OUTCOME_VALUES: ReadonlyArray<string> = FOLLOWUP_OUTCOME_OPTIONS.map(
  (option) => option.value
);

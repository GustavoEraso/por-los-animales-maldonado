import type { Animal, CaseStage, PrivateInfoType } from '@/types';

export const CASE_STAGES: CaseStage[] = [
  'rescatado',
  'veterinaria',
  'transito',
  'adopcion',
  'nodisp',
  'adoptado',
  'baja',
];

export const CASE_STAGE_LABELS: Record<CaseStage, string> = {
  rescatado: 'Recién rescatado',
  veterinaria: 'En veterinaria',
  transito: 'En tránsito',
  adopcion: 'En adopción',
  nodisp: 'No disponible',
  adoptado: 'Adoptado',
  baja: 'Dado de baja',
};

export const CASE_STAGE_CLASSES: Record<CaseStage, string> = {
  rescatado: 'bg-signal/15 text-signal',
  veterinaria: 'bg-sun/50 text-ink',
  transito: 'bg-ink/10 text-ink',
  adopcion: 'bg-pink/40 text-ink',
  nodisp: 'bg-ink/10 text-ink/70',
  adoptado: 'bg-green-forest/15 text-green-forest',
  baja: 'bg-ink/15 text-ink/60',
};

export const CASE_OPEN_STAGES: CaseStage[] = [
  'rescatado',
  'veterinaria',
  'transito',
  'adopcion',
  'nodisp',
];

/** Stages hidden in filters unless they currently have cases (mirrors plam-app). */
export const CASE_HIDDEN_FILTER_STAGES: CaseStage[] = ['transito', 'veterinaria'];

/**
 * Derives the operational case stage from the legacy animal/private info fields.
 *
 * @param animal - Public animal record
 * @param privateInfo - Optional private info record
 * @returns The derived case stage
 */
export function deriveCaseStage(animal: Animal, privateInfo?: PrivateInfoType | null): CaseStage {
  if (privateInfo?.caseStage) return privateInfo.caseStage;
  if (animal.status === 'adoptado' || privateInfo?.isAdopted) return 'adoptado';
  if (animal.status === 'fallecido') return 'baja';
  if (animal.status === 'transitorio') return 'transito';
  if (animal.isVisible && animal.isAvailable) return 'adopcion';
  return 'rescatado';
}

/**
 * Returns whether the case is visible on the public website adoption listing.
 * Cases marked as "not available" (`nodisp`) stay internal.
 *
 * @param animal - Public animal record
 * @param stage - Operational case stage
 * @returns True when the animal should be publicly visible
 */
export function isCasePubliclyVisible(animal: Animal, stage: CaseStage): boolean {
  return animal.isVisible && stage !== 'nodisp' && stage !== 'adoptado' && stage !== 'baja';
}

/**
 * Returns whether the case stage is still open.
 *
 * @param stage - Operational case stage
 * @returns True for open stages
 */
export function isCaseStageOpen(stage: CaseStage): boolean {
  return CASE_OPEN_STAGES.includes(stage);
}

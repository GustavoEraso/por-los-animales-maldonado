import type { GoogleFormEntry } from '@/types';

/**
 * Time after which a `running` evaluation is considered interrupted.
 *
 * The server marks the evaluation as failed after roughly 8 seconds, so this
 * threshold is only a safety net for evaluations killed by the platform, for
 * aborted manual retries, and for legacy records created before the
 * `evaluationStartedAt` field existed.
 */
export const STALE_EVALUATION_THRESHOLD_MS = 2 * 60 * 1000;

type EvaluationTimingFields = Pick<
  GoogleFormEntry,
  'evaluationState' | 'evaluationStartedAt' | 'createdAt'
>;

/**
 * Returns true when a form is still marked as `running` but the evaluation
 * started too long ago to still be alive.
 *
 * Falls back to `createdAt` when `evaluationStartedAt` is missing, so forms
 * that were already stuck in `running` are detected immediately.
 *
 * @param form - Form fields needed to evaluate the staleness
 * @param nowMs - Current timestamp in milliseconds (injectable for tests)
 * @returns True when the running evaluation should be treated as interrupted
 *
 * @example
 * hasStaleEvaluation({
 *   evaluationState: 'running',
 *   evaluationStartedAt: '2026-01-01T10:00:00.000Z',
 *   createdAt: '2026-01-01T09:59:00.000Z',
 * });
 */
export const hasStaleEvaluation = (
  form: EvaluationTimingFields,
  nowMs: number = Date.now()
): boolean => {
  if (form.evaluationState !== 'running') return false;

  const startedAt = form.evaluationStartedAt ?? form.createdAt;
  const startedAtMs = Date.parse(startedAt);

  if (!Number.isFinite(startedAtMs)) return true;

  return nowMs - startedAtMs > STALE_EVALUATION_THRESHOLD_MS;
};

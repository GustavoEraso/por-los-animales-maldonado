'use client';

import { useEffect } from 'react';
import { hasStaleEvaluation } from '@/lib/evaluation/state';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { logger } from '@/lib/logger';
import type { GoogleFormEntry } from '@/types';

const DEFAULT_REFRESH_INTERVAL_MS = 8000;

interface UseEvaluationAutoRefreshParams {
  form: GoogleFormEntry | null;
  onUpdate: (updatedForm: GoogleFormEntry) => void;
  intervalMs?: number;
}

/**
 * Polls a form while its AI evaluation is running so the admin UI can show
 * the result without a manual reload. Polling stops as soon as the evaluation
 * finishes, fails, or is detected as stale.
 *
 * @param params.form - Form currently displayed in the detail view
 * @param params.onUpdate - Callback invoked with the refreshed form
 * @param params.intervalMs - Polling interval in milliseconds
 *
 * @example
 * useEvaluationAutoRefresh({ form, onUpdate: handleFormUpdate });
 */
export const useEvaluationAutoRefresh = ({
  form,
  onUpdate,
  intervalMs = DEFAULT_REFRESH_INTERVAL_MS,
}: UseEvaluationAutoRefreshParams): void => {
  const formId = form?.id;
  const isRunning = form?.evaluationState === 'running';

  useEffect(() => {
    if (!formId || !isRunning) return;

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const stopPolling = (): void => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const pollEvaluation = async (): Promise<void> => {
      if (cancelled) return;

      try {
        const updatedForm = await getFirestoreDocById<GoogleFormEntry>({
          currentCollection: 'googleForms',
          id: formId,
          logNotFound: false,
        });

        if (cancelled) return;

        if (!updatedForm) {
          stopPolling();
          return;
        }

        const formWithId: GoogleFormEntry = { ...updatedForm, id: formId };
        onUpdate(formWithId);

        if (formWithId.evaluationState !== 'running' || hasStaleEvaluation(formWithId)) {
          stopPolling();
        }
      } catch (error) {
        logger({
          level: 'warn',
          code: 'EVALUATION_POLL_FAILED',
          message: `Could not refresh the evaluation status for form ${formId}`,
          data: error,
        });
      }
    };

    intervalId = setInterval(pollEvaluation, intervalMs);

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [formId, isRunning, intervalMs, onUpdate]);
};

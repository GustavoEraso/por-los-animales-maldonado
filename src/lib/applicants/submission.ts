/**
 * Shared form-submission pipeline.
 *
 * Centralizes the steps that both `/api/google-forms` (legacy) and
 * `/api/google-forms/v2` perform when a form is ingested:
 *
 * 1. reserve the Firestore document id and store the form
 * 2. run the AI evaluation (with a hard timeout)
 *
 * Applicant identity (ficha + contact index) is NOT resolved here: it is
 * processed later from the client by `ensureApplicantProfile`, the first time
 * staff opens the form. That keeps this endpoint fast (Vercel duration limit)
 * and avoids needing server credentials to read the applicant collections.
 *
 * Each HTTP route is responsible for:
 * - validating the payload
 * - normalizing the body into canonical fields (`mappedData`) and `rawData`
 * - authenticating/secret-checking the request
 *
 * The caller keeps control of the HTTP response shape.
 */

import { collection, doc, setDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import { logger } from '@/lib/logger';
import { prepareEvaluationData, runFullEvaluation } from '@/lib/evaluation/shared';
export const EVALUATION_TIMEOUT_MS = 7500;

/** Result of the shared submission pipeline. */
export interface SubmissionResult {
  formId: string;
  /** Null when evaluation failed or timed out. */
  evaluation: Awaited<ReturnType<typeof runFullEvaluation>>;
  /** Short human/UI status: 'completed' | 'failed'. */
  status: 'completed' | 'failed';
}

/**
 * Processes an applicant submission end-to-end: saves the form document and
 * runs the AI evaluation.
 *
 * @param params.canonicalData - Canonical form fields (already mapped)
 * @param params.extraFields - Additional fields to store on the form document
 *   (e.g. `formVersion`, normalized emails, `rawData`)
 * @returns The submission result (id, evaluation, status)
 *
 * @example
 * const result = await processApplicantSubmission({
 *   canonicalData: mappedData,
 *   extraFields: { formVersion: 'v2', rawData: cleanedData, applicantEmail, googleAccountEmail },
 * });
 */
export async function processApplicantSubmission(params: {
  canonicalData: Record<string, unknown>;
  extraFields?: Record<string, unknown>;
  evaluationProfile?: Parameters<typeof runFullEvaluation>[2];
}): Promise<SubmissionResult> {
  const { canonicalData, extraFields = {}, evaluationProfile } = params;

  const formDocRef = doc(collection(db, 'googleForms'));
  const nowIso = new Date().toISOString();

  await setDoc(
    formDocRef,
    {
      ...canonicalData,
      ...extraFields,
      evaluation: null,
      evaluationState: 'pending',
      // Applicant identity (ficha + contact index) is processed from the
      // client when staff opens the form; see `ensureApplicantProfile`.
      identityProcessedAt: null,
      createdAt: nowIso,
    },
    { merge: false }
  );

  const evaluationData = prepareEvaluationData(canonicalData);

  const evaluationOutcome = runFullEvaluation(formDocRef.id, evaluationData, evaluationProfile)
    .then((evaluation) => ({ type: 'finished' as const, evaluation }))
    .catch((error) => {
      logger({
        level: 'error',
        code: 'EVALUATION_PIPELINE_FAILED',
        message: 'Evaluation pipeline rejected for the submitted form',
        data: { formId: formDocRef.id, error },
      });
      return { type: 'finished' as const, evaluation: null };
    });

  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const outcome = await Promise.race([
    evaluationOutcome,
    new Promise<{ type: 'timeout' }>((resolve) => {
      timeoutId = setTimeout(() => resolve({ type: 'timeout' }), EVALUATION_TIMEOUT_MS);
    }),
  ]);

  if (timeoutId !== null) {
    clearTimeout(timeoutId);
  }

  if (outcome.type === 'finished') {
    return {
      formId: formDocRef.id,
      evaluation: outcome.evaluation,
      status: outcome.evaluation ? 'completed' : 'failed',
    };
  }

  // The evaluation exceeded the serverless budget. Write the failure state
  // before responding: Vercel freezes the function after the response, so a
  // fire-and-forget write would be lost and the form would stay in `running`.
  logger({
    level: 'warn',
    code: 'EVALUATION_TIMEOUT',
    message: 'Evaluation timed out for the submitted form',
    data: { formId: formDocRef.id },
  });

  await setDoc(formDocRef, { evaluationState: 'failed' }, { merge: true }).catch((error) => {
    logger({
      level: 'error',
      code: 'FIRESTORE_MERGE_FAILED',
      message: 'Could not mark the submitted form evaluation as failed',
      data: { formId: formDocRef.id, error },
    });
  });

  return { formId: formDocRef.id, evaluation: null, status: 'failed' };
}

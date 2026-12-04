'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Loader from '@/components/Loader';
import ProtectedRoute from '@/components/ProtectedRoute';
import ReturnButton from '@/components/ReturnButton';
import { useAuth } from '@/contexts/AuthContext';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { handlePromiseToast } from '@/lib/handleToast';
import type { Animal, GoogleFormEntry, GoogleFormStatus, UserType } from '@/types';
import { getFormFieldDefinitions, resolveFormVersion } from '@/lib/googleForms/formPresentation';
import {
  classifyResponsibleOwnership,
  RESPONSIBLE_OWNERSHIP_ALERT_STYLES,
} from '@/lib/googleForms/alerts';
import FormChat from '@/components/FormChat';
import ConfirmDialog from '@/components/ConfirmDialog';
import EvaluationMissingCard from '@/components/EvaluationMissingCard';
import ApplicantProfileButton from '@/components/ApplicantProfileButton';
import ContactConflictBanner from '@/components/ContactConflictBanner';
import { useRetryEvaluation } from '@/hooks/useRetryEvaluation';
import { useEnsureApplicantProfile } from '@/hooks/useEnsureApplicantProfile';
import { useEvaluationAutoRefresh } from '@/hooks/useEvaluationAutoRefresh';
import { hasStaleEvaluation } from '@/lib/evaluation/state';
import { downloadFormPdf } from '@/lib/generateFormPdf';
import { logger } from '@/lib/logger';

// ---------------------------------------------------------------------------
// Helpers (duplicated intentionally — isolated from the list page)
// ---------------------------------------------------------------------------

const STATUS_LABELS: Record<GoogleFormStatus, string> = {
  pending: 'Pendiente',
  reviewing: 'En revisión',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

const STATUS_COLORS: Record<GoogleFormStatus, string> = {
  pending: 'bg-sun/25 text-ink',
  reviewing: 'bg-sun/25 text-ink',
  approved: 'bg-green-forest/15 text-ink',
  rejected: 'bg-signal/15 text-signal',
};

const SCORE_COLOR = (score: number): string => {
  if (score >= 80) return 'bg-green-forest/15 text-ink';
  if (score >= 60) return 'bg-sun/25 text-ink';
  return 'bg-signal/15 text-signal';
};

const RECOMMENDATION_LABELS: Record<string, string> = {
  high: 'Alta compatibilidad',
  medium: 'Compatibilidad media',
  low: 'Baja compatibilidad',
};

const RECOMMENDATION_COLORS: Record<string, string> = {
  high: 'text-green-forest bg-green-forest/10 border-2 border-green-forest/20',
  medium: 'text-ink/80 bg-sun/15 border-2 border-sun',
  low: 'text-signal bg-signal/10 border-2 border-signal/20',
};

const resolvedStatus = (entry: GoogleFormEntry): GoogleFormStatus => entry.status ?? 'pending';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface FormularioDetailContentProps {
  formId: string;
  initialAnimals: Animal[];
  initialUsers: UserType[];
}

/**
 * Full adoption form detail page.
 * Shows all raw answers in Q&A format, the AI evaluation panel, and status controls.
 *
 * @example
 * // Accessed via /plam-admin/formularios/[id]
 */
export default function FormularioDetailContent({
  formId,
  initialAnimals,
  initialUsers,
}: FormularioDetailContentProps) {
  const { currentUser } = useAuth();

  const userIds = initialUsers.map((u) => u.id);

  const id = formId;

  const [loading, setLoading] = useState<boolean>(true);
  const [form, setForm] = useState<GoogleFormEntry | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);
  const [showApprovalOptions, setShowApprovalOptions] = useState(false);
  const [showAnimalPicker, setShowAnimalPicker] = useState(false);
  const [showRejectReason, setShowRejectReason] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [animals] = useState<Animal[]>(initialAnimals);
  const [searchTerm, setSearchTerm] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showBlacklistEvalConfirm, setShowBlacklistEvalConfirm] = useState(false);
  const [blacklistOverrideReason, setBlacklistOverrideReason] = useState('');
  const { overrideBlacklistedEvaluation, isRetrying } = useRetryEvaluation();
  const { isProcessing: isProcessingFicha } = useEnsureApplicantProfile({
    form,
    onProcessed: (result) => {
      setForm((previous) =>
        previous
          ? {
              ...previous,
              applicantId: result.applicantId,
              identityResolution: result.resolution ?? previous.identityResolution,
              identityProcessedAt: new Date().toISOString(),
            }
          : previous
      );
    },
  });

  const handleFormUpdate = useCallback((updatedForm: GoogleFormEntry): void => {
    setForm((previous) => (previous && previous.id === updatedForm.id ? updatedForm : previous));
  }, []);

  // Keep the evaluation result in sync while a background evaluation runs.
  useEvaluationAutoRefresh({ form, onUpdate: handleFormUpdate });

  /**
   * Manually evaluates a form that was skipped because the applicant is on the
   * blacklist. The override only fills the AI evaluation; it does not change
   * the applicant's blacklist status nor the form's adoption status.
   */
  const handleEvaluateBlacklisted = async () => {
    if (!form) return;
    setShowBlacklistEvalConfirm(false);
    const evaluation = await overrideBlacklistedEvaluation(
      form.id,
      form.fullName,
      form as unknown as Record<string, unknown>,
      blacklistOverrideReason || undefined
    );
    setBlacklistOverrideReason('');
    if (evaluation) {
      setForm((prev) => (prev ? { ...prev, evaluation, evaluationState: 'completed' } : prev));
    }
  };

  const handleDownloadPdf = async () => {
    if (!form) return;
    setDownloadingPdf(true);
    try {
      await downloadFormPdf(form);
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    if (!id) return;

    const fetchForm = async () => {
      try {
        const data = await getFirestoreDocById<GoogleFormEntry>({
          currentCollection: 'googleForms',
          id,
        });
        setForm(data ? { ...data, id } : null);
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_FORM_ERROR',
          message: 'Error fetching form:',
          data: error,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchForm();
  }, [id]);

  const handleStatusChange = async (
    newStatus: GoogleFormStatus,
    approvedAnimal?: { id: string; name: string },
    reason?: string
  ) => {
    if (!form || !currentUser) return;

    const previous = resolvedStatus(form);

    const hasApprovalData = approvedAnimal !== undefined || form.approvedAnimalId !== undefined;
    const reasonChanged = reason !== undefined && reason.trim() !== (form.decisionReason ?? '');

    // Re-running the exact same status with no new data is a no-op. Allowing the
    // case where a reason is being added or corrected lets an already-rejected
    // form be edited (previously the early return swallowed the new reason).
    if (previous === newStatus && !hasApprovalData && !reasonChanged) return;

    setUpdatingStatus(true);

    const updateData: Partial<GoogleFormEntry> = { status: newStatus };
    const changesAfter: Record<string, unknown> = { status: newStatus };

    const decisionTimestamp = new Date().toISOString();
    updateData.decisionAt = decisionTimestamp;
    updateData.decisionBy = currentUser.id;
    changesAfter.decisionAt = decisionTimestamp;
    changesAfter.decisionBy = currentUser.id;

    // Only overwrite the reason when an explicit one is provided. Clearing it
    // to '' on every non-rejected transition would destroy the decision history
    // (plan §11: "the history must not be destroyed").
    if (reason !== undefined && reason.trim()) {
      updateData.decisionReason = reason.trim();
      changesAfter.decisionReason = reason.trim();
    }

    if (newStatus === 'approved') {
      if (approvedAnimal) {
        updateData.approvedAnimalId = approvedAnimal.id;
        updateData.approvedAnimalName = approvedAnimal.name;
        changesAfter.approvedAnimalId = approvedAnimal.id;
        changesAfter.approvedAnimalName = approvedAnimal.name;
      } else {
        updateData.approvedAnimalId = '';
        updateData.approvedAnimalName = '';
        changesAfter.approvedAnimalId = '';
        changesAfter.approvedAnimalName = '';
      }
    } else {
      updateData.approvedAnimalId = '';
      updateData.approvedAnimalName = '';
      changesAfter.approvedAnimalId = '';
      changesAfter.approvedAnimalName = '';
    }

    const promise = (async () => {
      await createAuditLog({
        type: 'form',
        action: 'update',
        entityId: form.id,
        entityName: form.fullName ?? form.id,
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: {
          before: {
            status: previous,
            approvedAnimalId: form.approvedAnimalId,
            approvedAnimalName: form.approvedAnimalName,
          },
          after: changesAfter,
        },
      });

      await postFirestoreData<Partial<GoogleFormEntry>>({
        data: updateData,
        currentCollection: 'googleForms',
        id: form.id,
      });

      setForm({ ...form, ...updateData });
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Actualizando estado...', text: '' },
        success: { title: 'Estado actualizado', text: `Nuevo estado: ${STATUS_LABELS[newStatus]}` },
        error: { title: 'Error', text: 'No se pudo actualizar el estado.' },
      },
    }).finally(() => {
      setUpdatingStatus(false);
    });
  };

  const filteredAnimals = animals.filter((a) =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleApprovedClick = () => {
    setShowApprovalOptions(true);
    setShowAnimalPicker(false);
    setSearchTerm('');
  };

  const handleSoloApproved = () => {
    setShowApprovalOptions(false);
    setShowAnimalPicker(false);
    handleStatusChange('approved');
  };

  const handleApprovedForAnimal = (animal: Animal) => {
    setShowApprovalOptions(false);
    setShowAnimalPicker(false);
    setSearchTerm('');
    handleStatusChange('approved', { id: animal.id, name: animal.name });
  };

  const handleRemoveAnimal = () => {
    handleStatusChange('approved');
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader />
      </div>
    );
  }

  if (!form) {
    return (
      <ProtectedRoute requiredRole="rescatista">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <p className="text-ink/60">Formulario no encontrado.</p>
          <ReturnButton />
        </div>
      </ProtectedRoute>
    );
  }

  const evaluation = form.evaluation;
  const isEvaluationRunning = form.evaluationState === 'running' && !hasStaleEvaluation(form);
  const status = resolvedStatus(form);
  const rawAnswers = form.rawData ? Object.entries(form.rawData).filter(([, v]) => v?.trim()) : [];

  const version = resolveFormVersion(form);
  const fieldDefinitions = getFormFieldDefinitions(version);
  const ownershipAlert = classifyResponsibleOwnership(form.responsibleOwnershipAgreement);
  const alertStyles =
    ownershipAlert.category === 'none'
      ? null
      : RESPONSIBLE_OWNERSHIP_ALERT_STYLES[ownershipAlert.category];

  return (
    <ProtectedRoute requiredRole="rescatista">
      <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col gap-6">
        {/* Back button + header */}
        <div className="flex items-start gap-3">
          <ReturnButton />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h1 className="admin-title">{form.fullName ?? '—'}</h1>
              <div className="flex gap-2 shrink-0">
                <ApplicantProfileButton
                  applicantId={form.applicantId}
                  isProcessing={isProcessingFicha}
                  hasBeenProcessed={Boolean(form.identityProcessedAt)}
                  variant="link"
                />
                <button
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="shrink-0 px-3 py-1.5 text-xs font-medium text-green-forest bg-green-forest/10 border-2 border-green-forest/30 rounded-2xl hover:bg-green-forest/15 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  title="Descargar formulario como PDF"
                >
                  {downloadingPdf ? (
                    <>
                      <svg
                        className="animate-spin h-3.5 w-3.5"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                      PDF...
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      PDF
                    </>
                  )}
                </button>
              </div>
            </div>
            {form.selectedPet && (
              <p className="text-sm text-ink/60 mt-0.5">Mascota: {form.selectedPet}</p>
            )}
            {form.createdAt && (
              <p className="text-xs text-ink/50 mt-0.5">
                {new Date(form.createdAt).toLocaleDateString('es-UY', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
          </div>
        </div>

        {/* Form version indicator */}
        <div>
          <span
            className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${
              version === 'v2' ? 'bg-green-forest text-paper-light' : 'bg-ink/10 text-ink/70'
            }`}
          >
            {version === 'v2' ? 'Formulario nuevo' : 'Formulario anterior'}
          </span>
        </div>

        {/* Responsible ownership alert */}
        {alertStyles && ownershipAlert.category !== 'none' && (
          <div
            className={`border-2 rounded-sticker p-3 flex items-start gap-3 ${alertStyles.container}`}
            role="alert"
          >
            <span
              className={`inline-block w-3 h-3 rounded-full shrink-0 mt-1.5 ${
                ownershipAlert.category === 'red'
                  ? 'bg-signal'
                  : ownershipAlert.category === 'amber'
                    ? 'bg-sun'
                    : 'bg-sun'
              }`}
              aria-hidden="true"
            />
            <p className="text-sm text-ink leading-relaxed">{ownershipAlert.message}</p>
          </div>
        )}

        {/* Shared contacts warning (contact already on another applicant) */}
        <ContactConflictBanner sharedContacts={form.identityResolution?.sharedContacts} />

        {/* AI Evaluation card */}
        {form.evaluationState === 'skipped_blacklist' ? (
          <div className="border-2 border-signal/20 bg-signal/10 rounded-sticker p-4 flex items-start gap-3">
            <span className="text-xl shrink-0 mt-0.5" aria-hidden="true">
              🚫
            </span>
            <div className="flex flex-col gap-2 flex-1">
              <p className="text-sm font-semibold text-signal">
                Evaluación omitida por lista negra
              </p>
              <p className="text-xs text-signal leading-relaxed">
                La ficha asociada está en lista negra, por lo que este formulario debe ser revisado
                únicamente por personal autorizado.
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {form.applicantId && (
                  <PostulanteLink
                    applicantId={form.applicantId}
                    className="text-signal bg-paper-light border-signal/30 hover:bg-signal/15"
                  />
                )}
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => setShowBlacklistEvalConfirm(true)}
                    disabled={isRetrying}
                    className="px-3 py-1.5 text-xs font-semibold rounded-2xl bg-signal text-paper-light hover:bg-signal/80 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isRetrying ? 'Evaluando...' : 'Evaluar de todos modos'}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : form.evaluationState === 'skipped_error' ? (
          <div className="border-2 border-sun bg-sun/15 rounded-sticker p-4 flex items-start gap-3">
            <span className="text-xl shrink-0 mt-0.5" aria-hidden="true">
              ⚠
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">Evaluación omitida</p>
              <p className="text-xs text-ink/80 leading-relaxed">
                No se pudo verificar la identidad del postulante, por lo que la evaluación
                automática quedó en pausa por seguridad.
              </p>
            </div>
          </div>
        ) : isEvaluationRunning && !evaluation ? (
          <div className="border-2 border-sun bg-sun/15 rounded-sticker p-4 flex items-start gap-3">
            <span className="text-xl shrink-0 mt-0.5" aria-hidden="true">
              ⏳
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">Evaluación en progreso</p>
              <p className="text-xs text-green-dark leading-relaxed">
                sof-IA está analizando este formulario. Los resultados aparecerán automáticamente.
              </p>
            </div>
          </div>
        ) : !evaluation ? (
          <EvaluationMissingCard
            formId={form.id}
            formName={form.fullName}
            rawFormData={form as unknown as Record<string, unknown>}
            onEvaluationComplete={(newEval) => {
              setForm((previous) =>
                previous
                  ? { ...previous, evaluation: newEval, evaluationState: 'completed' }
                  : previous
              );
            }}
          />
        ) : (
          <div className="border-2 border-ink/10 shadow rounded-sticker  bg-paper  p-5 flex flex-col gap-4 ">
            {(() => {
              const ev = evaluation as NonNullable<typeof evaluation>;
              return (
                <>
                  <h2 className="font-semibold text-ink">
                    Evaluación de{' '}
                    <span className="text-paper bg-signal rounded-2xl px-2 py-1">sof-IA</span>
                  </h2>

                  {/* Score + recommendation */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div
                      className={`text-3xl font-black px-4 py-2 rounded-sticker ${SCORE_COLOR(ev.score)}`}
                    >
                      {ev.score}
                    </div>
                    <span
                      className={`text-sm font-medium px-3 py-1 rounded-full ${RECOMMENDATION_COLORS[ev.recommendation]}`}
                    >
                      {RECOMMENDATION_LABELS[ev.recommendation] ?? ev.recommendation}
                    </span>
                  </div>

                  {/* Summary */}
                  {ev.summary && (
                    <p className="text-sm text-ink/70 leading-relaxed">{ev.summary}</p>
                  )}

                  {/* Strengths */}
                  {ev.strengths.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-ink/80 mb-1">Fortalezas</p>
                      <ul className="flex flex-col gap-1">
                        {ev.strengths.map((s, i) => (
                          <li key={i} className="flex gap-2 text-sm text-ink/80">
                            <span className="text-green-forest mt-0.5 shrink-0">•</span>
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Concerns */}
                  {ev.concerns.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-ink/80 mb-1">Riesgos</p>
                      <ul className="flex flex-col gap-1">
                        {ev.concerns.map((c, i) => (
                          <li key={i} className="flex gap-2 text-sm text-ink/80">
                            <span className="text-signal mt-0.5 shrink-0">•</span>
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Missing info */}
                  {ev.missingInformation.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-ink/80 mb-1">Información faltante</p>
                      <ul className="flex flex-col gap-1">
                        {ev.missingInformation.map((m, i) => (
                          <li key={i} className="flex gap-2 text-sm text-ink/60">
                            <span className="mt-0.5 shrink-0">•</span>
                            {m}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Preferences */}
                  <div>
                    <p className="text-sm font-semibold text-ink/80 mb-2">Preferencias del hogar</p>
                    <div className="flex gap-2 flex-wrap">
                      <PreferenceBadge label={`Especie: ${ev.preferences.species}`} />
                      <PreferenceBadge label={`Tamaño: ${ev.preferences.size}`} />
                      {ev.preferences.hasYard && <PreferenceBadge label="Tiene patio" />}
                      {ev.preferences.hasKids && <PreferenceBadge label="Convive con niños" />}
                      {ev.preferences.hasOtherDogs && (
                        <PreferenceBadge label="Convive con perros" />
                      )}
                      {ev.preferences.hasOtherCats && <PreferenceBadge label="Convive con gatos" />}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Status selector */}
        <div className="border-2 border-ink/10 shadow rounded-sticker p-4 bg-paper flex flex-col gap-3">
          <p className="text-sm font-semibold text-ink/80">Estado del formulario</p>
          <div className="flex gap-2 flex-wrap">
            {(Object.keys(STATUS_LABELS) as GoogleFormStatus[]).map((s) => {
              const isActive = status === s;
              const isApproved = s === 'approved';

              if (isApproved) {
                return (
                  <button
                    key={s}
                    disabled={updatingStatus}
                    onClick={handleApprovedClick}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border-2 ${
                      isActive
                        ? `${STATUS_COLORS[s]} border-transparent`
                        : 'border-ink/10 text-ink/60 hover:border-ink/25 bg-paper-light'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                );
              }

              return (
                <button
                  key={s}
                  disabled={updatingStatus}
                  onClick={() => {
                    setShowApprovalOptions(false);
                    setShowAnimalPicker(false);
                    if (s === 'rejected') {
                      setShowRejectReason(true);
                      setRejectReason('');
                    } else {
                      setShowRejectReason(false);
                      handleStatusChange(s);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border-2 ${
                    isActive
                      ? `${STATUS_COLORS[s]} border-transparent`
                      : 'border-ink/10 text-ink/60 hover:border-ink/25 bg-paper-light'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {STATUS_LABELS[s]}
                </button>
              );
            })}
          </div>

          {/* Approval sub-options */}
          {showApprovalOptions && (
            <div className="border-2 border-green-forest/20 bg-green-forest/10 rounded-sticker p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold text-ink">¿Cómo querés aprobarlo?</p>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={handleSoloApproved}
                  disabled={updatingStatus}
                  className="px-3 py-1.5 rounded-2xl text-xs font-medium bg-paper-light border-2 border-green-forest/30 text-ink hover:bg-green-forest/15 transition-colors disabled:opacity-50"
                >
                  Solo aprobado
                </button>
                <button
                  onClick={() => setShowAnimalPicker(true)}
                  disabled={updatingStatus}
                  className="px-3 py-1.5 rounded-2xl text-xs font-medium bg-paper-light border-2 border-green-forest/30 text-ink hover:bg-green-forest/15 transition-colors disabled:opacity-50"
                >
                  Aprobado para...
                </button>
                <button
                  onClick={() => {
                    setShowApprovalOptions(false);
                    setShowAnimalPicker(false);
                  }}
                  className="px-3 py-1.5 rounded-2xl text-xs font-medium text-ink/60 hover:text-ink transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Reject reason sub-options */}
          {showRejectReason && (
            <div className="border-2 border-signal/20 bg-signal/10 rounded-sticker p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold text-signal">Motivo del rechazo</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ingresá el motivo (opcional, se guarda en el historial)..."
                aria-label="Motivo del rechazo"
                rows={2}
                className="px-3 py-2 text-sm border-2 border-signal/20 rounded-2xl focus:outline-none focus:ring-2 focus:ring-signal"
              />
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => {
                    setShowRejectReason(false);
                    handleStatusChange('rejected', undefined, rejectReason);
                  }}
                  disabled={updatingStatus}
                  className="px-3 py-1.5 rounded-2xl text-xs font-medium bg-signal text-paper-light hover:bg-signal/80 transition-colors disabled:opacity-50"
                >
                  Rechazar
                </button>
                <button
                  onClick={() => setShowRejectReason(false)}
                  className="px-3 py-1.5 rounded-2xl text-xs font-medium text-ink/60 hover:text-ink transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Animal picker */}
          {showAnimalPicker && (
            <div className="border-2 border-green-forest/20 bg-paper-light rounded-sticker p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold text-ink/80">Seleccionar animal</p>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar animal..."
                className="w-full px-3 py-2 text-sm border-2 border-ink/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-green-forest focus:border-transparent"
                autoFocus
              />
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
                {filteredAnimals.length === 0 ? (
                  <p className="text-xs text-ink/50 text-center py-2">
                    {searchTerm ? 'Sin resultados' : 'No hay animales disponibles'}
                  </p>
                ) : (
                  filteredAnimals.map((animal) => (
                    <button
                      key={animal.id}
                      onClick={() => handleApprovedForAnimal(animal)}
                      disabled={updatingStatus}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-left rounded-2xl hover:bg-green-forest/10 transition-colors disabled:opacity-50"
                    >
                      {animal.images?.[0]?.imgUrl ? (
                        <img
                          src={animal.images?.[0]?.imgUrl ?? '/logo300.webp'}
                          alt={animal.images?.[0]?.imgAlt || animal.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-paper flex items-center justify-center text-xs text-ink/60 shrink-0">
                          {animal.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{animal.name}</p>
                        <p className="text-xs text-ink/60 truncate">
                          {animal.species} · {animal.size} · {animal.status}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Assigned animal info */}
          {status === 'approved' && form.approvedAnimalName && !showApprovalOptions && (
            <div className="flex items-center gap-2 text-sm text-ink bg-green-forest/10 border-2 border-green-forest/20 rounded-2xl px-3 py-2">
              <span className="font-medium">✓ Aprobado para:</span>
              <span className="font-semibold">{form.approvedAnimalName}</span>
              <button
                onClick={handleRemoveAnimal}
                disabled={updatingStatus}
                className="ml-auto text-xs text-signal hover:text-signal underline disabled:opacity-50"
              >
                Quitar
              </button>
            </div>
          )}
        </div>

        {/* Internal discussion */}
        <FormChat formId={form.id} userIds={userIds} formName={form.fullName} />

        {/* Raw answers */}
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold text-ink">Respuestas completas</h2>
          {rawAnswers.length === 0 ? (
            <p className="text-sm text-ink/50 italic">Sin respuestas disponibles.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {fieldDefinitions.map(({ field, label }) => {
                const rawValue = form[field];
                const value = typeof rawValue === 'string' ? rawValue : undefined;
                if (!value || !value.trim()) return null;

                return (
                  <div
                    key={field}
                    className="border-2 border-ink/10 rounded-sticker p-4 bg-paper shadow"
                  >
                    <p className="text-xs font-semibold text-ink/60 uppercase tracking-wide mb-1">
                      {label}
                    </p>
                    <p className="text-sm text-ink leading-relaxed">
                      {value.trim() || 'Sin respuesta'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={showBlacklistEvalConfirm}
        title="Evaluar de todos modos"
        message={
          'La evaluación de este formulario se omitió automáticamente porque el postulante está en lista negra.\n\nSolo corrés sof-IA: esto no saca al postulante de la lista negra ni cambia el estado del formulario.'
        }
        confirmText="Evaluar"
        cancelText="Cancelar"
        variant="warning"
        onConfirm={handleEvaluateBlacklisted}
        onCancel={() => {
          setShowBlacklistEvalConfirm(false);
          setBlacklistOverrideReason('');
        }}
      >
        <label
          htmlFor="blacklist-override-reason"
          className="block text-xs font-semibold text-ink/70 mb-1"
        >
          Motivo (opcional)
        </label>
        <textarea
          id="blacklist-override-reason"
          className="w-full h-20 p-2 border-2 border-ink/15 rounded-2xl text-sm field-sizing-content"
          placeholder="Ej.: salió de la lista negra, revisión especial..."
          value={blacklistOverrideReason}
          onChange={(e) => setBlacklistOverrideReason(e.target.value)}
        />
      </ConfirmDialog>
    </ProtectedRoute>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/**
 * Small badge for displaying evaluation preferences.
 */
function PreferenceBadge({ label }: { label: string }) {
  return (
    <span className="text-xs px-2 py-0.5 rounded-full bg-paper text-ink/70 font-medium">
      {label}
    </span>
  );
}

/**
 * Link to the applicant profile (ficha) associated with a form. Only rendered
 * when the identity pipeline resolved an `applicantId` for the submission.
 *
 * @param applicantId - The linked applicant profile document id
 * @param className - Optional overrides for the button look (e.g. dark theme)
 * @example
 * <PostulanteLink applicantId="ca0f311b-..." />
 */
function PostulanteLink({ applicantId, className }: { applicantId: string; className?: string }) {
  return (
    <Link
      href={`/plam-admin/postulantes/${applicantId}`}
      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-2xl border-2 transition-colors ${
        className ??
        'text-green-forest bg-green-forest/10 border-green-forest/30 hover:bg-green-forest/15'
      }`}
    >
      <svg
        className="w-3.5 h-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      </svg>
      Ficha del postulante
    </Link>
  );
}

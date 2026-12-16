'use client';

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap/dist/gsap';
import Link from 'next/link';
import Loader from '@/components/Loader';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { handlePromiseToast } from '@/lib/handleToast';
import type { Animal, GoogleFormEntry, GoogleFormStatus, UserType } from '@/types';
import { logger } from '@/lib/logger';
import FormChat from '@/components/FormChat';
import ConfirmDialog from '@/components/ConfirmDialog';
import EvaluationMissingCard from '@/components/EvaluationMissingCard';
import ApplicantProfileButton from '@/components/ApplicantProfileButton';
import ContactConflictBanner from '@/components/ContactConflictBanner';
import PostulanteDetailContent from '@/app/plam-admin/postulantes/[id]/PostulanteDetailContent';
import { useRetryEvaluation } from '@/hooks/useRetryEvaluation';
import { useEnsureApplicantProfile } from '@/hooks/useEnsureApplicantProfile';
import { useEvaluationAutoRefresh } from '@/hooks/useEvaluationAutoRefresh';
import { hasStaleEvaluation } from '@/lib/evaluation/state';
import { downloadFormPdf } from '@/lib/generateFormPdf';
import { getFormFieldDefinitions, resolveFormVersion } from '@/lib/googleForms/formPresentation';
import {
  classifyResponsibleOwnership,
  RESPONSIBLE_OWNERSHIP_ALERT_STYLES,
} from '@/lib/googleForms/alerts';
import FormFiltersBar from './FormFiltersBar';
import { applyFormFilters, EMPTY_FILTERS, type FormFilters } from './formFilters';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MIN_LOADING_TIME = 600;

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

const toDateInputValue = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

const defaultDateFrom = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return toDateInputValue(d);
};

const defaultDateTo = (): string => {
  return toDateInputValue(new Date());
};

type FilterTab = GoogleFormStatus | 'all' | 'custom';

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'reviewing', label: 'En revisión' },
  { value: 'approved', label: 'Aprobado' },
  { value: 'rejected', label: 'Rechazado' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface FormulariosPageContentProps {
  initialAnimals: Animal[];
  initialUsers: UserType[];
}

/**
 * CRM page for visualizing and managing adoption form submissions.
 * Desktop: split panel list + detail. Mobile: card grid navigating to /[id].
 */
export default function FormulariosPageContent({
  initialAnimals,
  initialUsers,
}: FormulariosPageContentProps) {
  const { currentUser } = useAuth();

  const userIds = useMemo(() => initialUsers.map((u) => u.id), [initialUsers]);

  const cardsRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [forms, setForms] = useState<GoogleFormEntry[]>([]);
  const [selected, setSelected] = useState<GoogleFormEntry | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);
  const [refresh, setRefresh] = useState<boolean>(false);
  const [dateFrom, setDateFrom] = useState(defaultDateFrom());
  const [dateTo, setDateTo] = useState(defaultDateTo());
  const [unreadFormIds, setUnreadFormIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<FormFilters>(EMPTY_FILTERS);

  const deferredSearch = useDeferredValue(filters.search);

  const activeTab: FilterTab =
    filters.statuses.length === 0
      ? 'all'
      : filters.statuses.length === 1
        ? filters.statuses[0]
        : 'custom';

  const handleTabClick = (tab: FilterTab): void => {
    setFilters((prev) => ({
      ...prev,
      statuses: tab === 'all' ? [] : tab === 'custom' ? prev.statuses : [tab],
    }));
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (loading || !cardsRef.current) return;
    const cards = cardsRef.current.children;
    gsap.fromTo(
      cards,
      { opacity: 0, y: 50, scale: 0.8 },
      { opacity: 1, y: 0, scale: 1, duration: 0.8, stagger: 0.15, ease: 'back.out(1.7)' }
    );
  }, [loading]);

  useEffect(() => {
    const start = Date.now();

    const fetchData = async () => {
      try {
        const data = await getFirestoreData({
          currentCollection: 'googleForms',
          filter: [
            ['createdAt', '>=', `${dateFrom}T00:00:00.000Z`],
            ['createdAt', '<=', `${dateTo}T23:59:59.999Z`],
          ],
          orderBy: 'createdAt',
          direction: 'desc',
        });
        setForms(data as GoogleFormEntry[]);
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_FORMS_ERROR',
          message: 'Error fetching forms:',
          data: error,
        });
      } finally {
        const elapsed = Date.now() - start;
        const remaining = MIN_LOADING_TIME - elapsed;
        if (remaining > 0) {
          setTimeout(() => setLoading(false), remaining);
        } else {
          setLoading(false);
        }
      }
    };

    fetchData();
  }, [dateFrom, dateTo, refresh]);

  // Keep selected panel in sync after refresh
  useEffect(() => {
    if (selected) {
      const updated = forms.find((f) => f.id === selected.id);
      if (updated) setSelected(updated);
    }
  }, [forms, selected]);

  // Targeted unread check — only reads comment docs for displayed forms
  useEffect(() => {
    if (!currentUser || forms.length === 0) return;

    let cancelled = false;
    const checkUnread = async () => {
      const unreadIds = new Set<string>();
      const checks = forms.map(async (form) => {
        try {
          const commentDoc = await getFirestoreDocById<{
            unreadBy?: string[];
          }>({
            currentCollection: 'googleFormComments',
            id: form.id,
            logNotFound: false,
          });
          if (commentDoc?.unreadBy?.includes(currentUser.id)) {
            unreadIds.add(form.id);
          }
        } catch {
          // comment doc might not exist — that's fine
        }
      });
      await Promise.all(checks);
      if (!cancelled) setUnreadFormIds(unreadIds);
    };
    checkUnread();

    return () => {
      cancelled = true;
    };
  }, [currentUser, forms]);

  // ---------------------------------------------------------------------------
  // Metrics
  // ---------------------------------------------------------------------------
  const totalForms = forms.length;
  const pendingCount = forms.filter((f) => resolvedStatus(f) === 'pending').length;
  const highScoreCount = forms.filter((f) => (f.evaluation?.score ?? 0) > 80).length;
  const todayCount = forms.filter((f) => f.createdAt.startsWith(dateTo)).length;

  // ---------------------------------------------------------------------------
  // Filtered list
  // ---------------------------------------------------------------------------
  const filteredForms = useMemo(
    () => applyFormFilters(forms, { ...filters, search: deferredSearch }),
    [forms, filters, deferredSearch]
  );

  const handleResetFilters = useCallback((): void => {
    setFilters(EMPTY_FILTERS);
  }, []);

  // ---------------------------------------------------------------------------
  // Status change
  // ---------------------------------------------------------------------------
  const handleStatusChange = useCallback(
    async (
      newStatus: GoogleFormStatus,
      approvedAnimal?: { id: string; name: string },
      reason?: string
    ): Promise<void> => {
      if (!selected || !currentUser) return;

      const previous = resolvedStatus(selected);
      const hasApprovalData =
        approvedAnimal !== undefined || selected.approvedAnimalId !== undefined;
      const reasonChanged =
        reason !== undefined && reason.trim() !== (selected.decisionReason ?? '');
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
          entityId: selected.id,
          entityName: selected.fullName ?? selected.id,
          modifiedBy: currentUser.id,
          modifiedByName: currentUser.name,
          changes: {
            before: {
              status: previous,
              approvedAnimalId: selected.approvedAnimalId,
              approvedAnimalName: selected.approvedAnimalName,
            },
            after: changesAfter,
          },
        });

        await postFirestoreData<Partial<GoogleFormEntry>>({
          data: updateData,
          currentCollection: 'googleForms',
          id: selected.id,
        });

        setSelected({ ...selected, ...updateData });
        setRefresh((r) => !r);
      })();

      await handlePromiseToast(promise, {
        messages: {
          pending: { title: 'Actualizando estado...', text: '' },
          success: {
            title: 'Estado actualizado',
            text: `Nuevo estado: ${STATUS_LABELS[newStatus]}`,
          },
          error: { title: 'Error', text: 'No se pudo actualizar el estado.' },
        },
      }).finally(() => {
        setUpdatingStatus(false);
      });
    },
    [selected, currentUser]
  );

  const handleFormUpdate = useCallback((updatedForm: GoogleFormEntry): void => {
    setSelected(updatedForm);
    setForms((prev) => prev.map((f) => (f.id === updatedForm.id ? updatedForm : f)));
  }, []);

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

  return (
    <ProtectedRoute requiredRole="rescatista">
      <div className="admin-page paper-section flex min-h-screen w-full flex-col gap-6">
        {/* Header */}
        <h1 className="admin-title">Formularios de adopción</h1>

        {/* Metrics */}
        <div ref={cardsRef} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard
            label="Total formularios"
            subtitle="Formularios recibidos"
            value={totalForms}
            bgColor="bg-green-dark"
            textColor="text-paper-light"
            subtitleColor="text-paper"
          />
          <MetricCard
            label="Pendientes"
            subtitle="Sin revisar"
            value={pendingCount}
            bgColor="bg-sun"
            textColor="text-ink"
            subtitleColor="text-ink"
          />
          <MetricCard
            label="Score > 80"
            subtitle="Alta compatibilidad"
            value={highScoreCount}
            bgColor="bg-green-forest"
            textColor="text-paper-light"
            subtitleColor="text-paper"
          />
          <MetricCard
            label="Hoy"
            subtitle="Formularios de hoy"
            value={todayCount}
            bgColor="bg-paper"
            textColor="text-ink"
            subtitleColor="text-ink"
          />
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleTabClick(tab.value)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                activeTab === tab.value
                  ? 'bg-green-forest text-paper-light'
                  : 'bg-paper text-ink/70 hover:bg-ink/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Date range picker */}
        <div className="flex gap-3 items-center flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-sm text-ink/70 font-medium">Desde:</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-1.5 text-sm border-2 border-ink/15 rounded-2xl bg-paper-light focus:outline-none focus:ring-2 focus:ring-green-forest focus:border-transparent"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-ink/70 font-medium">Hasta:</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-1.5 text-sm border-2 border-ink/15 rounded-2xl bg-paper-light focus:outline-none focus:ring-2 focus:ring-green-forest focus:border-transparent"
            />
          </div>
          <button
            onClick={() => {
              setDateFrom(defaultDateFrom());
              setDateTo(defaultDateTo());
            }}
            className="px-3 py-1.5 text-sm font-medium text-ink bg-green-forest/10 border-2 border-green-forest/30 rounded-2xl hover:bg-green-forest/15 transition-colors"
          >
            Últimos 7 días
          </button>
        </div>

        {/* Search + preference filters */}
        <FormFiltersBar
          filters={filters}
          onChange={setFilters}
          onReset={handleResetFilters}
          resultCount={filteredForms.length}
        />

        {/* Desktop: split panel */}
        <div className="hidden md:grid md:grid-cols-[280px_1fr] gap-4 flex-1">
          {/* List column */}
          <div className="border-2 border-ink/10 rounded-sticker overflow-hidden flex flex-col bg-paper">
            <div className="overflow-y-auto flex-1 divide-y divide-ink/5">
              {filteredForms.length === 0 && (
                <p className="p-4 text-sm text-ink/50 text-center">Sin resultados</p>
              )}
              {filteredForms.map((form) => {
                const score = form.evaluation?.score;
                const status = resolvedStatus(form);
                const isActive = selected?.id === form.id;

                return (
                  <button
                    key={form.id}
                    onClick={() => {
                      setSelected(form);
                      setUnreadFormIds((prev) => {
                        const next = new Set(prev);
                        next.delete(form.id);
                        return next;
                      });
                    }}
                    className={`w-full text-left px-3 py-3 transition-colors ${
                      isActive ? 'bg-sun/20 border-l-4 border-green-forest' : 'hover:bg-paper'
                    }`}
                  >
                    <p className="font-medium text-ink truncate text-sm">{form.fullName ?? '—'}</p>
                    {unreadFormIds.has(form.id) && (
                      <p className="flex items-center gap-1.5 text-xs text-green-forest font-medium mt-0.5">
                        <span className="inline-block w-2 h-2 rounded-full bg-green-forest animate-pulse" />
                        Mensajes sin leer
                      </p>
                    )}
                    <p className="text-xs text-ink/60 truncate">{form.selectedPet ?? '—'}</p>
                    <p className="text-xs text-ink/50 mt-0.5">
                      {new Date(form.createdAt).toLocaleDateString('es-UY', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                    {status === 'approved' && form.approvedAnimalName && (
                      <p className="text-xs text-green-forest truncate mt-0.5">
                        ✓ Aprobado para: {form.approvedAnimalName}
                      </p>
                    )}
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {score !== undefined ? (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-semibold ${SCORE_COLOR(score)}`}
                        >
                          Score {score}
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-sun/25 text-ink font-medium">
                          Sin evaluación
                        </span>
                      )}
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[status]}`}
                      >
                        {STATUS_LABELS[status]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail panel */}
          <div className="border-2 border-ink/10 bg-paper rounded-sticker p-5 overflow-y-auto">
            {!selected ? (
              <p className="text-ink/50 text-sm text-center mt-12">
                Seleccioná un formulario para ver el detalle
              </p>
            ) : (
              <DetailPanel
                form={selected}
                onStatusChange={handleStatusChange}
                updatingStatus={updatingStatus}
                initialAnimals={initialAnimals}
                userIds={userIds}
                onFormUpdate={handleFormUpdate}
              />
            )}
          </div>
        </div>

        {/* Mobile: card grid */}
        <div className="md:hidden grid grid-cols-2 gap-3">
          {filteredForms.length === 0 && (
            <p className="col-span-2 text-center text-sm text-ink/50">Sin resultados</p>
          )}
          {filteredForms.map((form) => {
            const score = form.evaluation?.score;
            const status = resolvedStatus(form);

            return (
              <Link
                key={form.id}
                href={`/plam-admin/formularios/${form.id}`}
                className="border-2 border-ink/10 bg-paper rounded-sticker p-3 flex flex-col gap-1 hover:border-green-forest transition-colors active:bg-green-forest/10"
              >
                <p className="font-semibold text-ink text-sm leading-tight truncate">
                  {form.fullName ?? '—'}
                </p>
                {unreadFormIds.has(form.id) && (
                  <p className="flex items-center gap-1.5 text-xs text-green-forest font-medium">
                    <span className="inline-block w-2 h-2 rounded-full bg-green-forest animate-pulse" />
                    Mensajes sin leer
                  </p>
                )}
                <p className="text-xs text-ink/60 truncate">{form.selectedPet ?? '—'}</p>
                <p className="text-xs text-ink/50 mt-0.5">
                  {new Date(form.createdAt).toLocaleDateString('es-UY', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                {status === 'approved' && form.approvedAnimalName && (
                  <p className="text-xs text-green-forest truncate">✓ {form.approvedAnimalName}</p>
                )}
                {score !== undefined ? (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-semibold self-start ${SCORE_COLOR(score)}`}
                  >
                    Score {score}
                  </span>
                ) : (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-sun/25 text-ink font-medium self-start">
                    Sin evaluación
                  </span>
                )}
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium self-start ${STATUS_COLORS[status]}`}
                >
                  {STATUS_LABELS[status]}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </ProtectedRoute>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface MetricCardProps {
  label: string;
  subtitle: string;
  value: number;
  bgColor: string;
  textColor: string;
  subtitleColor: string;
}

/**
 * Single metric stat card for the CRM header.
 * Styled to match the main admin dashboard statistics cards.
 */
function MetricCard({
  label,
  subtitle,
  value,
  bgColor,
  textColor,
  subtitleColor,
}: MetricCardProps) {
  return (
    <div className={`${bgColor} rounded-sticker-lg p-6 pb-2 shadow-sticker-lg`}>
      <h3 className={`text-lg ${textColor} mb-2`}>{label}</h3>
      <p className={`text-7xl ${textColor}`}>{value}</p>
      <p className={`text-sm ${subtitleColor} mt-1 mb-2`}>{subtitle}</p>
    </div>
  );
}

interface DetailPanelProps {
  form: GoogleFormEntry;
  onStatusChange: (
    status: GoogleFormStatus,
    approvedAnimal?: { id: string; name: string },
    reason?: string
  ) => Promise<void>;
  updatingStatus: boolean;
  initialAnimals: Animal[];
  userIds: string[];
  /** Callback to update the form in the parent state (e.g. after evaluation retry). */
  onFormUpdate: (updatedForm: GoogleFormEntry) => void;
}

/**
 * Detail panel shown on the right side of the desktop CRM split view.
 * Displays AI evaluation summary and status controls.
 * Memoized so that typing in the search bar does not re-render the chat.
 */
const DetailPanel = memo(function DetailPanel({
  form,
  onStatusChange,
  updatingStatus,
  initialAnimals,
  userIds,
  onFormUpdate,
}: DetailPanelProps) {
  const evaluation = form.evaluation;
  const status = resolvedStatus(form);
  const { currentUser } = useAuth();

  const [showApprovalOptions, setShowApprovalOptions] = useState(false);
  const [showAnimalPicker, setShowAnimalPicker] = useState(false);
  const [animals] = useState<Animal[]>(initialAnimals);
  const [searchTerm, setSearchTerm] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [rejectReason, setRejectReason] = useState(form.decisionReason ?? '');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [showApplicant, setShowApplicant] = useState(false);
  const [showBlacklistEvalConfirm, setShowBlacklistEvalConfirm] = useState(false);
  const [blacklistOverrideReason, setBlacklistOverrideReason] = useState('');
  const { overrideBlacklistedEvaluation, isRetrying } = useRetryEvaluation();
  const { isProcessing: isProcessingFicha } = useEnsureApplicantProfile({
    form,
    onProcessed: (result) => {
      onFormUpdate({
        ...form,
        applicantId: result.applicantId,
        identityResolution: result.resolution ?? form.identityResolution,
        identityProcessedAt: new Date().toISOString(),
      });
    },
  });

  // Keep the evaluation result in sync while a background evaluation runs.
  useEvaluationAutoRefresh({ form, onUpdate: onFormUpdate });

  const isEvaluationRunning = form.evaluationState === 'running' && !hasStaleEvaluation(form);

  // Reset the embedded applicant view when the user switches forms in the list.
  useEffect(() => {
    setShowApplicant(false);
  }, [form.id]);

  /**
   * Manually evaluates a form that was skipped because the applicant is on the
   * blacklist. The override only fills the AI evaluation; it does not change
   * the applicant's blacklist status nor the form's adoption status.
   */
  const handleEvaluateBlacklisted = async () => {
    setShowBlacklistEvalConfirm(false);
    const newEvaluation = await overrideBlacklistedEvaluation(
      form.id,
      form.fullName,
      form as unknown as Record<string, unknown>,
      blacklistOverrideReason || undefined
    );
    setBlacklistOverrideReason('');
    if (newEvaluation) {
      onFormUpdate({ ...form, evaluation: newEvaluation, evaluationState: 'completed' });
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadFormPdf(form);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const filteredAnimals = animals.filter((a) =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const rawAnswers = form.rawData ? Object.entries(form.rawData).filter(([, v]) => v?.trim()) : [];

  const version = resolveFormVersion(form);
  const fieldDefinitions = getFormFieldDefinitions(version);
  const ownershipAlert = classifyResponsibleOwnership(form.responsibleOwnershipAgreement);
  const alertStyles =
    ownershipAlert.category === 'none'
      ? null
      : RESPONSIBLE_OWNERSHIP_ALERT_STYLES[ownershipAlert.category];

  const handleApprovedClick = () => {
    setShowApprovalOptions(true);
    setShowAnimalPicker(false);
    setSearchTerm('');
  };

  const handleSoloApproved = () => {
    setShowApprovalOptions(false);
    setShowAnimalPicker(false);
    onStatusChange('approved');
  };

  const handleApprovedForAnimal = (animal: Animal) => {
    setShowApprovalOptions(false);
    setShowAnimalPicker(false);
    setSearchTerm('');
    onStatusChange('approved', { id: animal.id, name: animal.name });
  };

  const handleRemoveAnimal = () => {
    onStatusChange('approved');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Embebbed applicant profile (ficha) view, no navigation away */}
      {showApplicant && form.applicantId ? (
        <div className="flex flex-col gap-4">
          <button
            onClick={() => setShowApplicant(false)}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-green-forest bg-green-forest/10 border-2 border-green-forest/30 rounded-2xl hover:bg-green-forest/15 transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
            Volver al formulario
          </button>
          <PostulanteDetailContent applicantId={form.applicantId} />
        </div>
      ) : (
        <>
          {/* Name + date */}
          <div>
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-xl font-bold text-ink">{form.fullName ?? '—'}</h2>
              <div className="flex gap-2 shrink-0">
                <ApplicantProfileButton
                  applicantId={form.applicantId}
                  isProcessing={isProcessingFicha}
                  hasBeenProcessed={Boolean(form.identityProcessedAt)}
                  variant="button"
                  onView={() => setShowApplicant(true)}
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
          </div>

          {/* Shared contacts warning (contact already on another applicant) */}
          <ContactConflictBanner sharedContacts={form.identityResolution?.sharedContacts} />

          {/* Evaluation */}
          {form.evaluationState === 'skipped_blacklist' ? (
            <div className="border-2 border-signal/20 bg-signal/10 rounded-sticker p-4 flex items-start gap-3">
              <span className="text-xl shrink-0 mt-0.5" aria-hidden="true">
                🚫
              </span>
              <div className="flex flex-col gap-1 flex-1">
                <p className="text-sm font-semibold text-signal">
                  Evaluación omitida por lista negra
                </p>
                <p className="text-xs text-signal leading-relaxed">
                  La ficha asociada está en lista negra, por lo que este formulario debe ser
                  revisado únicamente por personal autorizado.
                </p>
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => setShowBlacklistEvalConfirm(true)}
                    disabled={isRetrying}
                    className="self-start mt-1 px-3 py-1.5 text-xs font-semibold rounded-2xl bg-signal text-paper-light hover:bg-signal/80 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isRetrying ? 'Evaluando...' : 'Evaluar de todos modos'}
                  </button>
                )}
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
                onFormUpdate({ ...form, evaluation: newEval, evaluationState: 'completed' });
              }}
            />
          ) : (
            <>
              {/* Score + recommendation */}
              {(() => {
                const ev = evaluation as NonNullable<typeof evaluation>;
                return (
                  <>
                    <h2 className="font-semibold text-ink">
                      Evaluación de{' '}
                      <span className="text-paper bg-signal rounded-2xl px-2 py-1">sof-IA</span>
                    </h2>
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
                        <p className="text-sm font-semibold text-ink/80 mb-1">
                          Información faltante
                        </p>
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
                  </>
                );
              })()}
            </>
          )}

          {/* Status selector */}
          <div>
            <p className="text-sm font-semibold text-ink/80 mb-2">Estado</p>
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
                        setShowRejectInput((prev) => !prev);
                      } else {
                        setShowRejectInput(false);
                        onStatusChange(s);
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

            {/* Reject reason input */}
            {showRejectInput && (
              <div className="mt-3 border-2 border-signal/20 bg-signal/10 rounded-sticker p-3 flex flex-col gap-2">
                <p className="text-xs font-semibold text-signal">Motivo del rechazo (opcional)</p>
                <textarea
                  className="w-full h-20 p-2 border-2 border-signal/30 rounded-2xl text-sm bg-paper-light field-sizing-content"
                  placeholder="Escribe el motivo del rechazo..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      onStatusChange('rejected', undefined, rejectReason);
                      setShowRejectInput(false);
                    }}
                    disabled={updatingStatus}
                    className="px-3 py-1.5 rounded-2xl text-xs font-medium bg-signal text-paper-light hover:bg-signal/80 transition-colors disabled:opacity-50"
                  >
                    Confirmar rechazo
                  </button>
                  <button
                    onClick={() => {
                      setShowRejectInput(false);
                      setRejectReason(form.decisionReason ?? '');
                    }}
                    className="px-3 py-1.5 rounded-2xl text-xs font-medium text-ink/60 hover:text-ink transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {/* Existing decision reason */}
            {!showRejectInput && form.decisionReason && (
              <div className="mt-3 border-2 border-ink/10 bg-paper rounded-sticker p-3">
                <p className="text-xs font-semibold text-ink/70 mb-1">Motivo de decisión</p>
                <p className="text-sm text-ink">{form.decisionReason}</p>
                {form.decisionBy && (
                  <p className="text-xs text-ink/60 mt-1">
                    Registrado por {form.decisionBy}
                    {form.decisionAt &&
                      ` el ${new Date(form.decisionAt).toLocaleDateString('es-UY')}`}
                  </p>
                )}
              </div>
            )}

            {/* Approval sub-options */}
            {showApprovalOptions && (
              <div className="mt-3 border-2 border-green-forest/20 bg-green-forest/10 rounded-sticker p-3 flex flex-col gap-2">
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

            {/* Animal picker */}
            {showAnimalPicker && (
              <div className="mt-3 border-2 border-green-forest/20 bg-paper-light rounded-sticker p-3 flex flex-col gap-2">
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
              <div className="mt-2 flex items-center gap-2 text-sm text-ink bg-green-forest/10 border-2 border-green-forest/20 rounded-2xl px-3 py-2">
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
              htmlFor="blacklist-override-reason-desktop"
              className="block text-xs font-semibold text-ink/70 mb-1"
            >
              Motivo (opcional)
            </label>
            <textarea
              id="blacklist-override-reason-desktop"
              className="w-full h-20 p-2 border-2 border-ink/15 rounded-2xl text-sm field-sizing-content"
              placeholder="Ej.: salió de la lista negra, revisión especial..."
              value={blacklistOverrideReason}
              onChange={(e) => setBlacklistOverrideReason(e.target.value)}
            />
          </ConfirmDialog>
        </>
      )}
    </div>
  );
});

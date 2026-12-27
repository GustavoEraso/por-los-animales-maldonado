'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '@/firebase';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { compareId } from '@/lib/compareId';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { handleToast } from '@/lib/handleToast';
import { toast } from 'react-toastify';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { postTransactionData } from '@/lib/firebase/dashboardAnalytics';

import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import { PetsIcon } from '@/components/Icons';
import EventModal from '@/components/EventModal';
import { mapToFollowup, AdoptedAnimalFollowup } from '@/lib/data/seguimientos';
import { FOLLOWUP_OUTCOME_DISPLAY, FOLLOWUP_OUTCOME_OPTIONS } from '@/lib/followUpOutcomes';
import { formatedDateOnly, createTimestamp } from '@/lib/dateUtils';
import {
  Animal,
  AnimalTransactionType,
  PrivateInfoType,
  UserType,
  EventType,
  FollowUpOutcome,
} from '@/types';
import { logger } from '@/lib/logger';
import FollowupMobileCard from './FollowupMobileCard';
import FollowupActions from './FollowupActions';
import FollowupContacts from './FollowupContacts';
import {
  getFollowupDateState,
  getFollowupDateTextClass,
  getFollowupRowStyle,
  getManagerNames,
  getSterilizationDisplay,
  getVaccinationDisplay,
} from './followupPresentation';

const MIN_LOADING_TIME = 600;
const MAX_IN_VALUES = 30;
const MIN_COL_WIDTH = 60;

/** Column key mapped to its width in pixels. */
type ColKey = keyof typeof DEFAULT_COL_WIDTHS;

const DEFAULT_COL_WIDTHS = {
  animalName: 200,
  camada: 110,
  newName: 110,
  id: 140,
  adoptante: 140,
  responsable: 130,
  seguimiento: 130,
  adopcion: 100,
  castrado: 90,
  vacunas: 90,
  proxSeguimiento: 150,
  acciones: 170,
};

/**
 * Merges litterName and litterId from the animals collection into followup records.
 * Batch-fetches animals by IDs in chunks of 30 (Firestore in-query limit).
 */
async function mergeLitterData(
  followups: AdoptedAnimalFollowup[]
): Promise<AdoptedAnimalFollowup[]> {
  if (followups.length === 0) return followups;

  const ids = followups.map((f) => f.animalId);

  const animalMap = new Map<string, Animal>();

  for (let i = 0; i < ids.length; i += MAX_IN_VALUES) {
    const chunk = ids.slice(i, i + MAX_IN_VALUES);
    const docs = await getFirestoreData({
      currentCollection: 'animals',
      filter: [['id', 'in', chunk]],
    });
    for (const doc of docs as Animal[]) {
      animalMap.set(doc.id, doc);
    }
  }

  return followups.map((f) => ({
    ...f,
    litterName: animalMap.get(f.animalId)?.litterName ?? '',
    litterId: animalMap.get(f.animalId)?.litterId ?? '',
  }));
}

/**
 * Loads a single adopted follow-up for focused mode (deep link from the
 * notification bell), without reading the full adopted list.
 */
async function fetchFocusedFollowup(animalId: string): Promise<AdoptedAnimalFollowup | null> {
  const [privateInfo, animalDoc] = await Promise.all([
    getFirestoreDocById<PrivateInfoType>({
      currentCollection: 'animalPrivateInfo',
      id: animalId,
      logNotFound: false,
    }),
    getFirestoreDocById<Animal>({
      currentCollection: 'animals',
      id: animalId,
      logNotFound: false,
    }).catch(() => null),
  ]);
  if (!privateInfo || privateInfo.isAdopted !== true) return null;
  const followup = mapToFollowup(privateInfo);
  return {
    ...followup,
    litterName: animalDoc?.litterName ?? '',
    litterId: animalDoc?.litterId ?? '',
  };
}

type FilterStatus = 'pendiente' | 'al_dia' | 'sin_seguimiento' | 'cerrados' | 'activos' | 'todos';
type FilterSterilized = 'todos' | 'si' | 'no' | 'no_se';
type FilterSpecies = 'todos' | 'perro' | 'gato';

type SortField =
  | 'animalName'
  | 'newName'
  | 'contactName'
  | 'caseManager'
  | 'followUpManager'
  | 'adoptionDate'
  | 'isSterilized'
  | 'vaccinations'
  | 'nextFollowUpDate'
  | 'animalId'
  | 'litterName';

const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: 'nextFollowUpDate', label: 'Próximo seguimiento' },
  { value: 'animalName', label: 'Mascota' },
  { value: 'newName', label: 'N. Adoptante' },
  { value: 'contactName', label: 'Adoptante' },
  { value: 'caseManager', label: 'Responsable' },
  { value: 'followUpManager', label: 'Resp. seguimiento' },
  { value: 'adoptionDate', label: 'Adopción' },
  { value: 'isSterilized', label: 'Castrado' },
  { value: 'vaccinations', label: 'Vacunas' },
  { value: 'animalId', label: 'ID' },
  { value: 'litterName', label: 'Camada' },
];

const isSortField = (value: string): value is SortField => {
  return SORT_OPTIONS.some((option) => option.value === value);
};

function sortArrow(field: SortField, current: SortField, dir: 'asc' | 'desc'): string {
  if (field !== current) return '↕';
  return dir === 'asc' ? '↑' : '↓';
}

/**
 * Builds the Firestore filter array for the active status view.
 * Returns null for "todos" (fetches all adopted without extra filter).
 */
function buildFilter(
  status: FilterStatus,
  now: number
): [string, '==' | '!=' | '>' | '<=' | '<', string | number | boolean][] | null {
  const base: [string, '==' | '!=' | '>' | '<=' | '<', string | number | boolean][] = [
    ['isAdopted', '==', true],
  ];

  switch (status) {
    case 'pendiente':
      base.push(['followUpStatus', '==', 'active']);
      base.push(['nextFollowUpDate', '>', 0]);
      base.push(['nextFollowUpDate', '<=', now]);
      return base;
    case 'al_dia':
      base.push(['followUpStatus', '==', 'active']);
      base.push(['nextFollowUpDate', '>', now]);
      return base;
    case 'sin_seguimiento':
      base.push(['followUpStatus', '==', 'active']);
      base.push(['nextFollowUpDate', '==', 0]);
      return base;
    case 'cerrados':
      base.push(['followUpStatus', '==', 'closed']);
      return base;
    case 'activos':
      base.push(['followUpStatus', '!=', 'closed']);
      return base;
    case 'todos':
    default:
      return null; // Just isAdopted == true
  }
}

/**
 * Client-side interactive content for the adoption follow-up dashboard.
 * Queries Firestore with compound where clauses so only the documents
 * matching the active filter are read (e.g. ~3 docs for "pendientes"
 * instead of ~350 for "todos"). Client-side sorting only — no post-filtering.
 */
export default function SeguimientosPageContent(): React.ReactElement {
  const [data, setData] = useState<AdoptedAnimalFollowup[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [queryReady, setQueryReady] = useState<boolean>(false);
  const [focusedAnimalId, setFocusedAnimalId] = useState<string | null>(null);
  const [focusedError, setFocusedError] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('pendiente');
  const [filterSterilized, setFilterSterilized] = useState<FilterSterilized>('todos');
  const [filterSpecies, setFilterSpecies] = useState<FilterSpecies>('todos');
  const [filterOutcome, setFilterOutcome] = useState<FollowUpOutcome | 'todos'>('todos');
  const [searchName, setSearchName] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('nextFollowUpDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showCol, setShowCol] = useState({
    id: true,
    adoptante: true,
    newName: false,
    responsable: true,
    seguimiento: true,
    adopcion: true,
    castrado: true,
    vacunas: true,
    proxSeguimiento: true,
    camada: false,
  });
  const toggleCol = (k: keyof typeof showCol): void => setShowCol((p) => ({ ...p, [k]: !p[k] }));

  // --- Column resize ---
  const [colWidths, setColWidths] = useState<Record<ColKey, number>>(DEFAULT_COL_WIDTHS);
  const colgroupRef = useRef<HTMLTableColElement>(null);
  const resizingRef = useRef<{ col: ColKey; startX: number; startWidth: number } | null>(null);

  const handleResizeStart = useCallback(
    (col: ColKey, e: React.MouseEvent): void => {
      e.preventDefault();
      resizingRef.current = { col, startX: e.clientX, startWidth: colWidths[col] };
    },
    [colWidths]
  );

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent): void => {
      if (!resizingRef.current || !colgroupRef.current) return;
      const { col, startX, startWidth } = resizingRef.current;
      const delta = e.clientX - startX;
      const newWidth = Math.max(MIN_COL_WIDTH, startWidth + delta);
      const colEl = colgroupRef.current.querySelector<HTMLTableColElement>(
        `col[data-col="${col}"]`
      );
      if (colEl) {
        colEl.style.width = `${newWidth}px`;
      }
    };

    const handleMouseUp = (): void => {
      if (!resizingRef.current || !colgroupRef.current) return;
      const { col } = resizingRef.current;
      const colEl = colgroupRef.current.querySelector<HTMLTableColElement>(
        `col[data-col="${col}"]`
      );
      if (colEl) {
        const parsed = parseInt(colEl.style.width, 10);
        if (parsed > 0) {
          setColWidths((prev) => ({ ...prev, [col]: parsed }));
        }
      }
      resizingRef.current = null;
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // --- EventModal state ---
  const [eventModalAnimal, setEventModalAnimal] = useState<Animal | null>(null);
  const [eventModalPrivateInfo, setEventModalPrivateInfo] = useState<PrivateInfoType | null>(null);
  const [_eventModalTransactions, setEventModalTransactions] = useState<AnimalTransactionType[]>(
    []
  );
  const [eventModalOpen, setEventModalOpen] = useState<boolean>(false);
  const [eventModalLoading, setEventModalLoading] = useState<boolean>(false);
  const [defaultModalEventType, setDefaultModalEventType] = useState<EventType | undefined>(
    undefined
  );
  const [users, setUsers] = useState<UserType[]>([]);

  // --- Undo toast tracking ---
  const undoTimerRef = useRef<string | number | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await getFirestoreData({ currentCollection: 'authorizedEmails' });
        setUsers(data as UserType[]);
      } catch {
        /* silently ignore */
      }
    };
    fetchUsers();
  }, []);

  const now = useMemo(() => createTimestamp(), []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const animalId = new URLSearchParams(window.location.search).get('animal')?.trim() || '';
    setFocusedAnimalId(animalId || null);
    setQueryReady(true);
  }, []);

  useEffect(() => {
    if (!queryReady || !focusedAnimalId) return;
    const start = createTimestamp();
    let isActive = true;
    setLoading(true);
    setFocusedError('');

    const loadFocused = async (): Promise<void> => {
      try {
        const followup = await fetchFocusedFollowup(focusedAnimalId);
        if (!isActive) return;
        if (!followup) {
          setData([]);
          setFocusedError(
            'No encontramos este seguimiento. Puede que el animal ya no figure como adoptado.'
          );
          return;
        }
        setData([followup]);
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_FOCUSED_SEGUIMIENTO_ERROR',
          message: 'Error fetching focused follow-up:',
          data: error,
        });
        if (isActive) {
          setData([]);
          setFocusedError('No se pudo cargar este seguimiento.');
        }
      } finally {
        if (isActive) {
          const elapsed = createTimestamp() - start;
          const remaining = MIN_LOADING_TIME - elapsed;
          if (remaining > 0) {
            setTimeout(() => {
              if (isActive) setLoading(false);
            }, remaining);
          } else {
            setLoading(false);
          }
        }
      }
    };

    void loadFocused();
    return () => {
      isActive = false;
    };
  }, [queryReady, focusedAnimalId]);

  // Fetch data whenever the status filter changes (new compound query to Firestore)
  useEffect(() => {
    if (!queryReady || focusedAnimalId) return;
    const start = createTimestamp();

    const fetchData = async (): Promise<void> => {
      setLoading(true);
      try {
        const filter = buildFilter(filterStatus, now);

        const adoptedPrivateInfo = filter
          ? await getFirestoreData({
              currentCollection: 'animalPrivateInfo',
              filter,
            })
          : await getFirestoreData({
              currentCollection: 'animalPrivateInfo',
              filter: [['isAdopted', '==', true]],
            });

        const followups = adoptedPrivateInfo.map((doc) => mapToFollowup(doc as PrivateInfoType));
        const enriched = await mergeLitterData(followups);
        setData(enriched);
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_SEGUIMIENTOS_ERROR',
          message: 'Error fetching seguimientos:',
          data: error,
        });
      } finally {
        const elapsed = createTimestamp() - start;
        const remaining = MIN_LOADING_TIME - elapsed;
        if (remaining > 0) {
          setTimeout(() => setLoading(false), remaining);
        } else {
          setLoading(false);
        }
      }
    };

    fetchData();
  }, [filterStatus, now, queryReady, focusedAnimalId]);

  // Client-side filtering (species, sterilization, search — low-cardinality filters)
  const filteredData = useMemo(() => {
    let result = [...data];

    if (filterSpecies !== 'todos') {
      result = result.filter((f) => f.animalSpecies === filterSpecies);
    }

    if (filterSterilized !== 'todos') {
      result = result.filter(
        (f) => f.isSterilized === (filterSterilized === 'no_se' ? 'no_se' : filterSterilized)
      );
    }

    if (filterOutcome !== 'todos') {
      result = result.filter((f) => f.lastFollowUpOutcome === filterOutcome);
    }

    if (searchName.trim()) {
      const lower = searchName.toLowerCase();
      result = result.filter(
        (f) =>
          f.animalName.toLowerCase().includes(lower) ||
          f.newName.toLowerCase().includes(lower) ||
          (f.contactName || '').toLowerCase().includes(lower) ||
          f.animalId.toLowerCase().includes(lower) ||
          f.litterName.toLowerCase().includes(lower) ||
          (f.followUpManager || []).join(' ').toLowerCase().includes(lower)
      );
    }

    // Dynamic client-side sorting
    const sterilizedOrder: Record<string, number> = { si: 0, no: 1, no_se: 2 };
    const dir = sortDirection === 'asc' ? 1 : -1;

    result.sort((a, b) => {
      let cmp = 0;

      switch (sortField) {
        case 'animalName':
          cmp = a.animalName.localeCompare(b.animalName);
          break;
        case 'newName':
          cmp = (a.newName || '').localeCompare(b.newName || '');
          break;
        case 'litterName':
          cmp = (a.litterName || '').localeCompare(b.litterName || '');
          break;
        case 'contactName':
          cmp = (a.contactName || '').localeCompare(b.contactName || '');
          break;
        case 'caseManager':
          cmp = (a.caseManager || []).join(',').localeCompare((b.caseManager || []).join(','));
          break;
        case 'followUpManager':
          cmp = (a.followUpManager || [])
            .join(',')
            .localeCompare((b.followUpManager || []).join(','));
          break;
        case 'adoptionDate':
          cmp =
            (a.adoptionDate || Number.MAX_SAFE_INTEGER) -
            (b.adoptionDate || Number.MAX_SAFE_INTEGER);
          break;
        case 'isSterilized':
          cmp = (sterilizedOrder[a.isSterilized] ?? 99) - (sterilizedOrder[b.isSterilized] ?? 99);
          break;
        case 'vaccinations':
          cmp = (a.vaccinations?.length ?? 0) - (b.vaccinations?.length ?? 0);
          break;
        case 'nextFollowUpDate':
          cmp =
            (a.nextFollowUpDate || Number.MAX_SAFE_INTEGER) -
            (b.nextFollowUpDate || Number.MAX_SAFE_INTEGER);
          break;
        case 'animalId':
          cmp = compareId(a.animalId, b.animalId);
          break;
      }

      return cmp * dir;
    });

    return result;
  }, [data, filterOutcome, filterSterilized, filterSpecies, searchName, sortField, sortDirection]);

  /** Resolves manager emails to names and formats them for table display */
  const getManagerDisplay = useCallback(
    (emails: string[] | undefined): React.ReactNode => {
      const names = getManagerNames(emails, users);
      if (names.length === 0) return <span className="text-ink/50">—</span>;
      if (names.length === 1) return <span className="text-ink/80 truncate block">{names[0]}</span>;
      if (names.length === 2)
        return (
          <span className="text-ink/80">
            {names[0]}
            <br />
            <span className="text-xs text-ink/50">{names[1]}</span>
          </span>
        );
      return (
        <span className="text-ink/80">
          {names[0]}
          <br />
          <span className="text-xs text-ink/50">+{names.length - 1} más</span>
        </span>
      );
    },
    [users]
  );

  const handleSort = useCallback(
    (field: SortField): void => {
      if (sortField === field) {
        setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDirection('asc');
      }
    },
    [sortField]
  );

  const refreshTableData = useCallback(async (): Promise<void> => {
    const start = createTimestamp();
    setLoading(true);
    try {
      if (focusedAnimalId) {
        const followup = await fetchFocusedFollowup(focusedAnimalId);
        if (followup) {
          setData([followup]);
          setFocusedError('');
        } else {
          setData([]);
          setFocusedError(
            'No encontramos este seguimiento. Puede que el animal ya no figure como adoptado.'
          );
        }
        return;
      }
      const filter = buildFilter(filterStatus, now);

      const adoptedPrivateInfo = filter
        ? await getFirestoreData({
            currentCollection: 'animalPrivateInfo',
            filter,
          })
        : await getFirestoreData({
            currentCollection: 'animalPrivateInfo',
            filter: [['isAdopted', '==', true]],
          });

      const followups = adoptedPrivateInfo.map((doc) => mapToFollowup(doc as PrivateInfoType));
      const enriched = await mergeLitterData(followups);
      setData(enriched);
    } catch (error) {
      logger({
        level: 'error',
        code: 'REFRESH_SEGUIMIENTOS',
        message: 'Error refreshing seguimientos:',
        data: error,
      });
    } finally {
      const elapsed = createTimestamp() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => setLoading(false), remaining);
      } else {
        setLoading(false);
      }
    }
  }, [filterStatus, focusedAnimalId, now]);

  const openEventModalForAnimal = async (
    followup: AdoptedAnimalFollowup,
    eventType?: EventType
  ): Promise<void> => {
    setDefaultModalEventType(eventType);
    setEventModalLoading(true);
    try {
      const [animalDoc, piDoc] = await Promise.all([
        getFirestoreDocById<Animal>({
          currentCollection: 'animals',
          id: followup.animalId,
        }),
        getFirestoreDocById<PrivateInfoType>({
          currentCollection: 'animalPrivateInfo',
          id: followup.animalId,
        }),
      ]);

      if (animalDoc) {
        setEventModalAnimal(animalDoc);
        setEventModalPrivateInfo(piDoc ?? { id: followup.animalId, name: followup.animalName });
        setEventModalTransactions([]);
        setEventModalOpen(true);
      }
    } catch (error) {
      logger({
        level: 'error',
        code: 'FETCH_ANIMAL_FOR_MODAL',
        message: 'Error fetching animal for modal:',
        data: error,
      });
    } finally {
      setEventModalLoading(false);
    }
  };

  const toggleFollowUpStatus = async (
    animalId: string,
    currentStatus: 'active' | 'closed'
  ): Promise<void> => {
    const newStatus: 'active' | 'closed' = currentStatus === 'active' ? 'closed' : 'active';
    const docRef = doc(db, 'animalPrivateInfo', animalId);
    const now = createTimestamp();
    const followup = data.find((f) => f.animalId === animalId);

    const newTransaction: AnimalTransactionType = {
      id: animalId,
      name: followup?.animalName || '',
      transactionType: 'update',
      transactionNote:
        newStatus === 'closed' ? 'Cerrado desde botón rápido' : 'Reabierto desde botón rápido',
      date: now,
      modifiedBy: auth.currentUser?.email || 'system',
      since: now,
      changes: {
        before: { followUpStatus: currentStatus },
        after: { followUpStatus: newStatus },
      },
    };

    setData((prev) =>
      prev.map((f) => (f.animalId === animalId ? { ...f, followUpStatus: newStatus } : f))
    );

    if (undoTimerRef.current) {
      toast.dismiss(undoTimerRef.current);
    }
    undoTimerRef.current = handleToast({
      type: newStatus === 'closed' ? 'warning' : 'success',
      title: newStatus === 'closed' ? 'Caso cerrado' : 'Caso reabierto',
      text: '',
      autoClose: 5000,
      position: 'bottom-right',
      closeOnClick: false,
      pauseOnHover: true,
      buttons: [
        {
          text: 'Deshacer',
          onClick: () => toggleFollowUpStatus(animalId, newStatus),
        },
      ],
    });

    try {
      await createAuditLog({
        type: 'animal',
        action: 'update',
        entityId: animalId,
        entityName: followup?.animalName,
        modifiedBy: auth.currentUser?.email || 'system',
        changes: {
          before: { followUpStatus: currentStatus },
          after: { followUpStatus: newStatus },
        },
      });
      await Promise.all([
        updateDoc(docRef, { followUpStatus: newStatus }),
        postTransactionData({ data: newTransaction }),
      ]);

      await refreshTableData();
    } catch (error) {
      logger({
        level: 'error',
        code: 'TOGGLE_FOLLOWUP_STATUS',
        message: 'Error toggling follow-up status:',
        data: error,
      });
      setData((prev) =>
        prev.map((f) => (f.animalId === animalId ? { ...f, followUpStatus: currentStatus } : f))
      );
    }
  };

  const handleShowAllFollowups = (): void => {
    window.history.replaceState(null, '', window.location.pathname);
    setFocusedAnimalId(null);
    setFocusedError('');
    setData([]);
    setLoading(true);
  };

  if (loading && !eventModalAnimal) {
    return <Loader />;
  }

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <section className="admin-page paper-section flex min-h-screen flex-col items-center gap-6">
        {focusedAnimalId ? (
          <div className="flex w-full max-w-3xl flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-sticker border-2 border-ink/10 bg-paper-light p-4 shadow-sticker-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-ink/50">
                  Seguimiento seleccionado
                </p>
                <h1 className="mt-1 font-display text-xl font-extrabold text-ink">
                  Mostrando solo el seguimiento de {data[0]?.animalName || 'este animal'}
                </h1>
              </div>
              <button
                type="button"
                onClick={handleShowAllFollowups}
                className="shrink-0 rounded-2xl border-2 border-ink/15 bg-paper px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-green-forest"
              >
                Ver todos los seguimientos
              </button>
            </div>

            {focusedError ? (
              <div className="rounded-sticker border-2 border-dashed border-ink/15 bg-paper-light p-8 text-center">
                <PetsIcon
                  size={48}
                  color="currentColor"
                  title="Seguimiento no encontrado"
                  className="mx-auto mb-3 opacity-40"
                />
                <p className="text-lg font-semibold text-ink/70">{focusedError}</p>
                <button
                  type="button"
                  onClick={handleShowAllFollowups}
                  className="mt-4 rounded-2xl border-2 border-ink/15 bg-paper px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-green-forest"
                >
                  Volver al listado completo
                </button>
              </div>
            ) : data.length > 0 ? (
              <FollowupMobileCard
                followup={data[0]}
                now={now}
                users={users}
                eventModalLoading={eventModalLoading}
                onOpenEvent={openEventModalForAnimal}
                onToggleStatus={toggleFollowUpStatus}
              />
            ) : null}
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="w-full max-w-7xl">
              <div className="flex flex-wrap items-center gap-4 p-4 bg-paper-light rounded-sticker shadow-sticker-sm">
                <div className="flex flex-col gap-1">
                  <label htmlFor="status-filter" className="admin-label">
                    Estado seguimiento
                  </label>
                  <select
                    id="status-filter"
                    className="p-2 border-2 border-ink/15 rounded-2xl text-sm"
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                  >
                    <option value="pendiente">Pendientes</option>
                    <option value="al_dia">Al día</option>
                    <option value="sin_seguimiento">Sin fecha</option>
                    <option value="cerrados">Cerrados</option>
                    <option value="activos">Activos</option>
                    <option value="todos">Todos</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="sterilized-filter" className="admin-label">
                    Castración
                  </label>
                  <select
                    id="sterilized-filter"
                    className="p-2 border-2 border-ink/15 rounded-2xl text-sm"
                    value={filterSterilized}
                    onChange={(e) => setFilterSterilized(e.target.value as FilterSterilized)}
                  >
                    <option value="todos">Todos</option>
                    <option value="si">Castrados</option>
                    <option value="no">Sin castrar</option>
                    <option value="no_se">No se sabe</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="species-filter" className="admin-label">
                    Especie
                  </label>
                  <select
                    id="species-filter"
                    className="p-2 border-2 border-ink/15 rounded-2xl text-sm"
                    value={filterSpecies}
                    onChange={(e) => setFilterSpecies(e.target.value as FilterSpecies)}
                  >
                    <option value="todos">Todos</option>
                    <option value="perro">Perros</option>
                    <option value="gato">Gatos</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="outcome-filter" className="admin-label">
                    Último resultado
                  </label>
                  <select
                    id="outcome-filter"
                    className="p-2 border-2 border-ink/15 rounded-2xl text-sm"
                    value={filterOutcome}
                    onChange={(e) => setFilterOutcome(e.target.value as FollowUpOutcome | 'todos')}
                  >
                    <option value="todos">Todos</option>
                    {FOLLOWUP_OUTCOME_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {FOLLOWUP_OUTCOME_DISPLAY[option.value].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="search-filter" className="admin-label">
                    Buscar
                  </label>
                  <input
                    id="search-filter"
                    type="text"
                    className="p-2 border-2 border-ink/15 rounded-2xl text-sm"
                    placeholder="Nombre mascota o adoptante..."
                    value={searchName}
                    onChange={(e) => setSearchName(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Mobile sort control */}
            <div className="w-full max-w-7xl flex items-center gap-2 lg:hidden">
              <label htmlFor="mobile-sort" className="admin-label mb-0 shrink-0">
                Ordenar
              </label>
              <select
                id="mobile-sort"
                value={sortField}
                onChange={(event) => {
                  if (isSortField(event.target.value)) handleSort(event.target.value);
                }}
                className="flex-1 p-2 border-2 border-ink/15 rounded-2xl text-sm bg-paper-light"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="px-3 py-2 border-2 border-ink/15 rounded-2xl text-sm font-semibold bg-paper-light hover:border-green-forest transition-colors"
                aria-label={
                  sortDirection === 'asc'
                    ? 'Cambiar a orden descendente'
                    : 'Cambiar a orden ascendente'
                }
              >
                {sortDirection === 'asc' ? '↑' : '↓'}
              </button>
            </div>

            {/* Column toggles */}
            <ul className="hidden lg:flex w-full max-w-7xl flex-wrap gap-x-4 gap-y-1 text-xs text-ink/70 px-1 pb-1">
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.camada}
                    onChange={() => toggleCol('camada')}
                    className="mr-1 accent-green-forest"
                  />
                  Camada
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.newName}
                    onChange={() => toggleCol('newName')}
                    className="mr-1 accent-green-forest"
                  />
                  N. Adoptante
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.id}
                    onChange={() => toggleCol('id')}
                    className="mr-1 accent-green-forest"
                  />
                  ID
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.adoptante}
                    onChange={() => toggleCol('adoptante')}
                    className="mr-1 accent-green-forest"
                  />
                  Adoptante
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.responsable}
                    onChange={() => toggleCol('responsable')}
                    className="mr-1 accent-green-forest"
                  />
                  Responsable
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.seguimiento}
                    onChange={() => toggleCol('seguimiento')}
                    className="mr-1 accent-green-forest"
                  />
                  Seguimiento
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.adopcion}
                    onChange={() => toggleCol('adopcion')}
                    className="mr-1 accent-green-forest"
                  />
                  Adopción
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.castrado}
                    onChange={() => toggleCol('castrado')}
                    className="mr-1 accent-green-forest"
                  />
                  Castrado
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.vacunas}
                    onChange={() => toggleCol('vacunas')}
                    className="mr-1 accent-green-forest"
                  />
                  Vacunas
                </label>
              </li>
              <li>
                <label className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCol.proxSeguimiento}
                    onChange={() => toggleCol('proxSeguimiento')}
                    className="mr-1 accent-green-forest"
                  />
                  Próx. Seguimiento
                </label>
              </li>
            </ul>

            {filteredData.length === 0 ? (
              <div className="w-full max-w-7xl flex flex-col items-center justify-center py-16 text-ink/60 bg-paper-light rounded-sticker shadow-sticker-sm">
                <PetsIcon
                  size={64}
                  color="currentColor"
                  title="Sin resultados"
                  className="mb-4 opacity-50"
                />
                <p className="text-xl">No se encontraron seguimientos</p>
                <p className="text-sm mt-2">Prueba ajustando los filtros</p>
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <div className="w-full max-w-7xl lg:hidden flex flex-col gap-3">
                  {filteredData.map((followup) => (
                    <FollowupMobileCard
                      key={followup.animalId}
                      followup={followup}
                      now={now}
                      users={users}
                      eventModalLoading={eventModalLoading}
                      onOpenEvent={openEventModalForAnimal}
                      onToggleStatus={toggleFollowUpStatus}
                    />
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden lg:block w-full max-w-7xl overflow-x-auto bg-paper-light rounded-sticker shadow-sticker-sm">
                  <table className="w-full table-fixed border-separate border-spacing-0 text-sm text-left">
                    <colgroup ref={colgroupRef}>
                      <col data-col="animalName" style={{ width: colWidths.animalName }} />
                      {showCol.camada && (
                        <col data-col="camada" style={{ width: colWidths.camada }} />
                      )}
                      {showCol.newName && (
                        <col data-col="newName" style={{ width: colWidths.newName }} />
                      )}
                      {showCol.id && <col data-col="id" style={{ width: colWidths.id }} />}
                      {showCol.adoptante && (
                        <col data-col="adoptante" style={{ width: colWidths.adoptante }} />
                      )}
                      {showCol.responsable && (
                        <col data-col="responsable" style={{ width: colWidths.responsable }} />
                      )}
                      {showCol.seguimiento && (
                        <col data-col="seguimiento" style={{ width: colWidths.seguimiento }} />
                      )}
                      {showCol.adopcion && (
                        <col data-col="adopcion" style={{ width: colWidths.adopcion }} />
                      )}
                      {showCol.castrado && (
                        <col data-col="castrado" style={{ width: colWidths.castrado }} />
                      )}
                      {showCol.vacunas && (
                        <col data-col="vacunas" style={{ width: colWidths.vacunas }} />
                      )}
                      {showCol.proxSeguimiento && (
                        <col
                          data-col="proxSeguimiento"
                          style={{ width: colWidths.proxSeguimiento }}
                        />
                      )}
                      <col data-col="acciones" style={{ width: colWidths.acciones }} />
                    </colgroup>
                    <thead className="bg-green-forest text-paper-light">
                      <tr>
                        <th className="px-4 py-3 font-semibold sticky left-0 z-20 bg-green-forest border-r-2 border-ink/10">
                          <button
                            onClick={() => handleSort('animalName')}
                            className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                          >
                            <span className="truncate">Mascota </span>
                            <span className="text-xs opacity-70 shrink-0">
                              {sortArrow('animalName', sortField, sortDirection)}
                            </span>
                          </button>
                          <div
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                            onMouseDown={(e) => handleResizeStart('animalName', e)}
                          />
                        </th>
                        {showCol.camada && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('litterName')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Camada </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('litterName', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('camada', e)}
                            />
                          </th>
                        )}
                        {showCol.newName && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('newName')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">N. Adoptante </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('newName', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('newName', e)}
                            />
                          </th>
                        )}
                        {showCol.id && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('animalId')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">ID </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('animalId', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('id', e)}
                            />
                          </th>
                        )}
                        {showCol.adoptante && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('contactName')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Adoptante </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('contactName', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('adoptante', e)}
                            />
                          </th>
                        )}
                        {showCol.responsable && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('caseManager')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Responsable </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('caseManager', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('responsable', e)}
                            />
                          </th>
                        )}
                        {showCol.seguimiento && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('followUpManager')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Resp. Seguimiento </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('followUpManager', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('seguimiento', e)}
                            />
                          </th>
                        )}
                        {showCol.adopcion && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('adoptionDate')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Adopción </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('adoptionDate', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('adopcion', e)}
                            />
                          </th>
                        )}
                        {showCol.castrado && (
                          <th className="px-4 py-3 font-semibold text-center relative">
                            <button
                              onClick={() => handleSort('isSterilized')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full justify-center min-w-0"
                            >
                              <span className="truncate">Castrado </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('isSterilized', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('castrado', e)}
                            />
                          </th>
                        )}
                        {showCol.vacunas && (
                          <th className="px-4 py-3 font-semibold text-center relative">
                            <button
                              onClick={() => handleSort('vaccinations')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full justify-center min-w-0"
                            >
                              <span className="truncate">Vacunas </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('vaccinations', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('vacunas', e)}
                            />
                          </th>
                        )}
                        {showCol.proxSeguimiento && (
                          <th className="px-4 py-3 font-semibold relative">
                            <button
                              onClick={() => handleSort('nextFollowUpDate')}
                              className="flex items-center gap-1 hover:text-sun transition-colors cursor-pointer w-full text-left min-w-0"
                            >
                              <span className="truncate">Próx. Seguimiento </span>
                              <span className="text-xs opacity-70 shrink-0">
                                {sortArrow('nextFollowUpDate', sortField, sortDirection)}
                              </span>
                            </button>
                            <div
                              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                              onMouseDown={(e) => handleResizeStart('proxSeguimiento', e)}
                            />
                          </th>
                        )}
                        <th className="px-4 py-3 font-semibold text-center relative">
                          <span className="truncate">Acciones</span>
                          <div
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-sun/40 z-10"
                            onMouseDown={(e) => handleResizeStart('acciones', e)}
                          />
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredData.map((followup) => {
                        const dateState = getFollowupDateState(followup, now);
                        const isPastDue = dateState === 'overdue';
                        const isDueSoon = dateState === 'soon';
                        const isClosed = dateState === 'closed';
                        const rowStyle = getFollowupRowStyle(followup, now);
                        const sterilization = getSterilizationDisplay(followup.isSterilized);
                        const vaccination = getVaccinationDisplay(followup.vaccinations);
                        const stickyAccent =
                          isPastDue || isDueSoon ? 'border-l-4 border-l-signal' : '';

                        return (
                          <tr
                            key={followup.animalId}
                            className={`group [&>td]:border-b-2 [&>td]:border-ink/5 hover:bg-paper transition-colors ${isClosed ? '[&>td:not(:first-child)]:opacity-60' : ''} ${rowStyle}`}
                          >
                            {/* Mascota */}
                            <td
                              className={`px-4 py-3 sticky left-0 z-10 bg-paper-light border-r-2 border-ink/10 group-hover:bg-paper ${stickyAccent}`}
                            >
                              <Link
                                href={`/plam-admin/animales/${followup.animalId}`}
                                prefetch={false}
                                className="flex items-center gap-2 hover:text-ink transition-colors font-medium text-ink"
                              >
                                {followup.animalImageUrl ? (
                                  <img
                                    src={followup.animalImageUrl}
                                    alt={followup.animalName}
                                    className="w-8 h-8 rounded-full object-cover hidden sm:block"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-green-forest flex items-center justify-center text-paper-light text-xs hidden sm:flex">
                                    <PetsIcon size={16} />
                                  </div>
                                )}
                                <div className="max-w-24 truncate">
                                  <span className="font-semibold">{followup.animalName}</span>
                                  {followup.newName && (
                                    <span className="text-xs text-ink/60 block">
                                      &ldquo;{followup.newName}&rdquo;
                                    </span>
                                  )}
                                </div>
                              </Link>
                            </td>

                            {/* Camada */}
                            {showCol.camada && (
                              <td className="px-4 py-3">
                                {followup.litterName ? (
                                  <Link
                                    href={`/plam-admin/animales/${followup.animalId}`}
                                    prefetch={false}
                                    className="text-sm text-ink/70 hover:text-ink hover:underline"
                                  >
                                    {followup.litterName}
                                  </Link>
                                ) : (
                                  <span className="text-ink/50 text-sm">—</span>
                                )}
                              </td>
                            )}

                            {/* N. Adoptante */}
                            {showCol.newName && (
                              <td className="px-4 py-3">
                                {followup.newName ? (
                                  <span className="font-medium text-ink">{followup.newName}</span>
                                ) : (
                                  <span className="text-ink/50">—</span>
                                )}
                              </td>
                            )}

                            {/* ID */}
                            {showCol.id && (
                              <td className="px-4 py-3 max-w-24 truncate">
                                <code className="text-xs bg-paper px-1.5 py-0.5 rounded-2xl text-ink/60 font-mono ">
                                  {followup.animalId}
                                </code>
                              </td>
                            )}

                            {/* Adoptante */}
                            {showCol.adoptante && (
                              <td className="px-4 py-3">
                                <div className="flex flex-col gap-1">
                                  <span className="font-medium text-ink">
                                    {followup.contactName || '—'}
                                  </span>
                                  <FollowupContacts contacts={followup.contacts} variant="table" />
                                </div>
                              </td>
                            )}

                            {/* Responsable */}
                            {showCol.responsable && (
                              <td className="px-4 py-3">
                                {getManagerDisplay(followup.caseManager)}
                              </td>
                            )}

                            {/* Resp. Seguimiento */}
                            {showCol.seguimiento && (
                              <td className="px-4 py-3">
                                {getManagerDisplay(followup.followUpManager)}
                                {followup.lastFollowUpOutcome && (
                                  <span
                                    className={`mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${FOLLOWUP_OUTCOME_DISPLAY[followup.lastFollowUpOutcome].className}`}
                                  >
                                    {FOLLOWUP_OUTCOME_DISPLAY[followup.lastFollowUpOutcome].label}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* Adopción */}
                            {showCol.adopcion && (
                              <td className="px-4 py-3 text-ink/70">
                                {followup.adoptionDate
                                  ? formatedDateOnly(followup.adoptionDate)
                                  : '—'}
                              </td>
                            )}

                            {/* Castrado */}
                            {showCol.castrado && (
                              <td className="px-4 py-3 text-center">
                                <span
                                  className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${sterilization.className}`}
                                >
                                  {sterilization.label}
                                </span>
                              </td>
                            )}

                            {/* Vacunas */}
                            {showCol.vacunas && (
                              <td className="px-4 py-3 text-center">
                                <span
                                  className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${vaccination.className}`}
                                >
                                  {vaccination.label}
                                </span>
                              </td>
                            )}

                            {/* Próximo Seguimiento */}
                            {showCol.proxSeguimiento && (
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  {isClosed ? (
                                    <span className="text-sm font-medium text-ink/60">—</span>
                                  ) : (
                                    <>
                                      <span
                                        className={`text-sm font-medium ${getFollowupDateTextClass(dateState)}`}
                                      >
                                        {followup.nextFollowUpDate
                                          ? formatedDateOnly(followup.nextFollowUpDate)
                                          : 'Sin fecha'}
                                      </span>
                                      {isPastDue && (
                                        <span className="text-xs bg-signal/15 text-signal px-1.5 py-0.5 rounded-2xl">
                                          Vencido
                                        </span>
                                      )}
                                      {isDueSoon && (
                                        <span className="text-xs bg-sun/25 text-ink/80 px-1.5 py-0.5 rounded-2xl">
                                          Pronto
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            )}

                            {/* Acciones */}
                            <td className="px-4 py-3 text-center">
                              <FollowupActions
                                followup={followup}
                                variant="table"
                                disabled={eventModalLoading}
                                onOpenEvent={openEventModalForAnimal}
                                onToggleStatus={toggleFollowUpStatus}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Legend */}
            <div className="w-full max-w-7xl flex flex-wrap gap-4 text-xs text-ink/60 px-4">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-signal/10 border-l-4 border-signal inline-block" />{' '}
                Vencido
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-signal/10 border-l-4 border-signal inline-block" />{' '}
                Próximo (≤7 días)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-paper-light inline-block border-2" /> Al día
                / Sin fecha
              </span>
              <span className="flex items-center gap-1 opacity-60">
                <span className="text-ink/50">Texto gris</span> = Cerrado
              </span>
            </div>
          </>
        )}

        {/* EventModal controlled from table rows */}
        {eventModalAnimal && eventModalPrivateInfo && (
          <EventModal
            animal={eventModalAnimal}
            privateInfo={eventModalPrivateInfo}
            setAnimal={setEventModalAnimal}
            setPrivateInfo={setEventModalPrivateInfo}
            setAllAnimalTransactions={setEventModalTransactions}
            defaultEventType={defaultModalEventType}
            users={users}
            hideTriggerButton
            isOpen={eventModalOpen}
            setIsOpen={setEventModalOpen}
            onEventSaved={() => {
              refreshTableData();
            }}
          />
        )}
      </section>
    </ProtectedRoute>
  );
}

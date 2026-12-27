'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as firestoreLimit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/firebase';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import AdminDialog from '@/components/AdminDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { postTransactionData } from '@/lib/firebase/dashboardAnalytics';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { revalidateAnimalCache } from '@/lib/revalidateCache';
import { handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { logger } from '@/lib/logger';
import { formatDateKey, formatMoney, formatRelativeTime, getTodayKeyUY } from '@/lib/adminFormat';
import { normalizeManager } from '@/lib/data/seguimientos';
import {
  CASE_HIDDEN_FILTER_STAGES,
  CASE_STAGE_CLASSES,
  CASE_STAGE_LABELS,
  CASE_STAGES,
  deriveCaseStage,
  isCaseStageOpen,
} from '@/lib/casos';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CHIP_CLASS,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
} from '@/lib/adminUi';
import type {
  Animal,
  AnimalTransactionType,
  AvisoType,
  CaseStage,
  ColabType,
  PrivateInfoType,
  TurnoType,
  VaccineRecordType,
  VetMovementType,
  VetType,
} from '@/types';

interface TimelineItem {
  t: number;
  icon: string;
  text: string;
}

const STAGE_CASE_CHANGE: Record<
  CaseStage,
  { animalStatus: Animal['status']; visible?: boolean; available?: boolean }
> = {
  rescatado: { animalStatus: 'protectora' },
  veterinaria: { animalStatus: 'protectora' },
  transito: { animalStatus: 'transitorio' },
  adopcion: { animalStatus: 'protectora', visible: true, available: true },
  nodisp: { animalStatus: 'protectora', visible: false, available: false },
  adoptado: { animalStatus: 'adoptado', visible: false, available: false },
  baja: { animalStatus: 'fallecido', visible: false, available: false },
};

interface LitterFormState {
  grupo: string;
  especie: 'perro' | 'gato' | 'otros';
  zona: string;
  fecha: string;
  acargo: string;
  contacto: string;
  notas: string;
  namesText: string;
  count: string;
}

const EMPTY_LITTER_FORM: LitterFormState = {
  grupo: '',
  especie: 'perro',
  zona: '',
  fecha: getTodayKeyUY(),
  acargo: '',
  contacto: '',
  notas: '',
  namesText: '',
  count: '',
};

function parseLitterNames(
  namesText: string,
  countText: string,
  groupName: string
): Array<{ nombre: string; sexo: 'Hembra' | 'Macho' | '' }> {
  const parsedRows = namesText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.*?)[\s,;:(\-–—]+(h|m|hembra|macho)\)?\.?$/i);
      if (match && match[1]) {
        return {
          nombre: match[1].trim(),
          sexo: /^h/i.test(match[2]) ? ('Hembra' as const) : ('Macho' as const),
        };
      }
      return { nombre: line, sexo: '' as const };
    });
  if (parsedRows.length > 0) return parsedRows.slice(0, 20);
  const count = Math.min(20, Math.max(0, Number(countText) || 0));
  return Array.from({ length: count }, (_, index) => ({
    nombre: `${groupName} ${index + 1}`,
    sexo: '' as const,
  }));
}

/**
 * Operational case view built on top of the existing animals and
 * animalPrivateInfo collections (no duplicate case data).
 */
export default function CasosPage(): React.ReactElement {
  const { currentUser, checkCanAccessFinance } = useAuth();
  const [filter, setFilter] = useState<string>('abiertos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedAnimalId, setSelectedAnimalId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [vetExpenseTotal, setVetExpenseTotal] = useState<number>(0);
  const [vaccineStatus, setVaccineStatus] = useState<string>('');
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
  const [editStage, setEditStage] = useState<CaseStage>('rescatado');
  const [editZone, setEditZone] = useState<string>('');
  const [isSavingStage, setIsSavingStage] = useState<boolean>(false);
  const [stageMessage, setStageMessage] = useState<string>('');
  const [isLitterOpen, setIsLitterOpen] = useState<boolean>(false);
  const [litterForm, setLitterForm] = useState<LitterFormState>(EMPTY_LITTER_FORM);
  const [isSavingLitter, setIsSavingLitter] = useState<boolean>(false);
  const openedFromUrlRef = useRef<boolean>(false);

  const { items: animals, loading: loadingAnimals } = useFirestoreCollection<Animal>('animals', {
    limitCount: 1000,
  });
  const { items: privateInfos, loading: loadingPrivate } = useFirestoreCollection<PrivateInfoType>(
    'animalPrivateInfo',
    {
      limitCount: 1000,
    }
  );

  const privateInfoById = useMemo(() => {
    const map = new Map<string, PrivateInfoType>();
    privateInfos.forEach((info) => map.set(info.id, info));
    return map;
  }, [privateInfos]);

  const cases = useMemo(
    () =>
      animals
        .filter((animal) => !animal.isDeleted)
        .map((animal) => {
          const privateInfo = privateInfoById.get(animal.id);
          const stage = deriveCaseStage(animal, privateInfo);
          return { animal, privateInfo, stage };
        }),
    [animals, privateInfoById]
  );

  const selectedCase = selectedAnimalId
    ? cases.find((item) => item.animal.id === selectedAnimalId) || null
    : null;

  useEffect(() => {
    if (openedFromUrlRef.current || loadingAnimals || loadingPrivate) return;
    openedFromUrlRef.current = true;
    const animalParam = new URLSearchParams(window.location.search).get('animal');
    if (animalParam && cases.some((item) => item.animal.id === animalParam)) {
      setSelectedAnimalId(animalParam);
    }
  }, [cases, loadingAnimals, loadingPrivate]);

  useEffect(() => {
    if (!selectedCase) {
      setTimeline([]);
      setVetExpenseTotal(0);
      setVaccineStatus('');
      return;
    }
    setEditStage(selectedCase.stage);
    setEditZone(selectedCase.privateInfo?.zona || '');
    setStageMessage('');
    setVetExpenseTotal(0);
    setVaccineStatus('');

    let isActive = true;
    const loadTimeline = async (): Promise<void> => {
      setIsLoadingTimeline(true);
      try {
        const animalId = selectedCase.animal.id;
        const transactionSnapshot = await getDocs(
          query(
            collection(db, 'animalTransactions'),
            where('id', '==', animalId),
            firestoreLimit(100)
          )
        );
        const noticeSnapshot = await getDocs(
          query(collection(db, 'avisos'), where('animalId', '==', animalId), firestoreLimit(40))
        );
        const turnosSnapshot = await getDocs(
          query(collection(db, 'turnos'), where('animalId', '==', animalId), firestoreLimit(40))
        );
        let colabs: ColabType[] = [];
        let vetMovements: VetMovementType[] = [];
        const vetNamesById = new Map<string, string>();
        let vaccineRecord: VaccineRecordType | null = null;
        if (checkCanAccessFinance()) {
          try {
            const colabSnapshot = await getDocs(
              query(collection(db, 'colab'), where('animalId', '==', animalId), firestoreLimit(40))
            );
            colabs = colabSnapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            })) as ColabType[];
          } catch {
            colabs = [];
          }
          try {
            const [vetMovementSnapshot, vetsSnapshot, vaccineSnapshot] = await Promise.all([
              getDocs(
                query(
                  collection(db, 'vetMovements'),
                  where('animalId', '==', animalId),
                  firestoreLimit(40)
                )
              ),
              getDocs(query(collection(db, 'vets'), firestoreLimit(100))),
              getDoc(doc(db, 'vaccineRecords', animalId)),
            ]);
            vetMovements = vetMovementSnapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            })) as VetMovementType[];
            vetsSnapshot.docs.forEach((item) => {
              const vetData = item.data() as Partial<VetType>;
              vetNamesById.set(item.id, String(vetData.nombre || 'Veterinaria'));
            });
            if (vaccineSnapshot.exists()) {
              vaccineRecord = {
                id: vaccineSnapshot.id,
                ...vaccineSnapshot.data(),
              } as VaccineRecordType;
            }
          } catch {
            vetMovements = [];
          }
        }

        const items: TimelineItem[] = [];
        transactionSnapshot.docs.forEach((documentSnapshot) => {
          const transaction = {
            id: documentSnapshot.id,
            ...documentSnapshot.data(),
          } as AnimalTransactionType;
          items.push({
            t: transaction.date || 0,
            icon: '📝',
            text:
              transaction.transactionNote ||
              `Evento: ${transaction.transactionType || 'actualización'}`,
          });
        });
        noticeSnapshot.docs.forEach((documentSnapshot) => {
          const notice = { id: documentSnapshot.id, ...documentSnapshot.data() } as AvisoType;
          items.push({
            t: notice.t || 0,
            icon: notice.urg ? '🚨' : '💬',
            text: `Aviso: ${notice.txt}`,
          });
        });
        turnosSnapshot.docs.forEach((documentSnapshot) => {
          const turno = { id: documentSnapshot.id, ...documentSnapshot.data() } as TurnoType;
          items.push({
            t: turno.t || 0,
            icon: '📅',
            text: `Publicación agendada ${formatDateKey(turno.fecha)} ${turno.hora}${turno.txt ? ` — ${turno.txt}` : ''}`,
          });
        });
        colabs.forEach((colab) => {
          items.push({
            t: colab.t || 0,
            icon: '💚',
            text: `Colaboración $ ${Math.round(colab.monto || 0).toLocaleString('es-UY')}${colab.donante ? ` de ${colab.donante}` : ''}`,
          });
        });
        const vetMovementLabels: Record<VetMovementType['tipo'], string> = {
          gasto: 'Gasto',
          pago: 'Pago',
          entrega: 'Entrega directa',
          nc: 'Nota de crédito',
        };
        let vetTotal = 0;
        vetMovements.forEach((movement) => {
          const amount = Number(movement.monto || 0);
          if (movement.tipo === 'gasto') vetTotal += amount;
          items.push({
            t: Date.parse(`${movement.fecha}T12:00:00`) || movement.t || 0,
            icon: '🩺',
            text: `${vetNamesById.get(movement.vet) || 'Veterinaria'} (${formatDateKey(movement.fecha)}): ${movement.detalle || vetMovementLabels[movement.tipo]} — ${formatMoney(amount)}`,
          });
        });
        let vaccineLabel = '';
        if (vaccineRecord) {
          if (vaccineRecord.estado === 'pedida') {
            vaccineLabel = `Pedidas el ${formatDateKey(vaccineRecord.fecha)}`;
          } else if (vaccineRecord.estado === 'recibida') {
            vaccineLabel = `Llegaron el ${formatDateKey(vaccineRecord.fRec)}`;
          } else if (vaccineRecord.estado === 'no') {
            vaccineLabel = 'No corresponde / ya tenía';
          } else {
            vaccineLabel = 'Por pedir a la intendencia';
          }
        }
        items.sort((firstItem, secondItem) => secondItem.t - firstItem.t);
        if (isActive) {
          setTimeline(items.slice(0, 30));
          setVetExpenseTotal(vetTotal);
          setVaccineStatus(vaccineLabel);
          setIsLoadingTimeline(false);
        }
      } catch (error) {
        logger({
          level: 'error',
          code: 'CASO_TIMELINE_ERROR',
          message: 'Error loading case timeline:',
          data: error,
        });
        if (isActive) {
          setTimeline([]);
          setVetExpenseTotal(0);
          setVaccineStatus('');
          setIsLoadingTimeline(false);
        }
      }
    };
    void loadTimeline();
    return () => {
      isActive = false;
    };
  }, [selectedCase, checkCanAccessFinance]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { abiertos: 0, todos: cases.length, web: 0 };
    CASE_STAGES.forEach((stage) => {
      counts[stage] = 0;
    });
    cases.forEach((item) => {
      counts[item.stage] = (counts[item.stage] || 0) + 1;
      if (isCaseStageOpen(item.stage)) {
        counts.abiertos += 1;
        if (item.stage !== 'nodisp' && !item.animal.isVisible) counts.web += 1;
      }
    });
    return counts;
  }, [cases]);

  const filteredCases = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return cases
      .filter((item) => {
        if (filter === 'todos') return true;
        if (filter === 'abiertos') return isCaseStageOpen(item.stage);
        if (filter === 'web')
          return isCaseStageOpen(item.stage) && item.stage !== 'nodisp' && !item.animal.isVisible;
        return item.stage === filter;
      })
      .filter((item) => {
        if (!queryText) return true;
        const { animal, privateInfo } = item;
        const contactText = (privateInfo?.contacts || [])
          .map((contact) => String(contact.value))
          .join(' ');
        return [
          animal.name,
          animal.id,
          animal.species,
          animal.litterName,
          privateInfo?.zona,
          normalizeManager(privateInfo?.caseManager).join(' '),
          privateInfo?.contactName,
          contactText,
          normalizeManager(privateInfo?.notes).join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(queryText);
      })
      .sort((firstCase, secondCase) => {
        const firstOpen = Number(isCaseStageOpen(firstCase.stage));
        const secondOpen = Number(isCaseStageOpen(secondCase.stage));
        return (
          secondOpen - firstOpen ||
          String(firstCase.animal.name || '').localeCompare(String(secondCase.animal.name || ''))
        );
      });
  }, [cases, filter, searchQuery]);

  const handleStageChange = async (targetStage: CaseStage): Promise<void> => {
    if (!selectedCase || !currentUser) return;
    const { animal, privateInfo, stage: previousStage } = selectedCase;
    if (targetStage === previousStage && editZone.trim() === (privateInfo?.zona || '')) {
      setStageMessage('No hay cambios para guardar.');
      return;
    }

    setIsSavingStage(true);
    try {
      const now = Date.now();
      const mapping = STAGE_CASE_CHANGE[targetStage];
      const animalPatch: Record<string, unknown> = { status: mapping.animalStatus };
      if (targetStage === 'adopcion') {
        animalPatch.isVisible = true;
        animalPatch.isAvailable = true;
      } else if (targetStage === 'adoptado' || targetStage === 'baja' || targetStage === 'nodisp') {
        animalPatch.isVisible = false;
        animalPatch.isAvailable = false;
      } else {
        animalPatch.isVisible = animal.isVisible;
        animalPatch.isAvailable = animal.isAvailable;
      }

      const privateInfoPatch: Record<string, unknown> = {
        id: animal.id,
        name: animal.name || '',
        caseStage: targetStage,
        zona: editZone.trim(),
      };
      if (targetStage === 'adoptado') {
        privateInfoPatch.isAdopted = true;
        privateInfoPatch.adoptionDate = privateInfo?.adoptionDate || now;
      }
      if (targetStage === 'baja') {
        privateInfoPatch.isAdopted = false;
        privateInfoPatch.followUpStatus = 'closed';
        privateInfoPatch.nextFollowUpDate = 0;
      }
      if (targetStage !== 'adoptado' && targetStage !== 'baja') {
        privateInfoPatch.isAdopted = false;
      }

      await createAuditLog({
        type: 'animal',
        action: 'update',
        entityId: animal.id,
        entityName: animal.name,
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: {
          before: {
            status: animal.status,
            caseStage: previousStage,
            zona: privateInfo?.zona || '',
          },
          after: {
            status: mapping.animalStatus,
            caseStage: targetStage,
            zona: editZone.trim(),
          },
        },
      });

      await postFirestoreData({
        data: privateInfoPatch,
        currentCollection: 'animalPrivateInfo',
        id: animal.id,
      });
      await updateDoc(doc(db, 'animals', animal.id), animalPatch);

      const transaction: AnimalTransactionType = {
        id: animal.id,
        name: animal.name || '',
        img: animal.images?.[0],
        transactionType: 'update',
        transactionNote: `Cambió la etapa a “${CASE_STAGE_LABELS[targetStage]}”`,
        date: now,
        modifiedBy: currentUser.id,
        since: now,
        changes: {
          before: { status: animal.status, caseStage: previousStage },
          after: { status: mapping.animalStatus, caseStage: targetStage },
        },
      };
      await postTransactionData({ data: transaction });
      await revalidateAnimalCache(animal.id);

      if (targetStage === 'adoptado' || targetStage === 'baja') {
        try {
          const avisoId = generateId();
          await postFirestoreData<Omit<AvisoType, 'id'>>({
            data: {
              txt:
                targetStage === 'adoptado'
                  ? `🎉 ${animal.name || 'Un caso'} fue adoptado/a.`
                  : `${animal.name || 'Un caso'} se dio de baja (${CASE_STAGE_LABELS[targetStage]}).`,
              urg: false,
              tipo: 'adop',
              animalId: animal.id,
              a: currentUser.id,
              aName: currentUser.name,
              t: now,
            },
            currentCollection: 'avisos',
            id: avisoId,
          });
          void notifyPlamEvent('aviso', avisoId);
        } catch (noticeError) {
          logger({
            level: 'warn',
            code: 'CASE_STAGE_NOTICE_ERROR',
            message: 'Stage updated but adoption notice failed:',
            data: noticeError,
          });
        }
      }

      setStageMessage('Etapa actualizada.');
      handleToast({
        type: 'success',
        title: 'Etapa actualizada',
        text: `${animal.name || 'El caso'} pasó a “${CASE_STAGE_LABELS[targetStage]}”.`,
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'UPDATE_CASE_STAGE_ERROR',
        message: 'Error updating case stage:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSavingStage(false);
    }
  };

  const handleCreateLitter = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const groupName = litterForm.grupo.trim().slice(0, 60);
    if (!groupName) {
      handleToast({
        type: 'warning',
        title: 'Falta el nombre',
        text: 'Poné el nombre de la camada.',
      });
      return;
    }
    const rows = parseLitterNames(litterForm.namesText, litterForm.count, groupName);
    if (rows.length === 0) {
      handleToast({
        type: 'warning',
        title: 'Faltan los cachorros',
        text: 'Escribí los nombres (uno por línea) o la cantidad.',
      });
      return;
    }

    setIsSavingLitter(true);
    try {
      const now = Date.now();
      const createdIds: string[] = [];
      for (const row of rows) {
        const animalId = generateId();
        const gender: Animal['gender'] =
          row.sexo === 'Macho' ? 'macho' : row.sexo === 'Hembra' ? 'hembra' : 'hembra';
        const animalData: Omit<Animal, 'id'> = {
          name: row.nombre.slice(0, 60),
          gender,
          species: litterForm.especie,
          images: [],
          description: '',
          aproxBirthDate: now,
          lifeStage: 'cachorro',
          size: 'no_se_sabe',
          compatibility: { dogs: 'no_se', cats: 'no_se', kids: 'no_se' },
          isSterilized: 'no',
          isAvailable: false,
          isVisible: false,
          status: 'protectora',
          waitingSince: now,
          isDeleted: false,
          litterName: groupName,
          litterId: groupName,
          createdAt: now,
          createdBy: currentUser.id,
        };
        await postFirestoreData<Omit<Animal, 'id'>>({
          data: animalData,
          currentCollection: 'animals',
          id: animalId,
        });
        const privateInfoData = {
          id: animalId,
          name: row.nombre.slice(0, 60),
          species: litterForm.especie,
          caseManager: [currentUser.id],
          contacts: [],
          notes: [litterForm.notas.trim()].filter(Boolean),
          contactName: litterForm.contacto.trim(),
          caseStage: 'rescatado' as const,
          zona: litterForm.zona.trim(),
          followUpStatus: 'active' as const,
          isAdopted: false,
          isSterilized: 'no' as const,
          mainImageUrl: '',
          nextFollowUpDate: 0,
        };
        await postFirestoreData({
          data: privateInfoData,
          currentCollection: 'animalPrivateInfo',
          id: animalId,
        });
        createdIds.push(animalId);
      }
      if (createdIds[0]) void notifyPlamEvent('caso', createdIds[0]);
      handleToast({
        type: 'success',
        title: 'Camada creada',
        text: `Se cargaron ${createdIds.length} cachorros en “${groupName}”.`,
      });
      setIsLitterOpen(false);
      setLitterForm(EMPTY_LITTER_FORM);
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_LITTER_ERROR',
        message: 'Error creating litter:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo crear la camada',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSavingLitter(false);
    }
  };

  if (loadingAnimals || loadingPrivate) {
    return (
      <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
        <div className="admin-page">
          <Loader />
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="admin-eyebrow">Seguimiento diario</p>
            <h1 className="admin-title mt-2">Casos</h1>
            <p className="admin-subtitle">
              Vista rápida de los animales rescatados usando las mismas fichas de Animales.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/plam-admin/animales/crear"
              prefetch={false}
              className={ADMIN_PRIMARY_BUTTON}
            >
              + Caso
            </Link>
            <button
              type="button"
              onClick={() => {
                setLitterForm({ ...EMPTY_LITTER_FORM, fecha: getTodayKeyUY() });
                setIsLitterOpen(true);
              }}
              className={ADMIN_SECONDARY_BUTTON}
            >
              + Camada
            </button>
          </div>
        </header>

        <div className="flex max-w-5xl flex-wrap gap-2">
          {[
            ['abiertos', 'Activos'],
            ...(stageCounts.web > 0
              ? ([['web', 'No visibles en la web']] as [string, string][])
              : []),
            ...CASE_STAGES.filter(
              (stage) => !CASE_HIDDEN_FILTER_STAGES.includes(stage) || (stageCounts[stage] || 0) > 0
            ).map((stage) => [stage, CASE_STAGE_LABELS[stage]] as [string, string]),
            ['todos', 'Todos'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`${ADMIN_CHIP_CLASS} ${
                filter === key
                  ? 'border-green-forest bg-green-forest text-paper-light'
                  : 'border-ink/15 bg-paper-light text-ink'
              } ${key === 'web' && filter !== key ? 'border-signal text-signal' : ''}`}
            >
              {label}
              <span className="opacity-70">{stageCounts[key] || 0}</span>
            </button>
          ))}
        </div>

        <div className="max-w-5xl">
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar por nombre, zona, adoptante…"
            aria-label="Buscar casos"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        {filteredCases.length === 0 ? (
          <div className="admin-empty max-w-5xl">
            <p className="font-bold">
              {cases.length ? 'No hay casos con ese filtro.' : 'Todavía no hay casos.'}
            </p>
            <p className="text-xs">Cargá el primero con “+ Caso”.</p>
          </div>
        ) : (
          <section className="grid max-w-5xl gap-3 sm:grid-cols-2">
            {filteredCases.map(({ animal, privateInfo, stage }) => {
              const imageUrl = animal.images?.[0]?.imgUrl;
              const caseManagers = normalizeManager(privateInfo?.caseManager);
              return (
                <button
                  key={animal.id}
                  type="button"
                  onClick={() => setSelectedAnimalId(animal.id)}
                  className={`${ADMIN_CARD_CLASS} flex w-full gap-3 text-left`}
                >
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt=""
                      className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-paper font-display text-3xl font-extrabold text-green-forest">
                      {(animal.name || '?').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-extrabold text-ink">
                      {animal.name || 'Sin nombre'}
                    </span>
                    <span className="block text-xs font-semibold text-ink/55">
                      {[
                        animal.species,
                        animal.gender,
                        animal.lifeStage,
                        animal.litterName,
                        privateInfo?.zona,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-extrabold ${CASE_STAGE_CLASSES[stage]}`}
                      >
                        {CASE_STAGE_LABELS[stage]}
                      </span>
                      {isCaseStageOpen(stage) && stage !== 'nodisp' && !animal.isVisible && (
                        <span className="inline-flex rounded-full border-2 border-signal px-2 py-0.5 text-[11px] font-extrabold text-signal">
                          No visible en la web
                        </span>
                      )}
                    </span>
                    {caseManagers.length > 0 && (
                      <span className="mt-1 block truncate text-[11px] font-semibold text-ink/45">
                        A cargo: {caseManagers.join(', ')}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </section>
        )}
      </main>

      <AdminDialog
        isOpen={selectedCase !== null}
        title={selectedCase?.animal.name || 'Caso'}
        onClose={() => setSelectedAnimalId(null)}
      >
        {selectedCase && (
          <div className="flex flex-col gap-4">
            {selectedCase.animal.images?.[0]?.imgUrl && (
              <img
                src={selectedCase.animal.images[0].imgUrl}
                alt={selectedCase.animal.name}
                className="max-h-52 w-full rounded-2xl object-cover"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-extrabold ${CASE_STAGE_CLASSES[selectedCase.stage]}`}
              >
                {CASE_STAGE_LABELS[selectedCase.stage]}
              </span>
              {isCaseStageOpen(selectedCase.stage) &&
                selectedCase.stage !== 'nodisp' &&
                !selectedCase.animal.isVisible && (
                  <span className="inline-flex rounded-full border-2 border-signal px-2 py-0.5 text-[11px] font-extrabold text-signal">
                    No visible en la web
                  </span>
                )}
            </div>

            <dl className="grid gap-2 sm:grid-cols-2">
              {[
                ['Especie', selectedCase.animal.species],
                ['Sexo', selectedCase.animal.gender],
                ['Edad', selectedCase.animal.lifeStage],
                ['Camada', selectedCase.animal.litterName],
                ['Zona', selectedCase.privateInfo?.zona],
                ['A cargo de', normalizeManager(selectedCase.privateInfo?.caseManager).join(', ')],
                ['Contacto', selectedCase.privateInfo?.contactName],
                [
                  'Ingresó',
                  selectedCase.animal.waitingSince
                    ? formatDateKey(
                        new Date(selectedCase.animal.waitingSince).toISOString().slice(0, 10)
                      )
                    : '',
                ],
                ['ID', selectedCase.animal.id],
                ['En la web', selectedCase.animal.isVisible ? 'Visible' : 'No visible'],
                ['Vacunas', vaccineStatus],
              ]
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-paper p-3">
                    <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                    <dd className="break-words text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
            </dl>

            {normalizeManager(selectedCase.privateInfo?.notes).length > 0 && (
              <div className="rounded-2xl bg-paper p-3">
                <h3 className="text-[11px] font-extrabold uppercase text-ink/50">Notas</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm font-semibold text-ink">
                  {normalizeManager(selectedCase.privateInfo?.notes).join('\n')}
                </p>
              </div>
            )}

            <div className="rounded-2xl border-2 border-ink/10 bg-paper p-3">
              <h3 className="font-display text-lg font-extrabold text-ink">Etapa del caso</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="case-stage" className={ADMIN_LABEL_CLASS}>
                    Etapa
                  </label>
                  <select
                    id="case-stage"
                    value={editStage}
                    onChange={(event) => setEditStage(event.target.value as CaseStage)}
                    className={ADMIN_SELECT_CLASS}
                  >
                    {CASE_STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {CASE_STAGE_LABELS[stage]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="case-zone" className={ADMIN_LABEL_CLASS}>
                    Zona
                  </label>
                  <input
                    id="case-zone"
                    type="text"
                    value={editZone}
                    onChange={(event) => setEditZone(event.target.value)}
                    placeholder="Barrio o localidad"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingStage}
                  onClick={() => void handleStageChange(editStage)}
                  className={ADMIN_PRIMARY_BUTTON}
                >
                  {isSavingStage ? 'Guardando…' : 'Guardar etapa y zona'}
                </button>
                {stageMessage && (
                  <span className="text-xs font-extrabold text-green-forest">{stageMessage}</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/plam-admin/animales/${selectedCase.animal.id}`}
                prefetch={false}
                className={ADMIN_GHOST_BUTTON}
              >
                Ver ficha completa
              </Link>
              <Link
                href={`/plam-admin/animales/editar/${selectedCase.animal.id}`}
                prefetch={false}
                className={ADMIN_GHOST_BUTTON}
              >
                Editar ficha
              </Link>
              <Link href="/plam-admin/agenda" prefetch={false} className={ADMIN_GHOST_BUTTON}>
                Agendar publicación
              </Link>
              <Link href="/plam-admin/avisos" prefetch={false} className={ADMIN_GHOST_BUTTON}>
                Nuevo aviso
              </Link>
              <Link href="/plam-admin/insumos" prefetch={false} className={ADMIN_GHOST_BUTTON}>
                Entregar insumo
              </Link>
              {checkCanAccessFinance() && (
                <Link
                  href="/plam-admin/contabilidad"
                  prefetch={false}
                  className={ADMIN_SECONDARY_BUTTON}
                >
                  Cargar gasto
                </Link>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
                Seguimiento del caso
              </h3>
              {vetExpenseTotal > 0 && (
                <p className="mb-2 text-xs font-semibold text-ink/65">
                  Gastos de veterinaria cargados:{' '}
                  <strong className="font-extrabold text-ink">
                    {formatMoney(vetExpenseTotal)}
                  </strong>
                </p>
              )}
              {isLoadingTimeline ? (
                <p className="text-sm font-semibold text-ink/55">Cargando movimientos…</p>
              ) : timeline.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">Todavía no hay movimientos.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {timeline.map((item, index) => (
                    <li
                      key={`${item.t}-${index}`}
                      className="grid grid-cols-[24px_1fr] gap-2 rounded-2xl border-2 border-ink/5 bg-paper px-3 py-2 text-sm font-semibold text-ink"
                    >
                      <span>{item.icon}</span>
                      <span>
                        {item.text}
                        <span className="mt-1 block text-[11px] text-ink/50">
                          {formatRelativeTime(item.t)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAnimalId(null)}
                className={ADMIN_SMALL_BUTTON}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={isLitterOpen}
        title="Nueva camada"
        onClose={() => setIsLitterOpen(false)}
      >
        <form onSubmit={(event) => void handleCreateLitter(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="litter-group" className={ADMIN_LABEL_CLASS}>
              Nombre de la camada
            </label>
            <input
              id="litter-group"
              type="text"
              required
              maxLength={60}
              value={litterForm.grupo}
              onChange={(event) => setLitterForm({ ...litterForm, grupo: event.target.value })}
              placeholder="Ej.: Bebés vertedero"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="litter-species" className={ADMIN_LABEL_CLASS}>
                Especie
              </label>
              <select
                id="litter-species"
                value={litterForm.especie}
                onChange={(event) =>
                  setLitterForm({
                    ...litterForm,
                    especie: event.target.value as LitterFormState['especie'],
                  })
                }
                className={ADMIN_SELECT_CLASS}
              >
                <option value="perro">Perro</option>
                <option value="gato">Gato</option>
                <option value="otros">Otro</option>
              </select>
            </div>
            <div>
              <label htmlFor="litter-date" className={ADMIN_LABEL_CLASS}>
                Fecha de ingreso
              </label>
              <input
                id="litter-date"
                type="date"
                required
                value={litterForm.fecha}
                onChange={(event) => setLitterForm({ ...litterForm, fecha: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="litter-zone" className={ADMIN_LABEL_CLASS}>
                Zona
              </label>
              <input
                id="litter-zone"
                type="text"
                value={litterForm.zona}
                onChange={(event) => setLitterForm({ ...litterForm, zona: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="litter-manager" className={ADMIN_LABEL_CLASS}>
                A cargo de
              </label>
              <input
                id="litter-manager"
                type="text"
                value={litterForm.acargo}
                onChange={(event) => setLitterForm({ ...litterForm, acargo: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="litter-contact" className={ADMIN_LABEL_CLASS}>
              Contacto
            </label>
            <input
              id="litter-contact"
              type="text"
              value={litterForm.contacto}
              onChange={(event) => setLitterForm({ ...litterForm, contacto: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="litter-names" className={ADMIN_LABEL_CLASS}>
              Nombres (uno por línea, opcionalmente “Nombre h” o “Nombre m”)
            </label>
            <textarea
              id="litter-names"
              rows={4}
              value={litterForm.namesText}
              onChange={(event) => setLitterForm({ ...litterForm, namesText: event.target.value })}
              placeholder={'Luna h\nTito m\nNube'}
              className="min-h-24 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold focus:border-green-forest focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="litter-count" className={ADMIN_LABEL_CLASS}>
              O cantidad de cachorros (si no ponés nombres)
            </label>
            <input
              id="litter-count"
              type="number"
              min="1"
              max="20"
              value={litterForm.count}
              onChange={(event) => setLitterForm({ ...litterForm, count: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="litter-notes" className={ADMIN_LABEL_CLASS}>
              Notas
            </label>
            <textarea
              id="litter-notes"
              rows={2}
              value={litterForm.notas}
              onChange={(event) => setLitterForm({ ...litterForm, notas: event.target.value })}
              className="min-h-20 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold focus:border-green-forest focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsLitterOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSavingLitter} className={ADMIN_PRIMARY_BUTTON}>
              {isSavingLitter ? 'Cargando…' : 'Cargar camada'}
            </button>
          </div>
        </form>
      </AdminDialog>
    </ProtectedRoute>
  );
}

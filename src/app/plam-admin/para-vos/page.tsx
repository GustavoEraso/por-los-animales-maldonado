'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import {
  loadNotificationSettings,
  saveNotificationPreferences,
  saveNotificationSeen,
} from '@/lib/pushNotifications';
import { NOTIFICATION_DEFAULTS } from '@/lib/notifications';
import { handleToast } from '@/lib/handleToast';
import { formatMoney, formatRelativeTime } from '@/lib/adminFormat';
import { normalizeManager } from '@/lib/data/seguimientos';
import { ADMIN_CARD_CLASS, ADMIN_PANEL_CLASS } from '@/lib/adminUi';
import type {
  Animal,
  AvisoType,
  ColabType,
  JornadaType,
  LevantarType,
  NotificationPrefs,
  PrivateInfoType,
  UserType,
} from '@/types';

type BellCategoryKey = 'colab' | 'caso' | 'adop' | 'urg' | 'chat' | 'lev' | 'ev' | 'seg';

interface BellCategoryConfig {
  key: BellCategoryKey;
  prefKey: keyof NotificationPrefs;
  icon: string;
  label: string;
  financeOnly?: boolean;
}

interface BellItem {
  id: string;
  category: BellCategoryKey;
  icon: string;
  label: string;
  text: string;
  timestamp: number;
  href: string;
  isNew: boolean;
}

const BELL_CATEGORIES: BellCategoryConfig[] = [
  {
    key: 'colab',
    prefKey: 'colab',
    icon: '💚',
    label: 'Comprobantes nuevos en Donaciones',
    financeOnly: true,
  },
  { key: 'caso', prefKey: 'caso', icon: '🐾', label: 'Casos nuevos' },
  { key: 'adop', prefKey: 'adop', icon: '🎉', label: 'Adopciones y bajas' },
  { key: 'urg', prefKey: 'urg', icon: '🚨', label: 'Mensajes urgentes del chat' },
  { key: 'chat', prefKey: 'chat', icon: '💬', label: 'Todos los mensajes del chat' },
  { key: 'lev', prefKey: 'lev', icon: '🚗', label: 'Cosas para levantar' },
  { key: 'ev', prefKey: 'ev', icon: '🎪', label: 'Eventos nuevos' },
  {
    key: 'seg',
    prefKey: 'seguimientos',
    icon: '🏠',
    label: 'Seguimientos de adoptados a mi cargo',
  },
];

/**
 * In-app notification center ("Para vos"): shows new team activity since the
 * last visit and lets each member choose which categories they want to see.
 */
export default function ParaVosPage(): React.ReactElement {
  const { currentUser, firebaseUser, canAccessFinance } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(NOTIFICATION_DEFAULTS);
  const [seen, setSeen] = useState<Record<string, number>>({});
  const [settingsLoaded, setSettingsLoaded] = useState<boolean>(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState<boolean>(false);

  const memberEmail = (currentUser?.id || firebaseUser?.email || '').toLowerCase();

  const { items: colabs, loading: loadingColabs } = useFirestoreCollection<ColabType>('colab', {
    orderByField: 't',
    orderDirection: 'desc',
    limitCount: 200,
    enabled: canAccessFinance,
  });
  const { items: animals, loading: loadingAnimals } = useFirestoreCollection<Animal>('animals', {
    orderByField: 'createdAt',
    orderDirection: 'desc',
    limitCount: 100,
  });
  const { items: adoptedPrivateInfos, loading: loadingPrivateInfos } =
    useFirestoreCollection<PrivateInfoType>('animalPrivateInfo', {
      filters: [{ field: 'isAdopted', operator: '==', value: true }],
      limitCount: 300,
    });
  const { items: avisos, loading: loadingAvisos } = useFirestoreCollection<AvisoType>('avisos', {
    orderByField: 't',
    orderDirection: 'desc',
    limitCount: 200,
  });
  const { items: pickups, loading: loadingPickups } = useFirestoreCollection<LevantarType>(
    'levantar',
    {
      orderByField: 't',
      orderDirection: 'desc',
      limitCount: 100,
    }
  );
  const { items: events, loading: loadingEvents } = useFirestoreCollection<JornadaType>(
    'jornadas',
    {
      orderByField: 't',
      orderDirection: 'desc',
      limitCount: 100,
    }
  );
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

  useEffect(() => {
    if (!memberEmail) return;
    let isActive = true;
    const loadSettings = async (): Promise<void> => {
      const loaded = await loadNotificationSettings(memberEmail);
      if (!isActive) return;
      const now = Date.now();
      const storedSeen = loaded.seen || {};
      const hasBaseline = typeof storedSeen._all === 'number' && storedSeen._all > 0;
      const effectiveSeen = hasBaseline ? storedSeen : { _all: now };
      setPrefs(loaded.prefs);
      setSeen(effectiveSeen);
      setSettingsLoaded(true);

      const nextSeen: Record<string, number> = { _all: now };
      BELL_CATEGORIES.forEach((category) => {
        nextSeen[category.key] = now;
      });
      try {
        await saveNotificationSeen(memberEmail, nextSeen);
      } catch {
        // Seen markers are best-effort; the page still works without persisting them.
      }
    };
    void loadSettings();
    return () => {
      isActive = false;
    };
  }, [memberEmail]);

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id.toLowerCase(), user.name || ''));
    return map;
  }, [users]);

  const items = useMemo<BellItem[]>(() => {
    if (!settingsLoaded || !memberEmail) return [];
    const authorName = (email?: string, fallback?: string): string => {
      if (!email) return fallback || 'PLAM';
      if (email.toLowerCase() === memberEmail) return currentUser?.name || 'Vos';
      return fallback || userNameByEmail.get(email.toLowerCase()) || email;
    };
    const fallbackSeen = seen._all || 0;
    const cutoffFor = (category: BellCategoryKey): number => seen[category] || fallbackSeen;
    const isEnabled = (category: BellCategoryConfig): boolean =>
      !(category.financeOnly && !canAccessFinance) && Boolean(prefs[category.prefKey]);
    const categoryByKey = new Map<BellCategoryKey, BellCategoryConfig>();
    BELL_CATEGORIES.forEach((category) => categoryByKey.set(category.key, category));

    const collected: BellItem[] = [];
    const pushItem = (
      categoryKey: BellCategoryKey,
      id: string,
      text: string,
      timestamp: number,
      href: string
    ): void => {
      const category = categoryByKey.get(categoryKey);
      if (!category || !isEnabled(category)) return;
      const isNew = categoryKey === 'seg' ? false : timestamp > cutoffFor(categoryKey);
      if (categoryKey !== 'seg' && !isNew) return;
      collected.push({
        id: `${categoryKey}:${id}`,
        category: categoryKey,
        icon: category.icon,
        label: category.label,
        text,
        timestamp,
        href,
        isNew,
      });
    };

    if (canAccessFinance) {
      colabs.forEach((colab) => {
        if (colab.a === currentUser?.id) return;
        if ((colab.estado || 'pendiente') !== 'pendiente') return;
        const amountText = colab.monto ? `${formatMoney(colab.monto)} ` : '';
        const donorText = colab.donante ? `de ${colab.donante} ` : '';
        pushItem(
          'colab',
          colab.id,
          `${amountText}${donorText}— lo subió ${authorName(colab.a, colab.aName)}`,
          colab.t || 0,
          '/plam-admin/colaboraciones'
        );
      });
    }

    animals.forEach((animal) => {
      if (!animal.createdAt) return;
      if (animal.createdBy && animal.createdBy.toLowerCase() === memberEmail) return;
      pushItem(
        'caso',
        animal.id,
        `${animal.name || 'Sin nombre'}${animal.litterName ? ` (${animal.litterName})` : ''} — ${
          animal.createdBy ? `lo cargó ${authorName(animal.createdBy)}` : 'desde la web'
        }`,
        animal.createdAt,
        `/plam-admin/casos?animal=${animal.id}`
      );
    });

    const systemMessageTypes = ['lev', 'ev', 'liberado', 'web', 'seguimiento'];
    avisos.forEach((aviso) => {
      if (aviso.a === currentUser?.id) return;
      if (aviso.tipo === 'adop' || aviso.kind === 'adop') {
        pushItem(
          'adop',
          aviso.id,
          aviso.txt,
          aviso.t || 0,
          aviso.animalId ? `/plam-admin/casos?animal=${aviso.animalId}` : '/plam-admin/casos'
        );
        return;
      }
      if (aviso.kind || systemMessageTypes.includes(aviso.tipo)) return;
      if (!aviso.a) return;
      const urgent = Boolean(aviso.urg || aviso.tipo === 'urg' || aviso.tipo === 'urgentes');
      pushItem(
        urgent ? 'urg' : 'chat',
        aviso.id,
        `${authorName(aviso.a, aviso.aName)}: ${String(aviso.txt || '').slice(0, 90)}`,
        aviso.t || 0,
        '/plam-admin/avisos'
      );
    });

    pickups.forEach((pickup) => {
      if (pickup.estado === 'hecho' || pickup.a === currentUser?.id) return;
      const extra = pickup.toma ? '' : ' — falta quién lo levante';
      pushItem(
        'lev',
        pickup.id,
        `${pickup.que || 'Para levantar'}${pickup.donde ? ` · ${pickup.donde}` : ''}${extra}`,
        pickup.t || 0,
        '/plam-admin/insumos?mode=levantar'
      );
    });

    events.forEach((event) => {
      if (event.a === currentUser?.id) return;
      pushItem(
        'ev',
        event.id,
        `${event.titulo || 'Evento'} · ${event.fecha || ''}`,
        event.t || 0,
        `/plam-admin/agenda?mode=events&event=${event.id}`
      );
    });

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    adoptedPrivateInfos.forEach((privateInfo) => {
      if (privateInfo.followUpStatus === 'closed') return;
      const nextFollowUpDate = Number(privateInfo.nextFollowUpDate || 0);
      if (nextFollowUpDate <= 0 || nextFollowUpDate > endOfToday.getTime()) return;
      const managers = normalizeManager(privateInfo.followUpManager).map((manager) =>
        manager.toLowerCase()
      );
      if (!managers.includes(memberEmail)) return;
      pushItem(
        'seg',
        privateInfo.id,
        `Toca el seguimiento de ${privateInfo.name || 'un adoptado/a'}`,
        nextFollowUpDate,
        `/plam-admin/seguimientos?animal=${encodeURIComponent(privateInfo.id)}`
      );
    });

    return collected.sort((firstItem, secondItem) => secondItem.timestamp - firstItem.timestamp);
  }, [
    settingsLoaded,
    memberEmail,
    seen,
    prefs,
    canAccessFinance,
    currentUser,
    userNameByEmail,
    colabs,
    animals,
    avisos,
    pickups,
    events,
    adoptedPrivateInfos,
  ]);

  const handleTogglePreference = async (
    prefKey: keyof NotificationPrefs,
    checked: boolean
  ): Promise<void> => {
    if (!memberEmail) return;
    const previousPrefs = prefs;
    const nextPrefs = { ...prefs, [prefKey]: checked };
    setPrefs(nextPrefs);
    setIsSavingPrefs(true);
    try {
      await saveNotificationPreferences(memberEmail, nextPrefs);
    } catch {
      setPrefs(previousPrefs);
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Probá de nuevo.',
      });
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const visibleCategories = BELL_CATEGORIES.filter(
    (category) => !category.financeOnly || canAccessFinance
  );

  const isLoading =
    !settingsLoaded ||
    loadingAnimals ||
    loadingAvisos ||
    loadingPickups ||
    loadingEvents ||
    loadingPrivateInfos ||
    (canAccessFinance && loadingColabs);

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header>
          <p className="admin-eyebrow">Equipo</p>
          <h1 className="admin-title mt-2">Para vos</h1>
          <p className="admin-subtitle">
            Lo nuevo del equipo desde tu última visita: casos, chat, traslados, eventos y
            recordatorios.
          </p>
        </header>

        {isLoading ? (
          <Loader />
        ) : (
          <>
            <section className={`${ADMIN_PANEL_CLASS} max-w-3xl`}>
              <h2 className="font-display text-2xl font-extrabold text-ink">🔔 Novedades</h2>
              {items.length === 0 ? (
                <div className="admin-empty mt-4">
                  <p className="font-bold">No tenés nada nuevo. 🐾</p>
                </div>
              ) : (
                <div className="mt-4 flex flex-col gap-2">
                  {items.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      className={`${ADMIN_CARD_CLASS} flex items-start justify-between gap-3`}
                    >
                      <span className="min-w-0">
                        <strong className="block text-sm font-extrabold text-ink">
                          {item.icon} {item.label}
                          {item.isNew ? (
                            <span className="ml-2 rounded-full bg-signal px-2 py-0.5 text-[10px] font-extrabold uppercase text-paper-light">
                              Nuevo
                            </span>
                          ) : null}
                        </strong>
                        <span className="mt-1 block break-words text-sm font-semibold text-ink/75">
                          {item.text}
                        </span>
                        {item.category !== 'seg' && item.timestamp > 0 && (
                          <span className="mt-1 block text-[11px] font-semibold text-ink/50">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        )}
                      </span>
                      <span aria-hidden="true" className="text-lg font-extrabold text-ink/40">
                        ›
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className={`${ADMIN_PANEL_CLASS} max-w-3xl`}>
              <h2 className="font-display text-2xl font-extrabold text-ink">
                ¿De qué querés enterarte?
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {visibleCategories.map((category) => {
                  const checked = Boolean(prefs[category.prefKey]);
                  return (
                    <label
                      key={category.key}
                      className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-3 text-sm font-extrabold text-ink"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSavingPrefs}
                        onChange={(event) =>
                          void handleTogglePreference(category.prefKey, event.target.checked)
                        }
                        className="admin-checkbox"
                      />
                      <span>
                        {category.icon} {category.label}
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-4 text-xs font-semibold text-ink/55">
                Lo nuevo aparece acá. Para recibir avisos en el celular o la compu, activá las
                notificaciones en{' '}
                <Link
                  href="/plam-admin/perfil"
                  prefetch={false}
                  className="font-extrabold text-green-forest underline-offset-2 hover:underline"
                >
                  Mi perfil
                </Link>
                .
              </p>
            </section>
          </>
        )}
      </main>
    </ProtectedRoute>
  );
}

'use client';

import { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { handleToast } from '@/lib/handleToast';
import {
  enablePushNotifications,
  getPushPermissionState,
  listenForForegroundMessages,
  loadNotificationSettings,
  saveNotificationPreferences,
} from '@/lib/pushNotifications';
import { NOTIFICATION_OPTIONS } from '@/lib/notifications';
import type { NotificationPrefs } from '@/types';
import { NOTIFICATION_DEFAULTS } from '@/lib/notifications';
import { ADMIN_PANEL_CLASS, ADMIN_PRIMARY_BUTTON, ADMIN_GHOST_BUTTON } from '@/lib/adminUi';

type PermissionState = NotificationPermission | 'unsupported' | 'unknown';

/**
 * Member profile page with notification preferences and push activation.
 */
export default function ProfilePage(): React.ReactElement {
  const { currentUser, canAccessFinance, firebaseUser } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(NOTIFICATION_DEFAULTS);
  const [tokenCount, setTokenCount] = useState<number>(0);
  const [loadingSettings, setLoadingSettings] = useState<boolean>(true);
  const [permission, setPermission] = useState<PermissionState>('unknown');
  const [isActivating, setIsActivating] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const userEmail = currentUser?.id || firebaseUser?.email?.toLowerCase() || '';

  useEffect(() => {
    setPermission(getPushPermissionState());
  }, []);

  useEffect(() => {
    if (!userEmail) return;
    let isActive = true;
    const loadSettings = async (): Promise<void> => {
      const settings = await loadNotificationSettings(userEmail);
      if (!isActive) return;
      setPrefs(settings.prefs);
      setTokenCount(settings.tokens.length);
      setLoadingSettings(false);
    };
    void loadSettings();
    return () => {
      isActive = false;
    };
  }, [userEmail]);

  useEffect(() => {
    let cleanup = (): void => {};
    let isActive = true;
    void listenForForegroundMessages((title, body) => {
      if (!isActive) return;
      handleToast({
        type: 'info',
        title,
        text: body,
        simple: true,
      });
    }).then((unsubscribe) => {
      cleanup = unsubscribe;
    });
    return () => {
      isActive = false;
      cleanup();
    };
  }, []);

  const handleTogglePreference = async (
    key: keyof NotificationPrefs,
    checked: boolean
  ): Promise<void> => {
    if (!userEmail) return;
    const nextPrefs = { ...prefs, [key]: checked };
    setPrefs(nextPrefs);
    setIsSaving(true);
    try {
      await saveNotificationPreferences(userEmail, nextPrefs);
    } catch {
      setPrefs(prefs);
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Probá de nuevo.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleActivatePush = async (): Promise<void> => {
    if (!userEmail) return;
    setIsActivating(true);
    try {
      const result = await enablePushNotifications(userEmail);
      handleToast({
        type: result.ok ? 'success' : 'warning',
        title: result.ok ? 'Notificaciones' : 'No se activaron',
        text: result.message,
      });
      setPermission(getPushPermissionState());
      if (result.ok) {
        const settings = await loadNotificationSettings(userEmail);
        setTokenCount(settings.tokens.length);
      }
    } finally {
      setIsActivating(false);
    }
  };

  const visibleOptions = NOTIFICATION_OPTIONS.filter(
    (option) => !option.financeOnly || canAccessFinance
  );

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header>
          <p className="admin-eyebrow">Mi cuenta</p>
          <h1 className="admin-title mt-2">Mi perfil</h1>
          <p className="admin-subtitle">
            {currentUser?.name || 'Integrante'} · {userEmail}
          </p>
        </header>

        <section className={`${ADMIN_PANEL_CLASS} max-w-3xl`}>
          <h2 className="font-display text-2xl font-extrabold text-ink">Notificaciones</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Elegí qué avisos querés recibir en este dispositivo.
          </p>

          {permission === 'unsupported' && (
            <p className="mt-4 rounded-2xl bg-paper p-3 text-sm font-semibold text-ink/70">
              Este navegador no permite notificaciones. En iPhone, instalá la app desde Compartir →
              Agregar a inicio y activalas desde el ícono instalado.
            </p>
          )}
          {permission === 'denied' && (
            <p className="mt-4 rounded-2xl bg-signal/10 p-3 text-sm font-semibold text-signal">
              Las notificaciones están bloqueadas en este navegador. Habilitalas desde la
              configuración del sitio.
            </p>
          )}
          {permission === 'granted' && (
            <p className="mt-4 rounded-2xl bg-green-forest/10 p-3 text-sm font-semibold text-green-forest">
              Notificaciones activadas en este dispositivo
              {tokenCount > 1 ? ` (${tokenCount} dispositivos vinculados)` : ''}.
            </p>
          )}
          {permission === 'default' && (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => void handleActivatePush()}
                disabled={isActivating}
                className={ADMIN_PRIMARY_BUTTON}
              >
                {isActivating ? 'Activando…' : 'Activar notificaciones en este celular'}
              </button>
              <p className="text-xs font-semibold text-ink/60">
                En iPhone primero instalá PLAM desde Compartir → Agregar a inicio.
              </p>
            </div>
          )}
          {permission === 'unknown' && (
            <button
              type="button"
              onClick={() => void handleActivatePush()}
              disabled={isActivating}
              className={`${ADMIN_GHOST_BUTTON} mt-4`}
            >
              {isActivating ? 'Activando…' : 'Activar notificaciones'}
            </button>
          )}

          {loadingSettings ? (
            <div className="mt-6">
              <Loader />
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-3">
              {visibleOptions.map((option) => {
                const checked = Boolean(prefs[option.key]);
                return (
                  <label
                    key={option.key}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-3"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isSaving}
                      onChange={(event) =>
                        void handleTogglePreference(option.key, event.target.checked)
                      }
                      className="admin-checkbox mt-0.5"
                    />
                    <span>
                      <span className="block text-sm font-extrabold text-ink">{option.title}</span>
                      {option.description && (
                        <span className="mt-0.5 block text-xs font-semibold text-ink/55">
                          {option.description}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </ProtectedRoute>
  );
}

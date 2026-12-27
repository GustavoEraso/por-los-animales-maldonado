'use client';

import { getApp } from 'firebase/app';
import { arrayUnion, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import type { NotificationPrefs, NotificationSettingsType } from '@/types';
import { NOTIFICATION_DEFAULTS } from '@/lib/notifications';

/**
 * Returns whether this browser supports Web Push notifications.
 *
 * @returns True when service workers, Notification and PushManager exist
 */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'Notification' in window &&
    'PushManager' in window
  );
}

/**
 * Returns the current notification permission state or `unsupported`.
 *
 * @returns Permission state
 */
export function getPushPermissionState(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

/**
 * Loads the notification settings for a member, applying defaults when missing.
 *
 * @param email - Member email used as document ID
 * @returns Notification settings with defaults
 */
export async function loadNotificationSettings(email: string): Promise<NotificationSettingsType> {
  try {
    const snapshot = await getDoc(doc(db, 'notificationSettings', email));
    if (!snapshot.exists()) {
      return {
        id: email,
        tokens: [],
        prefs: { ...NOTIFICATION_DEFAULTS },
        updatedAt: 0,
      };
    }
    const data = snapshot.data();
    const storedPrefs = (data.prefs || {}) as Partial<NotificationPrefs>;
    const seen: Record<string, number> = {};
    if (data.seen && typeof data.seen === 'object') {
      Object.entries(data.seen as Record<string, unknown>).forEach(([key, value]) => {
        if (typeof value === 'number') seen[key] = value;
      });
    }
    return {
      id: email,
      tokens: Array.isArray(data.tokens) ? data.tokens : [],
      prefs: { ...NOTIFICATION_DEFAULTS, ...storedPrefs },
      seen,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
    };
  } catch {
    return {
      id: email,
      tokens: [],
      prefs: { ...NOTIFICATION_DEFAULTS },
      seen: {},
      updatedAt: 0,
    };
  }
}

/**
 * Persists the last-seen markers used by the in-app notification bell.
 *
 * @param email - Member email
 * @param seen - Timestamps keyed by notification category
 */
export async function saveNotificationSeen(
  email: string,
  seen: Record<string, number>
): Promise<void> {
  await setDoc(
    doc(db, 'notificationSettings', email),
    {
      seen,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

/**
 * Persists notification preferences for a member.
 *
 * @param email - Member email
 * @param prefs - Notification preferences
 */
export async function saveNotificationPreferences(
  email: string,
  prefs: NotificationPrefs
): Promise<void> {
  await setDoc(
    doc(db, 'notificationSettings', email),
    {
      prefs,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

interface PushActivationResult {
  ok: boolean;
  message: string;
}

/**
 * Requests notification permission and stores the FCM device token.
 *
 * @param email - Member email
 * @returns Result flag and user-facing message
 */
export async function enablePushNotifications(email: string): Promise<PushActivationResult> {
  if (!isPushSupported()) {
    return {
      ok: false,
      message: 'Este navegador no permite notificaciones. En iPhone instalá la app primero.',
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, message: 'No se activaron las notificaciones.' };
    }

    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
    if (!vapidKey) {
      return {
        ok: false,
        message: 'Falta configurar la clave de notificaciones (VAPID) en el entorno.',
      };
    }

    const messagingModule = await import('firebase/messaging');
    if (!(await messagingModule.isSupported())) {
      return { ok: false, message: 'Este navegador no soporta notificaciones push.' };
    }

    const existingRegistration = await navigator.serviceWorker.getRegistration();
    if (!existingRegistration) {
      return {
        ok: false,
        message: 'Recargá la app para registrar las notificaciones en este dispositivo.',
      };
    }
    const registration = await navigator.serviceWorker.ready;
    const messaging = messagingModule.getMessaging(getApp());
    const token = await messagingModule.getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, message: 'No se pudo obtener el identificador del dispositivo.' };
    }

    await setDoc(
      doc(db, 'notificationSettings', email),
      {
        tokens: arrayUnion(token),
        updatedAt: Date.now(),
      },
      { merge: true }
    );

    return { ok: true, message: '¡Notificaciones activadas!' };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? `No se pudieron activar: ${error.message}`
          : 'No se pudieron activar las notificaciones.',
    };
  }
}

/**
 * Subscribes to foreground push messages so they can be shown as toasts.
 *
 * @param onMessage - Callback receiving title and body
 * @returns Cleanup function
 */
export async function listenForForegroundMessages(
  onMessage: (title: string, body: string) => void
): Promise<() => void> {
  try {
    if (!isPushSupported()) return () => {};
    const messagingModule = await import('firebase/messaging');
    if (!(await messagingModule.isSupported())) return () => {};

    const messaging = messagingModule.getMessaging(getApp());
    return messagingModule.onMessage(messaging, (payload) => {
      const data = payload.data || {};
      onMessage(data.title || 'PLAM', data.body || '');
    });
  } catch {
    return () => {};
  }
}

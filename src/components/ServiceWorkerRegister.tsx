'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';

/**
 * Returns the public Firebase web config bundled into the service worker URL.
 * The config only contains public Firebase client values.
 */
function getServiceWorkerConfig(): string | null {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  if (!config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId) {
    return null;
  }
  return encodeURIComponent(JSON.stringify(config));
}

/**
 * Registers the PLAM service worker in production builds.
 *
 * Development registration is intentionally skipped so Turbopack HMR and the
 * Next.js dev overlay are never served from a stale cache. In production the
 * public Firebase config is appended as a query parameter so the same service
 * worker can also receive Firebase Cloud Messaging push notifications.
 */
export default function ServiceWorkerRegister(): null {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    const registerServiceWorker = (): void => {
      const serializedConfig = getServiceWorkerConfig();
      const serviceWorkerUrl = serializedConfig ? `/sw.js?config=${serializedConfig}` : '/sw.js';
      navigator.serviceWorker.register(serviceWorkerUrl).catch((error) => {
        logger({
          level: 'warn',
          code: 'SERVICE_WORKER_REGISTER_FAILED',
          message: 'The service worker could not be registered',
          data: error,
        });
      });
    };

    if (document.readyState === 'complete') {
      registerServiceWorker();
      return;
    }

    window.addEventListener('load', registerServiceWorker, { once: true });

    return () => {
      window.removeEventListener('load', registerServiceWorker);
    };
  }, []);

  return null;
}

'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';

/**
 * Registers the PLAM service worker in production builds.
 *
 * Development registration is intentionally skipped so Turbopack HMR and the
 * Next.js dev overlay are never served from a stale cache.
 */
export default function ServiceWorkerRegister(): null {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    const registerServiceWorker = (): void => {
      navigator.serviceWorker.register('/sw.js').catch((error) => {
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

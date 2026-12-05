import { Suspense } from 'react';
import type { ReactElement } from 'react';
import type { Metadata, Viewport } from 'next';

import Loader from '@/components/Loader';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import DashboardLayout from './DashboardLayout';

export const metadata: Metadata = {
  title: {
    default: 'PLAM Admin',
    template: '%s - PLAM Admin',
  },
  applicationName: 'PLAM Admin',
  manifest: '/admin-manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'PLAM Admin',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#3f7d2e',
  viewportFit: 'cover',
};

/**
 * Captures the Chromium install prompt before React hydrates.
 *
 * The install action lives inside the auth-gated sidebar, which mounts after
 * Firebase restores the session. Registering the listener there would miss the
 * event, so the event is stored globally and read when the button mounts.
 */
const INSTALL_PROMPT_CAPTURE_SCRIPT = `
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    window.__plamDeferredInstallPrompt = event;
  });
`;

/**
 * Admin route layout.
 *
 * Keeps the client shell inside a Suspense boundary so route-reading hooks such
 * as `usePathname` can suspend while Cache Components prerenders dynamic route
 * segments like `/plam-admin/animales/[id]`.
 *
 * @param props.children - Nested admin route
 * @returns The admin shell wrapped in its loading boundary
 */
export default function AdminLayout({ children }: { children: React.ReactNode }): ReactElement {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_CAPTURE_SCRIPT }} />
      <Suspense fallback={<Loader />}>
        <DashboardLayout>{children}</DashboardLayout>
        <ServiceWorkerRegister />
      </Suspense>
    </>
  );
}

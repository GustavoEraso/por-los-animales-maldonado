'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { PlusIcon } from '@/components/Icons';
import { logger } from '@/lib/logger';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    /** Install prompt captured before the React tree hydrates. */
    __plamDeferredInstallPrompt?: BeforeInstallPromptEvent;
  }
}

interface InstallPwaButtonProps {
  /** Hides the label on the collapsed desktop sidebar. */
  compact?: boolean;
}

const BUTTON_CLASSES =
  'flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 border-paper-light/15 bg-paper-light/5 px-3 py-2.5 text-sm font-extrabold text-paper-light/80 transition-all duration-200 hover:bg-paper-light/10 hover:text-paper-light';

/**
 * Type guard for the Chromium-only beforeinstallprompt event.
 */
const isBeforeInstallPromptEvent = (event: Event): event is BeforeInstallPromptEvent => {
  return 'prompt' in event && 'userChoice' in event;
};

/**
 * Returns the install prompt captured by the early inline script, if any.
 */
const getCapturedInstallPrompt = (): BeforeInstallPromptEvent | null => {
  const capturedPrompt = window.__plamDeferredInstallPrompt;
  if (!capturedPrompt) return null;
  return isBeforeInstallPromptEvent(capturedPrompt) ? capturedPrompt : null;
};

/**
 * Returns whether the app is already running as an installed PWA.
 */
const isRunningStandalone = (): boolean => {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  return 'standalone' in window.navigator && window.navigator.standalone === true;
};

/**
 * Returns whether the current browser is an iOS/iPadOS Safari-like device.
 */
const isIosDevice = (): boolean => {
  const userAgent = window.navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(userAgent)) return true;
  return userAgent.includes('Macintosh') && window.navigator.maxTouchPoints > 1;
};

/**
 * Renders the "Instalar app" action inside the admin sidebar.
 *
 * On Chromium it triggers the native install prompt when it was captured. On
 * iOS, or when the browser did not expose a prompt, it opens a short modal with
 * the manual install steps. It renders nothing when the app is already
 * installed.
 *
 * @example
 * <InstallPwaButton compact={!isSidebarOpen} />
 */
export default function InstallPwaButton({
  compact = false,
}: InstallPwaButtonProps): React.ReactElement | null {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);

  useEffect(() => {
    setIsInstalled(isRunningStandalone());
    setIsIos(isIosDevice());
    setDeferredPrompt(getCapturedInstallPrompt());

    const handleBeforeInstallPrompt = (event: Event): void => {
      if (!isBeforeInstallPromptEvent(event)) return;
      event.preventDefault();
      window.__plamDeferredInstallPrompt = event;
      setDeferredPrompt(event);
    };

    const handleAppInstalled = (): void => {
      window.__plamDeferredInstallPrompt = undefined;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const buttonClasses = `${BUTTON_CLASSES} ${compact ? 'justify-center px-2' : ''}`;
  const label = <span className={compact ? 'sr-only' : ''}>Instalar app</span>;
  const buttonContent = (
    <>
      <PlusIcon size={20} title="Instalar app" className="h-5 w-5 shrink-0" />
      {label}
    </>
  );

  const handleInstall = async (): Promise<void> => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;

      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
    } catch (error) {
      logger({
        level: 'warn',
        code: 'PWA_INSTALL_PROMPT_FAILED',
        message: 'The browser install prompt could not be shown',
        data: error,
      });
    } finally {
      if (window.__plamDeferredInstallPrompt === deferredPrompt) {
        window.__plamDeferredInstallPrompt = undefined;
      }
      setDeferredPrompt(null);
    }
  };

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={buttonClasses}
        title="Instalar PLAM Admin"
      >
        {buttonContent}
      </button>
    );
  }

  return (
    <Modal buttonText={buttonContent} buttonStyles={buttonClasses}>
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-extrabold text-ink">Instalar PLAM Admin</h2>

        {isIos ? (
          <>
            <p className="text-sm text-ink/70">
              En iPhone o iPad podés agregar la app a la pantalla de inicio desde el menú Compartir
              del navegador (Safari o Chrome):
            </p>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-ink/80">
              <li>Abrí esta página en el navegador.</li>
              <li>Tocá el botón Compartir.</li>
              <li>Elegí “Añadir a pantalla de inicio”.</li>
              <li>Tocá “Añadir”.</li>
            </ol>
          </>
        ) : (
          <>
            <p className="text-sm text-ink/70">
              Podés instalar el panel como una app desde el navegador:
            </p>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-ink/80">
              <li>Abrí el menú del navegador (⋮ o ···).</li>
              <li>Elegí “Instalar app” o “Agregar a pantalla de inicio”.</li>
              <li>Confirmá la instalación.</li>
            </ol>
            <p className="text-sm text-ink/70">
              En Chrome de escritorio también podés usar el ícono de instalar de la barra de
              direcciones.
            </p>
            <p className="text-sm text-ink/70">
              Si no ves la opción, tu navegador puede no permitir instalar apps web. Probá con
              Chrome, Edge o Safari.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}

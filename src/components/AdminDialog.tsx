'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@/components/Icons';

interface AdminDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Dialog heading */
  title: string;
  /** Called when the dialog is closed */
  onClose: () => void;
  /** Dialog body */
  children: ReactNode;
  /** Optional max width class for the panel */
  widthClass?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const subscribeToClientSnapshot = (): (() => void) => () => {};
const getClientSnapshot = (): boolean => true;
const getServerSnapshot = (): boolean => false;

/**
 * Controlled admin dialog rendered in a portal above the admin chrome.
 *
 * It intentionally avoids the native `<dialog>` top layer so third-party
 * widgets opened from inside the form (for example the Cloudinary upload
 * widget) can render above the dialog. Matches the sticker visual language
 * used by ConfirmDialog while allowing arbitrary form content.
 *
 * @example
 * <AdminDialog isOpen={isOpen} title="Nuevo aviso" onClose={() => setIsOpen(false)}>
 *   <form>…</form>
 * </AdminDialog>
 */
export default function AdminDialog({
  isOpen,
  title,
  onClose,
  children,
  widthClass = 'max-w-2xl',
}: AdminDialogProps): React.ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const isClient = useSyncExternalStore(
    subscribeToClientSnapshot,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusableElements = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusableElements.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  if (!isOpen || !isClient) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/60 p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex max-h-[92vh] w-[min(46rem,94vw)] flex-col overflow-hidden rounded-sticker-lg border-4 border-paper-light bg-paper-light shadow-sticker-lg outline-none ${widthClass}`}
      >
        <div className="flex max-h-[92vh] flex-col">
          <header className="flex items-center justify-between gap-3 border-b-2 border-ink/10 px-5 py-4">
            <h2 className="font-display text-xl font-extrabold leading-none tracking-tight text-ink">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/10 bg-paper text-ink transition-colors hover:bg-sun"
            >
              <XIcon size={20} />
            </button>
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

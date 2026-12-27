'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { XIcon } from '@/components/Icons';

interface AdminDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Dialog heading */
  title: string;
  /** Called when the user closes the dialog */
  onClose: () => void;
  /** Dialog body */
  children: ReactNode;
  /** Optional max width class for the panel */
  widthClass?: string;
}

/**
 * Controlled admin dialog built on the native `<dialog>` element.
 *
 * Matches the sticker visual language used by ConfirmDialog while allowing
 * arbitrary form content.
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
}: AdminDialogProps): React.ReactElement {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`fixed left-1/2 top-1/2 m-0 max-h-[92vh] w-[min(46rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-sticker-lg border-4 border-paper-light bg-paper-light p-0 shadow-sticker-lg backdrop:bg-ink/60 ${widthClass}`}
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
    </dialog>
  );
}

'use client';

import { useEffect, useRef } from 'react';

/**
 * Props for ConfirmDialog component
 */
interface ConfirmDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Dialog title */
  title: string;
  /** Dialog message/description */
  message: string;
  /** Text for confirm button */
  confirmText?: string;
  /** Text for cancel button */
  cancelText?: string;
  /** Confirm button style variant */
  variant?: 'danger' | 'warning' | 'primary';
  /** Optional extra content rendered between the message and the action buttons
   * (e.g. an input or textarea whose state is kept by the caller). */
  children?: React.ReactNode;
  /** Callback when user confirms */
  onConfirm: () => void;
  /** Callback when user cancels (optional - if not provided, cancel button won't render) */
  onCancel?: () => void;
}

/**
 * Confirmation dialog component using native HTML dialog element.
 * Provides a modal experience with backdrop and accessible keyboard navigation.
 *
 * @example
 * ```tsx
 * const [showDialog, setShowDialog] = useState(false);
 *
 * <ConfirmDialog
 *   isOpen={showDialog}
 *   title="Eliminar usuario"
 *   message="¿Estás seguro de eliminar este usuario?"
 *   variant="danger"
 *   onConfirm={() => {
 *     // Delete logic
 *     setShowDialog(false);
 *   }}
 *   onCancel={() => setShowDialog(false)}
 * />
 * ```
 */
export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  variant = 'primary',
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [isOpen]);

  // Handle ESC key and backdrop click
  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    if (onCancel) {
      onCancel();
    }
  };

  // Handle backdrop click (click outside dialog)
  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Get dialog boundaries
    const rect = dialog.getBoundingClientRect();

    // Check if click was outside dialog content
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      if (onCancel) {
        onCancel();
      }
    }
  };

  // Confirm button styles based on variant
  const confirmButtonStyles = {
    danger: 'bg-signal text-white',
    warning: 'bg-amber-sunset text-ink',
    primary: 'bg-green-forest text-paper',
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className="fixed left-1/2 top-1/2 m-0 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-sticker-lg border-4 border-paper-light bg-paper-light p-0 shadow-sticker-lg backdrop:bg-ink/60"
    >
      <div className="bg-paper-light">
        {/* Header */}
        <div className="border-b-2 border-ink/10 px-6 py-4">
          <h2 className="font-display text-xl font-extrabold leading-none tracking-tight text-ink">
            {title}
          </h2>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          <p className="whitespace-pre-line text-sm font-semibold text-ink/75">{message}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t-2 border-ink/10 px-6 py-4">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border-2 border-ink/15 bg-paper px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-ink transition-colors hover:bg-sun"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-full border-2 border-paper-light px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide shadow-sticker-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sticker active:translate-y-0.5 active:shadow-none ${confirmButtonStyles[variant]}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </dialog>
  );
}

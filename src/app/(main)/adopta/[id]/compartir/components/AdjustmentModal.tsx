'use client';

import { useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { XIcon } from '@/components/Icons';

interface AdjustmentModalProps {
  /** Whether the modal is open. */
  isOpen: boolean;
  /** Modal title. */
  title: string;
  /** Panel content. */
  children: ReactNode;
  /** Close handler. */
  onClose: () => void;
}

interface PopupOffset {
  x: number;
  y: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

/**
 * Draggable floating adjustment panel, matching the litter image popup.
 *
 * There is no backdrop, so the preview stays visible while the panel is moved
 * around. The panel lives outside the captured poster and is ignored by
 * html2canvas.
 *
 * @param props - Open state, title, content and close handler
 * @returns The floating panel or null when closed
 *
 * @example
 * <AdjustmentModal isOpen={isOpen} title="Píldoras" onClose={close}>
 *   <PillControls ... />
 * </AdjustmentModal>
 */
export default function AdjustmentModal({
  isOpen,
  title,
  children,
  onClose,
}: AdjustmentModalProps): React.ReactElement | null {
  const [popupOffset, setPopupOffset] = useState<PopupOffset>({ x: 0, y: 0 });
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [isAdjusting, setIsAdjusting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isAdjusting) return;

    const finishAdjusting = (): void => setIsAdjusting(false);

    window.addEventListener('pointerup', finishAdjusting);
    window.addEventListener('pointercancel', finishAdjusting);

    return () => {
      window.removeEventListener('pointerup', finishAdjusting);
      window.removeEventListener('pointercancel', finishAdjusting);
    };
  }, [isAdjusting]);

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (event: PointerEvent): void => {
      if (event.pointerId !== dragState.pointerId) return;

      setPopupOffset({
        x: dragState.originX + event.clientX - dragState.startX,
        y: dragState.originY + event.clientY - dragState.startY,
      });
    };

    const handlePointerUp = (event: PointerEvent): void => {
      if (event.pointerId === dragState.pointerId) setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState]);

  if (!isOpen) return null;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setIsAdjusting(true);
    setDragState({
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: popupOffset.x,
      originY: popupOffset.y,
    });
  };

  return (
    <section
      data-html2canvas-ignore
      role="dialog"
      aria-modal="false"
      aria-label={title}
      style={{
        left: '50%',
        top: '50%',
        opacity: isAdjusting ? 0.16 : 1,
        transition: 'opacity 160ms ease',
        transform: `translate(calc(-50% + ${popupOffset.x}px), calc(-50% + ${popupOffset.y}px))`,
      }}
      onPointerDownCapture={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === 'range') {
          setIsAdjusting(true);
        }
      }}
      className="fixed z-[120] max-h-[90vh] w-[min(92vw,24rem)] overflow-y-auto rounded-2xl border-2 border-ink/20 bg-paper-light px-2 py-1.5 text-ink shadow-sticker-lg"
    >
      <div
        onPointerDown={handlePointerDown}
        className="mb-1 cursor-move select-none touch-none rounded-2xl border-2 border-dashed border-ink/25 bg-ink/5 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide"
      >
        Arrastrar
      </div>

      <header className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-extrabold leading-none text-ink">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink/10 bg-paper text-ink transition-colors hover:bg-sun"
          aria-label="Cerrar ajustes"
        >
          <XIcon size={16} title="Cerrar" />
        </button>
      </header>

      {children}
    </section>
  );
}

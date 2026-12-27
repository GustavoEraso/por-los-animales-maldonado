'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRightIcon, FormIcon, XIcon } from '@/components/Icons';
import { useChatData } from '@/contexts/ChatContext';
import ChatPanel from './avisos/ChatPanel';

interface ChatGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface ResizeHandleConfig {
  direction: ResizeDirection;
  className: string;
}

const CHAT_GEOMETRY_STORAGE_KEY = 'plam-floating-chat-geometry';
const MIN_CHAT_WIDTH = 320;
const MIN_CHAT_HEIGHT = 340;
const DEFAULT_CHAT_WIDTH = 416;
const DEFAULT_CHAT_HEIGHT = 608;
const DESKTOP_QUERY = '(min-width: 1024px)';

const RESIZE_HANDLES: ResizeHandleConfig[] = [
  { direction: 'n', className: 'absolute left-3 right-3 top-0 z-20 h-2 cursor-ns-resize' },
  { direction: 's', className: 'absolute bottom-0 left-3 right-3 z-20 h-2 cursor-ns-resize' },
  { direction: 'e', className: 'absolute bottom-3 right-0 top-3 z-20 w-2 cursor-ew-resize' },
  { direction: 'w', className: 'absolute bottom-3 left-0 top-3 z-20 w-2 cursor-ew-resize' },
  { direction: 'ne', className: 'absolute right-0 top-0 z-20 h-3 w-3 cursor-nesw-resize' },
  { direction: 'nw', className: 'absolute left-0 top-0 z-20 h-3 w-3 cursor-nwse-resize' },
  { direction: 'se', className: 'absolute bottom-0 right-0 z-20 h-3 w-3 cursor-nwse-resize' },
  { direction: 'sw', className: 'absolute bottom-0 left-0 z-20 h-3 w-3 cursor-nesw-resize' },
];

function clampGeometry(geometry: ChatGeometry): ChatGeometry {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const minWidth = Math.min(MIN_CHAT_WIDTH, viewportWidth);
  const minHeight = Math.min(MIN_CHAT_HEIGHT, viewportHeight);
  const width = Math.min(Math.max(geometry.width, minWidth), viewportWidth);
  const height = Math.min(Math.max(geometry.height, minHeight), viewportHeight);
  const x = Math.min(Math.max(geometry.x, 0), Math.max(0, viewportWidth - width));
  const y = Math.min(Math.max(geometry.y, 0), Math.max(0, viewportHeight - height));
  return { x, y, width, height };
}

function getDefaultGeometry(): ChatGeometry {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const minWidth = Math.min(MIN_CHAT_WIDTH, viewportWidth);
  const minHeight = Math.min(MIN_CHAT_HEIGHT, viewportHeight);
  const width = Math.min(Math.max(DEFAULT_CHAT_WIDTH, minWidth), viewportWidth);
  const height = Math.min(
    Math.max(DEFAULT_CHAT_HEIGHT, minHeight),
    Math.max(0, viewportHeight - 104)
  );
  return clampGeometry({
    x: viewportWidth - width - 16,
    y: viewportHeight - height - 96,
    width,
    height,
  });
}

function isChatGeometry(value: unknown): value is ChatGeometry {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.x === 'number' &&
    typeof record.y === 'number' &&
    typeof record.width === 'number' &&
    typeof record.height === 'number'
  );
}

function loadInitialGeometry(): ChatGeometry {
  if (typeof window === 'undefined') {
    return { x: 16, y: 16, width: DEFAULT_CHAT_WIDTH, height: DEFAULT_CHAT_HEIGHT };
  }
  try {
    const stored = window.localStorage.getItem(CHAT_GEOMETRY_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isChatGeometry(parsed)) {
        return clampGeometry(parsed);
      }
    }
  } catch {
    // Ignore malformed storage values and use defaults.
  }
  return getDefaultGeometry();
}

/**
 * Persistent floating team chat launcher and panel, mounted once in the admin
 * layout so it remains available (and keeps its open state) across screens.
 * On desktop the panel can be dragged by its header and resized from its edges
 * and corners; geometry is persisted in localStorage.
 */
export default function FloatingChat(): React.ReactElement | null {
  const pathname = usePathname();
  const isChatPage = Boolean(pathname?.startsWith('/plam-admin/avisos'));
  const { unreadCount } = useChatData();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(DESKTOP_QUERY).matches;
  });
  const [geometry, setGeometry] = useState<ChatGeometry>(loadInitialGeometry);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isResizing, setIsResizing] = useState<boolean>(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startGeometry: ChatGeometry;
    direction: ResizeDirection;
  } | null>(null);

  useEffect(() => {
    if (isChatPage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsOpen(false);
    }
  }, [isChatPage]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_QUERY);
    const handleViewportChange = (): void => {
      setIsDesktop(mediaQuery.matches);
      setGeometry((current) => clampGeometry(current));
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);
    return () => {
      mediaQuery.removeEventListener('change', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        window.localStorage.setItem(CHAT_GEOMETRY_STORAGE_KEY, JSON.stringify(geometry));
      } catch {
        // Ignore storage errors (private browsing).
      }
    }, 200);
    return () => window.clearTimeout(timeoutId);
  }, [geometry]);

  const handleHeaderPointerDown = (event: React.PointerEvent<HTMLElement>): void => {
    if (!isDesktop) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button')) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: geometry.x,
      originY: geometry.y,
    };
    setIsDragging(true);
  };

  const handleHeaderPointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    setGeometry((current) =>
      clampGeometry({
        ...current,
        x: drag.originX + deltaX,
        y: drag.originY + deltaY,
      })
    );
  };

  const handleHeaderPointerUp = (event: React.PointerEvent<HTMLElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleResizePointerDown =
    (direction: ResizeDirection) =>
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (!isDesktop) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      resizeRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startGeometry: geometry,
        direction,
      };
      setIsResizing(true);
    };

  const handleResizePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    event.preventDefault();
    const deltaX = event.clientX - resize.startX;
    const deltaY = event.clientY - resize.startY;
    const startGeometry = resize.startGeometry;
    const direction = resize.direction;
    let nextX = startGeometry.x;
    let nextY = startGeometry.y;
    let nextWidth = startGeometry.width;
    let nextHeight = startGeometry.height;

    if (direction.includes('e')) {
      const maxWidth = Math.max(MIN_CHAT_WIDTH, window.innerWidth - startGeometry.x);
      nextWidth = Math.min(Math.max(startGeometry.width + deltaX, MIN_CHAT_WIDTH), maxWidth);
    } else if (direction.includes('w')) {
      const rightEdge = startGeometry.x + startGeometry.width;
      const maxWidth = Math.max(MIN_CHAT_WIDTH, rightEdge);
      nextWidth = Math.min(Math.max(startGeometry.width - deltaX, MIN_CHAT_WIDTH), maxWidth);
      nextX = rightEdge - nextWidth;
    }

    if (direction.includes('s')) {
      const maxHeight = Math.max(MIN_CHAT_HEIGHT, window.innerHeight - startGeometry.y);
      nextHeight = Math.min(Math.max(startGeometry.height + deltaY, MIN_CHAT_HEIGHT), maxHeight);
    } else if (direction.includes('n')) {
      const bottomEdge = startGeometry.y + startGeometry.height;
      const maxHeight = Math.max(MIN_CHAT_HEIGHT, bottomEdge);
      nextHeight = Math.min(Math.max(startGeometry.height - deltaY, MIN_CHAT_HEIGHT), maxHeight);
      nextY = bottomEdge - nextHeight;
    }

    setGeometry(clampGeometry({ x: nextX, y: nextY, width: nextWidth, height: nextHeight }));
  };

  const handleResizePointerUp = (event: React.PointerEvent<HTMLDivElement>): void => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeRef.current = null;
    setIsResizing(false);
  };

  if (isChatPage) return null;

  return (
    <>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Chat del equipo"
          className={`fixed z-[65] flex flex-col overflow-hidden bg-paper-light ${
            isDesktop
              ? 'rounded-sticker-lg border-4 border-paper-light shadow-sticker-lg'
              : 'inset-0'
          }`}
          style={
            isDesktop
              ? {
                  left: geometry.x,
                  top: geometry.y,
                  width: geometry.width,
                  height: geometry.height,
                }
              : undefined
          }
        >
          <header
            className={`flex items-center justify-between gap-2 border-b-2 border-ink/10 bg-paper px-4 py-3 ${
              isDesktop ? 'cursor-grab select-none active:cursor-grabbing' : ''
            }`}
            style={isDesktop ? { touchAction: 'none' } : undefined}
            onPointerDown={handleHeaderPointerDown}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={handleHeaderPointerUp}
            onPointerCancel={handleHeaderPointerUp}
          >
            <div className="flex items-center gap-2">
              <FormIcon size={20} className="shrink-0 text-green-forest" />
              <h2 className="font-display text-lg font-extrabold text-ink">Chat</h2>
              {unreadCount > 0 && (
                <span className="rounded-full bg-signal px-2 py-0.5 text-[10px] font-extrabold text-paper-light">
                  {unreadCount > 99 ? '99+' : unreadCount} nuevo
                  {unreadCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/plam-admin/avisos"
                prefetch={false}
                onClick={() => setIsOpen(false)}
                aria-label="Abrir chat en página completa"
                title="Abrir página completa"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/10 bg-paper text-ink transition-colors hover:bg-sun"
              >
                <ArrowUpRightIcon size={18} title="Abrir página completa" />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar chat"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/10 bg-paper text-ink transition-colors hover:bg-sun"
              >
                <XIcon size={18} title="Cerrar chat" />
              </button>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3">
            <ChatPanel variant="floating" onNavigate={() => setIsOpen(false)} />
          </div>

          {isDesktop &&
            RESIZE_HANDLES.map((handle) => (
              <div
                key={handle.direction}
                aria-hidden="true"
                className={handle.className}
                onPointerDown={handleResizePointerDown(handle.direction)}
                onPointerMove={handleResizePointerMove}
                onPointerUp={handleResizePointerUp}
                onPointerCancel={handleResizePointerUp}
              />
            ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((previousOpen) => !previousOpen)}
        aria-label={unreadCount > 0 ? `Abrir chat (${unreadCount} mensajes nuevos)` : 'Abrir chat'}
        aria-expanded={isOpen}
        className={`fixed bottom-4 right-4 z-[60] flex h-14 w-14 items-center justify-center rounded-full border-4 border-paper-light bg-green-forest text-paper-light shadow-sticker-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-green-dark hover:shadow-sticker active:translate-y-0.5 ${
          isDragging || isResizing ? 'pointer-events-none' : ''
        }`}
      >
        <FormIcon size={26} color="currentColor" title="Chat" className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-paper-light bg-signal px-1 text-[10px] font-extrabold leading-none text-paper-light">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
    </>
  );
}

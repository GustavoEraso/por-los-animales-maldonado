'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRightIcon, FormIcon, XIcon } from '@/components/Icons';
import { useChatData } from '@/contexts/ChatContext';
import ChatPanel from './avisos/ChatPanel';

/**
 * Persistent floating team chat launcher and panel, mounted once in the admin
 * layout so it remains available (and keeps its open state) across screens.
 */
export default function FloatingChat(): React.ReactElement | null {
  const pathname = usePathname();
  const isChatPage = Boolean(pathname?.startsWith('/plam-admin/avisos'));
  const { unreadCount } = useChatData();
  const [isOpen, setIsOpen] = useState<boolean>(false);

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

  if (isChatPage) return null;

  return (
    <>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Chat del equipo"
          className="fixed inset-0 z-[65] flex flex-col overflow-hidden bg-paper-light lg:inset-auto lg:bottom-24 lg:right-4 lg:h-[min(38rem,calc(100vh-7rem))] lg:w-[26rem] lg:rounded-sticker-lg lg:border-4 lg:border-paper-light lg:shadow-sticker-lg"
        >
          <header className="flex items-center justify-between gap-2 border-b-2 border-ink/10 bg-paper px-4 py-3">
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
            <ChatPanel variant="floating" />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((previousOpen) => !previousOpen)}
        aria-label={unreadCount > 0 ? `Abrir chat (${unreadCount} mensajes nuevos)` : 'Abrir chat'}
        aria-expanded={isOpen}
        className="fixed bottom-4 right-4 z-[60] flex h-14 w-14 items-center justify-center rounded-full border-4 border-paper-light bg-green-forest text-paper-light shadow-sticker-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-green-dark hover:shadow-sticker active:translate-y-0.5"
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

'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import type { AvisoType } from '@/types';

interface ChatDataContextValue {
  latestAvisos: Array<AvisoType & { id: string }>;
  loadingAvisos: boolean;
  avisosError: string | null;
  unreadCount: number;
  markChatSeen: () => void;
}

const ChatDataContext = createContext<ChatDataContextValue | undefined>(undefined);
const CHAT_SEEN_STORAGE_PREFIX = 'plam-chat-seen:';

function getStorageKey(email: string): string {
  return `${CHAT_SEEN_STORAGE_PREFIX}${email}`;
}

/**
 * Provides a single realtime subscription to the team chat messages so both
 * the full chat page and the floating chat widget share the same data and the
 * floating button can show an unread count.
 */
export function AdminChatProvider({ children }: { children: ReactNode }): React.ReactElement {
  const { currentUser, firebaseUser } = useAuth();
  const memberEmail = (currentUser?.id || firebaseUser?.email || '').toLowerCase();
  const {
    items: latestAvisos,
    loading: loadingAvisos,
    error: avisosError,
  } = useFirestoreCollection<AvisoType>('avisos', {
    orderByField: 't',
    orderDirection: 'desc',
    limitCount: 250,
  });
  const [lastSeenAt, setLastSeenAt] = useState<number>(() => {
    if (typeof window === 'undefined' || !memberEmail) return 0;
    try {
      const stored = window.localStorage.getItem(getStorageKey(memberEmail));
      if (stored) return Number(stored) || 0;
      const now = Date.now();
      window.localStorage.setItem(getStorageKey(memberEmail), String(now));
      return now;
    } catch {
      return Date.now();
    }
  });

  const markChatSeen = useCallback((): void => {
    if (!memberEmail) return;
    const now = Date.now();
    setLastSeenAt(now);
    try {
      window.localStorage.setItem(getStorageKey(memberEmail), String(now));
    } catch {
      // Ignore storage errors (private browsing).
    }
  }, [memberEmail]);

  const unreadCount = useMemo(() => {
    if (!memberEmail || !lastSeenAt) return 0;
    return latestAvisos.filter((aviso) => {
      if ((aviso.a || '').toLowerCase() === memberEmail) return false;
      return Number(aviso.t || 0) > lastSeenAt;
    }).length;
  }, [latestAvisos, memberEmail, lastSeenAt]);

  const value = useMemo<ChatDataContextValue>(
    () => ({
      latestAvisos,
      loadingAvisos,
      avisosError,
      unreadCount,
      markChatSeen,
    }),
    [latestAvisos, loadingAvisos, avisosError, unreadCount, markChatSeen]
  );

  return <ChatDataContext.Provider value={value}>{children}</ChatDataContext.Provider>;
}

/**
 * Returns the shared team chat data and unread state.
 */
export function useChatData(): ChatDataContextValue {
  const context = useContext(ChatDataContext);
  if (!context) {
    throw new Error('useChatData must be used within AdminChatProvider');
  }
  return context;
}

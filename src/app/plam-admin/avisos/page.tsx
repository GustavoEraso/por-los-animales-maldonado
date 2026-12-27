'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import { ADMIN_CARD_CLASS } from '@/lib/adminUi';
import ChatPanel from './ChatPanel';

/**
 * Full-page team chat view. The chat itself lives in the shared ChatPanel so
 * the same experience is available from the floating chat widget.
 */
export default function ChatPage(): React.ReactElement {
  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-5">
        <header>
          <p className="admin-eyebrow">Equipo</p>
          <h1 className="admin-title mt-2">Chat</h1>
          <p className="admin-subtitle">
            Coordinación del equipo: mensajes, urgentes, avisos de traslados y eventos.
          </p>
        </header>

        <section className={`${ADMIN_CARD_CLASS} flex max-w-4xl flex-col gap-3`}>
          <ChatPanel variant="page" />
        </section>
      </main>
    </ProtectedRoute>
  );
}

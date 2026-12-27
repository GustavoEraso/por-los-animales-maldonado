'use client';

import { auth } from '@/firebase';
import { logger } from '@/lib/logger';

/**
 * Asks the server to dispatch push notifications for a newly created document.
 *
 * This is best-effort: the Firestore write already succeeded, so failures here
 * are logged and never shown to the user.
 *
 * @param type - Notification event type
 * @param documentId - Firestore document ID
 */
export async function notifyPlamEvent(
  type: 'aviso' | 'colab' | 'caso',
  documentId: string
): Promise<void> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    const idToken = await currentUser.getIdToken();
    const response = await fetch('/api/plam/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ type, id: documentId }),
    });
    if (!response.ok) {
      logger({
        level: 'warn',
        code: 'PLAM_NOTIFY_CLIENT_ERROR',
        message: 'Notification dispatch endpoint returned an error:',
        data: { status: response.status, type, documentId },
      });
    }
  } catch (error) {
    logger({
      level: 'warn',
      code: 'PLAM_NOTIFY_CLIENT_ERROR',
      message: 'Could not dispatch push notification:',
      data: error,
    });
  }
}

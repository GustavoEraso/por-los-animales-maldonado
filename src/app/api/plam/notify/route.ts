import { NextRequest, NextResponse } from 'next/server';
import { getDocument } from '@/lib/server/firebaseRest';
import {
  handleAvisoCreated,
  handleCasoCreated,
  handleColabCreated,
  verifyFirebaseIdToken,
} from '@/lib/server/plamNotifications';
import { logger } from '@/lib/logger';

const OPERATIONAL_ROLES = ['rescatista', 'admin', 'superadmin'];

interface NotifyRequestBody {
  type?: unknown;
  id?: unknown;
}

/**
 * POST /api/plam/notify
 *
 * Sends push notifications after a client creates a notice/receipt or releases
 * an agenda slot. The Firebase ID token is verified before reading Firestore.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const authorization = request.headers.get('authorization') || '';
    const idToken = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) {
      return NextResponse.json({ error: 'Missing authorization token' }, { status: 401 });
    }

    const body: NotifyRequestBody = await request.json();
    const eventType = typeof body.type === 'string' ? body.type : '';
    const documentId = typeof body.id === 'string' ? body.id.trim() : '';
    if (!['aviso', 'colab', 'caso'].includes(eventType) || !documentId || documentId.length > 200) {
      return NextResponse.json({ error: 'Invalid notification payload' }, { status: 400 });
    }

    const verifiedUser = await verifyFirebaseIdToken(idToken);
    if (!verifiedUser) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const member = await getDocument('authorizedEmails', verifiedUser.email);
    const role = member && typeof member.data.role === 'string' ? member.data.role : '';
    if (!member || !OPERATIONAL_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    let sent = 0;
    if (eventType === 'aviso') {
      const aviso = await getDocument('avisos', documentId);
      if (!aviso) return NextResponse.json({ error: 'Notice not found' }, { status: 404 });
      const author = typeof aviso.data.a === 'string' ? aviso.data.a.toLowerCase() : '';
      if (author !== verifiedUser.email) {
        return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
      }
      sent = await handleAvisoCreated(documentId);
    } else if (eventType === 'caso') {
      sent = await handleCasoCreated(documentId, verifiedUser.email);
    } else {
      const colab = await getDocument('colab', documentId);
      if (!colab) return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });
      const author = typeof colab.data.a === 'string' ? colab.data.a.toLowerCase() : '';
      if (author !== verifiedUser.email) {
        return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
      }
      sent = await handleColabCreated(documentId);
    }

    return NextResponse.json({ ok: true, sent });
  } catch (error) {
    logger({
      level: 'error',
      code: 'PLAM_NOTIFY_ROUTE_ERROR',
      message: 'Error dispatching push notifications:',
      data: error,
    });
    return NextResponse.json({ error: 'Notification dispatch failed' }, { status: 500 });
  }
}

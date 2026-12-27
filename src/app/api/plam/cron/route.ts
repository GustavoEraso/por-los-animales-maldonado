import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { runScheduledNotifications } from '@/lib/server/plamNotifications';
import { logger } from '@/lib/logger';

function secretsMatch(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

function getProvidedSecret(request: NextRequest): string {
  const headerSecret = request.headers.get('x-cron-secret');
  if (headerSecret) return headerSecret;
  const authorization = request.headers.get('authorization') || '';
  if (/^Bearer\s+/i.test(authorization)) {
    return authorization.replace(/^Bearer\s+/i, '').trim();
  }
  return request.nextUrl.searchParams.get('secret') || '';
}

/**
 * GET/POST /api/plam/cron
 *
 * Runs agenda reminders (safe every 10 minutes) and the daily follow-up summary
 * once per day after 9:05 in America/Montevideo. Protected by CRON_SECRET via
 * `x-cron-secret`, `Authorization: Bearer <secret>` or `?secret=`.
 */
async function handleCronRequest(request: NextRequest): Promise<NextResponse> {
  const expectedSecret = process.env.CRON_SECRET;
  if (!expectedSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  if (!secretsMatch(getProvidedSecret(request), expectedSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runScheduledNotifications();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logger({
      level: 'error',
      code: 'PLAM_CRON_ROUTE_ERROR',
      message: 'Error running scheduled notifications:',
      data: error,
    });
    return NextResponse.json({ error: 'Cron execution failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleCronRequest(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleCronRequest(request);
}

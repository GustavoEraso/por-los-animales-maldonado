import { NextRequest, NextResponse } from 'next/server';
import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';
import { getDocument } from '@/lib/server/firebaseRest';
import { verifyFirebaseIdToken } from '@/lib/server/plamNotifications';
import { parseOpenGraphHtml } from '@/lib/chatLinks';
import { logger } from '@/lib/logger';

const OPERATIONAL_ROLES = ['rescatista', 'admin', 'superadmin'];
const MAX_HTML_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 6000;
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (compatible; PLAMLinkPreview/1.0; +https://www.porlosanimalesmaldonado.org)';

function isPrivateIpv4(address: string): boolean {
  const parts = address.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) return false;
  const [first, second] = parts;
  if (first === 0 || first === 10 || first === 127) return true;
  if (first === 169 && second === 254) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && second === 168) return true;
  if (first === 100 && second >= 64 && second <= 127) return true;
  if (first >= 224) return true;
  return false;
}

function isPrivateIpAddress(address: string): boolean {
  const normalized = address.toLowerCase().replace(/^\[|\]$/g, '');
  if (isIP(normalized) === 4) return isPrivateIpv4(normalized);
  if (isIP(normalized) !== 6) return false;
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (/^fe[89ab]/.test(normalized)) return true;
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIpv4(normalized.slice('::ffff:'.length));
  }
  return false;
}

async function validateSafeUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.home.arpa')
  ) {
    return null;
  }

  if (isIP(hostname) !== 0) {
    return isPrivateIpAddress(hostname) ? null : parsed;
  }

  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (addresses.length === 0) return null;
    if (addresses.some((entry) => isPrivateIpAddress(entry.address))) return null;
  } catch {
    return null;
  }
  return parsed;
}

async function fetchHtmlSafely(
  initialUrl: URL
): Promise<{ html: string; finalUrl: string } | null> {
  let currentUrl = initialUrl;
  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    const safeUrl = await validateSafeUrl(currentUrl.toString());
    if (!safeUrl) return null;
    const response = await fetch(safeUrl.toString(), {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'es-UY,es;q=0.9,en;q=0.8',
      },
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) return null;
      try {
        currentUrl = new URL(location, safeUrl);
      } catch {
        return null;
      }
      continue;
    }

    if (!response.ok) return null;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml+xml')
    ) {
      return null;
    }
    const reader = response.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let html = '';
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_HTML_BYTES) {
          await reader.cancel();
          break;
        }
        html += decoder.decode(value, { stream: true });
      }
      html += decoder.decode();
    } catch {
      return null;
    }
    return { html, finalUrl: safeUrl.toString() };
  }
  return null;
}

/**
 * GET /api/plam/link-preview?url=...
 *
 * Returns Open Graph/Twitter metadata for a link shared in the team chat.
 * Requires an authenticated operational member. No data is persisted.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  // Read request values before the try/catch so Next.js can handle dynamic
  // route bailout errors during prerendering without swallowing them.
  const authorization = request.headers.get('authorization') || '';
  const rawUrl = request.nextUrl.searchParams.get('url')?.trim() || '';
  try {
    const idToken = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) {
      return NextResponse.json({ error: 'Missing authorization token' }, { status: 401 });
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

    if (!rawUrl || rawUrl.length > 2048) {
      return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
    }
    const safeUrl = await validateSafeUrl(rawUrl);
    if (!safeUrl) {
      return NextResponse.json({ error: 'URL not allowed' }, { status: 400 });
    }

    const fetched = await fetchHtmlSafely(safeUrl);
    if (!fetched) {
      return NextResponse.json({ preview: null });
    }
    const preview = parseOpenGraphHtml(fetched.html, fetched.finalUrl);
    return NextResponse.json(
      { preview },
      { headers: { 'Cache-Control': 'private, max-age=3600' } }
    );
  } catch (error) {
    logger({
      level: 'error',
      code: 'LINK_PREVIEW_ROUTE_ERROR',
      message: 'Error fetching link preview:',
      data: error,
    });
    return NextResponse.json({ error: 'Link preview failed' }, { status: 500 });
  }
}

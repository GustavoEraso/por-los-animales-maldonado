'use client';

import { useEffect, useState } from 'react';
import { auth } from '@/firebase';
import { isLinkPreviewData, type LinkPreviewData } from '@/lib/chatLinks';

const CACHE_PREFIX = 'plam-link-preview:';
const SUCCESS_TTL_MS = 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 60 * 60 * 1000;

interface CachedLinkPreview {
  preview: LinkPreviewData | null;
  cachedAt: number;
}

const inFlightRequests = new Map<string, Promise<LinkPreviewData | null>>();

function readCachedPreview(url: string): CachedLinkPreview | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${url}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.cachedAt !== 'number') return null;
    const preview = record.preview;
    if (preview !== null && !isLinkPreviewData(preview)) return null;
    const ttl = preview ? SUCCESS_TTL_MS : FAILURE_TTL_MS;
    if (Date.now() - record.cachedAt > ttl) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${url}`);
      return null;
    }
    return { preview, cachedAt: record.cachedAt };
  } catch {
    return null;
  }
}

function writeCachedPreview(url: string, preview: LinkPreviewData | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${CACHE_PREFIX}${url}`,
      JSON.stringify({ preview, cachedAt: Date.now() })
    );
  } catch {
    // Ignore storage errors (quota/private browsing).
  }
}

async function fetchLinkPreview(url: string): Promise<LinkPreviewData | null> {
  const cached = readCachedPreview(url);
  if (cached) return cached.preview;

  const existingRequest = inFlightRequests.get(url);
  if (existingRequest) return existingRequest;

  const requestPromise = (async (): Promise<LinkPreviewData | null> => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return null;
      const idToken = await currentUser.getIdToken();
      const response = await fetch(`/api/plam/link-preview?url=${encodeURIComponent(url)}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!response.ok) {
        writeCachedPreview(url, null);
        return null;
      }
      const payload: unknown = await response.json();
      const previewValue =
        payload && typeof payload === 'object'
          ? (payload as Record<string, unknown>).preview
          : null;
      const preview = isLinkPreviewData(previewValue) ? previewValue : null;
      writeCachedPreview(url, preview);
      return preview;
    } catch {
      return null;
    }
  })();

  inFlightRequests.set(url, requestPromise);
  try {
    return await requestPromise;
  } finally {
    inFlightRequests.delete(url);
  }
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

/**
 * Renders an Open Graph preview card for a link shared in a chat message.
 * Returns nothing while loading or when the page has no preview metadata.
 */
export default function MessageLinkPreview({ url }: { url: string }): React.ReactElement | null {
  const [preview, setPreview] = useState<LinkPreviewData | null>(
    () => readCachedPreview(url)?.preview ?? null
  );

  useEffect(() => {
    if (readCachedPreview(url)) return;
    let isActive = true;
    void fetchLinkPreview(url).then((result) => {
      if (isActive) setPreview(result);
    });
    return () => {
      isActive = false;
    };
  }, [url]);

  if (!preview) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className="mt-2 flex flex-col overflow-hidden rounded-2xl border-2 border-ink/10 bg-paper no-underline transition-colors hover:border-green-forest"
    >
      {preview.image && (
        <img
          src={preview.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="max-h-36 w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      )}
      <span className="flex flex-col gap-0.5 p-2.5 text-left">
        <span className="text-[10px] font-extrabold uppercase tracking-wide text-ink/50">
          {preview.siteName || getDomain(url)}
        </span>
        {preview.title && (
          <span className="line-clamp-2 text-sm font-extrabold text-ink">{preview.title}</span>
        )}
        {preview.description && (
          <span className="line-clamp-2 text-xs font-semibold text-ink/65">
            {preview.description}
          </span>
        )}
      </span>
    </a>
  );
}

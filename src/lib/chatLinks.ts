export interface ChatTextSegment {
  type: 'text' | 'link';
  text: string;
  href?: string;
}

export interface LinkPreviewData {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * Decodes the small set of HTML entities commonly found in meta tags.
 */
function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const codePoint = Number.parseInt(hex, 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    })
    .replace(/&#(\d+);/g, (_, decimal: string) => {
      const codePoint = Number.parseInt(decimal, 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    })
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

function countOccurrences(value: string, character: string): number {
  return value.split(character).length - 1;
}

/**
 * Removes trailing punctuation that belongs to the sentence rather than the URL.
 */
export function trimUrlPunctuation(rawUrl: string): string {
  let url = rawUrl.trim();
  while (/[.,;:!?]$/.test(url)) {
    url = url.slice(0, -1);
  }
  const pairs: Array<[string, string]> = [
    ['(', ')'],
    ['[', ']'],
    ['{', '}'],
  ];
  let changed = true;
  while (changed) {
    changed = false;
    for (const [opening, closing] of pairs) {
      if (
        url.endsWith(closing) &&
        countOccurrences(url, closing) > countOccurrences(url, opening)
      ) {
        url = url.slice(0, -1);
        changed = true;
      }
    }
    if (/[.,;:!?]$/.test(url)) {
      url = url.slice(0, -1);
      changed = true;
    }
  }
  return url;
}

function normalizeHref(rawUrl: string): string | null {
  const trimmed = trimUrlPunctuation(rawUrl);
  if (!trimmed) return null;
  const candidate = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Splits a chat message into plain text and clickable link segments.
 */
export function splitTextByLinks(text: string): ChatTextSegment[] {
  const source = String(text || '');
  const segments: ChatTextSegment[] = [];
  let cursor = 0;
  const regex = new RegExp(URL_PATTERN.source, 'gi');
  let match = regex.exec(source);
  while (match) {
    const rawMatch = match[0];
    const href = normalizeHref(rawMatch);
    if (!href) {
      match = regex.exec(source);
      continue;
    }
    const trimmedText = trimUrlPunctuation(rawMatch);
    const start = match.index;
    const end = start + trimmedText.length;
    if (start > cursor) {
      segments.push({ type: 'text', text: source.slice(cursor, start) });
    }
    segments.push({ type: 'link', text: trimmedText, href });
    cursor = end;
    if (end < start + rawMatch.length) {
      regex.lastIndex = end;
    }
    match = regex.exec(source);
  }
  if (cursor < source.length) {
    segments.push({ type: 'text', text: source.slice(cursor) });
  }
  if (segments.length === 0) {
    return [{ type: 'text', text: source }];
  }
  return segments;
}

/**
 * Returns the first valid URL contained in a chat message, if any.
 */
export function getFirstChatUrl(text: string): string | null {
  const linkSegment = splitTextByLinks(text).find((segment) => segment.type === 'link');
  return linkSegment?.href || null;
}

function parseMetaTagAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const attributePattern =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let attributeMatch = attributePattern.exec(tag);
  while (attributeMatch) {
    const name = attributeMatch[1].toLowerCase();
    const value = attributeMatch[2] ?? attributeMatch[3] ?? attributeMatch[4] ?? '';
    attributes[name] = decodeHtmlEntities(value).trim();
    attributeMatch = attributePattern.exec(tag);
  }
  return attributes;
}

function cleanMetaText(value: string | undefined): string | undefined {
  const cleaned = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || undefined;
}

function resolveImageUrl(candidate: string | undefined, baseUrl: string): string | undefined {
  if (!candidate) return undefined;
  try {
    const resolved = new URL(candidate, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return undefined;
    return resolved.toString();
  } catch {
    return undefined;
  }
}

export function isLinkPreviewData(value: unknown): value is LinkPreviewData {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  if (typeof record.url !== 'string' || !record.url) return false;
  return ['title', 'description', 'image', 'siteName'].every(
    (key) => record[key] === undefined || typeof record[key] === 'string'
  );
}

/**
 * Extracts Open Graph/Twitter/title metadata from HTML without external deps.
 */
export function parseOpenGraphHtml(html: string, baseUrl: string): LinkPreviewData | null {
  const source = String(html || '');
  const metaValues = new Map<string, string>();
  const metaPattern = /<meta\b[^>]*>/gi;
  let metaMatch = metaPattern.exec(source);
  while (metaMatch) {
    const attributes = parseMetaTagAttributes(metaMatch[0]);
    const key = (attributes.property || attributes.name || '').toLowerCase();
    const content = cleanMetaText(attributes.content);
    if (key && content && !metaValues.has(key)) {
      metaValues.set(key, content);
    }
    metaMatch = metaPattern.exec(source);
  }

  const titleTagMatch = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleFromTag = cleanMetaText(decodeHtmlEntities(titleTagMatch?.[1] || ''));
  const title = metaValues.get('og:title') || metaValues.get('twitter:title') || titleFromTag;
  const description =
    metaValues.get('og:description') ||
    metaValues.get('twitter:description') ||
    metaValues.get('description');
  const image = resolveImageUrl(
    metaValues.get('og:image:secure_url') ||
      metaValues.get('og:image') ||
      metaValues.get('twitter:image'),
    baseUrl
  );
  const siteName = metaValues.get('og:site_name');

  if (!title && !description && !image && !siteName) return null;
  return {
    url: baseUrl,
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(siteName ? { siteName } : {}),
  };
}

/**
 * Formatting, URL resolution, HTML sanitization, and structured JSON helpers
 * Aligned with Ningbo Xuzhou Chamber OpenAPI specification.
 */

const DEFAULT_IMG_DOMAIN = (
  import.meta.env.VITE_APP_IMG_DOMAIN || 'https://nbxzsh.flair.pub'
).replace(/\/+$/, '');

export const CHINA_MOBILE_REGEX = /^1[3-9][0-9]{9}$/;

/**
 * Format Unix seconds timestamp (NOT milliseconds) to YYYY-MM-DD.
 * Returns fallbackText when timestamp is 0 or falsy.
 */
export function formatUnixDate(ts?: number | null, fallbackText = '未设置'): string {
  if (!ts || ts <= 0) return fallbackText;
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime())) return fallbackText;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Format Unix seconds timestamp to YYYY-MM-DD HH:mm.
 */
export function formatUnixDateTime(ts?: number | null, fallbackText = '未设置'): string {
  if (!ts || ts <= 0) return fallbackText;
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime())) return fallbackText;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

/**
 * Format Unix seconds start/end range cleanly.
 */
export function formatUnixRange(start?: number | null, end?: number | null): string {
  if (!start || start <= 0) return '时间待定';
  if (!end || end <= 0) return formatUnixDateTime(start);
  const startStr = formatUnixDateTime(start);
  const endDateStr = formatUnixDate(end);
  const startDateStr = formatUnixDate(start);
  if (startDateStr === endDateStr) {
    const endDate = new Date(end * 1000);
    const hh = String(endDate.getHours()).padStart(2, '0');
    const mm = String(endDate.getMinutes()).padStart(2, '0');
    return `${startStr} - ${hh}:${mm}`;
  }
  return `${startStr} 至 ${formatUnixDateTime(end)}`;
}

/**
 * Resolve NiuCloud relative media paths (e.g. "upload/...", "static/...") to full safe HTTPS URLs.
 * Blocks unsafe protocols like javascript: or data: (except explicitly allowed base64 captcha).
 */
export function resolveAssetUrl(rawPath?: string | null): string {
  if (!rawPath) return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';

  // Block dangerous schemes
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:')
  ) {
    return '';
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }

  // Local workspace static assets (Chamber emblem, hero background, 3D icons)
  if (trimmed.startsWith('/assets/')) {
    return trimmed;
  }

  const normalized = trimmed.replace(/^\/+/, '');
  return `${DEFAULT_IMG_DOMAIN}/${normalized}`;
}

/**
 * Validate a clickable external website URL (strictly http/https only).
 */
export function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Allowlist DOM-based HTML sanitizer for rich text content returned by API
 * (articles, party topic intro, investment sections, activity detail).
 * Strips script/iframe/object/style tags, inline event handlers, and unsafe URLs.
 */
const ALLOWED_HTML_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'span',
  'div',
  'section',
  'img',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

export function sanitizeRichHtml(rawHtml?: string | null): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return rawHtml.replace(/<[^>]+>/g, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    // Remove dangerous tags and their subtrees completely
    if (
      tag === 'script' ||
      tag === 'style' ||
      tag === 'iframe' ||
      tag === 'object' ||
      tag === 'embed' ||
      tag === 'form' ||
      tag === 'input' ||
      tag === 'button' ||
      tag === 'svg' ||
      tag === 'math'
    ) {
      return null;
    }

    const targetTag = ALLOWED_HTML_TAGS.has(tag) ? tag : 'span';
    const cleanEl = document.createElement(targetTag);

    if (targetTag === 'img') {
      const src = resolveAssetUrl(el.getAttribute('src'));
      if (!src) return null;
      cleanEl.setAttribute('src', src);
      cleanEl.setAttribute('alt', el.getAttribute('alt') || '配图');
      cleanEl.setAttribute('referrerpolicy', 'no-referrer');
      cleanEl.setAttribute('loading', 'lazy');
      cleanEl.className = 'w-full rounded-xl my-2.5 object-cover';
    } else if (targetTag === 'a') {
      const safeHref = getSafeExternalUrl(el.getAttribute('href'));
      if (safeHref) {
        cleanEl.setAttribute('href', safeHref);
        cleanEl.setAttribute('target', '_blank');
        cleanEl.setAttribute('rel', 'noopener noreferrer');
        cleanEl.className = 'text-[#154A96] underline break-all';
      }
    }

    Array.from(el.childNodes).forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) cleanEl.appendChild(cleaned);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  Array.from(doc.body.childNodes).forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML;
}

/**
 * Parse investment structured JSON fields (process_content, case_content, faq_content).
 */
export interface StructuredContentBlock {
  title?: string;
  question?: string;
  name?: string;
  content?: string;
  answer?: string;
  desc?: string;
  description?: string;
  summary?: string;
  image?: string;
  step?: string | number;
}

export function parseStructuredJsonBlocks(
  raw?: string | null
): { blocks: StructuredContentBlock[]; fallbackHtml: string } {
  if (!raw || !raw.trim()) {
    return { blocks: [], fallbackHtml: '' };
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const blocks = parsed
          .filter((item) => item && typeof item === 'object')
          .map((item) => item as StructuredContentBlock);
        return { blocks, fallbackHtml: '' };
      }
    } catch {
      // Fallback to sanitized HTML below
    }
  }
  return { blocks: [], fallbackHtml: sanitizeRichHtml(trimmed) };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function maskMobile(mobile?: string | null): string {
  if (!mobile) return '';
  if (mobile.length === 11) {
    return `${mobile.slice(0, 3)}****${mobile.slice(7)}`;
  }
  return mobile;
}

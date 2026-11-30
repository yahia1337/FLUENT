import type { WebSource } from '../types';

export function sanitizeWebSources(raw: unknown): WebSource[] {
  if (!Array.isArray(raw)) return [];
  const seenUrls = new Set<string>();
  const cleaned: WebSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawUrl = typeof rec.url === 'string' ? rec.url.trim() : '';
    const rawTitle = typeof rec.title === 'string' ? rec.title.trim() : '';
    if (!rawUrl || !rawTitle) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        continue;
      }
      const normalizedUrl = parsed.toString();
      if (seenUrls.has(normalizedUrl)) continue;
      seenUrls.add(normalizedUrl);
      cleaned.push({
        title: rawTitle.slice(0, 180),
        url: normalizedUrl,
      });
    } catch {
      continue;
    }
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

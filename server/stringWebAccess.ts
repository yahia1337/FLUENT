import { Type, type FunctionDeclaration, type GoogleGenAI } from '@google/genai';
import { isValidConfiguredApiKey } from './aiReliability.ts';

export const STRING_API_BASE_URL = 'https://request.usestring.ai';

export interface WebSource {
  title: string;
  url: string;
}

export interface StringSearchResultItem {
  position: number;
  title: string;
  url: string;
  displayText: string;
  snippet: string;
  source?: string;
}

export interface StringSearchResponse {
  ok: boolean;
  zeroResults: boolean;
  results: StringSearchResultItem[];
  statusCode?: number;
  cached?: boolean;
  coalesced?: boolean;
  cooldownActive?: boolean;
  recoverable?: boolean;
  retryAfterSeconds?: number;
  error?: string;
}

export interface StringFetchResponse {
  ok: boolean;
  url: string;
  statusCode?: number;
  markdown: string;
  cached?: boolean;
  coalesced?: boolean;
  cooldownActive?: boolean;
  recoverable?: boolean;
  retryAfterSeconds?: number;
  error?: string;
}

export interface WebResearchTimings {
  routerMs: number;
  stringApiMs: number;
  synthMs: number;
}

export interface WebResearchResolution {
  brief: string;
  sources: WebSource[];
  executedToolCalls: number;
  deduplicatedToolCalls: number;
  timingsMs: WebResearchTimings;
}

export interface StringRequestDeps {
  fetchImpl?: typeof fetch;
  now?: () => number;
  random?: () => number;
  signal?: AbortSignal;
}

const DEFAULT_SEARCH_TIMEOUT_MS = 25_000;
const DEFAULT_FETCH_TIMEOUT_MS = 12_000;
const DEFAULT_ROUTER_TIMEOUT_MS = 3_500;
const DEFAULT_SYNTH_TIMEOUT_MS = 4_500;
const DEFAULT_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_FETCH_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_TOOL_CALLS = 3;
const CACHE_MAX_ENTRIES = 200;

const COOLDOWN_INITIAL_MS = 15_000;
const COOLDOWN_MAX_MS = 300_000;
const RETRY_AFTER_MAX_MS = 900_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const stringResultCache = new Map<string, CacheEntry<StringSearchResponse | StringFetchResponse>>();
const stringInFlightRequests = new Map<string, Promise<StringSearchResponse | StringFetchResponse>>();

let stringCooldownUntil = 0;
let consecutive429Count = 0;

export function resetStringWebAccessStateForTests(): void {
  stringResultCache.clear();
  stringInFlightRequests.clear();
  stringCooldownUntil = 0;
  consecutive429Count = 0;
}

export function getStringCooldownState(nowMs = Date.now()): {
  active: boolean;
  cooldownUntil: number;
  retryAfterSeconds: number;
  consecutive429Count: number;
} {
  const remainingMs = Math.max(0, stringCooldownUntil - nowMs);
  return {
    active: remainingMs > 0,
    cooldownUntil: stringCooldownUntil,
    retryAfterSeconds: remainingMs > 0 ? Math.max(1, Math.ceil(remainingMs / 1000)) : 0,
    consecutive429Count,
  };
}

function parseBoundedIntEnv(
  envName: string,
  fallback: number,
  min: number,
  max: number
): number {
  const raw = process.env[envName]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

export function getStringSearchTimeoutMs(): number {
  return parseBoundedIntEnv('STRING_SEARCH_TIMEOUT_MS', DEFAULT_SEARCH_TIMEOUT_MS, 50, 60_000);
}

export function getStringFetchTimeoutMs(): number {
  return parseBoundedIntEnv('STRING_FETCH_TIMEOUT_MS', DEFAULT_FETCH_TIMEOUT_MS, 50, 60_000);
}

export function getStringSearchCacheTtlMs(): number {
  return parseBoundedIntEnv(
    'STRING_SEARCH_CACHE_TTL_MS',
    DEFAULT_SEARCH_CACHE_TTL_MS,
    50,
    24 * 60 * 60 * 1000
  );
}

export function getStringFetchCacheTtlMs(): number {
  return parseBoundedIntEnv(
    'STRING_FETCH_CACHE_TTL_MS',
    DEFAULT_FETCH_CACHE_TTL_MS,
    50,
    24 * 60 * 60 * 1000
  );
}

export function getStringMaxToolCalls(): number {
  return parseBoundedIntEnv('STRING_MAX_TOOL_CALLS', DEFAULT_MAX_TOOL_CALLS, 1, 6);
}

export function getStringApiKey(): string | null {
  const key = process.env.STRING_API_KEY?.trim();
  if (!isValidConfiguredApiKey(key, ['MY_STRING_API_KEY'])) {
    return null;
  }
  return key!;
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (
    host.includes('::ffff:') ||
    /^\d+$/.test(host) ||
    /^0x[0-9a-f]+$/i.test(host) ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return true;
  }
  return false;
}

export function validatePublicWebUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return 'audio/webm';
  const cleaned = raw.trim().toLowerCase().split(';')[0];
  if (cleaned === 'audio/x-m4a' || cleaned === 'audio/m4a') {
    return 'audio/mp4';
  }
  return cleaned || 'audio/webm';
}

export function parseRetryAfterMs(headerValue: string | null, nowMs = Date.now()): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.ceil(seconds * 1000);
    }
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isFinite(parsedMs)) {
    return Math.max(0, parsedMs - nowMs);
  }
  return null;
}

function activateString429Cooldown(
  retryAfterHeader: string | null,
  nowMs: number,
  randomFn: () => number
): { retryAfterSeconds: number; cooldownUntil: number } {
  // Prevent concurrent in-flight 429 responses from the same wave from falsely inflating backoff
  const cooldownAlreadyActive = stringCooldownUntil > nowMs;
  if (!cooldownAlreadyActive || consecutive429Count === 0) {
    consecutive429Count += 1;
  }
  const exponent = Math.min(10, Math.max(0, consecutive429Count - 1));
  const expBase = Math.min(
    COOLDOWN_MAX_MS,
    COOLDOWN_INITIAL_MS * Math.pow(2, exponent)
  );
  const jitter = Math.round(expBase * 0.25 * Math.max(0, Math.min(1, randomFn())));
  const backoffWithJitterMs = Math.min(COOLDOWN_MAX_MS, expBase + jitter);

  const parsedRetryAfterMs = parseRetryAfterMs(retryAfterHeader, nowMs);
  let delayMs = backoffWithJitterMs;
  if (parsedRetryAfterMs !== null) {
    const clampedRetryAfter = Math.max(1000, Math.min(RETRY_AFTER_MAX_MS, parsedRetryAfterMs));
    const smallJitter = Math.round(
      Math.min(500, clampedRetryAfter * 0.1) * Math.max(0, Math.min(1, randomFn()))
    );
    delayMs =
      consecutive429Count > 1
        ? Math.max(clampedRetryAfter + smallJitter, backoffWithJitterMs)
        : clampedRetryAfter + smallJitter;
  }

  stringCooldownUntil = Math.max(stringCooldownUntil, nowMs + delayMs);
  const retryAfterSeconds = Math.max(1, Math.ceil((stringCooldownUntil - nowMs) / 1000));
  return { retryAfterSeconds, cooldownUntil: stringCooldownUntil };
}

function resetString429Cooldown(): void {
  consecutive429Count = 0;
  stringCooldownUntil = 0;
}

async function fetchAndReadWithAbortTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  label: string,
  readBody: (response: Response) => Promise<T>,
  externalSignal?: AbortSignal,
  fetchImpl: typeof fetch = fetch
): Promise<{ response: Response; body: T | null }> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`${label} timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason ?? new Error(`${label} aborted by caller`));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new Error(`${label} aborted before start`);
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
    if (response.status === 429 || !response.ok) {
      // Cancel unread error body cleanly so sockets never hang open
      void response.body?.cancel?.().catch(() => {});
      return { response, body: null };
    }
    const body = await readBody(response);
    return { response, body };
  } catch (err) {
    if (timedOut) {
      throw new Error(`${label} timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function raceWithExternalAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    throw new Error('Request aborted');
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new Error('Request aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function stableSortObject(obj: Record<string, unknown>): Record<string, unknown> {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = obj[key];
  }
  return sorted;
}

export function buildNormalizedToolCacheKey(
  fnName: 'searchWebWithString' | 'fetchWebPageWithString',
  args: Record<string, unknown>
): string {
  if (fnName === 'searchWebWithString') {
    const normalizedQuery = collapseWhitespace(clampText(args.query, 300)).toLowerCase();
    const normalizedCountry =
      typeof args.country === 'string' && args.country.trim()
        ? args.country.trim().toUpperCase()
        : 'US';
    const normalizedLanguage =
      typeof args.language === 'string' && args.language.trim()
        ? args.language.trim().toLowerCase()
        : 'en';
    const rawLimit = typeof args.maxResults === 'number' ? args.maxResults : 5;
    const maxResults = Math.max(1, Math.min(8, Math.round(rawLimit)));
    return `${fnName}:${JSON.stringify(
      stableSortObject({
        query: normalizedQuery,
        country: normalizedCountry,
        language: normalizedLanguage,
        maxResults,
      })
    )}`;
  }

  const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
  const safe = validatePublicWebUrl(rawUrl);
  let normalizedUrl = rawUrl;
  if (safe) {
    safe.hash = '';
    normalizedUrl = safe.toString();
  }
  return `${fnName}:${JSON.stringify({ url: normalizedUrl })}`;
}

function getCachedStringResult<T extends StringSearchResponse | StringFetchResponse>(
  key: string,
  nowMs: number
): T | null {
  const entry = stringResultCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    stringResultCache.delete(key);
    return null;
  }
  // Refresh LRU order
  stringResultCache.delete(key);
  stringResultCache.set(key, entry);
  return { ...(entry.value as T), cached: true };
}

function setCachedStringResult(
  key: string,
  value: StringSearchResponse | StringFetchResponse,
  ttlMs: number,
  nowMs: number
): void {
  if (!value.ok) return;
  if (stringResultCache.has(key)) {
    stringResultCache.delete(key);
  }
  while (stringResultCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = stringResultCache.keys().next().value;
    if (!oldest) break;
    stringResultCache.delete(oldest);
  }
  stringResultCache.set(key, {
    value,
    expiresAt: nowMs + ttlMs,
  });
}

export async function searchWebWithString(
  params: {
    query: string;
    country?: string;
    language?: string;
    maxResults?: number;
  },
  deps: StringRequestDeps = {}
): Promise<StringSearchResponse> {
  const nowFn = deps.now ?? Date.now;
  const randomFn = deps.random ?? Math.random;
  const fetchImpl = deps.fetchImpl ?? fetch;

  const apiKey = getStringApiKey();
  if (!apiKey) {
    return {
      ok: false,
      zeroResults: true,
      results: [],
      statusCode: 503,
      error: 'STRING_API_KEY is not configured.',
    };
  }

  const query = collapseWhitespace(clampText(params.query, 300));
  if (!query) {
    return {
      ok: false,
      zeroResults: true,
      results: [],
      statusCode: 400,
      error: 'Search query is required.',
    };
  }

  const country = (params.country || 'US').trim().toUpperCase();
  const language = (params.language || 'en').trim().toLowerCase();
  const limit = Math.max(1, Math.min(8, Math.round(params.maxResults ?? 5)));
  const cacheKey = buildNormalizedToolCacheKey('searchWebWithString', {
    query,
    country,
    language,
    maxResults: limit,
  });

  const nowMs = nowFn();
  const cached = getCachedStringResult<StringSearchResponse>(cacheKey, nowMs);
  if (cached) {
    return cached;
  }

  const cooldown = getStringCooldownState(nowMs);
  if (cooldown.active) {
    return {
      ok: false,
      zeroResults: true,
      results: [],
      statusCode: 429,
      cooldownActive: true,
      recoverable: true,
      retryAfterSeconds: cooldown.retryAfterSeconds,
      error: `String Web Access is cooling down after rate limiting. Please retry in ${cooldown.retryAfterSeconds}s.`,
    };
  }

  const existingInFlight = stringInFlightRequests.get(cacheKey);
  if (existingInFlight) {
    const shared = (await raceWithExternalAbort(
      existingInFlight,
      deps.signal
    )) as StringSearchResponse;
    return { ...shared, coalesced: true };
  }

  const timeoutMs = getStringSearchTimeoutMs();
  const ttlMs = getStringSearchCacheTtlMs();

  const requestPromise = (async (): Promise<StringSearchResponse> => {
    try {
      const { response, body: payload } = await fetchAndReadWithAbortTimeout(
        `${STRING_API_BASE_URL}/v1/search`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query,
            engine: 'google',
            country,
            language,
          }),
        },
        timeoutMs,
        'String Web Search',
        async (res) =>
          (await res.json()) as {
            results?: Array<Record<string, unknown>>;
            zeroResults?: boolean;
          },
        undefined,
        fetchImpl
      );

      if (response.status === 429) {
        const retryHeader = response.headers.get('retry-after');
        const cd = activateString429Cooldown(retryHeader, nowFn(), randomFn);
        return {
          ok: false,
          zeroResults: true,
          results: [],
          statusCode: 429,
          cooldownActive: true,
          recoverable: true,
          retryAfterSeconds: cd.retryAfterSeconds,
          error: `String Web Search rate limited (HTTP 429). Retry after ${cd.retryAfterSeconds}s.`,
        };
      }

      if (!response.ok || !payload) {
        return {
          ok: false,
          zeroResults: true,
          results: [],
          statusCode: response.status,
          error: `String Web Search returned status ${response.status}`,
        };
      }

      resetString429Cooldown();

      const rawResults = Array.isArray(payload.results) ? payload.results : [];
      const results: StringSearchResultItem[] = rawResults
        .slice(0, limit)
        .map((item, idx) => ({
          position: typeof item.position === 'number' ? item.position : idx + 1,
          title: clampText(item.title, 180),
          url: typeof item.url === 'string' && validatePublicWebUrl(item.url) ? item.url : '',
          displayText: clampText(item.displayText, 180),
          snippet: clampText(item.snippet, 420),
          ...(typeof item.source === 'string' && item.source.trim()
            ? { source: clampText(item.source, 100) }
            : {}),
        }))
        .filter((r) => Boolean(r.title || r.snippet));

      const result: StringSearchResponse = {
        ok: true,
        zeroResults: Boolean(payload.zeroResults) || results.length === 0,
        results,
        statusCode: response.status,
      };
      setCachedStringResult(cacheKey, result, ttlMs, nowFn());
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('String Web Search error:', msg);
      const isTimeout = msg.toLowerCase().includes('timed out');
      return {
        ok: false,
        zeroResults: true,
        results: [],
        statusCode: isTimeout ? 504 : 502,
        error: isTimeout
          ? `String Web Search timed out after ${timeoutMs}ms.`
          : 'String Web Search unavailable.',
      };
    } finally {
      stringInFlightRequests.delete(cacheKey);
    }
  })();

  stringInFlightRequests.set(cacheKey, requestPromise);
  return raceWithExternalAbort(requestPromise, deps.signal);
}

export async function fetchWebPageWithString(
  params: {
    url: string;
  },
  deps: StringRequestDeps = {}
): Promise<StringFetchResponse> {
  const nowFn = deps.now ?? Date.now;
  const randomFn = deps.random ?? Math.random;
  const fetchImpl = deps.fetchImpl ?? fetch;

  const apiKey = getStringApiKey();
  if (!apiKey) {
    return {
      ok: false,
      url: params.url,
      statusCode: 503,
      markdown: '',
      error: 'STRING_API_KEY is not configured.',
    };
  }

  const safeUrl = validatePublicWebUrl(params.url);
  if (!safeUrl) {
    return {
      ok: false,
      url: params.url,
      statusCode: 400,
      markdown: '',
      error: 'Invalid or disallowed public URL.',
    };
  }

  const canonicalUrl = safeUrl.toString();
  const cacheKey = buildNormalizedToolCacheKey('fetchWebPageWithString', { url: canonicalUrl });
  const nowMs = nowFn();
  const cached = getCachedStringResult<StringFetchResponse>(cacheKey, nowMs);
  if (cached) {
    return cached;
  }

  const cooldown = getStringCooldownState(nowMs);
  if (cooldown.active) {
    return {
      ok: false,
      url: canonicalUrl,
      statusCode: 429,
      markdown: '',
      cooldownActive: true,
      recoverable: true,
      retryAfterSeconds: cooldown.retryAfterSeconds,
      error: `String Web Access is cooling down after rate limiting. Please retry in ${cooldown.retryAfterSeconds}s.`,
    };
  }

  const existingInFlight = stringInFlightRequests.get(cacheKey);
  if (existingInFlight) {
    const shared = (await raceWithExternalAbort(
      existingInFlight,
      deps.signal
    )) as StringFetchResponse;
    return { ...shared, coalesced: true };
  }

  const timeoutMs = getStringFetchTimeoutMs();
  const ttlMs = getStringFetchCacheTtlMs();

  const requestPromise = (async (): Promise<StringFetchResponse> => {
    try {
      const { response, body: parsedFetch } = await fetchAndReadWithAbortTimeout(
        `${STRING_API_BASE_URL}/v1/fetch`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: canonicalUrl,
            format: 'markdown',
            markdownMode: 'readable',
            mainContentOnly: true,
          }),
        },
        timeoutMs,
        'String Web Fetch',
        async (res) => {
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          let statusCode = res.status;
          let markdownText = '';
          if (contentType.includes('application/json')) {
            const json = (await res.json()) as { statusCode?: number; data?: unknown };
            if (typeof json.statusCode === 'number') {
              statusCode = json.statusCode;
            }
            if (typeof json.data === 'string') {
              markdownText = json.data;
            } else if (json.data != null) {
              markdownText = JSON.stringify(json.data);
            }
          } else {
            markdownText = await res.text();
          }
          return { statusCode, markdownText };
        },
        undefined,
        fetchImpl
      );

      if (response.status === 429) {
        const retryHeader = response.headers.get('retry-after');
        const cd = activateString429Cooldown(retryHeader, nowFn(), randomFn);
        return {
          ok: false,
          url: canonicalUrl,
          statusCode: 429,
          markdown: '',
          cooldownActive: true,
          recoverable: true,
          retryAfterSeconds: cd.retryAfterSeconds,
          error: `String Web Fetch rate limited (HTTP 429). Retry after ${cd.retryAfterSeconds}s.`,
        };
      }

      if (!response.ok || !parsedFetch) {
        return {
          ok: false,
          url: canonicalUrl,
          statusCode: response.status,
          markdown: '',
          error: `String Web Fetch returned status ${response.status}`,
        };
      }

      const { statusCode, markdownText } = parsedFetch;
      resetString429Cooldown();

      const ok = Boolean(markdownText.trim());
      const result: StringFetchResponse = {
        ok,
        url: canonicalUrl,
        statusCode,
        markdown: clampText(markdownText, 3500),
        ...(ok ? {} : { error: 'Fetched page contained no readable content.' }),
      };
      if (ok) {
        setCachedStringResult(cacheKey, result, ttlMs, nowFn());
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('String Web Fetch error:', msg);
      const isTimeout = msg.toLowerCase().includes('timed out');
      return {
        ok: false,
        url: canonicalUrl,
        statusCode: isTimeout ? 504 : 502,
        markdown: '',
        error: isTimeout
          ? `String Web Fetch timed out after ${timeoutMs}ms.`
          : 'String Web Fetch unavailable.',
      };
    } finally {
      stringInFlightRequests.delete(cacheKey);
    }
  })();

  stringInFlightRequests.set(cacheKey, requestPromise);
  return raceWithExternalAbort(requestPromise, deps.signal);
}

export const STRING_WEB_SEARCH_DECLARATION: FunctionDeclaration = {
  name: 'searchWebWithString',
  description:
    'Search the live web via String Web Access API when the user asks about or brings up current events, recent news, live facts (weather, prices, sports scores, recent releases, current public figures), specific verifiable real-world facts, or asks you to check/look up something online. Do NOT call this for casual personal opinions, feelings, small talk, or general timeless conversation.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Concise, targeted web search query in English.',
      },
    },
    required: ['query'],
  },
};

export const STRING_WEB_FETCH_DECLARATION: FunctionDeclaration = {
  name: 'fetchWebPageWithString',
  description:
    'Fetch and read readable markdown content from a specific public http/https webpage URL via String Web Access API when the user shares or asks about a specific URL.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: {
        type: Type.STRING,
        description: 'The exact public http:// or https:// URL to fetch.',
      },
    },
    required: ['url'],
  },
};

const TEMPORAL_OR_LOOKUP_CUE_RE =
  /(\b(latest|breaking news|news today|weather|forecast|temperature|stock price|stock market|exchange rate|bitcoin|crypto price|sports? score|standings|who won|world cup|champions league|olympics|election|prime minister|look up|lookup|search online|check online|google it|fact check|open now|release date|launched in|released in|current (president|ceo|leader|mayor|governor|king|queen|champion|price|rate|version)|price of|cost of|how much does .+ cost|today'?s (news|weather|score|game|match|price))\b|\b20(2[4-9]|3\d)\b|https?:\/\/)/i;

const CASUAL_SMALL_TALK_RE =
  /^(hi|hello|hey|good morning|good afternoon|good evening|how are you|how's it going|i'?m (good|fine|okay|great|tired|busy|doing well)|thanks|thank you|okay|ok|sure|sounds good|fair enough|i agree|me too|same here|not really|maybe|definitely|probably|got it|makes sense|nice|cool|awesome|haha|lol)[!.?\s]*$/i;

const FACTUAL_QUESTION_PATTERN_RE =
  /(\b(who is|who was|who won|what is the (capital|population|weather|score|price|latest|current)|what are the (latest|current)|what happened (in|to|with)|when did .+ (happen|start|end|release|win)|where is|how much (is|does|did)|how many (people|countries|goals)|tell me about|did .+ win|is .+ still)\b)/i;

export function shouldConsiderWebResearch(params: {
  userText: string;
  hasAudio: boolean;
  audioBase64Length?: number;
}): boolean {
  const cleaned = collapseWhitespace(params.userText || '');
  if (!cleaned) {
    // Never run a sequential pre-turn Gemini audio router call when no transcript cue is present.
    // Ordinary spoken turns skip String Web Access in 0ms and avoid duplicate audio transcription.
    return false;
  }
  if (TEMPORAL_OR_LOOKUP_CUE_RE.test(cleaned)) {
    return true;
  }
  if (CASUAL_SMALL_TALK_RE.test(cleaned)) {
    return false;
  }
  if (FACTUAL_QUESTION_PATTERN_RE.test(cleaned)) {
    return true;
  }
  const words = cleaned.split(' ').filter(Boolean);
  // Short casual comments or personal conversational turns without question marks or factual cues skip web routing
  if (words.length <= 4 && !cleaned.includes('?')) {
    return false;
  }
  // Skip ordinary conversational, opinion, and English-practice questions so normal AI Coach turns stay fast
  if (
    /^(what do you think|how about you|do you agree|why do you|what would you|have you ever|do you like|did you|are you|were you|would you|could you explain|can you explain|how was your|how do you feel|what does .+ mean|how do you say)\b/i.test(
      cleaned
    )
  ) {
    return false;
  }
  // Only allow general question-mark router checks when there is a specific capitalized entity beyond the first word
  if (cleaned.includes('?') && words.length >= 4) {
    const hasNonInitialProperNoun = words
      .slice(1)
      .some((w) => /^[A-Z][a-z]{2,}/.test(w.replace(/[^A-Za-z]/g, '')));
    return hasNonInitialProperNoun;
  }
  return false;
}

export async function resolveStringWebResearchContext(
  ai: GoogleGenAI,
  params: {
    userText: string;
    audioBase64?: string;
    mimeType?: string;
    historyLines: string;
    currentTopic: string;
    accent: string;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
    now?: () => number;
    random?: () => number;
  }
): Promise<WebResearchResolution | null> {
  if (!getStringApiKey()) {
    return null;
  }

  const nowMs = (params.now ?? Date.now)();
  if (getStringCooldownState(nowMs).active) {
    return null;
  }

  const hasAudio = Boolean(params.audioBase64 && params.audioBase64.length > 32);
  if (!params.userText && !hasAudio) {
    return null;
  }

  if (!shouldConsiderWebResearch({
    userText: params.userText,
    hasAudio,
    audioBase64Length: params.audioBase64?.length ?? 0,
  })) {
    return null;
  }

  const contextPrompt = `Conversation topic: ${params.currentTopic || 'Open conversation'}
Recent dialogue:
${params.historyLines ? params.historyLines.split('\n').slice(-6).join('\n') : '(Opening turn)'}
Student's latest message: "${params.userText}"

Decide whether answering accurately requires live web information or reading a shared URL.
- If YES (recent news, current events, live data, specific post-cutoff facts, prices, scores, releases, or an explicit URL/lookup request), call searchWebWithString or fetchWebPageWithString right now.
- If NO (ordinary personal chat, opinions, feelings, habits, timeless discussion), reply briefly with "NO_WEB_NEEDED".`;

  const initialContents = [{ role: 'user', parts: [{ text: contextPrompt }] }];
  let routerMs = 0;
  let stringApiMs = 0;
  let synthMs = 0;

  try {
    const routerController = new AbortController();
    const routerTimer = setTimeout(() => {
      routerController.abort(new Error('Gemini Web Research Detection timed out'));
    }, DEFAULT_ROUTER_TIMEOUT_MS);
    const onRouterAbort = () => routerController.abort(params.signal?.reason);
    if (params.signal) {
      if (params.signal.aborted) {
        clearTimeout(routerTimer);
        return null;
      }
      params.signal.addEventListener('abort', onRouterAbort, { once: true });
    }

    let detectRes;
    const routerStartMs = Date.now();
    try {
      detectRes = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: initialContents as never,
        config: {
          abortSignal: routerController.signal,
          systemInstruction:
            'You are a fast web-research router for an English conversation partner. Only invoke String web tools when fresh, external, or URL-specific facts would genuinely improve the reply.',
          tools: [
            {
              functionDeclarations: [
                STRING_WEB_SEARCH_DECLARATION,
                STRING_WEB_FETCH_DECLARATION,
              ],
            },
          ],
          maxOutputTokens: 320,
        },
      });
    } finally {
      routerMs = Date.now() - routerStartMs;
      clearTimeout(routerTimer);
      if (params.signal) {
        params.signal.removeEventListener('abort', onRouterAbort);
      }
    }

    const rawCalls = detectRes.functionCalls || [];
    if (rawCalls.length === 0) {
      return null;
    }

    const maxToolCalls = getStringMaxToolCalls();
    const country = params.accent === 'en-GB' ? 'GB' : 'US';
    const stringDeps: StringRequestDeps = {
      fetchImpl: params.fetchImpl,
      now: params.now,
      random: params.random,
      signal: params.signal,
    };

    const stringStartMs = Date.now();
    const uniqueExecutions = new Map<string, Promise<Record<string, unknown>>>();
    let executedToolCalls = 0;
    let deduplicatedToolCalls = 0;

    const callPromises = rawCalls.map((call) => {
      const args = (call.args || {}) as Record<string, unknown>;
      const callName = call.name || '';

      if (callName !== 'searchWebWithString' && callName !== 'fetchWebPageWithString') {
        return Promise.resolve({
          call,
          output: { ok: false, error: `Unknown tool: ${callName}` } as Record<string, unknown>,
        });
      }

      const dedupKey = buildNormalizedToolCacheKey(
        callName,
        callName === 'searchWebWithString'
          ? { query: args.query, country, language: 'en', maxResults: 5 }
          : { url: args.url }
      );

      const existingPromise = uniqueExecutions.get(dedupKey);
      if (existingPromise) {
        deduplicatedToolCalls += 1;
        return existingPromise.then((output) => ({ call, output }));
      }

      if (uniqueExecutions.size >= maxToolCalls) {
        return Promise.resolve({
          call,
          output: {
            ok: false,
            skipped: true,
            error: `Maximum of ${maxToolCalls} tool calls per request reached.`,
          } as Record<string, unknown>,
        });
      }

      executedToolCalls += 1;
      const execPromise: Promise<Record<string, unknown>> =
        callName === 'searchWebWithString'
          ? searchWebWithString(
              {
                query: typeof args.query === 'string' ? args.query : '',
                country,
                language: 'en',
                maxResults: 5,
              },
              stringDeps
            ).then((r) => r as unknown as Record<string, unknown>)
          : fetchWebPageWithString(
              { url: typeof args.url === 'string' ? args.url : '' },
              stringDeps
            ).then((r) => r as unknown as Record<string, unknown>);

      uniqueExecutions.set(dedupKey, execPromise);
      return execPromise.then((output) => ({ call, output }));
    });

    const executedOutputs = await Promise.all(callPromises);
    stringApiMs = Date.now() - stringStartMs;

    const sources: WebSource[] = [];
    for (const entry of executedOutputs) {
      const out = entry.output as {
        ok?: boolean;
        results?: StringSearchResultItem[];
        url?: string;
      };
      if (!out?.ok) continue;
      if (Array.isArray(out.results)) {
        for (const item of out.results) {
          if (item.url && item.title && !sources.some((s) => s.url === item.url)) {
            sources.push({ title: item.title, url: item.url });
          }
        }
      } else if (typeof out.url === 'string' && out.url && !sources.some((s) => s.url === out.url)) {
        sources.push({ title: out.url, url: out.url });
      }
    }

    const hasUsefulData = executedOutputs.some((entry) => {
      const out = entry.output as { ok?: boolean; results?: unknown[]; markdown?: string };
      return Boolean(
        out?.ok && ((Array.isArray(out.results) && out.results.length > 0) || out.markdown)
      );
    });
    if (!hasUsefulData) {
      return null;
    }

    const previousContent = detectRes.candidates?.[0]?.content;
    let brief = '';

    if (previousContent) {
      const synthStartMs = Date.now();
      const synthController = new AbortController();
      const synthTimer = setTimeout(() => {
        synthController.abort(new Error('Gemini Web Research Synthesis timed out'));
      }, DEFAULT_SYNTH_TIMEOUT_MS);
      const onSynthAbort = () => synthController.abort(params.signal?.reason);
      if (params.signal) {
        if (!params.signal.aborted) {
          params.signal.addEventListener('abort', onSynthAbort, { once: true });
        } else {
          synthController.abort(params.signal.reason);
        }
      }

      try {
        const functionResponseParts = executedOutputs.map((entry) => ({
          functionResponse: {
            ...(entry.call.id ? { id: entry.call.id } : {}),
            name: entry.call.name,
            response: { result: entry.output },
          },
        }));

        const synthRes = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: [
            ...initialContents,
            previousContent,
            {
              role: 'user',
              parts: functionResponseParts,
            },
          ] as never,
          config: {
            abortSignal: synthController.signal,
            systemInstruction:
              'Summarize only the verified facts returned by String Web Access in 2-5 concise, accurate bullet points with dates, figures, or names when present. Do not invent facts beyond the tool output.',
            maxOutputTokens: 450,
          },
        });
        brief = clampText(synthRes.text || '', 1400);
      } catch (synthErr) {
        console.warn(
          'String Web Research summary synthesis failed, using verified snippet brief:',
          synthErr instanceof Error ? synthErr.message : synthErr
        );
        brief = '';
      } finally {
        synthMs = Date.now() - synthStartMs;
        clearTimeout(synthTimer);
        if (params.signal) {
          params.signal.removeEventListener('abort', onSynthAbort);
        }
      }
    }

    if (!brief) {
      const fallbackSnippets = executedOutputs
        .flatMap((entry) => {
          const out = entry.output as {
            results?: StringSearchResultItem[];
            markdown?: string;
            url?: string;
          };
          if (Array.isArray(out.results)) {
            return out.results.slice(0, 4).map((r) => `- ${r.title}: ${r.snippet}`);
          }
          if (out.markdown) {
            return [`- From ${out.url}: ${clampText(out.markdown, 600)}`];
          }
          return [];
        })
        .join('\n');
      brief = clampText(fallbackSnippets, 1400);
    }

    if (!brief) {
      return null;
    }

    return {
      brief,
      sources: sources.slice(0, 4),
      executedToolCalls,
      deduplicatedToolCalls,
      timingsMs: {
        routerMs,
        stringApiMs,
        synthMs,
      },
    };
  } catch (err) {
    console.warn(
      'String Web Research resolution skipped:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

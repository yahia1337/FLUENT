import crypto from 'crypto';

export const ALLOWED_AUDIO_BASE_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/flac',
]);

export const MAX_AUDIO_BASE64_CHARS = 11_000_000; // ~8 MB decoded limit
export const MAX_AUDIO_DECODED_BYTES = 8 * 1024 * 1024;
export const MIN_AUDIO_DECODED_BYTES = 200;

export function isValidConfiguredApiKey(
  raw: string | undefined,
  extraPlaceholders: string[] = []
): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 12 || /\s/.test(trimmed)) {
    return false;
  }
  const upper = trimmed.toUpperCase();
  const blocked = new Set([
    'MY_GEMINI_API_KEY',
    'MY_STRING_API_KEY',
    'YOUR_API_KEY',
    'YOUR_GEMINI_API_KEY',
    'REPLACE_ME',
    'CHANGEME',
    'UNDEFINED',
    'NULL',
    ...extraPlaceholders.map((p) => p.toUpperCase()),
  ]);
  if (blocked.has(upper)) {
    return false;
  }
  if (/^<.*>$/.test(trimmed) || /^YOUR_.*_KEY$/i.test(trimmed) || /^MY_.*_KEY$/i.test(trimmed)) {
    return false;
  }
  return true;
}

export function validateAndNormalizeAudioMimeType(
  raw: unknown
): { ok: true; mimeType: string } | { ok: false; status: number; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, mimeType: 'audio/webm' };
  }
  if (typeof raw !== 'string') {
    return {
      ok: false,
      status: 400,
      error: 'Unsupported audio format. mimeType must be a valid audio MIME string.',
    };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { ok: true, mimeType: 'audio/webm' };
  }
  if (trimmed.length > 96 || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+(?:\s*;\s*codecs=[a-z0-9.,_-]+)?$/i.test(trimmed)) {
    return {
      ok: false,
      status: 400,
      error: 'Malformed audio MIME type format.',
    };
  }

  const baseMime = trimmed.split(';')[0].trim();
  if (!ALLOWED_AUDIO_BASE_MIMES.has(baseMime)) {
    return {
      ok: false,
      status: 400,
      error: `Unsupported audio format "${baseMime}". Supported audio formats: WebM, OGG, MP4/M4A, MP3/MPEG, WAV, AAC, or FLAC.`,
    };
  }

  if (baseMime === 'audio/x-m4a' || baseMime === 'audio/m4a') {
    return { ok: true, mimeType: 'audio/mp4' };
  }
  if (baseMime === 'audio/x-wav' || baseMime === 'audio/wave') {
    return { ok: true, mimeType: 'audio/wav' };
  }
  if (baseMime === 'audio/mp3') {
    return { ok: true, mimeType: 'audio/mpeg' };
  }
  return { ok: true, mimeType: baseMime };
}

function matchesContainerHeader(buf: Buffer, normalizedMime: string): boolean {
  if (buf.length < 12) return false;
  const b0 = buf[0];
  const b1 = buf[1];
  const b2 = buf[2];
  const b3 = buf[3];

  if (normalizedMime === 'audio/webm') {
    // EBML header: 1A 45 DF A3
    return b0 === 0x1a && b1 === 0x45 && b2 === 0xdf && b3 === 0xa3;
  }
  if (normalizedMime === 'audio/ogg') {
    // OggS
    return b0 === 0x4f && b1 === 0x67 && b2 === 0x67 && b3 === 0x53;
  }
  if (normalizedMime === 'audio/wav') {
    // RIFF....WAVE
    return (
      b0 === 0x52 &&
      b1 === 0x49 &&
      b2 === 0x46 &&
      b3 === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x41 &&
      buf[10] === 0x56 &&
      buf[11] === 0x45
    );
  }
  if (normalizedMime === 'audio/mp4') {
    // ISO BMFF ftyp box at offset 4
    return buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70;
  }
  if (normalizedMime === 'audio/flac') {
    // fLaC
    return b0 === 0x66 && b1 === 0x4c && b2 === 0x61 && b3 === 0x43;
  }
  return true;
}

function looksLikeTextOrHtmlPrefix(buf: Buffer): boolean {
  const head = buf.subarray(0, 16).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<html') || head.startsWith('<!doc') || head.startsWith('<?xml') || head.startsWith('{"');
}

export function validateAudioBase64PayloadServer(
  audioBase64: string,
  normalizedMime?: string
): { ok: true; byteLength: number } | { ok: false; status: number; error: string } {
  if (!audioBase64) return { ok: true, byteLength: 0 };
  if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
    return {
      ok: false,
      status: 413,
      error: 'Audio recording is too large (max 8 MB). Please keep voice clips shorter and try again.',
    };
  }
  const compact = audioBase64.replace(/\s+/g, '');
  if (compact.length < 32 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 === 1) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid or incomplete audio recording payload. Please record again or type your message.',
    };
  }
  const decoded = Buffer.from(compact, 'base64');
  if (decoded.length < MIN_AUDIO_DECODED_BYTES) {
    return {
      ok: false,
      status: 400,
      error: 'Audio recording was too short or empty. Please speak clearly into your microphone.',
    };
  }
  if (decoded.length > MAX_AUDIO_DECODED_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'Audio recording exceeds the 8 MB limit. Please record a shorter clip.',
    };
  }

  let hasNonZeroByte = false;
  const sampleLimit = Math.min(decoded.length, 4096);
  for (let i = 0; i < sampleLimit; i++) {
    if (decoded[i] !== 0) {
      hasNonZeroByte = true;
      break;
    }
  }
  if (!hasNonZeroByte) {
    return {
      ok: false,
      status: 400,
      error: 'Audio recording appears blank or corrupted. Please check your microphone and record again.',
    };
  }

  if (looksLikeTextOrHtmlPrefix(decoded)) {
    return {
      ok: false,
      status: 400,
      error: 'Audio payload is corrupted or not a valid audio stream.',
    };
  }

  if (
    normalizedMime &&
    (normalizedMime === 'audio/webm' ||
      normalizedMime === 'audio/ogg' ||
      normalizedMime === 'audio/wav' ||
      normalizedMime === 'audio/mp4' ||
      normalizedMime === 'audio/flac') &&
    !matchesContainerHeader(decoded, normalizedMime)
  ) {
    return {
      ok: false,
      status: 400,
      error: `Recorded audio bytes do not match declared format (${normalizedMime}). Please record again.`,
    };
  }

  return { ok: true, byteLength: decoded.length };
}

export class MalformedAiResponseError extends Error {
  status = 502;
  code = 'MALFORMED_AI_RESPONSE';
  constructor(message = 'AI Coach returned an unexpected or incomplete response. Please try again.') {
    super(message);
    this.name = 'MalformedAiResponseError';
  }
}

function extractBalancedJsonObjects(text: string): string[] {
  const candidates: string[] = [];
  let inString = false;
  let escaped = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && start !== -1) {
          candidates.push(text.slice(start, i + 1));
          start = -1;
        }
      }
    }
  }
  return candidates;
}

function sanitizeMinorJsonQuirks(jsonCandidate: string): string {
  // 1. Escape raw literal control characters (newlines/tabs) inside double-quoted JSON strings
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonCandidate.length; i++) {
    const ch = jsonCandidate[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }

  // 2. Strip trailing commas before '}' or ']' outside string literals
  let noTrailingComma = '';
  inString = false;
  escaped = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inString) {
      noTrailingComma += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      noTrailingComma += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j++;
      if (out[j] === '}' || out[j] === ']') {
        continue;
      }
    }
    noTrailingComma += ch;
  }

  return noTrailingComma;
}

export function parseAiJsonObjectStrict(rawText: string): Record<string, unknown> {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new MalformedAiResponseError('AI Coach returned an empty response. Please try again.');
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const clean = (fenceMatch?.[1] ?? trimmed)
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParseObject = (candidate: string): Record<string, unknown> => {
    const parsed = JSON.parse(candidate) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new MalformedAiResponseError('AI Coach response format was invalid. Please try again.');
    }
    return parsed as Record<string, unknown>;
  };

  try {
    return tryParseObject(clean);
  } catch (err) {
    if (err instanceof MalformedAiResponseError) throw err;

    // Try sanitized full payload first if it parses directly as a single JSON object
    const sanitizedFull = sanitizeMinorJsonQuirks(clean);
    if (sanitizedFull !== clean) {
      try {
        return tryParseObject(sanitizedFull);
      } catch (sErr) {
        if (sErr instanceof MalformedAiResponseError) throw sErr;
      }
    }

    // Extract balanced {...} blocks cleanly even if wrapped in prose or followed by stray braces
    const candidates = extractBalancedJsonObjects(clean);
    for (const candidate of candidates) {
      try {
        return tryParseObject(candidate);
      } catch (cErr) {
        if (cErr instanceof MalformedAiResponseError) throw cErr;
        try {
          return tryParseObject(sanitizeMinorJsonQuirks(candidate));
        } catch {
          // Try next balanced candidate
        }
      }
    }

    throw new MalformedAiResponseError();
  }
}

export interface ParsedGeminiError {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
  retryAfterSeconds?: number;
}

function extractRetrySecondsFromMessage(msg: string): number | undefined {
  const match = msg.match(/retry(?:\s+in|\s+after)?\s+(\d+(?:\.\d+)?)\s*s/i);
  if (!match) return undefined;
  const secs = Math.ceil(Number(match[1]));
  if (!Number.isFinite(secs) || secs <= 0) return undefined;
  return Math.max(1, Math.min(120, secs));
}

export function classifyGeminiError(err: unknown): ParsedGeminiError {
  if (err instanceof MalformedAiResponseError) {
    return {
      status: 502,
      code: err.code,
      message: err.message,
      retryable: false,
    };
  }

  const rawMsg = err instanceof Error ? err.message : String(err);
  const errObj =
    typeof err === 'object' && err !== null ? (err as { status?: unknown; code?: unknown; name?: unknown }) : {};
  const numericStatus = typeof errObj.status === 'number' ? errObj.status : undefined;
  const upperMsg = rawMsg.toUpperCase();

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID') ||
    upperMsg.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      code: 'GEMINI_AUTH_ERROR',
      message:
        'Gemini API key is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }

  if (
    numericStatus === 429 ||
    upperMsg.includes('RESOURCE_EXHAUSTED') ||
    upperMsg.includes('QUOTA EXCEEDED') ||
    upperMsg.includes('RATE LIMIT') ||
    /\b429\b/.test(rawMsg)
  ) {
    const retryAfterSeconds = extractRetrySecondsFromMessage(rawMsg) ?? 15;
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message:
        'AI Coach quota or rate limit reached. Please wait briefly before retrying, or verify your API billing/tier in Settings > Secrets.',
      retryable: false,
      retryAfterSeconds,
    };
  }

  if (
    numericStatus === 504 ||
    errObj.name === 'TimeoutError' ||
    upperMsg.includes('TIMED OUT') ||
    upperMsg.includes('DEADLINE_EXCEEDED') ||
    upperMsg.includes('ETIMEDOUT')
  ) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      message: 'AI Coach took too long to respond and timed out. Please try again.',
      retryable: true,
    };
  }

  if (numericStatus === 404 || upperMsg.includes('NOT_FOUND') || upperMsg.includes('IS NOT FOUND FOR API VERSION')) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      message: 'Requested AI model is temporarily unavailable. Please retry in a moment.',
      retryable: true,
    };
  }

  if (numericStatus === 400 || upperMsg.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'INVALID_AI_REQUEST',
      message: 'AI request payload or audio format was rejected. Please verify your input and try again.',
      retryable: false,
    };
  }

  if (
    numericStatus === 503 ||
    numericStatus === 502 ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('ECONNRESET') ||
    upperMsg.includes('ECONNREFUSED') ||
    upperMsg.includes('FETCH FAILED') ||
    /\b503\b/.test(rawMsg) ||
    /\b502\b/.test(rawMsg)
  ) {
    return {
      status: 503,
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'AI coaching service is temporarily busy. Please retry in a few moments.',
      retryable: true,
    };
  }

  return {
    status: 500,
    code: 'GEMINI_REQUEST_FAILED',
    message: 'AI coaching request failed. Please try again.',
    retryable: false,
  };
}

export function isAbortLikeError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'object' && 'name' in err && (err as { name?: unknown }).name === 'AbortError') {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /client disconnected|aborted/i.test(msg);
}

export async function runWithControlledRetry<T>(params: {
  operation: (attempt: number) => Promise<T>;
  maxRetries?: number;
  baseDelayMs?: number;
  maxJitterMs?: number;
  signal?: AbortSignal;
  shouldRetry?: (err: unknown, elapsedMs: number) => boolean;
}): Promise<T> {
  const maxRetries = Math.max(0, Math.min(3, params.maxRetries ?? 1));
  const baseDelayMs = Math.max(50, params.baseDelayMs ?? 250);
  const maxJitterMs = Math.max(0, params.maxJitterMs ?? 200);

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (params.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const startMs = Date.now();
    try {
      return await params.operation(attempt);
    } catch (err) {
      lastError = err;
      const elapsedMs = Date.now() - startMs;
      if (isAbortLikeError(err) || params.signal?.aborted) {
        throw err;
      }
      const classified = classifyGeminiError(err);
      const retryAllowed = params.shouldRetry
        ? params.shouldRetry(err, elapsedMs)
        : classified.retryable && classified.status !== 504;

      if (attempt >= maxRetries || !retryAllowed) {
        throw err;
      }

      const jitter = maxJitterMs > 0 ? Math.floor(Math.random() * maxJitterMs) : 0;
      // If 503 high demand spike, use longer backoff to allow demand spike to clear
      const multiplier = classified.status === 503 ? 2.5 : 1;
      const delayMs = Math.round(baseDelayMs * Math.pow(2, attempt) * multiplier) + jitter;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          params.signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delayMs);
        const onAbort = () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        params.signal?.addEventListener('abort', onAbort, { once: true });
      });
    }
  }
  throw lastError;
}

export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: { windowMs: number; maxRequests: number; maxBuckets?: number }) {
    this.windowMs = Math.max(1000, options.windowMs);
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxBuckets = Math.max(100, options.maxBuckets ?? 5000);
  }

  check(
    key: string,
    nowMs = Date.now()
  ): { allowed: boolean; limit: number; remaining: number; retryAfterSeconds: number } {
    const cutoff = nowMs - this.windowMs;
    const prev = this.buckets.get(key) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldestInWindow = active[0] ?? nowMs;
      const retryMs = Math.max(1000, oldestInWindow + this.windowMs - nowMs);
      this.buckets.set(key, active);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryMs / 1000),
      };
    }

    active.push(nowMs);
    if (!this.buckets.has(key) && this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey) this.buckets.delete(oldestKey);
    }
    this.buckets.set(key, active);

    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }
}

export class BoundedKeyTtlCache {
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly entries = new Map<string, number>();

  constructor(ttlMs: number, maxEntries = 2000) {
    this.ttlMs = Math.max(1000, ttlMs);
    this.maxEntries = Math.max(50, maxEntries);
  }

  has(key: string, nowMs = Date.now()): boolean {
    const exp = this.entries.get(key);
    if (!exp) return false;
    if (exp <= nowMs) {
      this.entries.delete(key);
      return false;
    }
    return true;
  }

  set(key: string, nowMs = Date.now()): void {
    if (this.entries.size >= this.maxEntries) {
      for (const [k, exp] of this.entries.entries()) {
        if (exp <= nowMs) this.entries.delete(k);
      }
      while (this.entries.size >= this.maxEntries) {
        const oldest = this.entries.keys().next().value;
        if (!oldest) break;
        this.entries.delete(oldest);
      }
    }
    this.entries.set(key, nowMs + this.ttlMs);
  }
}

export function hashPayloadDigest(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}

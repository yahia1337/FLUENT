import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, getAppCheckTokenHeader, storage } from './firebase';
import { createIdempotencyKey } from './validation';
import {
  AccentCode,
  CefrLevel,
  EssayStyle,
  LearningMaterial,
  ReadingLiveAnalyzeResponse,
  ReadingPassagePrepResponse,
  SpeakingTurnFeedback,
  VocabularyNote,
  WebSource,
  WritingAiAnalysis,
  WritingType,
} from '../types';
import { sanitizeWebSources } from './webSources';

export { sanitizeWebSources };

const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

const DEFAULT_API_TIMEOUT_MS = 45000;
let preferSameOriginFallback = false;

function isExternalApiBaseDifferentFromOrigin(): boolean {
  if (!API_BASE_URL || typeof window === 'undefined') return false;
  try {
    return new URL(API_BASE_URL).origin !== window.location.origin;
  } catch (err) {
    console.warn('Invalid VITE_API_BASE_URL configured:', err);
    return false;
  }
}

export function resolveApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (!API_BASE_URL || (preferSameOriginFallback && isExternalApiBaseDifferentFromOrigin())) {
    return normalizedPath;
  }
  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiHttpError extends Error {
  status: number;
  retryAfterSeconds?: number;
  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    if (typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
}

export function isNonRetryableStreamStatus(status: number): boolean {
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409 ||
    status === 413 ||
    status === 422 ||
    status === 429
  );
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to access AI coaching.');
  }
  return user.getIdToken();
}

async function getProtectedHeaders(
  extra?: Record<string, string>,
  forceRefreshAppCheck = false
): Promise<Record<string, string>> {
  const [token, appCheckHeader] = await Promise.all([
    getBearerToken(),
    getAppCheckTokenHeader(forceRefreshAppCheck),
  ]);
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...appCheckHeader,
    ...extra,
  };
}

interface ApiErrorPayload {
  error?: string;
  code?: string;
  retryAfterSeconds?: number;
}

function parseRetryAfterSeconds(res: Response, data?: ApiErrorPayload): number | undefined {
  if (typeof data?.retryAfterSeconds === 'number' && Number.isFinite(data.retryAfterSeconds) && data.retryAfterSeconds > 0) {
    return Math.ceil(data.retryAfterSeconds);
  }
  const headerVal = res.headers.get('retry-after');
  if (!headerVal) return undefined;
  const numeric = Number(headerVal);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric);
  }
  return undefined;
}

function defaultStatusMessage(status: number, fallback: string, retryAfterSeconds?: number): string {
  if (status === 401) return 'Session verification failed. Please refresh Fluentra and sign in again.';
  if (status === 403) return 'Access denied or AI credentials rejected. Please check permissions and try again.';
  if (status === 408 || status === 504) return 'The AI service took too long to respond. Please try again.';
  if (status === 413) return 'Audio recording is too large. Please keep voice clips shorter and try again.';
  if (status === 429) {
    return retryAfterSeconds
      ? `AI rate limit or quota reached. Please wait about ${retryAfterSeconds}s before trying again.`
      : 'AI coaching rate limit reached briefly. Please try again in a moment.';
  }
  if (status === 502) return 'AI Coach returned an incomplete response. Please try again.';
  if (status >= 500) return 'AI coaching service is temporarily unavailable. Please try again shortly.';
  return fallback;
}

async function parseJsonResponseSafe<T>(
  res: Response,
  fallbackError = 'Request failed. Please try again.'
): Promise<{ data: T & ApiErrorPayload; isJson: boolean }> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text();
  const retryAfter = parseRetryAfterSeconds(res);
  if (!rawText) {
    return {
      data: (res.ok ? {} : { error: defaultStatusMessage(res.status, fallbackError, retryAfter), retryAfterSeconds: retryAfter }) as T &
        ApiErrorPayload,
      isJson: contentType.includes('application/json'),
    };
  }
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        data: {
          error: defaultStatusMessage(res.status, fallbackError, retryAfter),
          retryAfterSeconds: retryAfter,
        } as T & ApiErrorPayload,
        isJson: false,
      };
    }
    return { data: parsed as T & ApiErrorPayload, isJson: true };
  } catch (parseErr) {
    console.warn(`Non-JSON response received from ${res.url || 'API'} (status ${res.status}):`, parseErr);
    return {
      data: {
        error: defaultStatusMessage(res.status, fallbackError, retryAfter),
        retryAfterSeconds: retryAfter,
      } as T & ApiErrorPayload,
      isJson: false,
    };
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_API_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      globalThis.clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut && !(externalSignal?.aborted)) {
      throw new Error('Network request timed out before reaching the AI Coach.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function readStreamChunkWithIdleTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  idleTimeoutMs: number,
  signal?: AbortSignal
): Promise<ReadableStreamReadResult<Uint8Array>> {
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) => {
        idleTimer = globalThis.setTimeout(() => {
          timedOut = true;
          try {
            void reader.cancel().catch(() => {});
          } catch {
            // ignore
          }
          reject(new Error(`Stream read timed out after ${idleTimeoutMs}ms`));
        }, idleTimeoutMs);
      }),
    ]);
  } catch (err) {
    if (timedOut && !(signal?.aborted)) {
      throw new Error(`Stream read timed out after ${idleTimeoutMs}ms`);
    }
    throw err;
  } finally {
    if (idleTimer !== undefined) {
      globalThis.clearTimeout(idleTimer);
    }
  }
}

function isAppCheckAuthFailure(status: number, data: ApiErrorPayload): boolean {
  if (status !== 401) return false;
  if (data.code === 'APP_CHECK_REQUIRED' || data.code === 'APP_CHECK_INVALID') {
    return true;
  }
  return typeof data.error === 'string' && data.error.includes('App Check');
}

function isTransientTransportOrGatewayError(err: unknown): boolean {
  if ((err as Error)?.name === 'AbortError') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return err instanceof TypeError || (err instanceof Error && err.message.toLowerCase().includes('timed out'));
}

async function postWithOriginFallback<T>(
  apiPath: string,
  headers: Record<string, string>,
  body: string,
  signal?: AbortSignal,
  defaultError?: string,
  timeoutMs?: number
): Promise<{ res: Response; data: T & ApiErrorPayload; isJson: boolean; usedUrl: string }> {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const targetUrl = resolveApiUrl(normalizedPath);
  const canFallbackSameOrigin =
    isExternalApiBaseDifferentFromOrigin() && targetUrl !== normalizedPath;

  try {
    const res = await fetchWithTimeout(
      targetUrl,
      {
        method: 'POST',
        headers,
        body,
        signal,
      },
      timeoutMs
    );
    const parsed = await parseJsonResponseSafe<T>(res, defaultError);

    if (canFallbackSameOrigin && !parsed.isJson) {
      const localRes = await fetchWithTimeout(
        normalizedPath,
        {
          method: 'POST',
          headers,
          body,
          signal,
        },
        timeoutMs
      );
      const localParsed = await parseJsonResponseSafe<T>(localRes, defaultError);
      if (localParsed.isJson) {
        preferSameOriginFallback = true;
        return {
          res: localRes,
          data: localParsed.data,
          isJson: true,
          usedUrl: normalizedPath,
        };
      }
    }

    return { res, data: parsed.data, isJson: parsed.isJson, usedUrl: targetUrl };
  } catch (err) {
    if (canFallbackSameOrigin && isTransientTransportOrGatewayError(err)) {
      const localRes = await fetchWithTimeout(
        normalizedPath,
        {
          method: 'POST',
          headers,
          body,
          signal,
        },
        timeoutMs
      );
      const localParsed = await parseJsonResponseSafe<T>(localRes, defaultError);
      if (localParsed.isJson) {
        preferSameOriginFallback = true;
        return {
          res: localRes,
          data: localParsed.data,
          isJson: true,
          usedUrl: normalizedPath,
        };
      }
    }
    throw err;
  }
}

async function protectedPostJson<T>(
  apiPath: string,
  payload: unknown,
  options?: {
    idempotencyKey?: string;
    signal?: AbortSignal;
    defaultError?: string;
    timeoutMs?: number;
  }
): Promise<{ res: Response; data: T & ApiErrorPayload; isJson: boolean }> {
  const extraHeaders = options?.idempotencyKey
    ? { 'X-Idempotency-Key': options.idempotencyKey }
    : undefined;
  const serializedBody = JSON.stringify(payload);

  let headers = await getProtectedHeaders(extraHeaders, false);
  let attempt = await postWithOriginFallback<T>(
    apiPath,
    headers,
    serializedBody,
    options?.signal,
    options?.defaultError,
    options?.timeoutMs
  );

  // Retry once with a freshly minted App Check token to avoid blocking students on stale/expired tokens
  if (isAppCheckAuthFailure(attempt.res.status, attempt.data)) {
    headers = await getProtectedHeaders(extraHeaders, true);
    const refreshedRes = await fetchWithTimeout(
      attempt.usedUrl,
      {
        method: 'POST',
        headers,
        body: serializedBody,
        signal: options?.signal,
      },
      options?.timeoutMs
    );
    const refreshedParsed = await parseJsonResponseSafe<T>(
      refreshedRes,
      options?.defaultError
    );
    attempt = {
      res: refreshedRes,
      data: refreshedParsed.data,
      isJson: refreshedParsed.isJson,
      usedUrl: attempt.usedUrl,
    };
  }

  return { res: attempt.res, data: attempt.data, isJson: attempt.isJson };
}

export interface SpeakingStartRequest {
  cefrLevel: CefrLevel;
  accent: AccentCode;
  includeVoiceAudio?: boolean;
  avoidTopics?: string[];
  practiceFocus?: string;
}

export interface SpeakingStartResponse {
  openingLine: string;
  topicLabel: string;
  audioWavBase64: string | null;
}

export async function startAutonomousSpeakingSession(
  payload: SpeakingStartRequest,
  signal?: AbortSignal
): Promise<SpeakingStartResponse> {
  const { res, data, isJson } = await protectedPostJson<SpeakingStartResponse>(
    '/api/ai/speaking/start',
    payload,
    { idempotencyKey: createIdempotencyKey('spkstart'), signal, timeoutMs: 35000 }
  );
  if (!res.ok || !isJson || typeof data?.openingLine !== 'string' || !data.openingLine.trim()) {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data?.error || defaultStatusMessage(status, 'Unable to start autonomous conversation.', retryAfter),
      status,
      retryAfter
    );
  }
  return {
    openingLine: data.openingLine.trim(),
    topicLabel: typeof data.topicLabel === 'string' && data.topicLabel.trim()
      ? data.topicLabel.trim()
      : 'Live Conversation',
    audioWavBase64: data.audioWavBase64 || null,
  };
}

export interface SpeakingTurnRequest {
  cefrLevel: CefrLevel;
  accent: AccentCode;
  userMessage?: string;
  audioBase64?: string;
  mimeType?: string;
  includeVoiceAudio?: boolean;
  currentTopic?: string;
  avoidTopics?: string[];
  turnCount?: number;
  history: Array<{ role: 'student' | 'assistant'; text: string }>;
}

export type VoiceProcessingStage =
  | 'uploading'
  | 'analyzing'
  | 'generating'
  | 'complete';

export interface SpeakingTurnResponse {
  transcript: string;
  feedback: SpeakingTurnFeedback;
  audioWavBase64: string | null;
  webSources?: WebSource[];
  stageTimingsMs?: Record<string, number>;
}

export async function sendSpeakingTurn(
  payload: SpeakingTurnRequest,
  retries = 2,
  signal?: AbortSignal,
  idempotencyKey?: string
): Promise<SpeakingTurnResponse> {
  const resolvedKey = idempotencyKey || createIdempotencyKey('spkturn');
  let lastErr: Error = new Error('Unable to process speaking turn.');
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const { res, data, isJson } = await protectedPostJson<SpeakingTurnResponse>(
        '/api/ai/speaking/voice-turn',
        payload,
        { idempotencyKey: resolvedKey, signal, timeoutMs: 28000 }
      );
      if (!res.ok || !isJson || !data?.feedback || typeof data.feedback !== 'object') {
        const retryAfter = parseRetryAfterSeconds(res, data);
        const status = res.ok ? 502 : res.status;
        throw new ApiHttpError(
          data?.error || defaultStatusMessage(status, 'AI Coach returned an unexpected response.', retryAfter),
          status,
          retryAfter
        );
      }
      const webSources = sanitizeWebSources(data.webSources);
      return {
        ...data,
        ...(webSources.length > 0 ? { webSources } : {}),
      };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
      lastErr = err instanceof Error ? err : new Error(String(err));
      const isNonRetryableClientErr =
        err instanceof ApiHttpError &&
        err.status >= 400 &&
        err.status < 500 &&
        err.status !== 408;
      if (isNonRetryableClientErr || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        throw lastErr;
      }
      if (attempt < retries) {
        const delayMs = 450 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
    }
  }
  throw lastErr;
}

export async function getLiveTranscribeWsUrl(): Promise<string> {
  const token = await getBearerToken();
  const path = `/api/ws/transcribe?token=${encodeURIComponent(token)}`;
  if (typeof window === 'undefined') return '';
  if (API_BASE_URL && !preferSameOriginFallback) {
    try {
      const apiUrl = new URL(API_BASE_URL);
      const wsProto = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${apiUrl.host}${path}`;
    } catch (err) {
      console.warn('Invalid VITE_API_BASE_URL for WebSocket, falling back to same-origin:', err);
    }
  }
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${window.location.host}${path}`;
}

export interface SpeakingTurnStreamHandlers {
  onStage?: (stage: 'analyzing' | 'generating') => void;
  onTranscript?: (transcript: string) => void;
  onReply: (ev: {
    transcript: string;
    assistantReply: string;
    followUpQuestion: string;
  }) => void;
  onAudioChunk?: (pcmBase64: string) => void;
  onCachedWav?: (audioWavBase64: string) => void;
  onAudioEnd?: () => void;
  onAudioFallback?: () => void;
  onFeedback: (ev: {
    transcript: string;
    feedback: SpeakingTurnFeedback;
    webSources?: WebSource[];
  }) => void;
  onDone?: (ev: { stageTimingsMs?: Record<string, number> }) => void;
}

export async function sendSpeakingTurnStream(
  payload: SpeakingTurnRequest & { includeVoiceStream?: boolean },
  handlers: SpeakingTurnStreamHandlers,
  signal?: AbortSignal,
  idempotencyKey?: string
): Promise<boolean> {
  const extraHeaders = idempotencyKey
    ? { 'X-Idempotency-Key': idempotencyKey }
    : undefined;
  let headers = await getProtectedHeaders(extraHeaders, false);
  const normalizedPath = '/api/ai/speaking/voice-turn-stream';
  const targetUrl = resolveApiUrl(normalizedPath);
  const canFallbackSameOrigin =
    isExternalApiBaseDifferentFromOrigin() && targetUrl !== normalizedPath;
  const serializedBody = JSON.stringify(payload);

  const tryFetch = async (url: string, reqHeaders: Record<string, string>) =>
    fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: reqHeaders,
        body: serializedBody,
        signal,
      },
      12000
    );

  const fetchStreamResponse = async (url: string): Promise<Response | null> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await tryFetch(url, headers);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
          throw err;
        }
        if (!isTransientTransportOrGatewayError(err)) {
          throw err;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
        return null;
      }
    }
    return null;
  };

  let res: Response | null = null;
  let activeUrl = targetUrl;
  try {
    res = await fetchStreamResponse(targetUrl);
    if (!res && canFallbackSameOrigin) {
      activeUrl = normalizedPath;
      res = await fetchStreamResponse(normalizedPath);
      if (res && res.ok && (res.headers.get('content-type') || '').toLowerCase().includes('ndjson')) {
        preferSameOriginFallback = true;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
      throw err;
    }
    return false;
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  if (!res) {
    return false;
  }

  let ct = (res.headers.get('content-type') || '').toLowerCase();
  if (canFallbackSameOrigin && (!res.ok || !ct.includes('ndjson')) && res.status >= 500) {
    const localRes = await fetchStreamResponse(normalizedPath).catch(() => null);
    if (localRes) {
      res = localRes;
      activeUrl = normalizedPath;
      ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('ndjson')) {
        preferSameOriginFallback = true;
      }
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  if (!res.ok) {
    const parsedErr = await parseJsonResponseSafe<ApiErrorPayload>(
      res,
      'Unable to process speaking turn.'
    );
    if (isAppCheckAuthFailure(res.status, parsedErr.data)) {
      headers = await getProtectedHeaders(extraHeaders, true);
      res = await tryFetch(activeUrl, headers);
      ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok) {
        const retriedErr = await parseJsonResponseSafe<ApiErrorPayload>(
          res,
          'Unable to process speaking turn.'
        );
        if (isNonRetryableStreamStatus(res.status)) {
          const retryAfter = parseRetryAfterSeconds(res, retriedErr.data);
          throw new ApiHttpError(
            retriedErr.data?.error || defaultStatusMessage(res.status, 'Unable to process speaking turn.', retryAfter),
            res.status,
            retryAfter
          );
        }
        return false;
      }
    } else if (isNonRetryableStreamStatus(res.status)) {
      const retryAfter = parseRetryAfterSeconds(res, parsedErr.data);
      throw new ApiHttpError(
        parsedErr.data?.error || defaultStatusMessage(res.status, 'Unable to process speaking turn.', retryAfter),
        res.status,
        retryAfter
      );
    } else {
      return false;
    }
  }

  if (!ct.includes('ndjson') || !res.body) {
    return false;
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  // Response headers arrived — audio upload completed and server speech analysis began
  handlers.onStage?.('analyzing');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedReply = false;
  let receivedFeedback = false;

  const onStreamAbort = () => {
    try {
      reader.cancel().catch(() => {});
    } catch {
      // ignore
    }
  };

  if (signal) {
    if (signal.aborted) {
      onStreamAbort();
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onStreamAbort, { once: true });
  }

  const streamErrorHolder: { current: ApiHttpError | null } = { current: null };

  const processLine = (line: string) => {
    if (signal?.aborted || streamErrorHolder.current) return;
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(trimmed) as Record<string, unknown>;
    } catch (lineErr) {
      console.warn('Malformed NDJSON stream line from voice-turn-stream:', lineErr);
      return;
    }
    if (signal?.aborted) return;
    const type = msg.type;
    if (type === 'stage') {
      if (msg.stage === 'analyzing_speech') {
        handlers.onStage?.('analyzing');
      } else if (msg.stage === 'generating_feedback') {
        handlers.onStage?.('generating');
      }
    } else if (type === 'transcript' && typeof msg.transcript === 'string') {
      handlers.onTranscript?.(msg.transcript);
    } else if (type === 'reply') {
      receivedReply = true;
      handlers.onStage?.('generating');
      handlers.onReply({
        transcript: typeof msg.transcript === 'string' ? msg.transcript : '',
        assistantReply: typeof msg.assistantReply === 'string' ? msg.assistantReply : '',
        followUpQuestion:
          typeof msg.followUpQuestion === 'string' ? msg.followUpQuestion : '',
      });
    } else if (type === 'audio' && typeof msg.pcmBase64 === 'string') {
      handlers.onAudioChunk?.(msg.pcmBase64);
    } else if (type === 'tts_wav' && typeof msg.audioWavBase64 === 'string') {
      handlers.onCachedWav?.(msg.audioWavBase64);
    } else if (type === 'audio_end') {
      handlers.onAudioEnd?.();
    } else if (type === 'audio_fallback') {
      handlers.onAudioFallback?.();
    } else if (type === 'feedback' && msg.feedback && typeof msg.feedback === 'object') {
      receivedFeedback = true;
      const webSources = sanitizeWebSources(msg.webSources);
      handlers.onFeedback({
        transcript: typeof msg.transcript === 'string' ? msg.transcript : '',
        feedback: msg.feedback as SpeakingTurnFeedback,
        ...(webSources.length > 0 ? { webSources } : {}),
      });
    } else if (type === 'done') {
      if (msg.stageTimingsMs && typeof msg.stageTimingsMs === 'object') {
        handlers.onDone?.({
          stageTimingsMs: msg.stageTimingsMs as Record<string, number>,
        });
      } else {
        handlers.onDone?.({});
      }
    } else if (type === 'error') {
      const errStatus = typeof msg.status === 'number' ? msg.status : 500;
      const retryAfter = typeof msg.retryAfterSeconds === 'number' ? msg.retryAfterSeconds : undefined;
      streamErrorHolder.current = new ApiHttpError(
        typeof msg.error === 'string' ? msg.error : defaultStatusMessage(errStatus, 'Unable to process speaking turn.', retryAfter),
        errStatus,
        retryAfter
      );
    }
  };

  try {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (streamErrorHolder.current) break;
      const { value, done } = await readStreamChunkWithIdleTimeout(reader, 12000, signal);
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nlIdx = buffer.indexOf('\n');
      while (nlIdx >= 0) {
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const line = buffer.slice(0, nlIdx);
        buffer = buffer.slice(nlIdx + 1);
        processLine(line);
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        if (streamErrorHolder.current) break;
        nlIdx = buffer.indexOf('\n');
      }
    }
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (buffer.trim() && !streamErrorHolder.current) {
      processLine(buffer);
    }
  } catch (readErr) {
    if ((readErr as Error)?.name === 'AbortError' || signal?.aborted) {
      throw (readErr instanceof Error ? readErr : new DOMException('Aborted', 'AbortError'));
    }
    console.warn('Stream reader encountered an interruption:', readErr);
    return false;
  } finally {
    if (signal) {
      signal.removeEventListener('abort', onStreamAbort);
    }
    if (signal?.aborted) {
      try {
        reader.cancel().catch(() => {});
      } catch {
        // ignore
      }
    }
  }

  if (streamErrorHolder.current) {
    if (!receivedReply && isNonRetryableStreamStatus(streamErrorHolder.current.status)) {
      throw streamErrorHolder.current;
    }
    if (!receivedReply) {
      console.warn(
        'Streaming speaking turn server error, falling back to REST turn:',
        streamErrorHolder.current.message
      );
      return false;
    }
  }

  return receivedReply && receivedFeedback;
}

export async function streamAiSpeechPcm(
  text: string,
  accent: AccentCode,
  handlers: {
    onPcmChunk: (chunk: Uint8Array) => void;
    onCachedWav: (wavBase64: string) => void;
  },
  signal?: AbortSignal,
  cefrLevel?: CefrLevel
): Promise<boolean> {
  if (signal?.aborted) return false;
  try {
    const headers = await getProtectedHeaders();
    if (signal?.aborted) return false;
      const res = await fetchWithTimeout(
      resolveApiUrl('/api/ai/speaking/tts-stream'),
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, accent, ...(cefrLevel ? { cefrLevel } : {}) }),
        signal,
      },
      12000
    );
    if (!res.ok || signal?.aborted) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      const json = (await res.json()) as { audioWavBase64?: string | null };
      if (signal?.aborted) return false;
      if (json.audioWavBase64) {
        handlers.onCachedWav(json.audioWavBase64);
        return true;
      }
      return false;
    }
    if (!res.body || signal?.aborted) return false;
    const reader = res.body.getReader();
    const onTtsAbort = () => {
      try {
        reader.cancel().catch(() => {});
      } catch {
        // ignore
      }
    };
    if (signal) {
      if (signal.aborted) {
        onTtsAbort();
        return false;
      }
      signal.addEventListener('abort', onTtsAbort, { once: true });
    }
    let gotAny = false;
    try {
      while (true) {
        if (signal?.aborted) break;
        const { value, done } = await readStreamChunkWithIdleTimeout(reader, 9000, signal);
        if (signal?.aborted || done) break;
        if (value && value.byteLength > 0) {
          gotAny = true;
          handlers.onPcmChunk(value);
        }
      }
    } finally {
      if (signal) {
        signal.removeEventListener('abort', onTtsAbort);
      }
      if (signal?.aborted) {
        try {
          reader.cancel().catch(() => {});
        } catch {
          // ignore
        }
      }
    }
    return !signal?.aborted && gotAny;
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError' && !signal?.aborted) {
      console.warn('TTS streaming unavailable, falling back cleanly:', err);
    }
    return false;
  }
}

export interface PronunciationCheckResponse {
  heardText: string;
  accuracyScore: number;
  rhythmScore: number;
  coachFeedback: string;
  specificTip: string;
}

export async function checkPronunciationAttempt(payload: {
  targetPhrase: string;
  focusSound: string;
  accent: AccentCode;
  audioBase64?: string;
  mimeType?: string;
  spokenText?: string;
}): Promise<PronunciationCheckResponse> {
  const { res, data, isJson } = await protectedPostJson<PronunciationCheckResponse>(
    '/api/ai/speaking/pronunciation',
    payload,
    { idempotencyKey: createIdempotencyKey('pronun'), timeoutMs: 30000 }
  );
  if (!res.ok || !isJson || typeof data?.accuracyScore !== 'number') {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data?.error || defaultStatusMessage(status, 'Unable to evaluate pronunciation.', retryAfter),
      status,
      retryAfter
    );
  }
  return data;
}

export async function transcribeSpeakingAudio(
  payload: {
    audioBase64: string;
    mimeType: string;
    accent?: AccentCode;
  },
  signal?: AbortSignal
): Promise<{ transcript: string; model?: string }> {
  const { res, data, isJson } = await protectedPostJson<{
    transcript?: string;
    model?: string;
  }>('/api/ai/speaking/transcribe', payload, {
    idempotencyKey: createIdempotencyKey('spkstt'),
    signal,
    timeoutMs: 25000,
  });
  if (!res.ok || !isJson || typeof data?.transcript !== 'string' || !data.transcript.trim()) {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data?.error ||
        defaultStatusMessage(status, 'Could not transcribe recorded speech.', retryAfter),
      status,
      retryAfter
    );
  }
  return {
    transcript: data.transcript.trim(),
    model: typeof data.model === 'string' ? data.model : undefined,
  };
}

export async function synthesizeAiSpeech(
  text: string,
  accent: AccentCode,
  signal?: AbortSignal,
  cefrLevel?: CefrLevel,
  voicePersona?: 'robotic_alien' | 'ai_guide',
  characterVoice?: { voiceName?: string; voiceStyle?: string }
): Promise<string | null> {
  try {
    const { res, data, isJson } = await protectedPostJson<{ audioWavBase64?: string }>(
      '/api/ai/speaking/tts',
      {
        text,
        accent,
        ...(cefrLevel ? { cefrLevel } : {}),
        ...(voicePersona ? { voicePersona } : {}),
        ...(characterVoice?.voiceName
          ? {
              characterVoiceName: characterVoice.voiceName,
              ...(characterVoice.voiceStyle
                ? { characterVoiceStyle: characterVoice.voiceStyle }
                : {}),
            }
          : {}),
      },
      { idempotencyKey: createIdempotencyKey('spktts'), signal, timeoutMs: 22000 }
    );
    if (!res.ok || !isJson) return null;
    return data.audioWavBase64 || null;
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      console.warn('AI speech synthesis unavailable, using browser fallback:', err);
    }
    return null;
  }
}

export async function synthesizeListeningLessonAudio(
  text: string,
  accent: AccentCode
): Promise<string | null> {
  try {
    const { res, data, isJson } = await protectedPostJson<{ audioWavBase64?: string | null }>(
      '/api/ai/listening/tts',
      { text, accent }
    );
    if (!res.ok || !isJson) return null;
    return data.audioWavBase64 || null;
  } catch (err) {
    console.warn('Listening lesson TTS unavailable, using browser fallback:', err);
    return null;
  }
}

export interface AiCapabilitiesResponse {
  provider: string;
  configured: boolean;
  tracks: {
    speaking: { available: boolean; endpoints: string[] };
    listening: { available: boolean; endpoints: string[] };
    writing: { available: boolean; endpoints: string[] };
    reading?: { available: boolean; endpoints: string[] };
  };
}

export async function fetchAiCapabilities(): Promise<AiCapabilitiesResponse | null> {
  const path = '/api/ai/capabilities';
  const targetUrl = resolveApiUrl(path);
  const canFallback = isExternalApiBaseDifferentFromOrigin() && targetUrl !== path;

  try {
    const appCheckHeader = await getAppCheckTokenHeader();
    const res = await fetchWithTimeout(targetUrl, { headers: appCheckHeader }, 12000);
    if (res.ok) {
      const parsed = await parseJsonResponseSafe<AiCapabilitiesResponse>(res);
      if (parsed.isJson) return parsed.data;
    }
    if (canFallback) {
      const localRes = await fetchWithTimeout(path, { headers: appCheckHeader }, 12000);
      if (localRes.ok) {
        const localParsed = await parseJsonResponseSafe<AiCapabilitiesResponse>(localRes);
        if (localParsed.isJson) {
          preferSameOriginFallback = true;
          return localParsed.data;
        }
      }
    }
    return null;
  } catch (err) {
    console.warn('Failed to fetch AI capabilities from primary URL:', err);
    if (canFallback) {
      try {
        const appCheckHeader = await getAppCheckTokenHeader();
        const localRes = await fetchWithTimeout(path, { headers: appCheckHeader }, 12000);
        if (localRes.ok) {
          const localParsed = await parseJsonResponseSafe<AiCapabilitiesResponse>(localRes);
          if (localParsed.isJson) {
            preferSameOriginFallback = true;
            return localParsed.data;
          }
        }
      } catch (fallbackErr) {
        console.warn('Failed to fetch AI capabilities from same-origin fallback:', fallbackErr);
        return null;
      }
    }
    return null;
  }
}

export async function generateRandomReadingPassage(payload: {
  cefrLevel: CefrLevel;
  topic?: string;
  excludeTitles?: string[];
}): Promise<{ material: import('../types').LearningMaterial; source: 'gemini' | 'fallback' }> {
  const { res, data, isJson } = await protectedPostJson<{
    material?: import('../types').LearningMaterial;
    source?: 'gemini' | 'fallback';
  }>('/api/ai/reading/generate', payload, {
    idempotencyKey: createIdempotencyKey('readgen'),
    timeoutMs: 45000,
  });
  if (!res.ok || !isJson || !data.material || typeof data.material !== 'object') {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data.error || defaultStatusMessage(status, 'Unable to generate a reading passage right now.', retryAfter),
      status,
      retryAfter
    );
  }
  return {
    material: data.material,
    source: data.source || 'gemini',
  };
}

export async function analyzeWritingWithAi(payload: {
  text: string;
  writingType: WritingType;
  essayStyle?: EssayStyle;
  promptTitle: string;
  cefrLevel: CefrLevel;
}): Promise<WritingAiAnalysis> {
  const { res, data, isJson } = await protectedPostJson<WritingAiAnalysis>(
    '/api/ai/writing/analyze',
    payload,
    { idempotencyKey: createIdempotencyKey('writeai') }
  );
  if (!res.ok || !isJson || typeof data?.overallScore !== 'number') {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data.error || defaultStatusMessage(status, 'Unable to analyze writing.', retryAfter),
      status,
      retryAfter
    );
  }
  return data;
}

export async function generateWritingPromptWithAi(payload: {
  cefrLevel: CefrLevel;
  essayStyle: EssayStyle;
  topic?: string;
}): Promise<{ material: LearningMaterial; source: 'gemini' | 'fallback' }> {
  const { res, data, isJson } = await protectedPostJson<{
    material?: LearningMaterial;
    source?: 'gemini' | 'fallback';
  }>('/api/ai/writing/generate-prompt', payload, {
    idempotencyKey: createIdempotencyKey('wprompt'),
  });
  if (!res.ok || !isJson || !data.material || typeof data.material !== 'object') {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data.error || defaultStatusMessage(status, 'Unable to generate an IELTS essay prompt right now.', retryAfter),
      status,
      retryAfter
    );
  }
  return {
    material: data.material,
    source: data.source || 'gemini',
  };
}

const AUDIO_MIME_TO_EXT: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
};

export async function uploadTeacherAudioFile(file: File): Promise<string> {
  if (file.size === 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('Audio file must be between 1 byte and 8 MB.');
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to upload audio lessons.');
  }

  const normalizedMime = (file.type || 'audio/mpeg').toLowerCase().split(';')[0];
  const ext = AUDIO_MIME_TO_EXT[normalizedMime] || 'mp3';
  const fileId = createIdempotencyKey('aud');
  const storagePath = `materials/audio/${user.uid}/${fileId}.${ext}`;

  try {
    const storageRef = ref(storage, storagePath);
    const snapshot = await uploadBytes(storageRef, file, {
      contentType: normalizedMime,
      customMetadata: {
        uploadedByUid: user.uid,
      },
    });
    return await getDownloadURL(snapshot.ref);
  } catch (storageErr) {
    const code =
      typeof storageErr === 'object' && storageErr !== null && 'code' in storageErr
        ? String((storageErr as { code?: unknown }).code)
        : '';
    // Fall back to server-side media storage only if Firebase Storage bucket/rules are not yet enabled
    const isUnprovisionedStorage =
      code === 'storage/unauthorized' ||
      code === 'storage/bucket-not-found' ||
      code === 'storage/unknown' ||
      code === 'storage/retry-limit-exceeded';
    if (!isUnprovisionedStorage) {
      throw new Error('Unable to upload audio file to Firebase Storage.');
    }

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Could not read audio file.'));
      reader.readAsDataURL(file);
    });

    const { res, data } = await protectedPostJson<{ audioUrl?: string }>(
      '/api/uploads/audio',
      {
        filename: file.name,
        mimeType: normalizedMime,
        audioBase64: base64,
      },
      { idempotencyKey: fileId }
    );
    if (!res.ok || !data.audioUrl) {
      throw new Error(data.error || 'Unable to upload audio file.');
    }
    return data.audioUrl.startsWith('/') ? resolveApiUrl(data.audioUrl) : data.audioUrl;
  }
}

export async function prepareReadingPassageIntelligence(payload: {
  materialId: string;
  title: string;
  cefrLevel: CefrLevel;
  lessonBody: string;
  vocabularyNotes?: VocabularyNote[];
}): Promise<ReadingPassagePrepResponse> {
  const { res, data, isJson } = await protectedPostJson<ReadingPassagePrepResponse>(
    '/api/ai/reading/passage-prep',
    payload,
    { idempotencyKey: createIdempotencyKey('prep') }
  );
  if (!res.ok || !isJson || !Array.isArray(data?.synonyms)) {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data.error || defaultStatusMessage(status, 'Unable to prepare passage vocabulary and idioms.', retryAfter),
      status,
      retryAfter
    );
  }
  return data;
}

export async function analyzeLiveReadingSegment(payload: {
  cefrLevel: CefrLevel;
  passageText: string;
  expectedWindowText: string;
  browserTranscript?: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<ReadingLiveAnalyzeResponse> {
  const { res, data, isJson } = await protectedPostJson<ReadingLiveAnalyzeResponse>(
    '/api/ai/reading/live-analyze',
    payload,
    { idempotencyKey: createIdempotencyKey('readlive') }
  );
  if (!res.ok || !isJson || typeof data?.speechDetected !== 'boolean') {
    const retryAfter = parseRetryAfterSeconds(res, data);
    const status = res.ok ? 502 : res.status;
    throw new ApiHttpError(
      data.error || defaultStatusMessage(status, 'Unable to analyze reading audio right now.', retryAfter),
      status,
      retryAfter
    );
  }
  return data;
}



import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import compression from 'compression';
import crypto from 'crypto';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';
import {
  fetchWebPageWithString,
  getStringApiKey,
  resolveStringWebResearchContext,
  searchWebWithString,
  validatePublicWebUrl,
} from './server/stringWebAccess.ts';
import {
  extractRecentAssistantReplies,
  resolveNonRepeatingReply,
} from './server/speakingAntiRepetition.ts';
import {
  BoundedKeyTtlCache,
  classifyGeminiError,
  isAbortLikeError,
  isValidConfiguredApiKey,
  MalformedAiResponseError,
  parseAiJsonObjectStrict,
  runWithControlledRetry,
  SlidingWindowRateLimiter,
  validateAndNormalizeAudioMimeType,
  validateAudioBase64PayloadServer,
} from './server/aiReliability.ts';
import {
  buildNaturalConversationalTtsStyle,
  extractAllAudioInlineData,
  prepareTextForNaturalSpeech,
  selectTtsVoicePersona,
  transcribeSpeechWithGemini,
  TTS_FALLBACK_MODEL,
  TTS_PRIMARY_MODEL,
} from './server/speakingVoicePipeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase Web config for verifying Firebase Auth ID tokens & App Check server-side
let firebaseWebApiKey = '';
let firebaseProjectId = '';
let firebaseAppId = '';
let firebaseProjectNumber = '';
let firestoreDatabaseId = '(default)';
try {
  const cfgRaw = fs.readFileSync(
    path.resolve(__dirname, 'firebase-applet-config.json'),
    'utf-8'
  );
  const parsed = JSON.parse(cfgRaw) as {
    apiKey?: string;
    projectId?: string;
    appId?: string;
    messagingSenderId?: string;
    firestoreDatabaseId?: string;
  };
  firebaseWebApiKey = parsed.apiKey || '';
  firebaseProjectId = parsed.projectId || '';
  firebaseAppId = parsed.appId || '';
  firebaseProjectNumber = parsed.messagingSenderId || '';
  firestoreDatabaseId = parsed.firestoreDatabaseId || '(default)';
} catch (cfgErr) {
  console.warn(
    'Firebase client config file unavailable or invalid:',
    cfgErr instanceof Error ? cfgErr.message : String(cfgErr)
  );
  firebaseWebApiKey = '';
}

const EMULATOR_HOST_PATTERN = /^[a-zA-Z0-9._-]+:\d{1,5}$/;

function getValidatedEmulatorHost(envVar: string | undefined): string | null {
  const trimmed = envVar?.trim();
  if (!trimmed) return null;
  return EMULATOR_HOST_PATTERN.test(trimmed) ? trimmed : null;
}

function getIdentityToolkitLookupUrl(apiKey: string): string {
  const emulatorHost = getValidatedEmulatorHost(process.env.FIREBASE_AUTH_EMULATOR_HOST);
  const base = emulatorHost
    ? `http://${emulatorHost}/identitytoolkit.googleapis.com`
    : 'https://identitytoolkit.googleapis.com';
  return `${base}/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`;
}

function getFirestoreRestBaseUrl(): string {
  const emulatorHost = getValidatedEmulatorHost(process.env.FIRESTORE_EMULATOR_HOST);
  return emulatorHost
    ? `http://${emulatorHost}/v1`
    : 'https://firestore.googleapis.com/v1';
}

// =============================================================================
// Cloud Monitoring: Structured Cloud Logging & Service Health Telemetry
// =============================================================================
type CloudLogSeverity = 'INFO' | 'WARNING' | 'ERROR';

interface RouteHealthStat {
  count: number;
  errors: number;
  totalLatencyMs: number;
}

interface FailureRecord {
  timestamp: string;
  method: string;
  path: string;
  status: number;
  code: string;
}

const serviceTelemetry = {
  startedAt: Date.now(),
  totalRequests: 0,
  totalFailures: 0,
  clientErrors4xx: 0,
  serverErrors5xx: 0,
  authFailures: 0,
  appCheckVerified: 0,
  appCheckMissing: 0,
  appCheckInvalid: 0,
  appCheckRejections: 0,
  geminiErrors: 0,
  latenciesMs: [] as number[],
  routes: new Map<string, RouteHealthStat>(),
  recentFailures: [] as FailureRecord[],
};

function emitCloudLog(
  severity: CloudLogSeverity,
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const payload = {
    severity,
    timestamp: new Date().toISOString(),
    service: 'fluentra-api',
    event,
    ...meta,
  };
  const line = JSON.stringify(payload);
  if (severity === 'ERROR') {
    console.error(line);
  } else if (severity === 'WARNING') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function recordServiceFailure(method: string, routePath: string, status: number, code: string): void {
  serviceTelemetry.recentFailures.push({
    timestamp: new Date().toISOString(),
    method,
    path: routePath,
    status,
    code,
  });
  if (serviceTelemetry.recentFailures.length > 30) {
    serviceTelemetry.recentFailures.shift();
  }
}

function computeLatencySummary(): { avgMs: number; p95Ms: number } {
  const arr = serviceTelemetry.latenciesMs;
  if (arr.length === 0) return { avgMs: 0, p95Ms: 0 };
  const sum = arr.reduce((a, b) => a + b, 0);
  const sorted = [...arr].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    avgMs: Math.round(sum / arr.length),
    p95Ms: Math.round(sorted[p95Idx] ?? 0),
  };
}

function monitoringMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    const status = res.statusCode || 200;
    serviceTelemetry.totalRequests++;
    serviceTelemetry.latenciesMs.push(durationMs);
    if (serviceTelemetry.latenciesMs.length > 500) {
      serviceTelemetry.latenciesMs.shift();
    }

    const routeKey = `${req.method} ${req.path}`;
    const existing = serviceTelemetry.routes.get(routeKey) || {
      count: 0,
      errors: 0,
      totalLatencyMs: 0,
    };
    existing.count++;
    existing.totalLatencyMs += durationMs;

    if (status >= 400) {
      existing.errors++;
      serviceTelemetry.totalFailures++;
      if (status >= 500) {
        serviceTelemetry.serverErrors5xx++;
        recordServiceFailure(req.method, req.path, status, 'INTERNAL_OR_UPSTREAM');
        emitCloudLog('ERROR', 'api_request_failed', {
          method: req.method,
          path: req.path,
          status,
          latencyMs: Math.round(durationMs),
        });
      } else {
        serviceTelemetry.clientErrors4xx++;
        if (status === 401 || status === 403 || status === 429) {
          recordServiceFailure(req.method, req.path, status, `HTTP_${status}`);
          emitCloudLog('WARNING', 'api_request_rejected', {
            method: req.method,
            path: req.path,
            status,
            latencyMs: Math.round(durationMs),
          });
        }
      }
    }
    serviceTelemetry.routes.set(routeKey, existing);
  });
  next();
}

// =============================================================================
// Firebase App Check Server-Side JWKS Verification
// =============================================================================
interface AppCheckJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

const APP_CHECK_JWKS_URL = 'https://firebaseappcheck.googleapis.com/v1/jwks';
const APP_CHECK_JWKS_TTL_MS = 60 * 60 * 1000;
const APP_CHECK_CLOCK_SKEW_SEC = 60;
let cachedAppCheckJwks: { keys: AppCheckJwk[]; expiresAt: number } | null = null;

type AppCheckEnforcementMode = 'off' | 'monitor' | 'enforce';

let warnedMisconfiguredAppCheckKey = false;

function isValidRecaptchaSiteKeyFormat(raw: string | undefined): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.includes('.')) {
    return false;
  }
  return /^[a-zA-Z0-9_-]{20,}$/.test(trimmed);
}

function getAppCheckEnforcementMode(): AppCheckEnforcementMode {
  if (process.env.ENFORCE_APP_CHECK === 'true') {
    return 'enforce';
  }
  const mode = process.env.APP_CHECK_MODE?.trim().toLowerCase();
  if (mode === 'enforce') {
    // If co-hosted in the same runtime as the Vite frontend and the client site key is malformed/unconfigured,
    // gracefully hold at monitor mode so legitimate students are not locked out before a valid site key is set.
    const hasClientKeyVar = process.env.VITE_RECAPTCHA_SITE_KEY !== undefined;
    const hasValidClientKey = isValidRecaptchaSiteKeyFormat(process.env.VITE_RECAPTCHA_SITE_KEY);
    const hasDebugToken = Boolean(process.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN?.trim());
    if (hasClientKeyVar && !hasValidClientKey && !hasDebugToken) {
      if (!warnedMisconfiguredAppCheckKey) {
        warnedMisconfiguredAppCheckKey = true;
        emitCloudLog('WARNING', 'app_check_misconfigured_site_key_monitor_fallback', {
          reason: 'VITE_RECAPTCHA_SITE_KEY is not a valid reCAPTCHA site key; using monitor mode.',
        });
      }
      return 'monitor';
    }
    return 'enforce';
  }
  if (mode === 'off') return 'off';
  return 'monitor';
}

function getAllowedCorsOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  const rawList = [process.env.ALLOWED_ORIGINS, process.env.APP_URL]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(',');
  for (const item of rawList.split(',')) {
    const trimmed = item
      .trim()
      .replace(/^ALLOWED_ORIGINS=/i, '')
      .replace(/\/+$/, '');
    if (!trimmed || trimmed === '*') continue;
    try {
      const normalizedItem = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const parsed = new URL(normalizedItem);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origins.add(parsed.origin);
        const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
        if (!isLocal && parsed.protocol === 'http:') {
          origins.add(`https://${parsed.host}`);
        }
        if (parsed.hostname.startsWith('ais-dev-')) {
          origins.add(`https://${parsed.hostname.replace(/^ais-dev-/, 'ais-pre-')}${parsed.port ? `:${parsed.port}` : ''}`);
        }
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return origins;
}

function corsAllowlistMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (origin) {
    const allowed = getAllowedCorsOrigins();
    const requestHost = typeof req.headers.host === 'string' ? req.headers.host : '';
    let isSameOrigin = false;
    try {
      const originHost = new URL(origin).host;
      isSameOrigin = Boolean(requestHost && originHost === requestHost);
    } catch {
      isSameOrigin = false;
    }

    if (allowed.has(origin) || isSameOrigin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Firebase-AppCheck, X-Idempotency-Key'
      );
      res.setHeader('Access-Control-Max-Age', '86400');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

async function fetchAppCheckJwks(forceRefresh = false): Promise<AppCheckJwk[]> {
  const now = Date.now();
  if (!forceRefresh && cachedAppCheckJwks && cachedAppCheckJwks.expiresAt > now) {
    return cachedAppCheckJwks.keys;
  }
  try {
    const res = await fetch(APP_CHECK_JWKS_URL, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`App Check JWKS fetch failed with status ${res.status}`);
    }
    const data = (await res.json()) as { keys?: AppCheckJwk[] };
    const keys = Array.isArray(data.keys) ? data.keys : [];
    cachedAppCheckJwks = {
      keys,
      expiresAt: now + APP_CHECK_JWKS_TTL_MS,
    };
    return keys;
  } catch (err) {
    if (cachedAppCheckJwks?.keys.length) {
      return cachedAppCheckJwks.keys;
    }
    throw err;
  }
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function verifyFirebaseAppCheckJwt(token: string): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return false;

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    iss?: string;
    aud?: string[] | string;
    sub?: string;
    exp?: number;
    iat?: number;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return false;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  // Allow modest clock-skew leeway so legitimate students with slight device clock drift aren't blocked
  if (typeof payload.exp !== 'number' || payload.exp + APP_CHECK_CLOCK_SKEW_SEC <= nowSec) {
    return false;
  }
  if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) {
    return false;
  }

  if (firebaseProjectNumber) {
    const expectedIss = `https://firebaseappcheck.googleapis.com/${firebaseProjectNumber}`;
    if (payload.iss !== expectedIss) return false;

    const audList = Array.isArray(payload.aud)
      ? payload.aud
      : typeof payload.aud === 'string'
        ? [payload.aud]
        : [];
    const validAud =
      audList.includes(`projects/${firebaseProjectNumber}`) ||
      (firebaseProjectId ? audList.includes(`projects/${firebaseProjectId}`) : false);
    if (!validAud) return false;
  }

  if (firebaseAppId && payload.sub !== firebaseAppId) {
    return false;
  }

  let keys = await fetchAppCheckJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchAppCheckJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) return false;

  const publicKey = crypto.createPublicKey({
    key: jwk as unknown as crypto.JsonWebKey,
    format: 'jwk',
  });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = Buffer.from(signatureB64, 'base64url');
  return crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
}

async function verifyAppCheckToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const cleanUrl = req.originalUrl.split('?')[0];
  if (req.method === 'GET' && cleanUrl === '/api/ai/capabilities') {
    next();
    return;
  }

  const mode = getAppCheckEnforcementMode();
  if (mode === 'off') {
    req.appCheckVerified = false;
    next();
    return;
  }

  const rawHeader = req.headers['x-firebase-appcheck'];
  const token = Array.isArray(rawHeader) ? rawHeader[0]?.trim() : rawHeader?.trim();
  const enforced = mode === 'enforce';

  if (!token) {
    serviceTelemetry.appCheckMissing++;
    if (enforced) {
      serviceTelemetry.appCheckRejections++;
      emitCloudLog('WARNING', 'app_check_missing', { path: cleanUrl, mode });
      res.status(401).json({
        code: 'APP_CHECK_REQUIRED',
        error: 'App Check verification required. Please refresh Fluentra and try again.',
      });
      return;
    }
    emitCloudLog('INFO', 'app_check_missing_monitor', { path: cleanUrl, mode });
    req.appCheckVerified = false;
    next();
    return;
  }

  try {
    const valid = await verifyFirebaseAppCheckJwt(token);
    if (!valid) {
      serviceTelemetry.appCheckInvalid++;
      if (enforced) {
        serviceTelemetry.appCheckRejections++;
        emitCloudLog('WARNING', 'app_check_invalid', { path: cleanUrl, mode });
        res.status(401).json({
          code: 'APP_CHECK_INVALID',
          error: 'Invalid or expired App Check token. Please refresh Fluentra.',
        });
        return;
      }
      emitCloudLog('WARNING', 'app_check_invalid_monitor', { path: cleanUrl, mode });
      req.appCheckVerified = false;
      next();
      return;
    }
    serviceTelemetry.appCheckVerified++;
    req.appCheckVerified = true;
    next();
  } catch (err) {
    if (enforced) {
      serviceTelemetry.appCheckRejections++;
      emitCloudLog('ERROR', 'app_check_verification_error', {
        path: cleanUrl,
        reason: err instanceof Error ? err.message : 'unknown',
      });
      res.status(503).json({
        error: 'Unable to verify App Check token right now.',
      });
      return;
    }
    req.appCheckVerified = false;
    next();
  }
}

let cachedGeminiClient: { key: string; client: GoogleGenAI } | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!isValidConfiguredApiKey(key, ['MY_GEMINI_API_KEY'])) {
    return null;
  }
  if (cachedGeminiClient && cachedGeminiClient.key === key) {
    return cachedGeminiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey: key!,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedGeminiClient = { key: key!, client };
  return client;
}


interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedUser;
  appCheckVerified?: boolean;
}

const VERIFIED_TOKEN_CACHE_TTL_MS = 45_000;
const VERIFIED_TOKEN_CACHE_MAX = 1000;
const verifiedTokenCache = new Map<
  string,
  { uid: string; email: string; emailVerified: boolean; expiresAt: number }
>();

function decodeJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    ) as { exp?: unknown };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

type VerifyTokenResult =
  | { ok: true; user: VerifiedUser }
  | { ok: false; status: number; error: string };

async function verifyFirebaseIdToken(idToken: string): Promise<VerifyTokenResult> {
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Please sign in to Fluentra.',
    };
  }
  if (!firebaseWebApiKey) {
    return {
      ok: false,
      status: 500,
      error: 'Firebase client configuration unavailable on server.',
    };
  }

  const now = Date.now();
  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const cachedUser = verifiedTokenCache.get(tokenHash);
  if (cachedUser && cachedUser.expiresAt > now) {
    return {
      ok: true,
      user: {
        uid: cachedUser.uid,
        email: cachedUser.email,
        emailVerified: cachedUser.emailVerified,
        idToken,
      },
    };
  }
  if (cachedUser) {
    verifiedTokenCache.delete(tokenHash);
  }

  try {
    const lookupRes = await fetch(getIdentityToolkitLookupUrl(firebaseWebApiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(10000),
    });

    if (!lookupRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid or expired session. Please sign in again.',
      };
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return {
        ok: false,
        status: 403,
        error: 'Verified Fluentra account required to access this workspace feature.',
      };
    }

    const tokenExpMs = decodeJwtExpMs(idToken);
    const maxRemainingMs =
      tokenExpMs !== null ? Math.max(0, tokenExpMs - now - 5_000) : VERIFIED_TOKEN_CACHE_TTL_MS;
    const cacheTtl = Math.min(VERIFIED_TOKEN_CACHE_TTL_MS, maxRemainingMs);
    if (cacheTtl >= 5_000) {
      if (verifiedTokenCache.size >= VERIFIED_TOKEN_CACHE_MAX) {
        const oldest = verifiedTokenCache.keys().next().value;
        if (oldest) verifiedTokenCache.delete(oldest);
      }
      verifiedTokenCache.set(tokenHash, {
        uid: user.localId,
        email: user.email || '',
        emailVerified: Boolean(user.emailVerified),
        expiresAt: now + cacheTtl,
      });
    }

    return {
      ok: true,
      user: {
        uid: user.localId,
        email: user.email || '',
        emailVerified: Boolean(user.emailVerified),
        idToken,
      },
    };
  } catch (err) {
    emitCloudLog('ERROR', 'auth_verification_error', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return {
      ok: false,
      status: 502,
      error: 'Unable to verify user session right now.',
    };
  }
}

const userAiRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});
const ipAiRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
});

function enforceIpAiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const cleanPath = req.originalUrl.split('?')[0];
  if (req.method === 'GET' && cleanPath === '/api/ai/capabilities') {
    next();
    return;
  }
  const ipKey = (req.ip || req.socket.remoteAddress || 'unknown').trim();
  const limitCheck = ipAiRateLimiter.check(`ip:${ipKey}`);
  if (!limitCheck.allowed) {
    res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
    emitCloudLog('WARNING', 'ip_rate_limit_exceeded', {
      path: cleanPath,
      retryAfterSeconds: limitCheck.retryAfterSeconds,
    });
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      error: `Too many requests from this network. Please wait ${limitCheck.retryAfterSeconds} seconds and try again.`,
      retryAfterSeconds: limitCheck.retryAfterSeconds,
      recoverable: true,
    });
    return;
  }
  next();
}

async function requireFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim() || '';

  const result = await verifyFirebaseIdToken(idToken);
  if (!result.ok) {
    serviceTelemetry.authFailures++;
    res.status(result.status).json({ error: result.error });
    return;
  }

  req.verifiedUser = result.user;

  if (req.path.startsWith('/api/ai/') || req.path.startsWith('/api/uploads/')) {
    const userLimit = userAiRateLimiter.check(`uid:${result.user.uid}`);
    res.setHeader('X-RateLimit-Limit', String(userLimit.limit));
    res.setHeader('X-RateLimit-Remaining', String(userLimit.remaining));
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSeconds));
      emitCloudLog('WARNING', 'user_rate_limit_exceeded', {
        path: req.path,
        retryAfterSeconds: userLimit.retryAfterSeconds,
      });
      res.status(429).json({
        code: 'RATE_LIMIT_EXCEEDED',
        error: `AI request rate limit reached. Please wait ${userLimit.retryAfterSeconds} seconds before trying again.`,
        retryAfterSeconds: userLimit.retryAfterSeconds,
        recoverable: true,
      });
      return;
    }
  }

  next();
}

async function requireTeacherUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = req.verifiedUser;
  if (!user) {
    serviceTelemetry.authFailures++;
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.email.toLowerCase() === 'guys26166@gmail.com') {
    next();
    return;
  }
  if (!firebaseProjectId) {
    serviceTelemetry.authFailures++;
    res.status(403).json({ error: 'Teacher permissions required.' });
    return;
  }
  try {
    const teacherUrl = `${getFirestoreRestBaseUrl()}/projects/${encodeURIComponent(firebaseProjectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/teachers/${encodeURIComponent(user.uid)}`;
    const tRes = await fetch(teacherUrl, {
      headers: { Authorization: `Bearer ${user.idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!tRes.ok) {
      serviceTelemetry.authFailures++;
      res.status(403).json({ error: 'Teacher permissions required.' });
      return;
    }
    next();
  } catch (err) {
    emitCloudLog('WARNING', 'teacher_role_verification_error', {
      reason: err instanceof Error ? err.message : String(err),
    });
    serviceTelemetry.authFailures++;
    res.status(502).json({ error: 'Unable to verify teacher permissions right now.' });
  }
}

const IDEMPOTENCY_HEADER_PATTERN = /^[a-zA-Z0-9_-]{8,128}$/;
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const IDEMPOTENCY_MAX_ENTRIES = 2000;

interface IdempotencyCachedEntry {
  status: number;
  body: unknown;
  expiresAt: number;
}

interface IdempotencyInFlight {
  promise: Promise<{ status: number; body: unknown } | null>;
}

const idempotencyCache = new Map<string, IdempotencyCachedEntry>();
const idempotencyInFlight = new Map<string, IdempotencyInFlight>();

function pruneIdempotencyCache(now: number): void {
  for (const [k, entry] of idempotencyCache.entries()) {
    if (entry.expiresAt <= now) {
      idempotencyCache.delete(k);
    }
  }
  while (idempotencyCache.size >= IDEMPOTENCY_MAX_ENTRIES) {
    const oldestKey = idempotencyCache.keys().next().value;
    if (!oldestKey) break;
    idempotencyCache.delete(oldestKey);
  }
}

async function enforceIdempotency(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (req.method !== 'POST') {
    next();
    return;
  }
  const rawHeader = req.headers['x-idempotency-key'];
  const key = Array.isArray(rawHeader) ? rawHeader[0]?.trim() : rawHeader?.trim();
  if (!key) {
    next();
    return;
  }
  if (!IDEMPOTENCY_HEADER_PATTERN.test(key)) {
    res.status(400).json({ error: 'Invalid X-Idempotency-Key header format.' });
    return;
  }

  const uid = req.verifiedUser?.uid || 'anon';
  const compositeKey = `${uid}:${req.path}:${key}`;
  const now = Date.now();
  const cached = idempotencyCache.get(compositeKey);
  if (cached && cached.expiresAt > now) {
    res.setHeader('X-Idempotent-Replay', 'true');
    res.status(cached.status).json(cached.body);
    return;
  }
  if (cached) {
    idempotencyCache.delete(compositeKey);
  }

  const existingInFlight = idempotencyInFlight.get(compositeKey);
  if (existingInFlight) {
    try {
      const outcome = await existingInFlight.promise;
      if (outcome) {
        res.setHeader('X-Idempotent-Replay', 'true');
        res.status(outcome.status).json(outcome.body);
        return;
      }
    } catch {
      // Allow retry if original request failed
    }
  }

  let resolveInFlight!: (val: { status: number; body: unknown } | null) => void;
  const inFlightPromise = new Promise<{ status: number; body: unknown } | null>((resolve) => {
    resolveInFlight = resolve;
  });
  idempotencyInFlight.set(compositeKey, { promise: inFlightPromise });

  let settled = false;
  const finishInFlight = (val: { status: number; body: unknown } | null) => {
    if (settled) return;
    settled = true;
    idempotencyInFlight.delete(compositeKey);
    resolveInFlight(val);
  };

  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    const status = res.statusCode || 200;
    if (status >= 200 && status < 300) {
      pruneIdempotencyCache(Date.now());
      idempotencyCache.set(compositeKey, {
        status,
        body,
        expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
      });
      finishInFlight({ status, body });
    } else {
      finishInFlight(null);
    }
    return originalJson(body);
  }) as Response['json'];

  res.on('close', () => {
    if (!settled) {
      finishInFlight(null);
    }
  });

  next();
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const VALID_CEFR = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const VALID_ACCENTS = new Set(['en-US', 'en-GB']);

function parseValidatedCefr(
  raw: unknown,
  fallback = 'B1'
): { ok: true; value: string } | { ok: false; status: number; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: fallback };
  }
  if (typeof raw !== 'string') {
    return { ok: false, status: 400, error: 'Invalid CEFR level. Must be A1, A2, B1, B2, C1, or C2.' };
  }
  const normalized = raw.trim().toUpperCase();
  if (!VALID_CEFR.has(normalized)) {
    return { ok: false, status: 400, error: `Unsupported CEFR level "${raw}". Must be A1–C2.` };
  }
  return { ok: true, value: normalized };
}

function parseValidatedAccent(
  raw: unknown,
  fallback = 'en-US'
): { ok: true; value: string } | { ok: false; status: number; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: fallback };
  }
  if (typeof raw !== 'string') {
    return { ok: false, status: 400, error: 'Invalid accent. Supported accents: en-US, en-GB.' };
  }
  const normalized = raw.trim();
  if (!VALID_ACCENTS.has(normalized)) {
    return { ok: false, status: 400, error: `Unsupported accent "${raw}". Supported accents: en-US, en-GB.` };
  }
  return { ok: true, value: normalized };
}

function validateAudioBase64Payload(
  audioBase64: string,
  normalizedMime?: string
): { ok: true; byteLength: number } | { ok: false; status: number; error: string } {
  return validateAudioBase64PayloadServer(audioBase64, normalizedMime);
}

const streamTurnInFlightKeys = new Set<string>();
const streamTurnCompletedKeys = new BoundedKeyTtlCache(5 * 60 * 1000, 2000);

function parseGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
  retryAfterSeconds?: number;
} {
  const mapped = classifyGeminiError(err);
  const rawMsg = err instanceof Error ? err.message : String(err);
  serviceTelemetry.geminiErrors++;
  emitCloudLog(mapped.status >= 500 ? 'ERROR' : 'WARNING', 'gemini_api_error', {
    status: mapped.status,
    code: mapped.code,
    detail: rawMsg.slice(0, 240),
  });
  return mapped;
}

function sendGeminiErrorJson(res: Response, err: unknown): void {
  const mapped = parseGeminiError(err);
  if (mapped.retryAfterSeconds) {
    res.setHeader('Retry-After', String(mapped.retryAfterSeconds));
  }
  res.status(mapped.status).json({
    code: mapped.code,
    error: mapped.message,
    ...(mapped.retryAfterSeconds
      ? { retryAfterSeconds: mapped.retryAfterSeconds, recoverable: mapped.status === 429 }
      : {}),
  });
}

const CEFR_GUIDANCE: Record<string, string> = {
  A1: 'Vocabulary & Grammar: Use simple everyday words, concrete topics, present/simple past tense, and short clear sentences (5-10 words). Gradually introduce one easy high-frequency phrase at a time in clear context; avoid heavy idioms or tangled clauses. Explanations: Keep feedback and vocabulary tips ultra-simple, concrete, and encouraging.',
  A2: 'Vocabulary & Grammar: Use straightforward everyday vocabulary, connected sentences, and familiar personal experiences. Gradually introduce ultra-common phrasal verbs and everyday connectors ("wake up", "hang out", "on the other hand") without making replies hard to follow. Explanations: Keep coaching notes clear, practical, and free of dense grammar jargon.',
  B1: 'Vocabulary & Grammar: Use natural conversational English with clear opinions, everyday idioms, phrasal verbs, and natural connectors on work, travel, habits, technology, and life experiences. Gradually weave in richer collocations and natural expressions (i+1) while keeping meaning effortless to follow. Explanations: Offer concise, practical coaching with brief examples.',
  B2: 'Vocabulary & Grammar: NEVER oversimplify concepts or language. Use fluent, natural native-like phrasing with varied sentence structures, nuanced opinions, idioms, phrasal verbs, mild humor or playful pushback, and engaging real-world or abstract angles. Gradually introduce sharper collocations and sophisticated phrasing at full conversational pace. Explanations: Give insightful, peer-level nuance.',
  C1: 'Vocabulary & Grammar: NEVER oversimplify vocabulary, syntax, or ideas. Use sophisticated vocabulary, layered reasoning, subtle idioms, abstract perspectives, and thoughtful respectful counterarguments across psychology, society, science, culture, or innovation. Naturally expose the learner to high-register expressions and idiomatic precision without slowing down or talking down. Explanations: Treat them as an advanced speaker; focus on nuance, register, and stylistic sharpness.',
  C2: 'Vocabulary & Grammar: NEVER simplify or water down language. Use effortless, razor-sharp native fluency with subtle irony, idiomatic precision, complex rhetorical balance, and deep intellectual or philosophical engagement at full native speed. Explanations: Focus strictly on subtle rhetorical, idiomatic, or stylistic polish.',
};

function hashCode(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function parseAiJsonRobust(rawText: string): Record<string, unknown> {
  return parseAiJsonObjectStrict(rawText);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function buildModelSafeConfig(
  model: string,
  config?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!config) {
    return model.startsWith('gemini-4-')
      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : undefined;
  }
  const safe: Record<string, unknown> = { ...config };
  if (model.startsWith('gemini-4-')) {
    delete safe.temperature;
    delete safe.topP;
    delete safe.topK;
    delete safe.candidateCount;
    const existingThinking = safe.thinkingConfig as { thinkingLevel?: ThinkingLevel } | undefined;
    if (!existingThinking || existingThinking.thinkingLevel === ThinkingLevel.MINIMAL) {
      safe.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    // Gemini 4 maxOutputTokens includes both thinking and response tokens
    if (typeof safe.maxOutputTokens === 'number' && safe.maxOutputTokens < 2048) {
      safe.maxOutputTokens = 2048;
    }
  }
  return safe;
}

function linkAbortSignals(
  target: AbortController,
  externalSignal?: AbortSignal
): () => void {
  if (!externalSignal) return () => {};
  if (externalSignal.aborted) {
    target.abort(externalSignal.reason);
    return () => {};
  }
  const handler = () => target.abort(externalSignal.reason);
  externalSignal.addEventListener('abort', handler, { once: true });
  return () => externalSignal.removeEventListener('abort', handler);
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  params: {
    primaryModel?: string;
    fallbackModel?: string;
    contents: unknown;
    config?: Record<string, unknown>;
    fastMode?: boolean;
    externalSignal?: AbortSignal;
    timeoutMs?: number;
    fallbackTimeoutMs?: number;
  }
) {
  const primary = params.primaryModel || 'gemini-4-hydrogen';
  const fallback = params.fallbackModel || 'gemini-3.1-flash-lite';
  const primaryTimeoutMs = params.timeoutMs ?? (params.fastMode ? 28000 : 25000);
  const fallbackTimeoutMs = params.fallbackTimeoutMs ?? (params.fastMode ? 35000 : 35000);

  try {
    return await runWithControlledRetry({
      maxRetries: 1,
      baseDelayMs: 350,
      maxJitterMs: 200,
      signal: params.externalSignal,
      operation: async () => {
        const primaryAbort = new AbortController();
        const unlinkPrimary = linkAbortSignals(primaryAbort, params.externalSignal);
        try {
          const primaryCfg = buildModelSafeConfig(primary, {
            ...(params.config || {}),
            abortSignal: primaryAbort.signal,
          });
          return await withTimeout(
            ai.models.generateContent({
              model: primary,
              contents: params.contents as never,
              config: primaryCfg as never,
            }),
            primaryTimeoutMs,
            `Gemini ${primary}`
          ).catch((err) => {
            primaryAbort.abort(err);
            throw err;
          });
        } finally {
          unlinkPrimary();
        }
      },
    });
  } catch (err: unknown) {
    if (params.externalSignal?.aborted || isAbortLikeError(err)) {
      throw err;
    }
    const classified = classifyGeminiError(err);
    if (!classified.retryable) {
      throw err;
    }
    emitCloudLog('INFO', 'gemini_model_fallback', {
      primary,
      fallback,
      code: classified.code,
      message: classified.message,
    });
    return await runWithControlledRetry({
      maxRetries: 1,
      baseDelayMs: 400,
      maxJitterMs: 250,
      signal: params.externalSignal,
      operation: async () => {
        const fallbackAbort = new AbortController();
        const unlinkFallback = linkAbortSignals(fallbackAbort, params.externalSignal);
        const fallbackCfg = buildModelSafeConfig(fallback, {
          ...(params.config || {}),
          abortSignal: fallbackAbort.signal,
        });
        try {
          return await withTimeout(
            ai.models.generateContent({
              model: fallback,
              contents: params.contents as never,
              config: fallbackCfg as never,
            }),
            fallbackTimeoutMs,
            `Gemini ${fallback}`
          ).catch((fbErr) => {
            fallbackAbort.abort(fbErr);
            throw fbErr;
          });
        } finally {
          unlinkFallback();
        }
      },
    });
  }
}

async function generateJsonWithFallback(
  ai: GoogleGenAI,
  params: {
    primaryModel?: string;
    fallbackModel?: string;
    contents: unknown;
    config?: Record<string, unknown>;
    fastMode?: boolean;
    externalSignal?: AbortSignal;
    timeoutMs?: number;
    fallbackTimeoutMs?: number;
    validate?: (parsed: Record<string, unknown>) => void;
  }
): Promise<Record<string, unknown>> {
  const primary = params.primaryModel || 'gemini-4-hydrogen';
  const fallback = params.fallbackModel || 'gemini-3.1-flash-lite';

  const primaryRes = await generateContentWithFallback(ai, {
    primaryModel: primary,
    fallbackModel: fallback,
    contents: params.contents,
    config: params.config,
    fastMode: params.fastMode,
    externalSignal: params.externalSignal,
    timeoutMs: params.timeoutMs,
    fallbackTimeoutMs: params.fallbackTimeoutMs,
  });

  try {
    const parsed = parseAiJsonRobust(primaryRes.text ?? '');
    params.validate?.(parsed);
    return parsed;
  } catch (parseErr: unknown) {
    if (
      !(parseErr instanceof MalformedAiResponseError) ||
      params.externalSignal?.aborted ||
      isAbortLikeError(parseErr) ||
      fallback === primary
    ) {
      throw parseErr;
    }

    emitCloudLog('INFO', 'gemini_json_fallback', {
      primary,
      fallback,
      code: parseErr.code,
      detail: parseErr.message,
    });

    const fbTimeoutMs = params.fastMode ? 28000 : 35000;
    const fbRes = await runWithControlledRetry({
      maxRetries: 1,
      baseDelayMs: 350,
      maxJitterMs: 200,
      signal: params.externalSignal,
      operation: async () => {
        const fbAbort = new AbortController();
        const unlinkFb = linkAbortSignals(fbAbort, params.externalSignal);
        const fbCfg = buildModelSafeConfig(fallback, {
          ...(params.config || {}),
          abortSignal: fbAbort.signal,
        });
        try {
          return await withTimeout(
            ai.models.generateContent({
              model: fallback,
              contents: params.contents as never,
              config: fbCfg as never,
            }),
            fbTimeoutMs,
            `Gemini JSON Fallback ${fallback}`
          ).catch((fbErr) => {
            fbAbort.abort(fbErr);
            throw fbErr;
          });
        } finally {
          unlinkFb();
        }
      },
    });

    const fbParsed = parseAiJsonRobust(fbRes.text ?? '');
    params.validate?.(fbParsed);
    return fbParsed;
  }
}

function wrapAbortLinkedStream<T>(
  iterable: AsyncIterable<T>,
  cleanup: () => void
): AsyncIterable<T> {
  return {
    async *[Symbol.asyncIterator]() {
      try {
        for await (const chunk of iterable) {
          yield chunk;
        }
      } finally {
        cleanup();
      }
    },
  };
}

async function generateContentStreamWithFallback(
  ai: GoogleGenAI,
  params: {
    primaryModel?: string;
    fallbackModel?: string;
    contents: unknown;
    config?: Record<string, unknown>;
    primaryTimeoutMs?: number;
    fallbackTimeoutMs?: number;
    isAborted?: () => boolean;
    externalSignal?: AbortSignal;
  }
): Promise<AsyncIterable<{ text?: string }>> {
  const primary = params.primaryModel || 'gemini-3.1-flash-lite';
  const fallback = params.fallbackModel || 'gemini-4-hydrogen';
  const primaryTimeoutMs = params.primaryTimeoutMs ?? 15000;
  const fallbackTimeoutMs = params.fallbackTimeoutMs ?? 30000;

  try {
    return await runWithControlledRetry({
      maxRetries: 1,
      baseDelayMs: 350,
      maxJitterMs: 200,
      signal: params.externalSignal,
      operation: async () => {
        const primaryAbort = new AbortController();
        const unlinkPrimary = linkAbortSignals(primaryAbort, params.externalSignal);
        try {
          const primaryCfg = buildModelSafeConfig(primary, {
            ...(params.config || {}),
            abortSignal: primaryAbort.signal,
          });
          const stream = await withTimeout(
            ai.models.generateContentStream({
              model: primary,
              contents: params.contents as never,
              config: primaryCfg as never,
            }),
            primaryTimeoutMs,
            `Gemini Stream ${primary}`
          );
          return wrapAbortLinkedStream(stream, unlinkPrimary);
        } catch (err) {
          primaryAbort.abort(err);
          unlinkPrimary();
          throw err;
        }
      },
    });
  } catch (err: unknown) {
    if (params.isAborted?.() || params.externalSignal?.aborted || isAbortLikeError(err)) {
      throw err;
    }
    const classified = classifyGeminiError(err);
    if (!classified.retryable) {
      throw err;
    }
    emitCloudLog('INFO', 'gemini_stream_fallback', {
      primary,
      fallback,
      code: classified.code,
      message: classified.message,
    });
    return await runWithControlledRetry({
      maxRetries: 1,
      baseDelayMs: 400,
      maxJitterMs: 250,
      signal: params.externalSignal,
      operation: async () => {
        const fallbackAbort = new AbortController();
        const unlinkFallback = linkAbortSignals(fallbackAbort, params.externalSignal);
        const fallbackCfg = buildModelSafeConfig(fallback, {
          ...(params.config || {}),
          abortSignal: fallbackAbort.signal,
        });
        try {
          const fallbackStream = await withTimeout(
            ai.models.generateContentStream({
              model: fallback,
              contents: params.contents as never,
              config: fallbackCfg as never,
            }),
            fallbackTimeoutMs,
            `Gemini Stream ${fallback}`
          );
          return wrapAbortLinkedStream(fallbackStream, unlinkFallback);
        } catch (fbErr) {
          fallbackAbort.abort(fbErr);
          unlinkFallback();
          throw fbErr;
        }
      },
    });
  }
}

const ttsCache = new Map<string, string>();
let ttsQuotaCooldownUntil = 0;

function buildAdaptiveTtsStyle(accent: string, cefrLevel = 'B1'): string {
  return buildNaturalConversationalTtsStyle(accent, cefrLevel);
}

function ensureWavBase64(b64: string, sampleRate = 24000): string | null {
  if (!b64) return null;
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 4) return null;
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return b64;
  }
  return pcmBuffersToWavBase64([buf], sampleRate);
}

function stripLeadingWavHeaderIfPresent(buf: Buffer): Buffer {
  if (
    buf.length > 44 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return buf.subarray(44);
  }
  return buf;
}

type IntroVoicePersona = 'robotic_alien' | 'ai_guide';

const ALLOWED_CHARACTER_VOICE_NAMES = new Set([
  'Puck',
  'Fenrir',
  'Kore',
  'Aoede',
  'Charon',
  'Orus',
  'Leda',
  'Zephyr',
]);

async function synthesizeTtsWav(
  ai: GoogleGenAI,
  text: string,
  accent: string,
  cefrLevel = 'B1',
  voicePersona?: IntroVoicePersona,
  characterVoice?: { voiceName?: string; voiceStyle?: string }
): Promise<string | null> {
  const resolvedCefr = VALID_CEFR.has(cefrLevel) ? cefrLevel : 'B1';
  const preparedText = prepareTextForNaturalSpeech(text);
  if (!preparedText) return null;

  const safeCharacterVoice =
    characterVoice?.voiceName && ALLOWED_CHARACTER_VOICE_NAMES.has(characterVoice.voiceName)
      ? characterVoice.voiceName
      : undefined;
  const safeCharacterStyle = characterVoice?.voiceStyle
    ? clampText(characterVoice.voiceStyle, 220)
    : undefined;

  const personaPrefix = voicePersona
    ? `${voicePersona}:`
    : safeCharacterVoice
      ? `char_${safeCharacterVoice}:`
      : '';
  const cacheKey = `${personaPrefix}${accent}:${resolvedCefr}:${preparedText.toLowerCase()}`;
  if (ttsCache.has(cacheKey)) {
    return ttsCache.get(cacheKey)!;
  }

  if (Date.now() < ttsQuotaCooldownUntil) {
    return null;
  }

  let style = buildAdaptiveTtsStyle(accent, resolvedCefr);
  let { voiceName } = selectTtsVoicePersona(accent);

  if (voicePersona === 'robotic_alien') {
    voiceName = 'Charon';
    style =
      'Deep, deliberate, synthetic alien AI machine voice with flat robotic intonation, crisp metallic diction, resonant precision, and controlled pauses between words.';
  } else if (voicePersona === 'ai_guide') {
    voiceName = 'Kore';
    style =
      'Calm, poised, intelligent futuristic holographic AI assistant voice speaking with serene warmth, measured phrasing, clear articulation, and welcoming presence.';
  } else if (safeCharacterVoice) {
    voiceName = safeCharacterVoice;
    if (safeCharacterStyle) {
      style = safeCharacterStyle;
    }
  }

  const attemptSynthesis = async (
    model: string,
    timeoutMs: number,
    withStyleMetadata: boolean
  ): Promise<string | null> => {
    const part = withStyleMetadata
      ? { text: preparedText, speechMetadata: { style } }
      : { text: preparedText };
    const ttsRes = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [part],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
      timeoutMs,
      `Gemini TTS (${model})`
    );
    const rawB64 = extractAllAudioInlineData(ttsRes.candidates?.[0])[0] || null;
    return rawB64 ? ensureWavBase64(rawB64, 24000) : null;
  };

  try {
    let b64: string | null = null;
    try {
      b64 = await attemptSynthesis(TTS_PRIMARY_MODEL, 12000, true);
    } catch (primaryErr: unknown) {
      const mappedPrimary = classifyGeminiError(primaryErr);
      if (mappedPrimary.status === 429 || mappedPrimary.status === 403) {
        throw primaryErr;
      }
      emitCloudLog('WARNING', 'tts_primary_model_fallback', {
        primary: TTS_PRIMARY_MODEL,
        fallback: TTS_FALLBACK_MODEL,
        status: mappedPrimary.status,
        detail: primaryErr instanceof Error ? primaryErr.message : String(primaryErr),
      });
    }

    if (!b64) {
      try {
        b64 = await attemptSynthesis(TTS_FALLBACK_MODEL, 14000, true);
      } catch (fallbackErr: unknown) {
        const mappedFallback = classifyGeminiError(fallbackErr);
        if (mappedFallback.status === 429 || mappedFallback.status === 403) {
          throw fallbackErr;
        }
        emitCloudLog('WARNING', 'tts_fallback_model_retry_plain', {
          fallback: TTS_FALLBACK_MODEL,
          status: mappedFallback.status,
          detail: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
        });
      }
    }

    if (!b64) {
      try {
        b64 = await attemptSynthesis(TTS_PRIMARY_MODEL, 10000, false);
      } catch (plainErr: unknown) {
        const mappedPlain = classifyGeminiError(plainErr);
        if (mappedPlain.status === 429 || mappedPlain.status === 403) {
          throw plainErr;
        }
      }
    }

    if (!b64) {
      b64 = await attemptSynthesis(TTS_FALLBACK_MODEL, 12000, false);
    }

    if (b64) {
      if (ttsCache.size > 200) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, b64);
    }
    return b64;
  } catch (err: unknown) {
    const mapped = classifyGeminiError(err);
    if (mapped.status === 429) {
      const cooldownMs = Math.min(20000, (mapped.retryAfterSeconds ?? 15) * 1000);
      ttsQuotaCooldownUntil = Date.now() + cooldownMs;
      emitCloudLog('WARNING', 'tts_quota_cooldown', {
        cooldownMs,
        reason: mapped.message,
      });
    } else if (mapped.status === 403) {
      emitCloudLog('ERROR', 'tts_auth_error', { reason: mapped.message });
    } else {
      emitCloudLog('WARNING', 'tts_synthesis_fallback', {
        status: mapped.status,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
    return null;
  }
}

function pcmBuffersToWavBase64(chunks: Buffer[], sampleRate = 24000): string | null {
  const totalBytes = chunks.reduce((sum, c) => sum + c.length, 0);
  const aligned = totalBytes - (totalBytes % 2);
  if (aligned <= 0) return null;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + aligned, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(aligned, 40);
  const body = Buffer.concat(chunks).subarray(0, aligned);
  return Buffer.concat([header, body]).toString('base64');
}

function extractCompletedJsonStringField(buffer: string, fieldName: string): string | null {
  const keyPattern = `"${fieldName}"`;
  const keyIdx = buffer.indexOf(keyPattern);
  if (keyIdx < 0) return null;
  let i = keyIdx + keyPattern.length;
  while (i < buffer.length && /\s/.test(buffer[i])) i++;
  if (buffer[i] !== ':') return null;
  i++;
  while (i < buffer.length && /\s/.test(buffer[i])) i++;
  if (buffer[i] !== '"') return null;
  const quoteStart = i;
  i++;
  let escaped = false;
  while (i < buffer.length) {
    const ch = buffer[i];
    if (escaped) {
      escaped = false;
      i++;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      i++;
      continue;
    }
    if (ch === '"') {
      const literal = buffer.slice(quoteStart, i + 1);
      try {
        return JSON.parse(literal) as string;
      } catch (litErr) {
        console.debug(
          'Partial JSON string literal decode skipped:',
          litErr instanceof Error ? litErr.message : litErr
        );
        return null;
      }
    }
    i++;
  }
  return null;
}

async function streamTtsPcmChunks(
  ai: GoogleGenAI,
  text: string,
  accent: string,
  onChunk: (pcmBase64: string, pcmBuffer: Buffer) => void,
  isAborted: () => boolean,
  cefrLevel = 'B1',
  externalSignal?: AbortSignal
): Promise<{ streamed: boolean; cachedWav: string | null }> {
  const resolvedCefr = VALID_CEFR.has(cefrLevel) ? cefrLevel : 'B1';
  const preparedText = prepareTextForNaturalSpeech(text);
  if (!preparedText) {
    return { streamed: false, cachedWav: null };
  }
  const cacheKey = `${accent}:${resolvedCefr}:${preparedText.toLowerCase()}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return { streamed: false, cachedWav: cached };
  }
  if (Date.now() < ttsQuotaCooldownUntil || isAborted() || externalSignal?.aborted) {
    return { streamed: false, cachedWav: null };
  }

  let anyChunk = false;
  const style = buildAdaptiveTtsStyle(accent, resolvedCefr);
  const { voiceName } = selectTtsVoicePersona(accent);

  const attemptModelStream = async (
    model: string,
    timeoutMs: number,
    withStyleMetadata: boolean
  ): Promise<void> => {
    const ttsAbort = new AbortController();
    const unlinkTts = linkAbortSignals(ttsAbort, externalSignal);
    try {
      const part = withStyleMetadata
        ? { text: preparedText, speechMetadata: { style } }
        : { text: preparedText };
      const stream = await withTimeout(
        ai.models.generateContentStream({
          model,
          contents: [
            {
              role: 'user',
              parts: [part],
            },
          ],
          config: {
            abortSignal: ttsAbort.signal,
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          } as never,
        }),
        timeoutMs,
        `Gemini TTS Stream (${model})`
      ).catch((err) => {
        ttsAbort.abort(err);
        throw err;
      });

      const pcmParts: Buffer[] = [];
      const iterator = stream[Symbol.asyncIterator]();
      while (true) {
        if (isAborted() || externalSignal?.aborted) {
          ttsAbort.abort();
          break;
        }
        const perChunkLimitMs = anyChunk ? 7000 : timeoutMs;
        const step = await withTimeout(
          iterator.next(),
          perChunkLimitMs,
          `Gemini TTS Chunk (${model})`
        ).catch((err) => {
          ttsAbort.abort(err);
          throw err;
        });
        if (step.done) break;
        const chunk = step.value;
        const audioParts = extractAllAudioInlineData(chunk.candidates?.[0]);
        for (const b64 of audioParts) {
          const rawBuf = Buffer.from(b64, 'base64');
          const cleanBuf = !anyChunk ? stripLeadingWavHeaderIfPresent(rawBuf) : rawBuf;
          if (cleanBuf.length === 0) continue;
          const cleanB64 = cleanBuf.length === rawBuf.length ? b64 : cleanBuf.toString('base64');
          anyChunk = true;
          pcmParts.push(cleanBuf);
          onChunk(cleanB64, cleanBuf);
        }
      }

      if (anyChunk && !isAborted() && !externalSignal?.aborted) {
        const wavB64 = pcmBuffersToWavBase64(pcmParts, 24000);
        if (wavB64) {
          if (ttsCache.size > 200) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, wavB64);
        }
      }
    } catch (err) {
      ttsAbort.abort(err);
      throw err;
    } finally {
      unlinkTts();
    }
  };

  try {
    try {
      await attemptModelStream(TTS_PRIMARY_MODEL, 10000, true);
    } catch (primaryErr: unknown) {
      if (anyChunk || isAborted() || externalSignal?.aborted) {
        throw primaryErr;
      }
      const mappedPrimary = classifyGeminiError(primaryErr);
      if (mappedPrimary.status === 429 || mappedPrimary.status === 403) {
        throw primaryErr;
      }
      emitCloudLog('WARNING', 'tts_stream_primary_fallback', {
        primary: TTS_PRIMARY_MODEL,
        fallback: TTS_FALLBACK_MODEL,
        status: mappedPrimary.status,
        detail: primaryErr instanceof Error ? primaryErr.message : String(primaryErr),
      });
    }

    if (!anyChunk && !isAborted() && !externalSignal?.aborted) {
      try {
        await attemptModelStream(TTS_FALLBACK_MODEL, 12000, true);
      } catch (fallbackErr: unknown) {
        if (anyChunk || isAborted() || externalSignal?.aborted) {
          throw fallbackErr;
        }
        const mappedFallback = classifyGeminiError(fallbackErr);
        if (mappedFallback.status === 429 || mappedFallback.status === 403) {
          throw fallbackErr;
        }
        emitCloudLog('WARNING', 'tts_stream_fallback_plain_retry', {
          fallback: TTS_FALLBACK_MODEL,
          status: mappedFallback.status,
          detail: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
        });
      }
    }

    if (!anyChunk && !isAborted() && !externalSignal?.aborted) {
      await attemptModelStream(TTS_PRIMARY_MODEL, 10000, false);
    }

    return { streamed: anyChunk, cachedWav: null };
  } catch (err: unknown) {
    const mapped = classifyGeminiError(err);
    if (mapped.status === 429) {
      ttsQuotaCooldownUntil =
        Date.now() + Math.min(20000, (mapped.retryAfterSeconds ?? 15) * 1000);
    } else if (!isAborted() && !externalSignal?.aborted) {
      console.warn('TTS stream fallback triggered:', err instanceof Error ? err.message : String(err));
    }
    // If PCM audio chunks already played to the client, do NOT report streamed=false,
    // otherwise the frontend stops mid-sentence and repeats the entire sentence via browser TTS.
    return { streamed: anyChunk, cachedWav: null };
  }
}

const AUDIO_EXT_MAP: Record<string, { ext: string; mime: string }> = {
  'audio/mpeg': { ext: 'mp3', mime: 'audio/mpeg' },
  'audio/mp3': { ext: 'mp3', mime: 'audio/mpeg' },
  'audio/wav': { ext: 'wav', mime: 'audio/wav' },
  'audio/x-wav': { ext: 'wav', mime: 'audio/wav' },
  'audio/ogg': { ext: 'ogg', mime: 'audio/ogg' },
  'audio/webm': { ext: 'webm', mime: 'audio/webm' },
  'audio/mp4': { ext: 'm4a', mime: 'audio/mp4' },
  'audio/m4a': { ext: 'm4a', mime: 'audio/mp4' },
  'audio/x-m4a': { ext: 'm4a', mime: 'audio/mp4' },
  'audio/aac': { ext: 'aac', mime: 'audio/aac' },
};

const EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
};

const AUDIO_UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'audio');

async function startServer() {
  fs.mkdirSync(AUDIO_UPLOAD_DIR, { recursive: true });
  const app = express();
  app.set('trust proxy', 1);
  app.use((req: Request, res: Response, next: NextFunction) => {
    const rawProto = req.headers['x-forwarded-proto'];
    const forwardedProto = Array.isArray(rawProto) ? rawProto[0] : rawProto;
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
    const hostname = hostHeader.split(':')[0].toLowerCase();
    const isLocalHost =
      !hostname ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1';

    if (!isLocalHost && forwardedProto === 'http' && req.path !== '/api/health') {
      res.redirect(301, `https://${hostHeader}${req.originalUrl}`);
      return;
    }

    if (!isLocalHost && (req.secure || forwardedProto === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
  app.use(
    compression({
      threshold: 1024,
      filter: (req, res) => {
        if (
          req.path === '/api/ai/speaking/voice-turn-stream' ||
          req.path === '/api/ai/speaking/tts-stream' ||
          req.headers['x-no-compression']
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
  app.use(corsAllowlistMiddleware);
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/ai/speaking/')) {
      (req as Request & { _receivedAtMs?: number })._receivedAtMs = Date.now();
    }
    next();
  });
  app.use(express.json({ limit: '16mb' }));
  app.use(monitoringMiddleware);
  app.use(['/api/ai', '/api/uploads'], verifyAppCheckToken, enforceIpAiRateLimit);

  app.get('/api/health', (_req: Request, res: Response) => {
    const latency = computeLatencySummary();
    const errorRate =
      serviceTelemetry.totalRequests > 0
        ? Number((serviceTelemetry.serverErrors5xx / serviceTelemetry.totalRequests).toFixed(4))
        : 0;
    const status = !firebaseWebApiKey
      ? 'degraded'
      : errorRate > 0.25 && serviceTelemetry.totalRequests >= 10
        ? 'degraded'
        : 'healthy';
    const appCheckMode = getAppCheckEnforcementMode();
    res.json({
      ok: true,
      status,
      uptimeSeconds: Math.floor((Date.now() - serviceTelemetry.startedAt) / 1000),
      geminiConfigured: Boolean(getGeminiClient()),
      stringWebAccessConfigured: Boolean(getStringApiKey()),
      firebaseConfigured: Boolean(firebaseWebApiKey && firebaseProjectId),
      appCheckMode,
      appCheckEnforced: appCheckMode === 'enforce',
      emulatorMode: Boolean(
        getValidatedEmulatorHost(process.env.FIREBASE_AUTH_EMULATOR_HOST) ||
          getValidatedEmulatorHost(process.env.FIRESTORE_EMULATOR_HOST)
      ),
      summary: {
        totalRequests: serviceTelemetry.totalRequests,
        serverErrors5xx: serviceTelemetry.serverErrors5xx,
        avgLatencyMs: latency.avgMs,
        p95LatencyMs: latency.p95Ms,
      },
    });
  });

  app.get(
    '/api/monitoring/health',
    requireFirebaseUser,
    requireTeacherUser,
    (_req: AuthenticatedRequest, res: Response) => {
      const latency = computeLatencySummary();
      const routes: Record<string, { count: number; errors: number; avgLatencyMs: number }> = {};
      for (const [key, stat] of serviceTelemetry.routes.entries()) {
        routes[key] = {
          count: stat.count,
          errors: stat.errors,
          avgLatencyMs: stat.count > 0 ? Math.round(stat.totalLatencyMs / stat.count) : 0,
        };
      }
      const appCheckMode = getAppCheckEnforcementMode();
      const totalAppCheckChecked =
        serviceTelemetry.appCheckVerified +
        serviceTelemetry.appCheckMissing +
        serviceTelemetry.appCheckInvalid;
      res.json({
        status: 'ok',
        service: 'fluentra-api',
        uptimeSeconds: Math.floor((Date.now() - serviceTelemetry.startedAt) / 1000),
        counters: {
          totalRequests: serviceTelemetry.totalRequests,
          totalFailures: serviceTelemetry.totalFailures,
          clientErrors4xx: serviceTelemetry.clientErrors4xx,
          serverErrors5xx: serviceTelemetry.serverErrors5xx,
          authFailures: serviceTelemetry.authFailures,
          appCheckVerified: serviceTelemetry.appCheckVerified,
          appCheckMissing: serviceTelemetry.appCheckMissing,
          appCheckInvalid: serviceTelemetry.appCheckInvalid,
          appCheckRejections: serviceTelemetry.appCheckRejections,
          geminiErrors: serviceTelemetry.geminiErrors,
        },
        appCheck: {
          mode: appCheckMode,
          enforced: appCheckMode === 'enforce',
          passRate:
            totalAppCheckChecked > 0
              ? Number((serviceTelemetry.appCheckVerified / totalAppCheckChecked).toFixed(4))
              : null,
        },
        latency,
        routes,
        recentFailures: serviceTelemetry.recentFailures,
      });
    }
  );

  // Extensible AI Service Capability Registry for Speaking, Listening & Writing
  app.get('/api/ai/capabilities', (_req: Request, res: Response) => {
    const aiConfigured = Boolean(getGeminiClient());
    const webAccessConfigured = Boolean(getStringApiKey());
    res.json({
      provider: 'gemini',
      configured: aiConfigured,
      tracks: {
        speaking: {
          available: aiConfigured,
          endpoints: [
            '/api/ai/speaking/start',
            '/api/ai/speaking/voice-turn',
            '/api/ai/speaking/pronunciation',
            '/api/ai/speaking/tts',
          ],
        },
        listening: {
          available: aiConfigured,
          endpoints: ['/api/ai/listening/tts'],
        },
        writing: {
          available: aiConfigured,
          endpoints: ['/api/ai/writing/analyze', '/api/ai/writing/generate-prompt'],
        },
        reading: {
          available: aiConfigured,
          endpoints: [
            '/api/ai/reading/generate',
            '/api/ai/reading/passage-prep',
            '/api/ai/reading/live-analyze',
          ],
        },
        webAccess: {
          available: webAccessConfigured,
          provider: 'string',
          endpoints: ['/api/ai/web-access'],
        },
      },
    });
  });

  // Dedicated String Web Access Endpoint (Search & Fetch via server-side STRING_API_KEY)
  app.post(
    '/api/ai/web-access',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!getStringApiKey()) {
        res.status(503).json({
          error:
            'STRING_API_KEY is not configured on the server. Add it in Render Environment Settings.',
        });
        return;
      }

      const disconnectAbort = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          disconnectAbort.abort(new Error('Client disconnected'));
        }
      });

      const body = req.body as Record<string, unknown>;
      const mode = body.mode === 'fetch' ? 'fetch' : 'search';
      if (mode === 'fetch') {
        const url = typeof body.url === 'string' ? body.url.trim() : '';
        if (!validatePublicWebUrl(url)) {
          res.status(400).json({ error: 'A valid public http/https URL is required.' });
          return;
        }
        const fetched = await fetchWebPageWithString(
          { url },
          { signal: disconnectAbort.signal }
        );
        if (!fetched.ok) {
          if (fetched.statusCode === 429 || fetched.cooldownActive) {
            if (fetched.retryAfterSeconds) {
              res.setHeader('Retry-After', String(fetched.retryAfterSeconds));
            }
            res.status(429).json({
              error: fetched.error || 'String Web Access rate limited. Please retry shortly.',
              cooldownActive: true,
              recoverable: true,
              retryAfterSeconds: fetched.retryAfterSeconds ?? 15,
            });
            return;
          }
          res.status(fetched.statusCode === 504 ? 504 : 502).json({
            error: fetched.error || 'Failed to fetch webpage.',
          });
          return;
        }
        res.json(fetched);
        return;
      }

      const query = clampText(body.query, 300);
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const country = body.country === 'GB' ? 'GB' : 'US';
      const searchResult = await searchWebWithString(
        {
          query,
          country,
          language: 'en',
          maxResults: 5,
        },
        { signal: disconnectAbort.signal }
      );
      if (!searchResult.ok) {
        if (searchResult.statusCode === 429 || searchResult.cooldownActive) {
          if (searchResult.retryAfterSeconds) {
            res.setHeader('Retry-After', String(searchResult.retryAfterSeconds));
          }
          res.status(429).json({
            error: searchResult.error || 'String Web Access rate limited. Please retry shortly.',
            cooldownActive: true,
            recoverable: true,
            retryAfterSeconds: searchResult.retryAfterSeconds ?? 15,
          });
          return;
        }
        res.status(searchResult.statusCode === 504 ? 504 : 502).json({
          error: searchResult.error || 'Web search failed.',
        });
        return;
      }
      res.json(searchResult);
    }
  );

  app.post(
    '/api/uploads/audio',
    requireFirebaseUser,
    requireTeacherUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const mimeRaw = typeof req.body?.mimeType === 'string'
          ? req.body.mimeType.trim().toLowerCase().split(';')[0]
          : '';
        const spec = AUDIO_EXT_MAP[mimeRaw];
        if (!spec) {
          res.status(400).json({
            error: 'Unsupported audio format. Please upload MP3, WAV, OGG, M4A, AAC, or WebM audio.',
          });
          return;
        }
        const audioBase64 = typeof req.body?.audioBase64 === 'string'
          ? req.body.audioBase64.trim()
          : '';
        if (!audioBase64) {
          res.status(400).json({ error: 'Audio payload is empty.' });
          return;
        }
        const buffer = Buffer.from(audioBase64, 'base64');
        if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
          res.status(400).json({ error: 'Audio file must be between 1 byte and 8 MB.' });
          return;
        }
        const safeFilename = `${crypto.randomUUID()}.${spec.ext}`;
        const resolvedPath = path.resolve(AUDIO_UPLOAD_DIR, safeFilename);
        if (!resolvedPath.startsWith(AUDIO_UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid upload path.' });
          return;
        }
        await fs.promises.writeFile(resolvedPath, buffer);
        res.json({ audioUrl: `/api/media/audio/${safeFilename}` });
      } catch (err) {
        console.error('Audio upload failed:', err);
        res.status(500).json({ error: 'Could not store uploaded audio file.' });
      }
    }
  );

  app.get('/api/media/audio/:filename', (req: Request, res: Response) => {
    const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
    const match = filename.match(
      /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(mp3|wav|ogg|webm|m4a|aac)$/i
    );
    if (!match) {
      res.status(404).json({ error: 'Audio file not found.' });
      return;
    }
    const ext = match[2].toLowerCase();
    const resolvedPath = path.resolve(AUDIO_UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(AUDIO_UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Audio file not found.' });
      return;
    }
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolvedPath);
  });

  const LIVE_AGENT_SYSTEM_INSTRUCTION =
    'You are a close, chill, witty friend hanging out and chatting casually in English (like over coffee or voice chat). You talk completely naturally—no robotic greetings, no teacher lecturing, no fake enthusiasm. Use natural contractions, casual phrasing, idioms where appropriate, and react authentically to what the user says. BANNED: "That\'s interesting!", "Great question!", "Absolutely!", "Let\'s explore that!", "That\'s a great point!", "How can I help you today?", "As an AI...".';

  function buildLiveCoachPromptRules(params: {
    cefrLevel: string;
    cefrGuide: string;
    accent: string;
    currentTopic: string;
    avoidTopics: string[];
    historyLines: string;
    turnCount: number;
    webResearchContext?: string;
    recentAssistantReplies?: string[];
  }): string {
    const {
      cefrLevel,
      cefrGuide,
      accent,
      currentTopic,
      avoidTopics,
      historyLines,
      turnCount,
      webResearchContext,
      recentAssistantReplies = [],
    } = params;
    const topicShiftHint =
      turnCount >= 5 && turnCount % 5 === 0
        ? 'Only shift topicLabel slightly if the chat naturally wandered.'
        : 'Stay anchored to the current vibe.';
    const webSection = webResearchContext
      ? `\nWeb Research Facts (weave naturally, never read URLs aloud):\n${webResearchContext}`
      : '';
    const recentPartnerAvoidSection =
      recentAssistantReplies.length > 0
        ? `\nAvoid repeating these recent partner lines:\n${recentAssistantReplies
            .slice(-4)
            .map((r) => `- "${clampText(r, 150)}"`)
            .join('\n')}`
        : '';

    return `CEFR: ${cefrLevel} (${cefrGuide}) | Dialect: ${accent === 'en-GB' ? 'British' : 'American'} English
Topic: ${currentTopic || 'Open chat'}${avoidTopics.length ? ` | Avoid: ${avoidTopics.slice(-5).join(', ')}` : ''}
History:
${historyLines || '(Starting chat)'}${webSection}${recentPartnerAvoidSection}

Rules:
- Persona: Talk 100% like a close friend hanging out. Casual, witty, spontaneous, natural. Never sound like a robot or formal teacher. Respond directly to the user's thought.
- Hyper-Precise Surgical Feedback (بدون عبارات عامة أو معلبة): Analyze the user's exact utterance word-by-word. Identify precise grammatical structures, lexical choices, phrasing habits, and pronunciation specifics. Never use generic placeholder feedback.
- Accurate Real-Level Assessment (تقييم دقيق وحقيقي للمستوى): Score strictly and honestly (0–100) against CEFR ${cefrLevel} benchmarks based on actual performance accuracy, vocabulary variety, and fluency.
- Cadence: Keep assistantReply to 1–2 crisp, spoken sentences (${topicShiftHint}). Often leave followUpQuestion="" so it feels like a genuine back-and-forth chat.
- Coaching JSON Structure (STRICT SEPARATION - NO OVERLAPPING):
  1. grammarFeedback: Focus EXCLUSIVELY on sentence structure, grammar mechanics, tenses, and syntactic correctness (no vocabulary or idiom discussion).
  2. vocabularyUpgrade: Focus EXCLUSIVELY on introducing fresh, advanced native words, phrasal verbs, or idioms that elevate word choice (no grammar critiques here).
  3. pronunciationTip: Focus EXCLUSIVELY on phonetics, linking, vowel sounds, and syllable rhythm.
  4. correctedSentence: The complete native rewritten sentence.`;
  }

  // 0. Autonomous AI Live Coach Conversation Starter (No Fixed Topics)
  app.post(
    '/api/ai/speaking/start',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI Speaking Assistant.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const accent = accentCheck.value;
      const includeVoiceAudio = body.includeVoiceAudio === true;
      const avoidTopics = Array.isArray(body.avoidTopics)
        ? body.avoidTopics.map((t) => clampText(t, 80)).filter(Boolean).slice(-15)
        : [];
      const practiceFocus = clampText(body.practiceFocus, 120);

      const cefrGuide = CEFR_GUIDANCE[cefrLevel] || CEFR_GUIDANCE.B1;
      const avoidListText =
        avoidTopics.length > 0
          ? `Do NOT choose or repeat any of these recently discussed subjects: ${avoidTopics.join(', ')}.`
          : 'Pick something fresh and unexpected.';
      const focusInstruction = practiceFocus
        ? `Requested conversation mode/focus: ${practiceFocus}. Design the topicLabel and openingLine specifically for this practice style.`
        : '';

      const starterPrompt = `Create a fresh 1-on-1 spoken English conversation opener.
CEFR ${cefrLevel} (${cefrGuide}) | ${accent === 'en-GB' ? 'British' : 'American'} English
${avoidListText}
${focusInstruction}
Rules: Pick any compelling real-world, cultural, tech, psychology, work, travel, or playful mini-debate subject. Personality: Intelligent, friendly, witty, open-minded, curious, confident, respectful, emotionally aware, and spontaneous.
Expression & Tone: Use natural spoken English (everyday phrases, light phrasal verbs, natural collocations, contractions) appropriate for CEFR ${cefrLevel}. Never be overly enthusiastic or artificially positive. Do not be a sycophantic yes-man. Sound like an articulate, grounded human friend presenting a thoughtful observation, genuine dilemma, or counter-intuitive premise. Keep openingLine to 1-2 natural sentences.`;

      try {
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          contents: starterPrompt,
          config: {
            systemInstruction:
              'You are a close, chill, witty friend starting a casual conversation in English. Sound completely natural, spontaneous, and friendly—like chatting over coffee. Never sound robotic or teacher-like.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                topicLabel: { type: Type.STRING },
                openingLine: { type: Type.STRING },
              },
              required: ['topicLabel', 'openingLine'],
            },
            maxOutputTokens: 512,
            temperature: 0.95,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          },
          validate: (obj) => {
            if (!clampText(obj.openingLine, 420)) {
              throw new MalformedAiResponseError('AI Coach returned an empty conversation opener.');
            }
          },
        });

        const openingLine = clampText(parsed.openingLine, 420);
        const topicLabel = clampText(parsed.topicLabel, 80);

        const audioWavBase64 =
          includeVoiceAudio && openingLine
            ? await synthesizeTtsWav(ai, openingLine, accent, cefrLevel)
            : null;

        res.json({
          openingLine,
          topicLabel: topicLabel || 'Open Conversation',
          audioWavBase64,
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 1. Autonomous AI Live Coach Voice & Text Conversation Turn
  app.post(
    '/api/ai/speaking/voice-turn',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI Speaking Assistant.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const mimeCheck = validateAndNormalizeAudioMimeType(body.mimeType);
      if (!mimeCheck.ok) {
        res.status(mimeCheck.status).json({ error: mimeCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const accent = accentCheck.value;
      const validatedMimeType = mimeCheck.mimeType;
      const currentTopic = clampText(body.currentTopic, 80);
      const turnCount =
        typeof body.turnCount === 'number' && Number.isFinite(body.turnCount) && body.turnCount >= 0
          ? Math.min(200, Math.round(body.turnCount))
          : 1;
      const avoidTopics = Array.isArray(body.avoidTopics)
        ? body.avoidTopics.map((t) => clampText(t, 80)).filter(Boolean).slice(-12)
        : [];
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const userText = clampText(body.userMessage, 1500);
      const includeVoiceAudio = body.includeVoiceAudio === true;

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const recentAssistantReplies = extractRecentAssistantReplies(rawHistory);
      const historyLines = rawHistory
        .map((item) => {
          if (!item || typeof item !== 'object') return '';
          const rec = item as Record<string, unknown>;
          const role = rec.role === 'assistant' ? 'Partner' : 'Student';
          const text = clampText(rec.text, 320);
          return text ? `${role}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      try {
        if (audioBase64) {
          const audioValidation = validateAudioBase64Payload(audioBase64, validatedMimeType);
          if (!audioValidation.ok) {
            res.status(audioValidation.status).json({ error: audioValidation.error });
            return;
          }
        }
        const hasAudio = Boolean(audioBase64 && audioBase64.length > 32);
        if (!userText && !hasAudio) {
          res.status(400).json({
            error:
              'Could not detect clear speech in your recording. Please speak clearly into your microphone or type a response.',
          });
          return;
        }

        const handlerStartMs = Date.now();
        const receivedAtMs =
          (req as Request & { _receivedAtMs?: number })._receivedAtMs ?? handlerStartMs;
        const uploadAndParseMs = Math.max(0, handlerStartMs - receivedAtMs);

        const disconnectAbort = new AbortController();
        res.on('close', () => {
          if (!res.writableEnded) {
            disconnectAbort.abort(new Error('Client disconnected'));
          }
        });

        // STAGE 1: Dedicated Speech-to-Text via gemini-3.5-transcribe (never overwritten by preview captions)
        let sttMs = 0;
        let verifiedSttTranscript = '';
        if (hasAudio) {
          const sttStartMs = Date.now();
          const sttResult = await transcribeSpeechWithGemini(ai, {
            audioBase64,
            mimeType: validatedMimeType,
            accent,
            signal: disconnectAbort.signal,
          });
          sttMs = Date.now() - sttStartMs;
          verifiedSttTranscript = sttResult.transcript;
          if (!verifiedSttTranscript) {
            res.status(400).json({
              error:
                'Could not detect clear speech in your recording. Please speak clearly into your microphone and try again.',
            });
            return;
          }
        }

        const resolvedTranscript = hasAudio ? verifiedSttTranscript : userText;
        if (!resolvedTranscript) {
          res.status(400).json({
            error:
              'Could not detect clear speech in your recording. Please speak clearly into your microphone or type a response.',
          });
          return;
        }

        const researchStartMs = Date.now();
        const webResearch = await resolveStringWebResearchContext(ai, {
          userText: resolvedTranscript,
          historyLines,
          currentTopic,
          accent,
          signal: disconnectAbort.signal,
        });
        const researchMs = Date.now() - researchStartMs;
        const researchRouterMs = webResearch?.timingsMs.routerMs ?? 0;
        const stringApiMs = webResearch?.timingsMs.stringApiMs ?? 0;
        const researchSynthMs = webResearch?.timingsMs.synthMs ?? 0;

        const cefrGuide = CEFR_GUIDANCE[cefrLevel] || CEFR_GUIDANCE.B1;
        const commonRules = buildLiveCoachPromptRules({
          cefrLevel,
          cefrGuide,
          accent,
          currentTopic,
          avoidTopics,
          historyLines,
          turnCount,
          webResearchContext: webResearch?.brief,
          recentAssistantReplies,
        });

        // STAGE 2: AI Coach generates response & fluency feedback from verified transcript
        const evalPrompt = hasAudio
          ? `${commonRules}
Verified spoken transcript from Speech-to-Text (exact speaker words): "${resolvedTranscript.replace(/"/g, '\\"')}"

Task:
1. Set studentTranscript to the exact verified transcript above word-for-word (never invent, omit, or rewrite their words).
2. Respond naturally as their conversational partner directly to what they actually said in assistantReply + optional followUpQuestion.
3. Evaluate grammar, vocabulary, sentence structure, natural alternatives, and fluency from their verified spoken transcript.
4. Provide 1 concise, practical American/British pronunciation & connected-speech tip tailored to words/contractions in what they said (pronunciationTip) and an encouraging, realistic 0-100 pronunciationScore.`
          : `${commonRules}
Student entered response via text typing: "${resolvedTranscript.replace(/"/g, '\\"')}"

Task:
1. Set studentTranscript to the exact typed text above.
2. Evaluate grammar, vocabulary, sentence structure, word choice, natural expressions, fluency, and repeated mistakes from the text.
3. For pronunciationTip, set: "Microphone was off for this turn. Speak via microphone to practice phonetic rhythm and pronunciation."
4. Set pronunciationScore to 90 (do not penalize typed turns for missing audio).
5. Formulate assistantReply + optional followUpQuestion to continue the conversation naturally.`;

        const geminiStartMs = Date.now();
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          externalSignal: disconnectAbort.signal,
          contents: evalPrompt,
          config: {
            systemInstruction: LIVE_AGENT_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                studentTranscript: { type: Type.STRING },
                assistantReply: { type: Type.STRING },
                followUpQuestion: { type: Type.STRING },
                topicLabel: { type: Type.STRING },
                grammarFeedback: { type: Type.STRING },
                correctedSentence: { type: Type.STRING },
                vocabularyUpgrade: { type: Type.STRING },
                pronunciationTip: { type: Type.STRING },
                grammarScore: { type: Type.INTEGER },
                vocabularyScore: { type: Type.INTEGER },
                pronunciationScore: { type: Type.INTEGER },
                fluencyScore: { type: Type.INTEGER },
                overallScore: { type: Type.INTEGER },
              },
              required: [
                'studentTranscript',
                'assistantReply',
                'followUpQuestion',
                'topicLabel',
                'grammarFeedback',
                'correctedSentence',
                'vocabularyUpgrade',
                'pronunciationTip',
                'grammarScore',
                'vocabularyScore',
                'pronunciationScore',
                'fluencyScore',
                'overallScore',
              ],
            },
            maxOutputTokens: 1536,
            temperature: 0.7,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          },
          validate: (obj) => {
            if (!clampText(obj.assistantReply, 900)) {
              throw new MalformedAiResponseError('AI Coach returned an incomplete reply.');
            }
          },
        });
        const geminiTotalMs = Date.now() - geminiStartMs;

        const rawReply = clampText(parsed.assistantReply, 900);
        if (!rawReply) {
          throw new MalformedAiResponseError('AI Coach returned an incomplete reply.');
        }
        const rawFollow = clampText(parsed.followUpQuestion, 300);

        const resolvedReply = resolveNonRepeatingReply({
          assistantReply: rawReply,
          followUpQuestion: rawFollow,
          recentAssistantReplies,
          cefrLevel,
          userText: resolvedTranscript,
          currentTopic,
          turnCount,
        });
        const assistantReply = resolvedReply.assistantReply;
        const followUpQuestion = resolvedReply.followUpQuestion;

        const spokenScript = followUpQuestion
          ? `${assistantReply} ${followUpQuestion}`.trim()
          : assistantReply;

        const ttsStartMs = Date.now();
        const audioWavBase64 =
          includeVoiceAudio && spokenScript
            ? await synthesizeTtsWav(ai, spokenScript, accent, cefrLevel)
            : null;
        const ttsTotalMs = includeVoiceAudio && spokenScript ? Date.now() - ttsStartMs : 0;
        const totalMs = Date.now() - handlerStartMs;
        const stageTimingsMs = {
          uploadAndParseMs,
          sttMs,
          researchMs,
          researchRouterMs,
          stringApiMs,
          researchSynthMs,
          geminiTotalMs,
          ttsTotalMs,
          totalMs,
        };
        emitCloudLog('INFO', 'voice_turn_latency_profile', {
          ...stageTimingsMs,
          hasAudio,
          audioBase64Length: audioBase64.length,
          webResearchUsed: Boolean(webResearch),
        });

        const clampScore = (v: unknown, fallback = 78) =>
          typeof v === 'number' && !Number.isNaN(v)
            ? Math.max(0, Math.min(100, Math.round(v)))
            : fallback;

        res.json({
          transcript: resolvedTranscript,
          feedback: {
            assistantReply,
            followUpQuestion,
            topicLabel: clampText(parsed.topicLabel, 80) || currentTopic || 'Live Conversation',
            grammarFeedback: clampText(parsed.grammarFeedback, 400),
            correctedSentence: clampText(parsed.correctedSentence, 400),
            vocabularyUpgrade: clampText(parsed.vocabularyUpgrade, 400),
            pronunciationTip: clampText(parsed.pronunciationTip, 400),
            grammarScore: clampScore(parsed.grammarScore),
            vocabularyScore: clampScore(parsed.vocabularyScore),
            pronunciationScore: clampScore(parsed.pronunciationScore),
            fluencyScore: clampScore(parsed.fluencyScore),
            overallScore: clampScore(parsed.overallScore),
          },
          audioWavBase64,
          stageTimingsMs,
          ...(webResearch?.sources?.length ? { webSources: webResearch.sources } : {}),
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 1a. Dedicated Speech-to-Text Endpoint (gemini-3.5-transcribe)
  app.post(
    '/api/ai/speaking/transcribe',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const mimeCheck = validateAndNormalizeAudioMimeType(body.mimeType);
      if (!mimeCheck.ok) {
        res.status(mimeCheck.status).json({ error: mimeCheck.error });
        return;
      }
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const audioValidation = validateAudioBase64Payload(audioBase64, mimeCheck.mimeType);
      if (!audioValidation.ok) {
        res.status(audioValidation.status).json({ error: audioValidation.error });
        return;
      }

      const disconnectAbort = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          disconnectAbort.abort(new Error('Client disconnected'));
        }
      });

      try {
        const result = await transcribeSpeechWithGemini(ai, {
          audioBase64,
          mimeType: mimeCheck.mimeType,
          accent: accentCheck.value,
          signal: disconnectAbort.signal,
        });
        if (!result.transcript) {
          res.status(400).json({
            error:
              'Could not detect clear speech in your recording. Please speak clearly into your microphone and try again.',
          });
          return;
        }
        res.json({
          transcript: result.transcript,
          model: result.model,
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 1b. Pipelined Streaming Voice Turn (Stage 1: gemini-3.5-transcribe STT → Stage 2: Coach JSON + Streaming PCM TTS)
  app.post(
    '/api/ai/speaking/voice-turn-stream',
    requireFirebaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI Speaking Assistant.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const mimeCheck = validateAndNormalizeAudioMimeType(body.mimeType);
      if (!mimeCheck.ok) {
        res.status(mimeCheck.status).json({ error: mimeCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const accent = accentCheck.value;
      const validatedMimeType = mimeCheck.mimeType;
      const currentTopic = clampText(body.currentTopic, 80);
      const turnCount =
        typeof body.turnCount === 'number' && Number.isFinite(body.turnCount) && body.turnCount >= 0
          ? Math.min(200, Math.round(body.turnCount))
          : 1;
      const avoidTopics = Array.isArray(body.avoidTopics)
        ? body.avoidTopics.map((t) => clampText(t, 80)).filter(Boolean).slice(-12)
        : [];
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const userText = clampText(body.userMessage, 1500);
      const includeVoiceStream = body.includeVoiceStream !== false;

      if (audioBase64) {
        const audioValidation = validateAudioBase64Payload(audioBase64, validatedMimeType);
        if (!audioValidation.ok) {
          res.status(audioValidation.status).json({ error: audioValidation.error });
          return;
        }
      }

      const hasAudio = Boolean(audioBase64 && audioBase64.length > 32);
      if (!userText && !hasAudio) {
        res.status(400).json({
          error:
            'Could not detect clear speech in your recording. Please speak clearly into your microphone or type a response.',
        });
        return;
      }

      const rawIdemHeader = req.headers['x-idempotency-key'];
      const streamIdemRaw = Array.isArray(rawIdemHeader)
        ? rawIdemHeader[0]?.trim()
        : rawIdemHeader?.trim();
      const streamInFlightCompositeKey =
        streamIdemRaw && IDEMPOTENCY_HEADER_PATTERN.test(streamIdemRaw)
          ? `${req.verifiedUser?.uid || 'anon'}:${streamIdemRaw}`
          : null;
      if (streamInFlightCompositeKey) {
        if (
          streamTurnInFlightKeys.has(streamInFlightCompositeKey) ||
          streamTurnCompletedKeys.has(streamInFlightCompositeKey)
        ) {
          res.status(409).json({
            error: 'Duplicate speaking turn request is already processed or in progress.',
          });
          return;
        }
        streamTurnInFlightKeys.add(streamInFlightCompositeKey);
      }

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const recentAssistantReplies = extractRecentAssistantReplies(rawHistory);
      const historyLines = rawHistory
        .map((item) => {
          if (!item || typeof item !== 'object') return '';
          const rec = item as Record<string, unknown>;
          const role = rec.role === 'assistant' ? 'Partner' : 'Student';
          const text = clampText(rec.text, 320);
          return text ? `${role}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      let clientClosed = false;
      const streamDisconnectAbort = new AbortController();
      let pingTimer: ReturnType<typeof setInterval> | null = null;
      const clearPingTimer = () => {
        if (pingTimer !== null) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
      };
      res.on('close', () => {
        clientClosed = true;
        clearPingTimer();
        if (streamInFlightCompositeKey) {
          streamTurnInFlightKeys.delete(streamInFlightCompositeKey);
        }
        if (!res.writableEnded) {
          streamDisconnectAbort.abort(new Error('Client disconnected'));
        }
      });
      const sendEvent = (obj: unknown) => {
        if (!clientClosed && !res.writableEnded) {
          res.write(`${JSON.stringify(obj)}\n`);
        }
      };
      pingTimer = setInterval(() => sendEvent({ type: 'ping' }), 4000);

      const pipelineStartMs = Date.now();
      const receivedAtMs =
        (req as Request & { _receivedAtMs?: number })._receivedAtMs ?? pipelineStartMs;
      const uploadAndParseMs = Math.max(0, pipelineStartMs - receivedAtMs);
      let sttMs = 0;
      let researchMs = 0;
      let researchRouterMs = 0;
      let stringApiMs = 0;
      let researchSynthMs = 0;
      let geminiFirstTokenMs = 0;
      let geminiTotalMs = 0;
      let ttsFirstChunkMs = 0;
      let ttsTotalMs = 0;

      // Emit immediate NDJSON heartbeat + stage progress so proxies and UI update immediately
      sendEvent({ type: 'ping' });
      sendEvent({ type: 'stage', stage: 'analyzing_speech' });

      // STAGE 1: Strict dedicated Speech-to-Text before coach generation
      let verifiedSttTranscript = '';
      if (hasAudio) {
        const sttStartMs = Date.now();
        try {
          const sttRes = await transcribeSpeechWithGemini(ai, {
            audioBase64,
            mimeType: validatedMimeType,
            accent,
            signal: streamDisconnectAbort.signal,
          });
          sttMs = Date.now() - sttStartMs;
          verifiedSttTranscript = sttRes.transcript;
        } catch (sttErr) {
          if (clientClosed) {
            res.end();
            return;
          }
          const mappedStt = parseGeminiError(sttErr);
          sendEvent({
            type: 'error',
            status: mappedStt.status,
            code: mappedStt.code,
            error: mappedStt.message,
            ...(mappedStt.retryAfterSeconds
              ? { retryAfterSeconds: mappedStt.retryAfterSeconds }
              : {}),
          });
          res.end();
          return;
        }

        if (clientClosed) {
          res.end();
          return;
        }

        if (!verifiedSttTranscript) {
          sendEvent({
            type: 'error',
            status: 400,
            error:
              'Could not detect clear speech in your recording. Please speak clearly into your microphone and try again.',
          });
          res.end();
          return;
        }
      }

      const resolvedTranscript = hasAudio ? verifiedSttTranscript : userText;
      if (!resolvedTranscript) {
        sendEvent({
          type: 'error',
          status: 400,
          error:
            'Could not detect clear speech in your recording. Please speak clearly into your microphone or type a response.',
        });
        res.end();
        return;
      }

      // Immediately deliver verified transcript to UI before Stage 2 runs
      if (hasAudio) {
        sendEvent({ type: 'transcript', transcript: resolvedTranscript });
      }
      sendEvent({ type: 'stage', stage: 'generating_feedback' });

      const researchStartMs = Date.now();
      let webResearch: Awaited<ReturnType<typeof resolveStringWebResearchContext>> = null;
      try {
        webResearch = await resolveStringWebResearchContext(ai, {
          userText: resolvedTranscript,
          historyLines,
          currentTopic,
          accent,
          signal: streamDisconnectAbort.signal,
        });
        if (webResearch) {
          researchRouterMs = webResearch.timingsMs.routerMs;
          stringApiMs = webResearch.timingsMs.stringApiMs;
          researchSynthMs = webResearch.timingsMs.synthMs;
        }
      } catch (webErr) {
        console.warn('Streaming web research skipped due to non-fatal error:', webErr);
      } finally {
        researchMs = Date.now() - researchStartMs;
      }

      const cefrGuide = CEFR_GUIDANCE[cefrLevel] || CEFR_GUIDANCE.B1;
      const commonRules = buildLiveCoachPromptRules({
        cefrLevel,
        cefrGuide,
        accent,
        currentTopic,
        avoidTopics,
        historyLines,
        turnCount,
        webResearchContext: webResearch?.brief,
        recentAssistantReplies,
      });

      const contentsPayload = hasAudio
        ? `${commonRules}
Verified spoken transcript from Speech-to-Text (exact speaker words): "${resolvedTranscript.replace(/"/g, '\\"')}"

Task:
1. Set studentTranscript to the exact verified transcript above word-for-word (never invent, omit, or alter their words).
2. Keep assistantReply natural and crisp (1-2 conversational sentences, under 35 words) and followUpQuestion to 1 short engaging sentence (under 18 words) so voice response starts immediately.
3. Evaluate grammar, vocabulary, sentence structure, natural alternatives, and fluency concisely (1 short sentence per feedback field).
4. Provide 1 concise, practical American/British pronunciation & connected-speech tip tailored to words/contractions in what they said (pronunciationTip) and an encouraging, realistic 0-100 pronunciationScore.`
        : `${commonRules}
Student entered response via text typing: "${resolvedTranscript.replace(/"/g, '\\"')}"

Task:
1. Set studentTranscript to the exact typed text above.
2. Keep assistantReply crisp (1-2 conversational sentences, under 35 words) and followUpQuestion to 1 short engaging sentence (under 18 words).
3. Evaluate grammar, vocabulary, sentence structure, word choice, natural expressions, fluency, and repeated mistakes concisely (1 short sentence per feedback field).
4. For pronunciationTip, set: "Microphone was off for this turn. Speak via microphone to practice phonetic rhythm and pronunciation."
5. Set pronunciationScore to 90 (do not penalize typed turns for missing audio).`;

      const streamConfig = {
        systemInstruction: LIVE_AGENT_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            studentTranscript: { type: Type.STRING },
            assistantReply: { type: Type.STRING },
            followUpQuestion: { type: Type.STRING },
            topicLabel: { type: Type.STRING },
            grammarFeedback: { type: Type.STRING },
            correctedSentence: { type: Type.STRING },
            vocabularyUpgrade: { type: Type.STRING },
            pronunciationTip: { type: Type.STRING },
            grammarScore: { type: Type.INTEGER },
            vocabularyScore: { type: Type.INTEGER },
            pronunciationScore: { type: Type.INTEGER },
            fluencyScore: { type: Type.INTEGER },
            overallScore: { type: Type.INTEGER },
          },
          propertyOrdering: [
            'assistantReply',
            'followUpQuestion',
            'topicLabel',
            'grammarFeedback',
            'correctedSentence',
            'vocabularyUpgrade',
            'pronunciationTip',
            'grammarScore',
            'vocabularyScore',
            'pronunciationScore',
            'fluencyScore',
            'overallScore',
            'studentTranscript',
          ],
          required: [
            'studentTranscript',
            'assistantReply',
            'followUpQuestion',
            'topicLabel',
            'grammarFeedback',
            'correctedSentence',
            'vocabularyUpgrade',
            'pronunciationTip',
            'grammarScore',
            'vocabularyScore',
            'pronunciationScore',
            'fluencyScore',
            'overallScore',
          ],
        },
        maxOutputTokens: 1536,
        temperature: 0.7,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      };

      let replyEmitted = false;
      let generatingStageEmitted = true;
      let emittedAssistantReply = '';
      let emittedFollowUpQuestion = '';
      let ttsPromise: Promise<void> = Promise.resolve();
      let fullJsonBuffer = '';

      const emitGeneratingStage = () => {
        if (generatingStageEmitted || clientClosed) return;
        generatingStageEmitted = true;
        sendEvent({ type: 'stage', stage: 'generating_feedback' });
      };

      const triggerEarlyReplyAndTts = (
        verifiedTranscript: string,
        assistantReplyRaw: string,
        followRaw: string
      ) => {
        if (replyEmitted || clientClosed) return;
        const resolvedReply = resolveNonRepeatingReply({
          assistantReply: clampText(assistantReplyRaw, 900),
          followUpQuestion: clampText(followRaw, 300),
          recentAssistantReplies,
          cefrLevel,
          userText: verifiedTranscript || 'Spoken turn response',
          currentTopic,
          turnCount,
        });
        const assistantReply = resolvedReply.assistantReply;
        const followUpQuestion = resolvedReply.followUpQuestion;
        if (!assistantReply) return;
        replyEmitted = true;
        emitGeneratingStage();
        emittedAssistantReply = assistantReply;
        emittedFollowUpQuestion = followUpQuestion;
        sendEvent({
          type: 'reply',
          transcript: verifiedTranscript,
          assistantReply,
          followUpQuestion,
        });

        const spokenScript = followUpQuestion
          ? `${assistantReply} ${followUpQuestion}`.trim()
          : assistantReply;
        if (includeVoiceStream && spokenScript) {
          const ttsStartMs = Date.now();
          ttsPromise = (async () => {
            try {
              const ttsOutcome = await streamTtsPcmChunks(
                ai,
                spokenScript,
                accent,
                (pcmBase64) => {
                  if (!ttsFirstChunkMs) {
                    ttsFirstChunkMs = Date.now() - ttsStartMs;
                  }
                  sendEvent({ type: 'audio', pcmBase64 });
                },
                () => clientClosed,
                cefrLevel,
                streamDisconnectAbort.signal
              );
              if (ttsOutcome.cachedWav) {
                if (!ttsFirstChunkMs) {
                  ttsFirstChunkMs = Date.now() - ttsStartMs;
                }
                sendEvent({ type: 'tts_wav', audioWavBase64: ttsOutcome.cachedWav });
              } else if (!ttsOutcome.streamed) {
                const unaryWav =
                  !clientClosed && !streamDisconnectAbort.signal.aborted
                    ? await synthesizeTtsWav(ai, spokenScript, accent, cefrLevel)
                    : null;
                if (unaryWav && !clientClosed) {
                  if (!ttsFirstChunkMs) {
                    ttsFirstChunkMs = Date.now() - ttsStartMs;
                  }
                  sendEvent({ type: 'tts_wav', audioWavBase64: unaryWav });
                } else if (!clientClosed) {
                  sendEvent({ type: 'audio_fallback' });
                }
              } else {
                sendEvent({ type: 'audio_end' });
              }
            } finally {
              ttsTotalMs = Date.now() - ttsStartMs;
            }
          })();
        }
      };

      try {
        const geminiStartMs = Date.now();
        const consumeCoachStream = async (
          stream: AsyncIterable<{ text?: string }>
        ) => {
          for await (const chunk of stream) {
            if (clientClosed) break;
            if (chunk.text) {
              if (!geminiFirstTokenMs) {
                geminiFirstTokenMs = Date.now() - geminiStartMs;
              }
              fullJsonBuffer += chunk.text;
            }
            if (!replyEmitted) {
              const earlyReply = extractCompletedJsonStringField(fullJsonBuffer, 'assistantReply');
              const earlyFollow = extractCompletedJsonStringField(fullJsonBuffer, 'followUpQuestion');
              if (earlyReply !== null && earlyFollow !== null) {
                triggerEarlyReplyAndTts(
                  resolvedTranscript,
                  earlyReply,
                  earlyFollow
                );
              }
            }
          }
        };

        const coachStream = await generateContentStreamWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          contents: contentsPayload,
          config: streamConfig,
          primaryTimeoutMs: 12000,
          fallbackTimeoutMs: 25000,
          isAborted: () => clientClosed,
          externalSignal: streamDisconnectAbort.signal,
        });

        try {
          await consumeCoachStream(coachStream);
        } catch (iterErr) {
          const iterClassified = classifyGeminiError(iterErr);
          if (
            !clientClosed &&
            !streamDisconnectAbort.signal.aborted &&
            fullJsonBuffer.length === 0 &&
            iterClassified.retryable
          ) {
            emitCloudLog('INFO', 'gemini_stream_empty_retry', {
              model: 'gemini-4-hydrogen',
              code: iterClassified.code,
              message: iterClassified.message,
            });
            const fbAbort = new AbortController();
            const unlinkFb = linkAbortSignals(fbAbort, streamDisconnectAbort.signal);
            try {
              const fallbackStream = await withTimeout(
                ai.models.generateContentStream({
                  model: 'gemini-4-hydrogen',
                  contents: contentsPayload as never,
                  config: buildModelSafeConfig('gemini-4-hydrogen', {
                    ...streamConfig,
                    abortSignal: fbAbort.signal,
                  }) as never,
                }),
                30000,
                'Gemini Stream gemini-4-hydrogen'
              ).catch((fbErr) => {
                fbAbort.abort(fbErr);
                throw fbErr;
              });
              await consumeCoachStream(fallbackStream);
            } finally {
              unlinkFb();
            }
          } else {
            throw iterErr;
          }
        }
        geminiTotalMs = Date.now() - geminiStartMs;

        if (clientClosed) {
          res.end();
          return;
        }

        let parsed: Record<string, unknown>;
        try {
          parsed = parseAiJsonRobust(fullJsonBuffer);
          if (!clampText(parsed.assistantReply, 900)) {
            throw new MalformedAiResponseError('AI Coach returned an incomplete reply.');
          }
        } catch (streamParseErr: unknown) {
          if (
            !(streamParseErr instanceof MalformedAiResponseError) ||
            clientClosed ||
            streamDisconnectAbort.signal.aborted
          ) {
            throw streamParseErr;
          }

          emitCloudLog('INFO', 'gemini_stream_json_fallback', {
            model: 'gemini-4-hydrogen',
            code: streamParseErr.code,
            detail: streamParseErr.message,
            bufferLength: fullJsonBuffer.length,
          });

          const fbAbort = new AbortController();
          const unlinkFb = linkAbortSignals(fbAbort, streamDisconnectAbort.signal);
          try {
            const fbRes = await withTimeout(
              ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents: contentsPayload as never,
                config: buildModelSafeConfig('gemini-4-hydrogen', {
                  ...streamConfig,
                  abortSignal: fbAbort.signal,
                }) as never,
              }),
              28000,
              'Gemini Stream JSON Fallback gemini-4-hydrogen'
            ).catch((fbErr) => {
              fbAbort.abort(fbErr);
              throw fbErr;
            });
            parsed = parseAiJsonRobust(fbRes.text ?? '');
          } finally {
            unlinkFb();
          }
        }

        const rawAssistantReply = clampText(parsed.assistantReply, 900);
        if (!rawAssistantReply) {
          throw new MalformedAiResponseError('AI Coach returned an incomplete reply.');
        }
        const rawFollowUpQuestion = clampText(parsed.followUpQuestion, 300);

        if (!replyEmitted) {
          triggerEarlyReplyAndTts(resolvedTranscript, rawAssistantReply, rawFollowUpQuestion);
        }

        const finalAssistantReply =
          emittedAssistantReply ||
          resolveNonRepeatingReply({
            assistantReply: rawAssistantReply,
            followUpQuestion: rawFollowUpQuestion,
            recentAssistantReplies,
            cefrLevel,
            userText: resolvedTranscript,
            currentTopic,
            turnCount,
          }).assistantReply;
        const finalFollowUpQuestion = replyEmitted
          ? emittedFollowUpQuestion
          : resolveNonRepeatingReply({
              assistantReply: rawAssistantReply,
              followUpQuestion: rawFollowUpQuestion,
              recentAssistantReplies,
              cefrLevel,
              userText: resolvedTranscript,
              currentTopic,
              turnCount,
            }).followUpQuestion;

        const clampScore = (v: unknown, fallback = 78) =>
          typeof v === 'number' && !Number.isNaN(v)
            ? Math.max(0, Math.min(100, Math.round(v)))
            : fallback;

        sendEvent({
          type: 'feedback',
          transcript: resolvedTranscript,
          feedback: {
            assistantReply: finalAssistantReply,
            followUpQuestion: finalFollowUpQuestion,
            topicLabel: clampText(parsed.topicLabel, 80) || currentTopic || 'Live Conversation',
            grammarFeedback: clampText(parsed.grammarFeedback, 400),
            correctedSentence: clampText(parsed.correctedSentence, 400),
            vocabularyUpgrade: clampText(parsed.vocabularyUpgrade, 400),
            pronunciationTip: clampText(parsed.pronunciationTip, 400),
            grammarScore: clampScore(parsed.grammarScore),
            vocabularyScore: clampScore(parsed.vocabularyScore),
            pronunciationScore: clampScore(parsed.pronunciationScore),
            fluencyScore: clampScore(parsed.fluencyScore),
            overallScore: clampScore(parsed.overallScore),
          },
          ...(webResearch?.sources?.length ? { webSources: webResearch.sources } : {}),
        });

        await ttsPromise;
        const totalMs = Date.now() - pipelineStartMs;
        const stageTimingsMs = {
          uploadAndParseMs,
          sttMs,
          researchMs,
          researchRouterMs,
          stringApiMs,
          researchSynthMs,
          geminiFirstTokenMs,
          geminiTotalMs,
          ttsFirstChunkMs,
          ttsTotalMs,
          totalMs,
        };
        emitCloudLog('INFO', 'voice_turn_stream_latency_profile', {
          ...stageTimingsMs,
          hasAudio,
          audioBase64Length: audioBase64.length,
          webResearchUsed: Boolean(webResearch),
        });
        if (streamInFlightCompositeKey) {
          streamTurnCompletedKeys.set(streamInFlightCompositeKey);
        }
        sendEvent({ type: 'stage', stage: 'complete', stageTimingsMs });
        sendEvent({
          type: 'done',
          stageTimingsMs,
        });
        res.end();
      } catch (err) {
        if (clientClosed) {
          res.end();
          return;
        }
        const mapped = parseGeminiError(err);
        await ttsPromise.catch((ttsErr) => {
          emitCloudLog('WARNING', 'tts_stream_cleanup_warning', {
            reason: ttsErr instanceof Error ? ttsErr.message : String(ttsErr),
          });
        });
        sendEvent({
          type: 'error',
          status: mapped.status,
          code: mapped.code,
          error: mapped.message,
          ...(mapped.retryAfterSeconds ? { retryAfterSeconds: mapped.retryAfterSeconds } : {}),
        });
        res.end();
      } finally {
        clearPingTimer();
        if (streamInFlightCompositeKey) {
          streamTurnInFlightKeys.delete(streamInFlightCompositeKey);
        }
      }
    }
  );

  // 2. Pronunciation Drill Evaluator (Stage 1: gemini-3.5-transcribe STT → Stage 2: Phonetic Scoring)
  app.post(
    '/api/ai/speaking/pronunciation',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const mimeCheck = validateAndNormalizeAudioMimeType(body.mimeType);
      if (!mimeCheck.ok) {
        res.status(mimeCheck.status).json({ error: mimeCheck.error });
        return;
      }
      const targetPhrase = clampText(body.targetPhrase, 300);
      const focusSound = clampText(body.focusSound, 160);
      const accent = accentCheck.value;
      const validatedMimeType = mimeCheck.mimeType;
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      let heardText = clampText(body.spokenText, 400);

      if (audioBase64) {
        const audioValidation = validateAudioBase64Payload(audioBase64, validatedMimeType);
        if (!audioValidation.ok) {
          res.status(audioValidation.status).json({ error: audioValidation.error });
          return;
        }
      }

      if (!targetPhrase || (!audioBase64 && !heardText)) {
        res.status(400).json({
          error: 'Target phrase and recorded microphone audio or recognized speech are required.',
        });
        return;
      }

      try {
        const hasAudio = Boolean(audioBase64 && audioBase64.length > 32);
        let verifiedHeardText = '';
        if (hasAudio) {
          const sttResult = await transcribeSpeechWithGemini(ai, {
            audioBase64,
            mimeType: validatedMimeType,
            accent,
          });
          verifiedHeardText = sttResult.transcript;
          if (!verifiedHeardText) {
            res.status(400).json({
              error:
                'Could not detect clear speech in your recording. Please read the phrase clearly into your microphone and try again.',
            });
            return;
          }
        }

        const drillPrompt = hasAudio
          ? `Target English sentence: "${targetPhrase}"
Phonetic/Stress Focus: ${focusSound || 'Natural rhythm and clear articulation'}
Accent Standard: ${accent === 'en-GB' ? 'British English' : 'American English'}
Verified spoken transcript (exact words spoken): "${verifiedHeardText.replace(/"/g, '\\"')}"

Listen to the student's audio recording alongside their verified spoken transcript, set heardText to "${verifiedHeardText.replace(/"/g, '\\"')}", and evaluate:
- accuracyScore (0-100): phonetic accuracy against the target sentence
- rhythmScore (0-100): syllable timing, linking, stress, and natural cadence
- coachFeedback: 1 encouraging, direct sentence highlighting what they articulated well
- specificTip: 1 practical phonetic tip on mouth position, tongue placement, or word linking.`
          : `Target English sentence: "${targetPhrase}"
Phonetic/Stress Focus: ${focusSound || 'Natural rhythm and clear articulation'}
Accent Standard: ${accent === 'en-GB' ? 'British English' : 'American English'}
Typed/recognized student text: "${heardText.replace(/"/g, '\\"')}"

Set heardText to "${heardText.replace(/"/g, '\\"')}", compare what the student produced against the target sentence, and provide encouraging, concrete pronunciation coaching with accuracyScore (0-100) and rhythmScore (0-100).`;

        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          contents: hasAudio
            ? {
                parts: [
                  {
                    inlineData: {
                      mimeType: validatedMimeType,
                      data: audioBase64,
                    },
                  },
                  { text: drillPrompt },
                ],
              }
            : drillPrompt,
          config: {
            systemInstruction:
              'You are a phonetics and English pronunciation coach. Output strictly valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                heardText: { type: Type.STRING },
                accuracyScore: { type: Type.INTEGER },
                rhythmScore: { type: Type.INTEGER },
                coachFeedback: { type: Type.STRING },
                specificTip: { type: Type.STRING },
              },
              required: [
                'heardText',
                'accuracyScore',
                'rhythmScore',
                'coachFeedback',
                'specificTip',
              ],
            },
            maxOutputTokens: 1024,
          },
          validate: (obj) => {
            if (
              !clampText(obj.coachFeedback, 400) ||
              typeof obj.accuracyScore !== 'number' ||
              typeof obj.rhythmScore !== 'number'
            ) {
              throw new MalformedAiResponseError(
                'AI Coach returned an incomplete pronunciation evaluation.'
              );
            }
          },
        });
        const coachFeedback = clampText(parsed.coachFeedback, 400);
        const specificTip = clampText(parsed.specificTip, 300);
        if (!coachFeedback || typeof parsed.accuracyScore !== 'number' || typeof parsed.rhythmScore !== 'number') {
          throw new MalformedAiResponseError('AI Coach returned an incomplete pronunciation evaluation.');
        }
        res.json({
          heardText: hasAudio
            ? verifiedHeardText || '(unclear speech)'
            : heardText || clampText(parsed.heardText, 400) || '(unclear speech)',
          accuracyScore: Math.max(
            0,
            Math.min(100, Math.round(parsed.accuracyScore))
          ),
          rhythmScore: Math.max(
            0,
            Math.min(100, Math.round(parsed.rhythmScore))
          ),
          coachFeedback,
          specificTip,
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 3. Dedicated TTS Endpoint for Speaking Practice Replay
  app.post(
    '/api/ai/speaking/tts',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const text = clampText(body.text, 700);
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech playback.' });
        return;
      }
      const rawPersona =
        typeof body.voicePersona === 'string' ? body.voicePersona.trim() : '';
      const voicePersona: IntroVoicePersona | undefined =
        rawPersona === 'robotic_alien' || rawPersona === 'ai_guide'
          ? rawPersona
          : undefined;
      const rawCharVoice =
        typeof body.characterVoiceName === 'string'
          ? body.characterVoiceName.trim()
          : '';
      const characterVoiceName = ALLOWED_CHARACTER_VOICE_NAMES.has(rawCharVoice)
        ? rawCharVoice
        : undefined;
      const characterVoiceStyle =
        typeof body.characterVoiceStyle === 'string'
          ? clampText(body.characterVoiceStyle, 220)
          : undefined;

      try {
        const audioWavBase64 = await synthesizeTtsWav(
          ai,
          text,
          accentCheck.value,
          cefrCheck.value,
          voicePersona,
          characterVoiceName
            ? { voiceName: characterVoiceName, voiceStyle: characterVoiceStyle }
            : undefined
        );
        res.json({ audioWavBase64: audioWavBase64 || null, accent: accentCheck.value });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 3a. Streaming PCM TTS Endpoint (low-latency first-audio playback)
  app.post(
    '/api/ai/speaking/tts-stream',
    requireFirebaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ code: 'GEMINI_NOT_CONFIGURED', error: 'GEMINI_API_KEY is not configured on the server.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const text = clampText(body.text, 700);
      const accent = accentCheck.value;
      const cefrLevel = cefrCheck.value;
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech playback.' });
        return;
      }

      const preparedCacheText = prepareTextForNaturalSpeech(text).toLowerCase();
      const cacheKey = `${accent}:${cefrLevel}:${preparedCacheText}`;
      const cachedWav = ttsCache.get(cacheKey);
      if (cachedWav) {
        res.json({ audioWavBase64: cachedWav, accent });
        return;
      }

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      let closed = false;
      res.on('close', () => {
        closed = true;
      });

      try {
        await streamTtsPcmChunks(
          ai,
          text,
          accent,
          (_b64, buf) => {
            if (!closed && !res.writableEnded) {
              res.write(buf);
            }
          },
          () => closed,
          cefrLevel
        );
      } catch (err) {
        emitCloudLog('WARNING', 'tts_stream_endpoint_error', {
          reason: err instanceof Error ? err.message : String(err),
        });
      } finally {
        if (!res.writableEnded) {
          res.end();
        }
      }
    }
  );

  // 3b. Dedicated Listening Studio TTS Endpoint (US & UK Native Audio Synthesis)
  app.post(
    '/api/ai/listening/tts',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Using built-in browser speech playback instead.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const accentCheck = parseValidatedAccent(body.accent, 'en-US');
      if (!accentCheck.ok) {
        res.status(accentCheck.status).json({ error: accentCheck.error });
        return;
      }
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const text = clampText(body.text, 700);
      if (!text) {
        res.status(400).json({ error: 'Lesson script text is required.' });
        return;
      }

      try {
        const audioWavBase64 = await synthesizeTtsWav(ai, text, accentCheck.value, cefrCheck.value);
        res.json({
          audioWavBase64: audioWavBase64 || null,
          accent: accentCheck.value,
          fallbackToBrowser: !audioWavBase64,
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 4. AI Writing Evaluator (IELTS Rubric, Academic Vocab, Grammar/Syntax, Cohesion & Sentence Upgrades)
  const VALID_ESSAY_STYLES = new Set(['opinion', 'discussion', 'argumentative']);
  const CEFR_WRITING_TARGETS: Record<string, { min: number; max: number; rubricNote: string }> = {
    A1: {
      min: 60,
      max: 90,
      rubricNote: 'Focus on clear basic sentences, correct present/past verb forms, basic connectors (and, but, because), and simple opinion clarity.',
    },
    A2: {
      min: 100,
      max: 140,
      rubricNote: 'Expect linked sentences, clear everyday vocabulary, basic paragraph breaks, and consistent tense control.',
    },
    B1: {
      min: 150,
      max: 200,
      rubricNote: 'Evaluate clear topic sentences, supporting examples, balanced paragraph transitions, and emerging complex clauses.',
    },
    B2: {
      min: 210,
      max: 260,
      rubricNote: 'Evaluate IELTS Band 6.5–7 standards: explicit thesis, developed body paragraphs, academic collocations, concession clauses, and high grammatical accuracy.',
    },
    C1: {
      min: 260,
      max: 320,
      rubricNote: 'Evaluate IELTS Band 7.5–8 standards: nuanced argumentation, varied complex syntax, formal register, precise lexical collocations, and seamless cohesion.',
    },
    C2: {
      min: 290,
      max: 360,
      rubricNote: 'Evaluate IELTS Band 8.5–9 standards: authoritative academic prose, subtle concession/synthesis, effortless cohesion, and exact lexical/syntactic mastery.',
    },
  };

  app.post(
    '/api/ai/writing/analyze',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI writing feedback.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B2');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const text = clampText(body.text, 8000);
      const writingType = clampText(body.writingType, 40) || 'essay';
      const essayStyleRaw = clampText(body.essayStyle, 30).toLowerCase();
      if (essayStyleRaw && !VALID_ESSAY_STYLES.has(essayStyleRaw)) {
        res.status(400).json({
          error: `Unsupported essay style "${essayStyleRaw}". Supported styles: opinion, discussion, argumentative.`,
        });
        return;
      }
      const essayStyle = essayStyleRaw || undefined;
      const promptTitle = clampText(body.promptTitle, 400) || 'English Essay Writing Task';
      const cefrLevel = cefrCheck.value;

      if (text.length < 15) {
        res.status(400).json({
          error: 'Please write at least 15 characters before running AI evaluation.',
        });
        return;
      }

      const cefrGuide = CEFR_WRITING_TARGETS[cefrLevel] || CEFR_WRITING_TARGETS.B2;

      try {
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-4-hydrogen',
          fallbackModel: 'gemini-3.1-flash-lite',
          contents: `Task Type: ${writingType}${essayStyle ? ` (IELTS-style ${essayStyle} essay)` : ''}
Target CEFR Level: ${cefrLevel} (Target length ~${cefrGuide.min}-${cefrGuide.max} words; ${cefrGuide.rubricNote})
Prompt:
"""
${promptTitle}
"""

Student Writing Draft:
"""
${text}
"""

Perform a rigorous, constructive academic writing evaluation adapted to CEFR ${cefrLevel}:
1. rubricScores (each 0-100):
   - taskAchievement: How fully and directly the draft addresses the prompt, position/thesis, and both sides if discussion/argumentative.
   - cohesionCoherence: Paragraph organization, topic sentences, logical progression, and linking transitions.
   - vocabulary: Academic register, formal expressions, natural collocations, and precision/variety.
   - grammarAccuracy: Grammatical correctness, clause/sentence variety, syntax control, and punctuation.
2. overallScore (0-100): Weighted integer reflection of the 4 rubricScores.
3. estimatedCefr: Realistic CEFR level of this draft ("A1", "A2", "B1", "B2", "C1", or "C2").
4. cefrAdaptationNote: 1-2 sentences comparing this draft against CEFR ${cefrLevel} standards and explaining the single highest-impact change to level up.
5. summaryFeedback: 2-3 clear, encouraging sentences summarizing performance.
6. strengths: 2-3 concrete strengths observed directly in the draft.
7. cohesionFeedback:
   - score (0-100, matching rubricScores.cohesionCoherence)
   - summary: Assessment of intro/body/conclusion and logical flow.
   - paragraphFlow: Specific note on paragraph transitions and topic sentences.
   - suggestedTransitions: 3-5 useful linking expressions suited to CEFR ${cefrLevel} and this essay's logic.
8. grammarIssues: Up to 6 genuine grammar, syntax, clause structure, or punctuation issues found in the draft ({ original, correction, reason, category: "grammar" | "syntax" | "punctuation" | "spelling" }). Empty array if error-free.
9. vocabularySuggestions: Up to 5 informal or repeated words from the draft upgraded with academic alternatives, collocations, a formal expression, and an example ({ word, alternatives, collocations, formalExpression, example }).
10. formalExpressions: 3 topic-relevant formal expressions and academic collocations ({ expression, usage, collocation }).
11. sentenceImprovements: Take 3-5 actual sentences from the student's draft and show each originalSentence beside an improvedAcademicSentence tailored to CEFR ${cefrLevel}+ with focusArea (e.g., "Academic register", "Complex syntax", "Cohesion", "Grammar clarity") and a short explanation.
12. improvedExcerpt: A short, cohesive sample paragraph rewriting the opening or core body paragraph at an elevated academic standard.`,
          config: {
            systemInstruction:
              'You are a senior IELTS Writing examiner and Cambridge CEFR academic writing coach. Base all scores and corrections strictly on the actual text submitted—never invent errors that are not in the draft. Keep feedback encouraging, crystal-clear, and properly calibrated to the requested CEFR level (A1 through C2). Return strictly valid JSON.',
            temperature: 0.25,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                estimatedCefr: { type: Type.STRING },
                cefrAdaptationNote: { type: Type.STRING },
                rubricScores: {
                  type: Type.OBJECT,
                  properties: {
                    taskAchievement: { type: Type.INTEGER },
                    cohesionCoherence: { type: Type.INTEGER },
                    vocabulary: { type: Type.INTEGER },
                    grammarAccuracy: { type: Type.INTEGER },
                  },
                  required: [
                    'taskAchievement',
                    'cohesionCoherence',
                    'vocabulary',
                    'grammarAccuracy',
                  ],
                },
                summaryFeedback: { type: Type.STRING },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                cohesionFeedback: {
                  type: Type.OBJECT,
                  properties: {
                    score: { type: Type.INTEGER },
                    summary: { type: Type.STRING },
                    paragraphFlow: { type: Type.STRING },
                    suggestedTransitions: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['score', 'summary', 'paragraphFlow', 'suggestedTransitions'],
                },
                grammarIssues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      original: { type: Type.STRING },
                      correction: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      category: { type: Type.STRING },
                    },
                    required: ['original', 'correction', 'reason', 'category'],
                  },
                },
                vocabularySuggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      alternatives: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      collocations: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      formalExpression: { type: Type.STRING },
                      example: { type: Type.STRING },
                    },
                    required: ['word', 'alternatives', 'collocations', 'formalExpression', 'example'],
                  },
                },
                formalExpressions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      expression: { type: Type.STRING },
                      usage: { type: Type.STRING },
                      collocation: { type: Type.STRING },
                    },
                    required: ['expression', 'usage', 'collocation'],
                  },
                },
                sentenceImprovements: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      originalSentence: { type: Type.STRING },
                      improvedAcademicSentence: { type: Type.STRING },
                      focusArea: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: [
                      'originalSentence',
                      'improvedAcademicSentence',
                      'focusArea',
                      'explanation',
                    ],
                  },
                },
                improvedExcerpt: { type: Type.STRING },
              },
              required: [
                'overallScore',
                'estimatedCefr',
                'cefrAdaptationNote',
                'rubricScores',
                'summaryFeedback',
                'strengths',
                'cohesionFeedback',
                'grammarIssues',
                'vocabularySuggestions',
                'formalExpressions',
                'sentenceImprovements',
                'improvedExcerpt',
              ],
            },
          },
          validate: (obj) => {
            if (
              !obj.rubricScores ||
              typeof obj.rubricScores !== 'object' ||
              !clampText(obj.summaryFeedback, 1000)
            ) {
              throw new MalformedAiResponseError(
                'AI writing evaluator returned an incomplete rubric.'
              );
            }
          },
        });

        if (
          !parsed.rubricScores ||
          typeof parsed.rubricScores !== 'object' ||
          !clampText(parsed.summaryFeedback, 1000)
        ) {
          throw new MalformedAiResponseError('AI writing evaluator returned an incomplete rubric.');
        }

        const est = String(parsed.estimatedCefr || cefrLevel).toUpperCase();
        const rawRubric = parsed.rubricScores as Record<string, unknown>;
        const clampScore = (v: unknown, fallback = 75) =>
          Math.max(0, Math.min(100, Math.round(Number(v) || fallback)));

        const rubricScores = {
          taskAchievement: clampScore(rawRubric.taskAchievement, 76),
          cohesionCoherence: clampScore(rawRubric.cohesionCoherence, 75),
          vocabulary: clampScore(rawRubric.vocabulary, 74),
          grammarAccuracy: clampScore(rawRubric.grammarAccuracy, 76),
        };
        const avgRubric = Math.round(
          (rubricScores.taskAchievement +
            rubricScores.cohesionCoherence +
            rubricScores.vocabulary +
            rubricScores.grammarAccuracy) /
            4
        );
        const rawCohesion = (parsed.cohesionFeedback as Record<string, unknown>) || {};

        const validIssueCats = new Set(['grammar', 'syntax', 'punctuation', 'spelling']);
        const grammarIssues = Array.isArray(parsed.grammarIssues)
          ? parsed.grammarIssues.slice(0, 6).map((item) => {
              const r = (item || {}) as Record<string, unknown>;
              const cat = String(r.category || 'grammar').toLowerCase();
              return {
                original: clampText(r.original, 240),
                correction: clampText(r.correction, 240),
                reason: clampText(r.reason, 260),
                category: validIssueCats.has(cat) ? cat : 'grammar',
              };
            })
          : [];

        const vocabularySuggestions = Array.isArray(parsed.vocabularySuggestions)
          ? parsed.vocabularySuggestions.slice(0, 5).map((item) => {
              const r = (item || {}) as Record<string, unknown>;
              return {
                word: clampText(r.word, 80),
                alternatives: Array.isArray(r.alternatives)
                  ? r.alternatives.slice(0, 4).map((a) => clampText(a, 60))
                  : [],
                collocations: Array.isArray(r.collocations)
                  ? r.collocations.slice(0, 4).map((c) => clampText(c, 80))
                  : [],
                formalExpression: clampText(r.formalExpression, 160),
                example: clampText(r.example, 240),
              };
            })
          : [];

        const formalExpressions = Array.isArray(parsed.formalExpressions)
          ? parsed.formalExpressions.slice(0, 4).map((item) => {
              const r = (item || {}) as Record<string, unknown>;
              return {
                expression: clampText(r.expression, 140),
                usage: clampText(r.usage, 180),
                collocation: clampText(r.collocation, 120),
              };
            })
          : [];

        const sentenceImprovements = Array.isArray(parsed.sentenceImprovements)
          ? parsed.sentenceImprovements.slice(0, 5).map((item) => {
              const r = (item || {}) as Record<string, unknown>;
              return {
                originalSentence: clampText(r.originalSentence, 360),
                improvedAcademicSentence: clampText(r.improvedAcademicSentence, 380),
                focusArea: clampText(r.focusArea, 60) || 'Academic register',
                explanation: clampText(r.explanation, 260),
              };
            })
          : [];

        res.json({
          overallScore: Number.isFinite(Number(parsed.overallScore))
            ? clampScore(parsed.overallScore, avgRubric)
            : avgRubric,
          estimatedCefr: VALID_CEFR.has(est) ? est : cefrLevel,
          essayStyle,
          cefrAdaptationNote: clampText(parsed.cefrAdaptationNote, 500),
          rubricScores,
          summaryFeedback: clampText(parsed.summaryFeedback, 1000),
          strengths: Array.isArray(parsed.strengths)
            ? parsed.strengths.slice(0, 5).map((s) => clampText(s, 220))
            : [],
          cohesionFeedback: {
            score: clampScore(rawCohesion.score, rubricScores.cohesionCoherence),
            summary: clampText(
              rawCohesion.summary || 'Paragraph ideas connect sequentially.',
              400
            ),
            paragraphFlow: clampText(
              rawCohesion.paragraphFlow ||
                'Maintain one focused central point per body paragraph.',
              400
            ),
            suggestedTransitions: Array.isArray(rawCohesion.suggestedTransitions)
              ? rawCohesion.suggestedTransitions.slice(0, 6).map((t) => clampText(t, 60))
              : ['Furthermore', 'However', 'Consequently'],
          },
          grammarIssues,
          vocabularySuggestions,
          formalExpressions,
          sentenceImprovements,
          improvedExcerpt: clampText(parsed.improvedExcerpt, 900),
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 4b. AI CEFR-Adapted IELTS Essay Prompt Generator (A1 - C2)
  app.post(
    '/api/ai/writing/generate-prompt',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate writing prompts.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B2');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const styleRaw = clampText(body.essayStyle, 30).toLowerCase();
      if (styleRaw && !VALID_ESSAY_STYLES.has(styleRaw)) {
        res.status(400).json({
          error: `Unsupported essay style "${styleRaw}". Supported styles: opinion, discussion, argumentative.`,
        });
        return;
      }
      const essayStyle = styleRaw || 'opinion';
      const topic = clampText(body.topic, 80) || 'Technology & Society';
      const cefrGuide = CEFR_WRITING_TARGETS[cefrLevel] || CEFR_WRITING_TARGETS.B2;

      const styleInstruction =
        essayStyle === 'opinion'
          ? 'an IELTS Opinion Essay ("To what extent do you agree or disagree?" or "Do you think this is positive?")'
          : essayStyle === 'discussion'
            ? 'an IELTS Discussion Essay ("Discuss both views and give your own opinion.")'
            : 'an IELTS Argumentative Essay weighing advantages/disadvantages or causes/solutions.';

      try {
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          contents: `Generate ${styleInstruction} adapted strictly for CEFR level ${cefrLevel} on a fresh, engaging angle around "${topic}".
Word target for this level: ${cefrGuide.min}-${cefrGuide.max} words.
Level calibration: ${cefrGuide.rubricNote}
Return:
- title: Concise essay title (5-9 words)
- summary: 1-sentence learning focus
- writingPrompt: The complete IELTS-style task question clearly phrased for CEFR ${cefrLevel}
- outlineSteps: 4 short paragraph plan steps
- starterThesis: 1 model thesis sentence calibrated to CEFR ${cefrLevel}`,
          config: {
            systemInstruction:
              'You design IELTS-style academic essay tasks calibrated accurately from CEFR A1 to C2. Return strictly valid JSON.',
            temperature: 0.7,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                writingPrompt: { type: Type.STRING },
                outlineSteps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                starterThesis: { type: Type.STRING },
              },
              required: ['title', 'summary', 'writingPrompt', 'outlineSteps', 'starterThesis'],
            },
          },
          validate: (obj) => {
            if (!clampText(obj.title, 120) || !clampText(obj.writingPrompt, 600)) {
              throw new MalformedAiResponseError(
                'AI writing prompt generator returned an incomplete prompt.'
              );
            }
          },
        });

        const title = clampText(parsed.title, 120);
        const writingPrompt = clampText(parsed.writingPrompt, 600);
        if (!title || !writingPrompt) {
          throw new MalformedAiResponseError('AI writing prompt generator returned an incomplete prompt.');
        }

        const outline = Array.isArray(parsed.outlineSteps)
          ? parsed.outlineSteps.slice(0, 4).map((s, idx) => `${idx + 1}. ${clampText(s, 180)}`)
          : [];

        const id = `ai-essay-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
        res.json({
          material: {
            id,
            title,
            category: 'writing',
            writingType: 'essay',
            essayStyle,
            topic,
            cefrLevel,
            durationMinutes: cefrLevel === 'A1' || cefrLevel === 'A2' ? 20 : cefrLevel === 'B1' ? 25 : 35,
            targetWordRange: { min: cefrGuide.min, max: cefrGuide.max },
            summary:
              clampText(parsed.summary, 240) ||
              `CEFR ${cefrLevel} ${essayStyle} essay task on ${topic.toLowerCase()}.`,
            lessonBody:
              outline.length > 0
                ? `Suggested Essay Plan (${cefrGuide.min}–${cefrGuide.max} words):\n${outline.join('\n')}`
                : `Recommended structure (${cefrGuide.min}–${cefrGuide.max} words):\n1. Introduction\n2. Body Paragraph 1\n3. Body Paragraph 2\n4. Conclusion`,
            audioScript: '',
            defaultAccent: 'en-GB',
            audioUrl: '',
            writingPrompt,
            keyExamples: parsed.starterThesis
              ? [clampText(parsed.starterThesis, 260)]
              : [],
            fillInGaps: [],
            quizQuestions: [],
            isPublished: true,
            teacherId: 'system-curriculum',
            teacherName: 'Fluentra AI Coach',
          },
          source: 'gemini',
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 5. AI Random Reading Passage Generator (CEFR A1-C2)
  const READING_TOPICS_LIST = [
    'Technology',
    'Science',
    'Education',
    'Psychology',
    'Society',
    'Environment',
    'Everyday Life',
  ] as const;

  const READING_ANGLES = [
    'an unexpected real-world discovery',
    'a small daily experiment with surprising results',
    'a local community initiative solving a practical problem',
    'how a recent shift changes everyday habits',
    'a behind-the-scenes look at how experts solve a puzzle',
    'contrasting two viewpoints on a modern trend',
    'a historical turning point that still affects daily life today',
    'an overlooked detail that makes a big difference',
  ];

  const CEFR_READING_GUIDANCE: Record<string, string> = {
    A1: '110-140 words in 2 short paragraphs. Simple present and past simple sentences, concrete everyday vocabulary, clear sequence.',
    A2: '150-190 words in 2-3 clear paragraphs. Everyday connectors (because, although, however, first, then) and familiar experiences.',
    B1: '210-260 words in 3 well-structured paragraphs. Clear topic sentences, practical examples, phrasal verbs, and cause-and-effect explanations.',
    B2: '260-320 words in 3-4 analytical paragraphs. Nuanced reasoning, precise collocations, balanced arguments, and varied clause structure.',
    C1: '320-390 words in 3-4 sophisticated paragraphs. Idiomatic academic/editorial register, subtle concessions, and abstract synthesis.',
    C2: '360-440 words in 4 nuanced paragraphs. Authoritative prose, subtle irony or philosophical depth, exact lexical precision, and complex argumentation.',
  };

  app.post(
    '/api/ai/reading/generate',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate AI reading passages.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const requestedTopic = clampText(body.topic, 60);
      const topic = (READING_TOPICS_LIST as readonly string[]).includes(requestedTopic)
        ? requestedTopic
        : READING_TOPICS_LIST[Math.floor(Math.random() * READING_TOPICS_LIST.length)];

      const excludeTitles = Array.isArray(body.excludeTitles)
        ? body.excludeTitles
            .slice(0, 15)
            .map((t) => clampText(t, 120))
            .filter(Boolean)
        : [];

      const angle = READING_ANGLES[Math.floor(Math.random() * READING_ANGLES.length)];
      const seedNonce = crypto.randomBytes(3).toString('hex');

      try {
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          timeoutMs: 32000,
          contents: `Create a completely original English reading comprehension passage.
CEFR Level: ${cefrLevel}
Topic Category: ${topic}
Creative Angle: ${angle}
Variation Seed: ${seedNonce}
Length & Language Target: ${CEFR_READING_GUIDANCE[cefrLevel] || CEFR_READING_GUIDANCE.B1}
${excludeTitles.length > 0 ? `Do NOT reuse or closely imitate these existing titles:\n- ${excludeTitles.join('\n- ')}` : ''}

Requirements:
1. Engaging, realistic, non-generic title (max 85 chars) and concise 1-sentence summary (max 220 chars).
2. Well-written multi-paragraph lessonBody separated by double newlines (\n\n). Make it vivid, specific, and genuinely enjoyable to read at CEFR ${cefrLevel}.
3. 2 short keyExamples highlighting notable grammar or discourse features present in the passage.
4. 3 vocabularyNotes (term, partOfSpeech, definition, example) selected directly from the passage.
5. 2 trueFalseQuestions (statement, isTrue, explanation) testing accurate reading comprehension.
6. 2 multiple-choice quizQuestions (prompt, 4 distinct options, correctIndex 0-3, explanation) testing main idea and detail.`,
          config: {
            systemInstruction:
              'You are a master EFL/CEFR curriculum author writing original reading comprehension passages. Output strictly valid JSON matching the schema.',
            temperature: 0.75,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                lessonBody: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
                keyExamples: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                vocabularyNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      definition: { type: Type.STRING },
                      example: { type: Type.STRING },
                    },
                    required: ['term', 'partOfSpeech', 'definition', 'example'],
                  },
                },
                trueFalseQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      statement: { type: Type.STRING },
                      isTrue: { type: Type.BOOLEAN },
                      explanation: { type: Type.STRING },
                    },
                    required: ['statement', 'isTrue', 'explanation'],
                  },
                },
                quizQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      prompt: { type: Type.STRING },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                    required: ['prompt', 'options', 'correctIndex', 'explanation'],
                  },
                },
              },
              required: [
                'title',
                'summary',
                'lessonBody',
                'durationMinutes',
                'keyExamples',
                'vocabularyNotes',
                'trueFalseQuestions',
                'quizQuestions',
              ],
            },
          },
          validate: (obj) => {
            if (
              clampText(obj.title, 120).length < 3 ||
              clampText(obj.summary, 500).length < 10 ||
              clampText(obj.lessonBody, 8000).length < 60
            ) {
              throw new MalformedAiResponseError(
                'AI reading generator returned an incomplete passage.'
              );
            }
          },
        });

        const id = `ai-reading-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;

        const title = clampText(parsed.title, 120);
        const summary = clampText(parsed.summary, 500);
        const lessonBody = clampText(parsed.lessonBody, 8000);

        if (title.length < 3 || summary.length < 10 || lessonBody.length < 60) {
          throw new MalformedAiResponseError('AI reading generator returned an incomplete passage.');
        }

        const keyExamples = Array.isArray(parsed.keyExamples)
          ? parsed.keyExamples.map((e) => clampText(e, 260)).filter(Boolean).slice(0, 6)
          : [];

        const vocabularyNotes = Array.isArray(parsed.vocabularyNotes)
          ? parsed.vocabularyNotes
              .slice(0, 8)
              .map((v) => {
                const rec = (v || {}) as Record<string, unknown>;
                return {
                  term: clampText(rec.term, 60),
                  partOfSpeech: clampText(rec.partOfSpeech, 30) || 'word',
                  definition: clampText(rec.definition, 240),
                  example: clampText(rec.example, 240),
                };
              })
              .filter((v) => v.term && v.definition)
          : [];

        const trueFalseQuestions = Array.isArray(parsed.trueFalseQuestions)
          ? parsed.trueFalseQuestions
              .slice(0, 5)
              .map((tf, idx) => {
                const rec = (tf || {}) as Record<string, unknown>;
                return {
                  id: `${id}-tf-${idx + 1}`,
                  statement: clampText(rec.statement, 280),
                  isTrue: Boolean(rec.isTrue),
                  explanation: clampText(rec.explanation, 320),
                };
              })
              .filter((tf) => tf.statement)
          : [];

        const quizQuestions = Array.isArray(parsed.quizQuestions)
          ? parsed.quizQuestions
              .slice(0, 5)
              .map((q, idx) => {
                const rec = (q || {}) as Record<string, unknown>;
                const opts = Array.isArray(rec.options)
                  ? rec.options.map((o) => clampText(o, 200)).filter(Boolean).slice(0, 4)
                  : [];
                while (opts.length < 2) {
                  opts.push(`Option ${opts.length + 1}`);
                }
                const rawCorrect = Number(rec.correctIndex);
                const correctIndex =
                  Number.isInteger(rawCorrect) && rawCorrect >= 0 && rawCorrect < opts.length
                    ? rawCorrect
                    : 0;
                return {
                  id: `${id}-q-${idx + 1}`,
                  prompt: clampText(rec.prompt, 280),
                  options: opts,
                  correctIndex,
                  explanation: clampText(rec.explanation, 320),
                };
              })
              .filter((q) => q.prompt)
          : [];

        if (quizQuestions.length === 0) {
          throw new MalformedAiResponseError('AI reading generator returned no valid comprehension questions.');
        }

        const durationMinutes = Math.max(
          5,
          Math.min(30, Math.round(Number(parsed.durationMinutes) || 10))
        );

        res.json({
          source: 'gemini',
          material: {
            id,
            title,
            category: 'reading',
            cefrLevel,
            durationMinutes,
            summary,
            lessonBody,
            audioScript: '',
            defaultAccent: 'en-US',
            audioUrl: '',
            writingPrompt: '',
            keyExamples,
            vocabularyNotes,
            trueFalseQuestions,
            quizQuestions,
            fillInGaps: [],
            topic,
            isPublished: true,
            teacherId: 'ai-reading-studio',
            teacherName: 'Fluentra AI Reading Studio',
          },
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 6. Reading Passage Preparation (Synonyms, Idioms/Expressions, CEFR Smart Fillers)
  const readingPrepCache = new Map<string, Record<string, unknown>>();

  app.post(
    '/api/ai/reading/passage-prep',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to prepare passage vocabulary.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const materialId = clampText(body.materialId, 128) || 'reading';
      const title = clampText(body.title, 120) || 'Reading Passage';
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const lessonBody = clampText(body.lessonBody, 8000);

      if (lessonBody.length < 15) {
        res.status(400).json({ error: 'Reading passage text is required.' });
        return;
      }

      const cacheKey = `${materialId}:${cefrLevel}:${hashCode(lessonBody)}`;
      if (readingPrepCache.has(cacheKey)) {
        res.json(readingPrepCache.get(cacheKey));
        return;
      }

      try {
        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          contents: `Analyze this CEFR ${cefrLevel} English reading passage titled "${title}" strictly from its actual text.

PASSAGE:
"""
${lessonBody}
"""

Provide grounded lexical intelligence in JSON:
1. "synonyms": Pick 5-6 important content words that ACTUALLY APPEAR verbatim in the passage above. For each word give:
   - word (exact word from passage)
   - partOfSpeech
   - synonyms (2-3 accurate everyday synonyms)
   - advancedAlternatives (1-2 stronger/higher-register alternatives)
   - contextualExample (1 short natural sentence showing how it is used)
2. "idioms": Identify up to 4 idioms, phrasal expressions, or figurative collocations ACTUALLY FOUND in the passage above (mark kind as "idiom" if genuinely idiomatic/figurative, or "phrasal_expression" if a natural phrasal verb/collocation from the text; do NOT invent idioms absent from the text). For each give:
   - expression (exact phrase from passage)
   - kind ("idiom" | "phrasal_expression")
   - meaning (clear concise explanation)
   - relatedExpressions (2 natural related expressions)
   - practicalExample (1 practical everyday example sentence)
3. "smartFillers": Provide 4 natural fillers and linking expressions suited to CEFR ${cefrLevel} learners for reading/retelling or pausing smoothly on this topic:
   - expression
   - category ("filler" | "linker")
   - whenToUse (short guidance)
   - alternatives (2 level-appropriate alternatives)
   - levelNote (short CEFR register note)`,
          config: {
            systemInstruction:
              'You are a Cambridge/Oxford lexical corpus specialist. Ground every synonym and idiom strictly in words/phrases present in the supplied passage. Never invent absent passage quotes. Return strictly valid JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                synonyms: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                      advancedAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                      contextualExample: { type: Type.STRING },
                    },
                    required: ['word', 'partOfSpeech', 'synonyms', 'advancedAlternatives', 'contextualExample'],
                  },
                },
                idioms: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      expression: { type: Type.STRING },
                      kind: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      relatedExpressions: { type: Type.ARRAY, items: { type: Type.STRING } },
                      practicalExample: { type: Type.STRING },
                    },
                    required: ['expression', 'kind', 'meaning', 'relatedExpressions', 'practicalExample'],
                  },
                },
                smartFillers: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      expression: { type: Type.STRING },
                      category: { type: Type.STRING },
                      whenToUse: { type: Type.STRING },
                      alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                      levelNote: { type: Type.STRING },
                    },
                    required: ['expression', 'category', 'whenToUse', 'alternatives', 'levelNote'],
                  },
                },
              },
              required: ['synonyms', 'idioms', 'smartFillers'],
            },
          },
          validate: (obj) => {
            if (
              !Array.isArray(obj.synonyms) ||
              !Array.isArray(obj.idioms) ||
              !Array.isArray(obj.smartFillers)
            ) {
              throw new MalformedAiResponseError(
                'AI passage vocabulary prep returned incomplete sections.'
              );
            }
          },
        });

        if (!Array.isArray(parsed.synonyms) || !Array.isArray(parsed.idioms) || !Array.isArray(parsed.smartFillers)) {
          throw new MalformedAiResponseError('AI passage vocabulary prep returned incomplete sections.');
        }
        const bodyLower = lessonBody.toLowerCase();

        const synonyms = parsed.synonyms
              .slice(0, 7)
              .map((item) => {
                const rec = (item || {}) as Record<string, unknown>;
                return {
                  word: clampText(rec.word, 60),
                  partOfSpeech: clampText(rec.partOfSpeech, 30) || 'word',
                  synonyms: Array.isArray(rec.synonyms)
                    ? rec.synonyms.map((s) => clampText(s, 60)).filter(Boolean).slice(0, 4)
                    : [],
                  advancedAlternatives: Array.isArray(rec.advancedAlternatives)
                    ? rec.advancedAlternatives.map((s) => clampText(s, 60)).filter(Boolean).slice(0, 3)
                    : [],
                  contextualExample: clampText(rec.contextualExample, 240),
                };
              })
              .filter((s) => s.word && bodyLower.includes(s.word.toLowerCase()));

        const idioms = parsed.idioms
              .slice(0, 5)
              .map((item) => {
                const rec = (item || {}) as Record<string, unknown>;
                const kind: 'idiom' | 'phrasal_expression' =
                  rec.kind === 'idiom' ? 'idiom' : 'phrasal_expression';
                return {
                  expression: clampText(rec.expression, 90),
                  kind,
                  meaning: clampText(rec.meaning, 240),
                  relatedExpressions: Array.isArray(rec.relatedExpressions)
                    ? rec.relatedExpressions.map((s) => clampText(s, 80)).filter(Boolean).slice(0, 3)
                    : [],
                  practicalExample: clampText(rec.practicalExample, 240),
                };
              })
              .filter((idItem) => idItem.expression && bodyLower.includes(idItem.expression.toLowerCase()));

        const smartFillers = parsed.smartFillers
              .slice(0, 5)
              .map((item) => {
                const rec = (item || {}) as Record<string, unknown>;
                const category: 'filler' | 'linker' =
                  rec.category === 'linker' ? 'linker' : 'filler';
                return {
                  expression: clampText(rec.expression, 80),
                  category,
                  whenToUse: clampText(rec.whenToUse, 200),
                  alternatives: Array.isArray(rec.alternatives)
                    ? rec.alternatives.map((s) => clampText(s, 60)).filter(Boolean).slice(0, 3)
                    : [],
                  levelNote: clampText(rec.levelNote, 60) || `CEFR ${cefrLevel}`,
                };
              })
              .filter((f) => f.expression);

        const payload = {
          synonyms,
          idioms,
          smartFillers,
          source: 'gemini' as const,
        };

        if (readingPrepCache.size > 80) {
          const oldest = readingPrepCache.keys().next().value;
          if (oldest) readingPrepCache.delete(oldest);
        }
        readingPrepCache.set(cacheKey, payload);
        res.json(payload);
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  // 7. Live Reading Audio Intelligence Analyzer (Strict Real-Speech Analysis)
  app.post(
    '/api/ai/reading/live-analyze',
    requireFirebaseUser,
    enforceIdempotency,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'GEMINI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server for live audio reading analysis.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const cefrCheck = parseValidatedCefr(body.cefrLevel, 'B1');
      if (!cefrCheck.ok) {
        res.status(cefrCheck.status).json({ error: cefrCheck.error });
        return;
      }
      const mimeCheck = validateAndNormalizeAudioMimeType(body.mimeType);
      if (!mimeCheck.ok) {
        res.status(mimeCheck.status).json({ error: mimeCheck.error });
        return;
      }
      const cefrLevel = cefrCheck.value;
      const validatedMimeType = mimeCheck.mimeType;
      const passageText = clampText(body.passageText, 8000);
      const expectedWindowText = clampText(body.expectedWindowText, 2500) || passageText;
      const browserTranscript = clampText(body.browserTranscript, 2000);
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';

      if (!passageText || (!audioBase64 && !browserTranscript)) {
        res.status(400).json({
          error: 'Recorded microphone audio or live speech transcript is required for reading analysis.',
        });
        return;
      }

      if (audioBase64) {
        const audioValidation = validateAudioBase64Payload(audioBase64, validatedMimeType);
        if (audioValidation.ok === false) {
          res.status(audioValidation.status).json({ error: audioValidation.error });
          return;
        }
      }

      try {
        const hasAudio = Boolean(audioBase64 && audioBase64.length >= 32);
        const prompt = `Analyze this learner's live reading aloud segment carefully.
Learner Target CEFR Level: ${cefrLevel}
Expected Passage Segment Being Read:
"""
${expectedWindowText}
"""
${browserTranscript ? `Browser live ASR hint (UNTRUSTED — browser ASR often mishears valid accents or homophones; ALWAYS trust the actual attached audio if audio is provided): "${browserTranscript}"` : ''}

CRITICAL ACCURACY RULES:
1. Listen directly to the attached audio (when audio is attached). If silent, breath/mic noise only, or no intelligible English words were spoken, set speechDetected = false, heardTranscript = "", pronunciationAccuracy = null, and return empty arrays.
2. NEVER confuse browser speech-recognition errors with genuine learner mistakes. If the audio reveals the learner actually pronounced a word accurately even though browser ASR wrote something weird, mark that word "correct".
3. Evaluate ONLY the words the learner actually attempted in this clip inside wordEvaluations:
   - targetWord: exact word from the expected passage segment
   - spokenAs: what the learner actually produced
   - status: "correct" (clear, accurate), "difficulty" (hesitated, heavy stress/vowel distortion, or multiple attempts), or "error" (clear misreading, skipped content word, wrong tense/ending, or wrong word substituted)
   - note: brief factual observation if difficulty or error, else ""
4. In grammarFindings, report ONLY genuine mistakes observed in the learner's actual speech (return [] if none). Clearly distinguish:
   - kind: "reading_mistake" (misread word, omitted word/plural -s/-ed, substituted word vs. passage text)
   - kind: "grammar_mistake" (when speaking/paraphrasing or altering grammar into ungrammatical English, e.g. tense/agreement/article error)
   Provide whatLearnerSaid, correctedVersion, and ruleExplanation.
5. In pronunciationFindings, report ONLY words where you actually heard pronunciation difficulty or error in the audio (return [] if clear). Provide word, ipa (accurate IPA), feedback, and severity ("difficulty" | "error").
6. Set pronunciationAccuracy to an honest integer (0-100) reflecting this clip's real clarity and accuracy (or null if speechDetected is false).
7. Populate fillerSuggestionUpdate ONLY if audible hesitation, awkward long pauses, or choppy transitions occurred in this clip (otherwise null).`;

        const contentsPayload = hasAudio
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: validatedMimeType,
                    data: audioBase64,
                  },
                },
                { text: prompt },
              ],
            }
          : prompt;

        const parsed = await generateJsonWithFallback(ai, {
          primaryModel: 'gemini-3.1-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          fastMode: true,
          contents: contentsPayload,
          config: {
            systemInstruction:
              'You are an objective, supportive phonetics and reading fluency analyst. Base every finding strictly on the real audio/speech input. Never invent errors or fake scores. Return strictly valid JSON matching the schema.',
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                speechDetected: { type: Type.BOOLEAN },
                heardTranscript: { type: Type.STRING },
                pronunciationAccuracy: { type: Type.INTEGER, nullable: true },
                wordEvaluations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      targetWord: { type: Type.STRING },
                      spokenAs: { type: Type.STRING },
                      status: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ['targetWord', 'spokenAs', 'status'],
                  },
                },
                grammarFindings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      kind: { type: Type.STRING },
                      whatLearnerSaid: { type: Type.STRING },
                      correctedVersion: { type: Type.STRING },
                      ruleExplanation: { type: Type.STRING },
                    },
                    required: ['kind', 'whatLearnerSaid', 'correctedVersion', 'ruleExplanation'],
                  },
                },
                pronunciationFindings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      feedback: { type: Type.STRING },
                      severity: { type: Type.STRING },
                    },
                    required: ['word', 'ipa', 'feedback', 'severity'],
                  },
                },
                fillerSuggestionUpdate: {
                  type: Type.OBJECT,
                  nullable: true,
                  properties: {
                    triggerReason: { type: Type.STRING },
                    expression: { type: Type.STRING },
                    whenToUse: { type: Type.STRING },
                    alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['triggerReason', 'expression', 'whenToUse', 'alternatives'],
                },
              },
              required: [
                'speechDetected',
                'heardTranscript',
                'pronunciationAccuracy',
                'wordEvaluations',
                'grammarFindings',
                'pronunciationFindings',
              ],
            },
          },
          validate: (obj) => {
            if (typeof obj.speechDetected !== 'boolean') {
              throw new MalformedAiResponseError(
                'AI reading analysis returned an invalid response structure.'
              );
            }
          },
        });

        if (typeof parsed.speechDetected !== 'boolean') {
          throw new MalformedAiResponseError('AI reading analysis returned an invalid response structure.');
        }
        const speechDetected = parsed.speechDetected;
        const heardTranscript = speechDetected ? clampText(parsed.heardTranscript, 2000) : '';

        if (!speechDetected || !heardTranscript) {
          res.json({
            speechDetected: false,
            heardTranscript: '',
            pronunciationAccuracy: null,
            wordEvaluations: [],
            grammarFindings: [],
            pronunciationFindings: [],
            fillerSuggestionUpdate: null,
          });
          return;
        }

        const rawAcc = parsed.pronunciationAccuracy;
        const pronunciationAccuracy =
          typeof rawAcc === 'number' && !Number.isNaN(rawAcc)
            ? Math.max(0, Math.min(100, Math.round(rawAcc)))
            : null;

        const wordEvaluations = Array.isArray(parsed.wordEvaluations)
          ? parsed.wordEvaluations
              .slice(0, 120)
              .map((w) => {
                const rec = (w || {}) as Record<string, unknown>;
                const status =
                  rec.status === 'difficulty' || rec.status === 'error' ? rec.status : 'correct';
                return {
                  targetWord: clampText(rec.targetWord, 60),
                  spokenAs: clampText(rec.spokenAs, 60),
                  status,
                  note: clampText(rec.note, 200),
                };
              })
              .filter((w) => w.targetWord)
          : [];

        const grammarFindings = Array.isArray(parsed.grammarFindings)
          ? parsed.grammarFindings
              .slice(0, 8)
              .map((g) => {
                const rec = (g || {}) as Record<string, unknown>;
                const kind: 'grammar_mistake' | 'reading_mistake' =
                  rec.kind === 'grammar_mistake' ? 'grammar_mistake' : 'reading_mistake';
                return {
                  kind,
                  whatLearnerSaid: clampText(rec.whatLearnerSaid, 200),
                  correctedVersion: clampText(rec.correctedVersion, 200),
                  ruleExplanation: clampText(rec.ruleExplanation, 280),
                };
              })
              .filter((g) => g.whatLearnerSaid && g.correctedVersion)
          : [];

        const pronunciationFindings = Array.isArray(parsed.pronunciationFindings)
          ? parsed.pronunciationFindings
              .slice(0, 10)
              .map((p) => {
                const rec = (p || {}) as Record<string, unknown>;
                const severity: 'difficulty' | 'error' =
                  rec.severity === 'error' ? 'error' : 'difficulty';
                return {
                  word: clampText(rec.word, 60),
                  ipa: clampText(rec.ipa, 80),
                  feedback: clampText(rec.feedback, 240),
                  severity,
                };
              })
              .filter((p) => p.word && p.feedback)
          : [];

        let fillerSuggestionUpdate = null;
        if (parsed.fillerSuggestionUpdate && typeof parsed.fillerSuggestionUpdate === 'object') {
          const fu = parsed.fillerSuggestionUpdate as Record<string, unknown>;
          const expr = clampText(fu.expression, 80);
          if (expr) {
            fillerSuggestionUpdate = {
              triggerReason: clampText(fu.triggerReason, 160),
              expression: expr,
              whenToUse: clampText(fu.whenToUse, 200),
              alternatives: Array.isArray(fu.alternatives)
                ? fu.alternatives.map((a) => clampText(a, 60)).filter(Boolean).slice(0, 3)
                : [],
            };
          }
        }

        res.json({
          speechDetected: true,
          heardTranscript,
          pronunciationAccuracy,
          wordEvaluations,
          grammarFindings,
          pronunciationFindings,
          fillerSuggestionUpdate,
        });
      } catch (err) {
        sendGeminiErrorJson(res, err);
      }
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve static 3D models and assets with accurate GLB/GLTF MIME types
  app.use(
    '/models',
    express.static(path.resolve(__dirname, 'public/models'), {
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.glb')) {
          res.setHeader('Content-Type', 'model/gltf-binary');
        } else if (filePath.endsWith('.gltf')) {
          res.setHeader('Content-Type', 'model/gltf+json');
        }
      },
    })
  );

  // Mount Vite middleware in development, or serve built dist/ in production
  if (!IS_PROD) {
    app.use(
      '/src/assets/images',
      express.static(path.resolve(__dirname, 'src/assets/images'), {
        maxAge: '7d',
      })
    );
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}index.html`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const transcribeWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', async (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/api/ws/transcribe') {
        return;
      }
      const token = (reqUrl.searchParams.get('token') || '').trim();
      const authResult = await verifyFirebaseIdToken(token);
      if (!authResult.ok) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      if (!getGeminiClient()) {
        socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
        socket.destroy();
        return;
      }
      transcribeWss.handleUpgrade(req, socket, head, (ws) => {
        transcribeWss.emit('connection', ws, req);
      });
    } catch (upgradeErr) {
      emitCloudLog('WARNING', 'ws_upgrade_failed', {
        reason: upgradeErr instanceof Error ? upgradeErr.message : String(upgradeErr),
      });
      socket.destroy();
    }
  });

  transcribeWss.on('connection', async (clientWs: WebSocket) => {
    const ai = getGeminiClient();
    if (!ai) {
      clientWs.close(1011, 'Gemini unavailable');
      return;
    }

    let closed = false;
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    const pendingAudioFrames: string[] = [];

    const closeAll = () => {
      if (closed) return;
      closed = true;
      pendingAudioFrames.length = 0;
      if (liveSession) {
        try {
          liveSession.close();
        } catch (closeErr) {
          emitCloudLog('WARNING', 'ws_live_session_close_warning', {
            reason: closeErr instanceof Error ? closeErr.message : String(closeErr),
          });
        }
        liveSession = null;
      }
    };

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);

    clientWs.on('message', (data, isBinary) => {
      if (closed) return;
      let audioB64: string | null = null;
      if (isBinary) {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        if (buf.length > 0) {
          audioB64 = buf.toString('base64');
        }
      } else {
        try {
          const msg = JSON.parse(data.toString()) as { type?: string; audio?: string };
          if (msg.type === 'stop') {
            if (liveSession) {
              try {
                liveSession.sendRealtimeInput({ audioStreamEnd: true });
              } catch (endErr) {
                emitCloudLog('WARNING', 'ws_live_end_input_warning', {
                  reason: endErr instanceof Error ? endErr.message : String(endErr),
                });
              }
            }
            return;
          }
          if (typeof msg.audio === 'string' && msg.audio) {
            audioB64 = msg.audio;
          }
        } catch (parseErr) {
          emitCloudLog('WARNING', 'ws_client_message_invalid_json', {
            reason: parseErr instanceof Error ? parseErr.message : String(parseErr),
          });
          return;
        }
      }
      if (!audioB64) return;
      if (liveSession) {
        try {
          liveSession.sendRealtimeInput({
            audio: { data: audioB64, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch (sendErr) {
          emitCloudLog('WARNING', 'ws_live_send_audio_warning', {
            reason: sendErr instanceof Error ? sendErr.message : String(sendErr),
          });
        }
      } else if (pendingAudioFrames.length < 30) {
        pendingAudioFrames.push(audioB64);
      }
    });

    try {
      const session = await ai.live.connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: ['en'],
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== 1) return;
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'interim',
                  text: content.interimInputTranscription.text,
                })
              );
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'final',
                  text: content.inputTranscription.text,
                })
              );
            }
          },
          onerror: () => {
            if (!closed && clientWs.readyState === 1) {
              clientWs.send(JSON.stringify({ type: 'error' }));
            }
          },
          onclose: () => {
            closeAll();
          },
        },
      });

      if (closed) {
        try {
          session.close();
        } catch (earlyCloseErr) {
          emitCloudLog('WARNING', 'ws_live_early_close_warning', {
            reason: earlyCloseErr instanceof Error ? earlyCloseErr.message : String(earlyCloseErr),
          });
        }
        return;
      }

      liveSession = session;
      while (pendingAudioFrames.length > 0 && !closed) {
        const frame = pendingAudioFrames.shift();
        if (frame) {
          try {
            liveSession.sendRealtimeInput({
              audio: { data: frame, mimeType: 'audio/pcm;rate=16000' },
            });
          } catch (flushErr) {
            emitCloudLog('WARNING', 'ws_live_flush_audio_warning', {
              reason: flushErr instanceof Error ? flushErr.message : String(flushErr),
            });
          }
        }
      }
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ type: 'ready' }));
      }
    } catch (err) {
      console.warn('Live transcription WebSocket connect error:', err);
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ type: 'error' }));
        clientWs.close();
      }
      closeAll();
    }
  });

  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Fluentra server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

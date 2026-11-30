import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BoundedKeyTtlCache,
  classifyGeminiError,
  isValidConfiguredApiKey,
  MalformedAiResponseError,
  MAX_AUDIO_DECODED_BYTES,
  parseAiJsonObjectStrict,
  runWithControlledRetry,
  SlidingWindowRateLimiter,
  validateAndNormalizeAudioMimeType,
  validateAudioBase64PayloadServer,
} from './server/aiReliability.ts';

describe('AI Reliability, Security & Resilience Safeguards', () => {
  it('1. validates API key configuration and rejects empty, short, whitespace, or placeholder values', () => {
    assert.equal(isValidConfiguredApiKey(undefined), false);
    assert.equal(isValidConfiguredApiKey(''), false);
    assert.equal(isValidConfiguredApiKey('short'), false);
    assert.equal(isValidConfiguredApiKey('MY_GEMINI_API_KEY'), false);
    assert.equal(isValidConfiguredApiKey('MY_STRING_API_KEY'), false);
    assert.equal(isValidConfiguredApiKey('YOUR_API_KEY'), false);
    assert.equal(isValidConfiguredApiKey('<ENTER_KEY_HERE>'), false);
    assert.equal(isValidConfiguredApiKey('AIzaSyA_with space_123456789'), false);
    assert.equal(isValidConfiguredApiKey('AIzaSyD-validTestKey1234567890'), true);
  });

  it('2. validates and normalizes audio MIME types and rejects unsupported formats', () => {
    assert.deepEqual(validateAndNormalizeAudioMimeType(undefined), { ok: true, mimeType: 'audio/webm' });
    assert.deepEqual(validateAndNormalizeAudioMimeType('audio/webm;codecs=opus'), {
      ok: true,
      mimeType: 'audio/webm',
    });
    assert.deepEqual(validateAndNormalizeAudioMimeType('audio/mp4;codecs=mp4a.40.2'), {
      ok: true,
      mimeType: 'audio/mp4',
    });
    assert.deepEqual(validateAndNormalizeAudioMimeType('audio/x-m4a'), {
      ok: true,
      mimeType: 'audio/mp4',
    });
    assert.deepEqual(validateAndNormalizeAudioMimeType('audio/x-wav'), {
      ok: true,
      mimeType: 'audio/wav',
    });
    assert.deepEqual(validateAndNormalizeAudioMimeType('audio/mp3'), {
      ok: true,
      mimeType: 'audio/mpeg',
    });

    const badImage = validateAndNormalizeAudioMimeType('image/png');
    assert.equal(badImage.ok, false);
    if (!badImage.ok) assert.equal(badImage.status, 400);

    const badFormat = validateAndNormalizeAudioMimeType('audio/unknown-codec');
    assert.equal(badFormat.ok, false);
    if (!badFormat.ok) assert.equal(badFormat.status, 400);

    const nonString = validateAndNormalizeAudioMimeType(12345);
    assert.equal(nonString.ok, false);
    if (!nonString.ok) assert.equal(nonString.status, 400);
  });

  it('3. validates audio base64 payloads for syntax, size limits, all-zero buffers, HTML injection, and container magic bytes', () => {
    const badSyntax = validateAudioBase64PayloadServer('not_valid_base64!!!', 'audio/webm');
    assert.equal(badSyntax.ok, false);
    if (!badSyntax.ok) assert.equal(badSyntax.status, 400);

    const tooShort = validateAudioBase64PayloadServer(Buffer.alloc(100, 7).toString('base64'), 'audio/webm');
    assert.equal(tooShort.ok, false);
    if (!tooShort.ok) assert.equal(tooShort.status, 400);

    const allZero = validateAudioBase64PayloadServer(Buffer.alloc(500, 0).toString('base64'), 'audio/webm');
    assert.equal(allZero.ok, false);
    if (!allZero.ok) assert.equal(allZero.status, 400);

    const htmlBuf = Buffer.concat([Buffer.from('<html>oops</html>'), Buffer.alloc(300, 1)]);
    const htmlPayload = validateAudioBase64PayloadServer(htmlBuf.toString('base64'), 'audio/webm');
    assert.equal(htmlPayload.ok, false);
    if (!htmlPayload.ok) assert.equal(htmlPayload.status, 400);

    const mismatchedMagic = Buffer.alloc(400, 0xaa);
    const mismatchRes = validateAudioBase64PayloadServer(mismatchedMagic.toString('base64'), 'audio/webm');
    assert.equal(mismatchRes.ok, false);
    if (!mismatchRes.ok) assert.equal(mismatchRes.status, 400);

    const validWebm = Buffer.alloc(400, 0x11);
    validWebm[0] = 0x1a;
    validWebm[1] = 0x45;
    validWebm[2] = 0xdf;
    validWebm[3] = 0xa3;
    assert.deepEqual(validateAudioBase64PayloadServer(validWebm.toString('base64'), 'audio/webm'), {
      ok: true,
      byteLength: 400,
    });

    const validWav = Buffer.alloc(400, 0x22);
    validWav.write('RIFF', 0, 'ascii');
    validWav.write('WAVE', 8, 'ascii');
    assert.deepEqual(validateAudioBase64PayloadServer(validWav.toString('base64'), 'audio/wav'), {
      ok: true,
      byteLength: 400,
    });

    const oversized = Buffer.alloc(MAX_AUDIO_DECODED_BYTES + 1024, 1);
    const oversizedRes = validateAudioBase64PayloadServer(oversized.toString('base64'));
    assert.equal(oversizedRes.ok, false);
    if (!oversizedRes.ok) assert.equal(oversizedRes.status, 413);
  });

  it('4 & 5. classifies Gemini auth failures, quota exhaustion, timeouts, bad requests, and transient errors accurately', () => {
    const authErr = classifyGeminiError(Object.assign(new Error('API_KEY_INVALID'), { status: 403 }));
    assert.equal(authErr.status, 403);
    assert.equal(authErr.code, 'GEMINI_AUTH_ERROR');
    assert.equal(authErr.retryable, false);

    const quotaErr = classifyGeminiError(
      new Error('429 RESOURCE_EXHAUSTED: Quota exceeded. Please retry in 24.2s.')
    );
    assert.equal(quotaErr.status, 429);
    assert.equal(quotaErr.code, 'QUOTA_EXHAUSTED');
    assert.equal(quotaErr.retryable, false);
    assert.equal(quotaErr.retryAfterSeconds, 25);

    const timeoutErr = classifyGeminiError(new Error('Gemini Stream timed out after 22000ms'));
    assert.equal(timeoutErr.status, 504);
    assert.equal(timeoutErr.code, 'UPSTREAM_TIMEOUT');

    const badArgErr = classifyGeminiError(Object.assign(new Error('INVALID_ARGUMENT: audio corrupted'), { status: 400 }));
    assert.equal(badArgErr.status, 400);
    assert.equal(badArgErr.retryable, false);

    const modelErr = classifyGeminiError(Object.assign(new Error('models/foo is not found for API version'), { status: 404 }));
    assert.equal(modelErr.status, 502);
    assert.equal(modelErr.code, 'MODEL_UNAVAILABLE');
    assert.equal(modelErr.retryable, true);

    const busyErr = classifyGeminiError(Object.assign(new Error('503 UNAVAILABLE'), { status: 503 }));
    assert.equal(busyErr.status, 503);
    assert.equal(busyErr.retryable, true);
  });

  it('6 & 7. implements bounded controlled retries for temporary 503 failures and NEVER retries 429/403/504/abort', async () => {
    let busyAttempts = 0;
    const okResult = await runWithControlledRetry({
      maxRetries: 2,
      baseDelayMs: 50,
      maxJitterMs: 10,
      operation: async () => {
        busyAttempts += 1;
        if (busyAttempts < 2) {
          throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 });
        }
        return 'recovered';
      },
    });
    assert.equal(okResult, 'recovered');
    assert.equal(busyAttempts, 2);

    let quotaAttempts = 0;
    await assert.rejects(
      () =>
        runWithControlledRetry({
          maxRetries: 2,
          baseDelayMs: 50,
          maxJitterMs: 0,
          operation: async () => {
            quotaAttempts += 1;
            throw Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
          },
        }),
      /RESOURCE_EXHAUSTED/
    );
    assert.equal(quotaAttempts, 1);

    let timeoutAttempts = 0;
    await assert.rejects(
      () =>
        runWithControlledRetry({
          maxRetries: 2,
          baseDelayMs: 50,
          maxJitterMs: 0,
          operation: async () => {
            timeoutAttempts += 1;
            throw new Error('Request timed out after 10000ms');
          },
        }),
      /timed out/i
    );
    assert.equal(timeoutAttempts, 1);
  });

  it('8. enforces sliding-window rate limits and bounded TTL duplicate request prevention', () => {
    const limiter = new SlidingWindowRateLimiter({ windowMs: 10_000, maxRequests: 2 });
    const first = limiter.check('uid-1', 1000);
    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);

    const second = limiter.check('uid-1', 2000);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);

    const blocked = limiter.check('uid-1', 3000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSeconds, 8);

    const afterWindow = limiter.check('uid-1', 11_500);
    assert.equal(afterWindow.allowed, true);

    const dedupe = new BoundedKeyTtlCache(5000, 100);
    assert.equal(dedupe.has('req-1', 1000), false);
    dedupe.set('req-1', 1000);
    assert.equal(dedupe.has('req-1', 4000), true);
    assert.equal(dedupe.has('req-1', 6500), false);
  });

  it('9. parses fenced AI JSON and minor formatting quirks cleanly and throws MalformedAiResponseError (502) on malformed payloads', () => {
    const valid = parseAiJsonObjectStrict('```json\n{"transcript":"hello","score":90}\n```');
    assert.deepEqual(valid, { transcript: 'hello', score: 90 });

    const wrapped = parseAiJsonObjectStrict('Here is your result:\n{"openingLine":"Hi there!"}\nThanks');
    assert.deepEqual(wrapped, { openingLine: 'Hi there!' });

    const midProseFence = parseAiJsonObjectStrict('Sure! Here is your feedback:\n```json\n{"topicLabel":"Coffee","openingLine":"Good morning!",}\n```\nNote: {optional}');
    assert.deepEqual(midProseFence, { topicLabel: 'Coffee', openingLine: 'Good morning!' });

    const multiBraceAndNewline = parseAiJsonObjectStrict('{"openingLine":"Line 1\nLine 2","score":88} trailing {ignored}');
    assert.deepEqual(multiBraceAndNewline, { openingLine: 'Line 1\nLine 2', score: 88 });

    assert.throws(() => parseAiJsonObjectStrict(''), (err) => err instanceof MalformedAiResponseError && err.status === 502);
    assert.throws(() => parseAiJsonObjectStrict('{"broken": '), (err) => err instanceof MalformedAiResponseError && err.status === 502);
    assert.throws(() => parseAiJsonObjectStrict('["array-not-object"]'), (err) => err instanceof MalformedAiResponseError && err.status === 502);
    assert.throws(() => parseAiJsonObjectStrict('"plain-string"'), (err) => err instanceof MalformedAiResponseError && err.status === 502);
  });

  it('10 & 11. keeps secret API keys out of frontend code, uses modern @google/genai SDK, and never masks server AI failures with HTTP 200 fallbacks', () => {
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    assert.ok(pkgJson.dependencies?.['@google/genai']);

    const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    assert.equal(viteCfg.includes('GEMINI_API_KEY'), false);
    assert.equal(viteCfg.includes('STRING_API_KEY'), false);

    const srcFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) srcFiles.push(full);
      }
    };
    walk(path.resolve(process.cwd(), 'src'));

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(
        /\b(GEMINI_API_KEY|STRING_API_KEY|VITE_GEMINI_API_KEY|VITE_STRING_API_KEY)\b/.test(content),
        false,
        `Secret API key reference leaked into frontend file: ${file}`
      );
    }

    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.equal(serverSrc.includes('sendGeminiErrorJson(res, err)'), true);
    assert.equal(serverSrc.includes("code: 'GEMINI_NOT_CONFIGURED'"), true);
    assert.equal(serverSrc.includes('enforceIpAiRateLimit'), true);
    assert.equal(serverSrc.includes('userAiRateLimiter'), true);
    assert.equal(serverSrc.includes('streamTurnCompletedKeys'), true);
    assert.equal(serverSrc.includes('getSelfHealingSpeakingTurn'), false);
    assert.equal(serverSrc.includes('buildSelfHealingReadingMaterial'), false);
  });
});

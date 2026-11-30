import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';
import {
  buildNormalizedToolCacheKey,
  fetchWebPageWithString,
  getStringCooldownState,
  getStringFetchTimeoutMs,
  getStringMaxToolCalls,
  getStringSearchCacheTtlMs,
  getStringSearchTimeoutMs,
  parseRetryAfterMs,
  resetStringWebAccessStateForTests,
  resolveStringWebResearchContext,
  searchWebWithString,
  shouldConsiderWebResearch,
  validatePublicWebUrl,
} from './server/stringWebAccess.ts';
import { sanitizeWebSources } from './src/lib/webSources.ts';

const SAVED_ENV = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in SAVED_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, SAVED_ENV);
}

describe('String Web Access: Timeouts, Caching, Cooldowns, Deduplication & Sources', () => {
  beforeEach(() => {
    resetStringWebAccessStateForTests();
    process.env.STRING_API_KEY = 'test-string-key-never-logged';
    delete process.env.STRING_SEARCH_TIMEOUT_MS;
    delete process.env.STRING_FETCH_TIMEOUT_MS;
    delete process.env.STRING_SEARCH_CACHE_TTL_MS;
    delete process.env.STRING_MAX_TOOL_CALLS;
  });

  afterEach(() => {
    resetStringWebAccessStateForTests();
    restoreEnv();
  });

  it('uses configurable 25s search default timeout and cancels hanging requests via AbortController', async () => {
    assert.equal(getStringSearchTimeoutMs(), 25_000);
    assert.equal(getStringFetchTimeoutMs(), 12_000);

    process.env.STRING_SEARCH_TIMEOUT_MS = '80';
    assert.equal(getStringSearchTimeoutMs(), 80);

    let abortedObserved = false;
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        assert.ok(signal, 'Expected AbortSignal passed to fetch');
        signal.addEventListener(
          'abort',
          () => {
            abortedObserved = true;
            reject(new DOMException('The operation was aborted', 'AbortError'));
          },
          { once: true }
        );
      });

    const result = await searchWebWithString(
      { query: 'latest FIFA World Cup host 2026' },
      { fetchImpl: hangingFetch }
    );

    assert.equal(abortedObserved, true, 'AbortController must abort slow fetch cleanly');
    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 504);
    assert.equal(result.results.length, 0);
    assert.match(result.error || '', /timed out after 80ms/i);

    // Timed-out requests must NEVER be cached
    let secondCallCount = 0;
    const fastFetch: typeof fetch = async () => {
      secondCallCount += 1;
      return new Response(
        JSON.stringify({
          results: [
            {
              position: 1,
              title: '2026 FIFA World Cup',
              url: 'https://www.fifa.com/worldcup',
              displayText: 'fifa.com',
              snippet: 'Hosted by Canada, Mexico, and the United States in 2026.',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    const retryAfterTimeout = await searchWebWithString(
      { query: 'latest FIFA World Cup host 2026' },
      { fetchImpl: fastFetch }
    );
    assert.equal(secondCallCount, 1);
    assert.equal(retryAfterTimeout.ok, true);
    assert.equal(retryAfterTimeout.results[0].title, '2026 FIFA World Cup');
  });

  it('keeps AbortController active while reading slow streaming response bodies so timed-out reads never hang', async () => {
    process.env.STRING_SEARCH_TIMEOUT_MS = '80';

    let streamCancelled = false;
    const slowBodyFetch: typeof fetch = async (_input, init) => {
      const signal = init?.signal;
      assert.ok(signal, 'Expected AbortSignal passed to fetch');
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"results": ['));
          signal.addEventListener(
            'abort',
            () => {
              streamCancelled = true;
              try {
                controller.error(new DOMException('The operation was aborted', 'AbortError'));
              } catch {}
            },
            { once: true }
          );
        },
        cancel() {
          streamCancelled = true;
        },
      });
      return new Response(body, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const result = await searchWebWithString(
      { query: 'slow body hang test' },
      { fetchImpl: slowBodyFetch }
    );

    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 504);
    assert.equal(streamCancelled, true, 'Slow body read must abort cleanly after timeout');
    assert.match(result.error || '', /timed out after 80ms/i);
  });

  it('caches successful searches with normalized keys, respects TTL, coalesces concurrent identical calls, and never caches failures', async () => {
    assert.equal(getStringSearchCacheTtlMs(), 600_000);
    process.env.STRING_SEARCH_CACHE_TTL_MS = '5000';

    const k1 = buildNormalizedToolCacheKey('searchWebWithString', {
      query: '  Latest   FIFA  World Cup ',
      country: 'us',
      language: 'EN',
      maxResults: 5,
    });
    const k2 = buildNormalizedToolCacheKey('searchWebWithString', {
      query: 'latest fifa world cup',
      country: 'US',
      language: 'en',
      maxResults: 5,
    });
    assert.equal(k1, k2);

    let nowMs = 1_000_000;
    let fetchCalls = 0;
    let resolveInFlight!: (res: Response) => void;

    const controlledFetch: typeof fetch = () => {
      fetchCalls += 1;
      return new Promise<Response>((resolve) => {
        resolveInFlight = resolve;
      });
    };

    // Simultaneous identical requests should coalesce into a single fetch
    const p1 = searchWebWithString(
      { query: '  Latest   FIFA  World Cup ', country: 'us' },
      { fetchImpl: controlledFetch, now: () => nowMs }
    );
    const p2 = searchWebWithString(
      { query: 'latest fifa world cup', country: 'US' },
      { fetchImpl: controlledFetch, now: () => nowMs }
    );

    assert.equal(fetchCalls, 1, 'Concurrent identical requests must coalesce');
    resolveInFlight(
      new Response(
        JSON.stringify({
          results: [
            {
              position: 1,
              title: 'FIFA 2026',
              url: 'https://www.fifa.com/2026',
              displayText: 'fifa.com',
              snippet: 'Hosted across 16 cities.',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r2.coalesced, true);

    // Subsequent normalized call within TTL hits cache
    const r3 = await searchWebWithString(
      { query: 'LATEST FIFA WORLD CUP', country: 'US' },
      { fetchImpl: controlledFetch, now: () => nowMs + 2000 }
    );
    assert.equal(fetchCalls, 1);
    assert.equal(r3.cached, true);
    assert.equal(r3.results[0].url, 'https://www.fifa.com/2026');

    // After TTL expires, fetches fresh data
    nowMs += 6000;
    const p4 = searchWebWithString(
      { query: 'latest fifa world cup', country: 'US' },
      {
        fetchImpl: async () => {
          fetchCalls += 1;
          return new Response(
            JSON.stringify({
              results: [
                {
                  position: 1,
                  title: 'Refreshed FIFA 2026',
                  url: 'https://www.fifa.com/2026-refreshed',
                  displayText: 'fifa.com',
                  snippet: 'Refreshed snippet.',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        },
        now: () => nowMs,
      }
    );
    const r4 = await p4;
    assert.equal(fetchCalls, 2);
    assert.equal(r4.cached, undefined);
    assert.equal(r4.results[0].title, 'Refreshed FIFA 2026');

    // Auth failures (401) and server errors (500) must NOT be cached
    let errFetchCalls = 0;
    const authFailFetch: typeof fetch = async () => {
      errFetchCalls += 1;
      return new Response('Unauthorized', { status: 401 });
    };
    const e1 = await searchWebWithString(
      { query: 'auth test query' },
      { fetchImpl: authFailFetch, now: () => nowMs }
    );
    const e2 = await searchWebWithString(
      { query: 'auth test query' },
      { fetchImpl: authFailFetch, now: () => nowMs + 100 }
    );
    assert.equal(e1.ok, false);
    assert.equal(e2.ok, false);
    assert.equal(errFetchCalls, 2, '401 errors must not be cached');

    const serverErrFetch: typeof fetch = async () => {
      errFetchCalls += 1;
      return new Response('Internal error', { status: 500 });
    };
    await fetchWebPageWithString(
      { url: 'https://example.com/article' },
      { fetchImpl: serverErrFetch, now: () => nowMs }
    );
    await fetchWebPageWithString(
      { url: 'https://example.com/article' },
      { fetchImpl: serverErrFetch, now: () => nowMs + 100 }
    );
    assert.equal(errFetchCalls, 4, '500 errors must not be cached');
  });

  it('handles HTTP 429 with Retry-After header and bounded exponential backoff + jitter without retry storms', async () => {
    assert.equal(parseRetryAfterMs('30'), 30_000);
    assert.equal(parseRetryAfterMs('invalid-header'), null);
    assert.equal(parseRetryAfterMs('Thu, 26 Nov 2026 22:01:00 GMT', Date.parse('Thu, 26 Nov 2026 22:00:00 GMT')), 60_000);

    let nowMs = 2_000_000;
    let calls = 0;

    // 1. 429 WITH Retry-After: 42
    const retryAfterFetch: typeof fetch = async () => {
      calls += 1;
      return new Response('Too Many Requests', {
        status: 429,
        headers: { 'Retry-After': '42' },
      });
    };

    const res429 = await searchWebWithString(
      { query: 'rate limited query 1' },
      { fetchImpl: retryAfterFetch, now: () => nowMs, random: () => 0 }
    );
    assert.equal(res429.ok, false);
    assert.equal(res429.statusCode, 429);
    assert.equal(res429.cooldownActive, true);
    assert.equal(res429.recoverable, true);
    assert.equal(res429.retryAfterSeconds, 42);
    assert.equal(calls, 1, 'Must NOT retry immediately on 429');

    // Immediate next search & fetch requests during active cooldown short-circuit with clear recoverable error
    const blocked = await searchWebWithString(
      { query: 'rate limited query 2' },
      { fetchImpl: retryAfterFetch, now: () => nowMs + 10_000, random: () => 0 }
    );
    assert.equal(calls, 1, 'Cooldown must block upstream search until Retry-After expires');
    assert.equal(blocked.statusCode, 429);
    assert.equal(blocked.cooldownActive, true);
    assert.equal(blocked.recoverable, true);
    assert.equal(blocked.retryAfterSeconds, 32);
    assert.match(blocked.error || '', /cooling down.*retry in 32s/i);

    const blockedFetch = await fetchWebPageWithString(
      { url: 'https://example.com/blocked' },
      { fetchImpl: retryAfterFetch, now: () => nowMs + 10_000, random: () => 0 }
    );
    assert.equal(calls, 1, 'Cooldown must also block upstream page fetches');
    assert.equal(blockedFetch.statusCode, 429);
    assert.equal(blockedFetch.cooldownActive, true);
    assert.equal(blockedFetch.recoverable, true);
    assert.equal(blockedFetch.retryAfterSeconds, 32);

    // 2. After cooldown expires, second 429 WITHOUT Retry-After applies bounded exponential backoff + jitter
    nowMs += 45_000;
    const noHeader429Fetch: typeof fetch = async () => {
      calls += 1;
      return new Response('Rate limited', { status: 429 });
    };
    const res429Second = await searchWebWithString(
      { query: 'rate limited query 3' },
      { fetchImpl: noHeader429Fetch, now: () => nowMs, random: () => 0.5 }
    );
    assert.equal(calls, 2);
    assert.equal(res429Second.statusCode, 429);
    assert.equal(res429Second.recoverable, true);
    // consecutive429Count === 2 -> expBase = 30_000ms + 12.5% jitter (3_750ms) = 33_750ms -> 34s
    assert.equal(res429Second.retryAfterSeconds, 34);

    // 3. Repeated 429 waves remain bounded at 300s max backoff
    for (let i = 0; i < 6; i++) {
      nowMs += 400_000;
      const cappedRes = await searchWebWithString(
        { query: `rate limited cap ${i}` },
        { fetchImpl: noHeader429Fetch, now: () => nowMs, random: () => 1 }
      );
      assert.ok((cappedRes.retryAfterSeconds ?? 999) <= 300, 'Backoff must be bounded at 300s');
    }

    // 4. After cooldown expires and a 200 succeeds, cooldown resets cleanly
    nowMs += 400_000;
    const recoveredFetch: typeof fetch = async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          results: [
            {
              position: 1,
              title: 'Recovered',
              url: 'https://example.com/ok',
              displayText: 'example.com',
              snippet: 'Back online.',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    const recovered = await searchWebWithString(
      { query: 'rate limited query 4' },
      { fetchImpl: recoveredFetch, now: () => nowMs }
    );
    assert.equal(recovered.ok, true);
    assert.equal(getStringCooldownState(nowMs).active, false);
    assert.equal(getStringCooldownState(nowMs).consecutive429Count, 0);

    // 5. Concurrent wave of distinct 429 responses does not falsely escalate consecutive429Count
    let waveCalls = 0;
    const parallel429Fetch: typeof fetch = async () => {
      waveCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return new Response('Rate limited', { status: 429 });
    };
    await Promise.all([
      searchWebWithString({ query: 'wave query A' }, { fetchImpl: parallel429Fetch, now: () => nowMs + 1000, random: () => 0 }),
      searchWebWithString({ query: 'wave query B' }, { fetchImpl: parallel429Fetch, now: () => nowMs + 1000, random: () => 0 }),
      searchWebWithString({ query: 'wave query C' }, { fetchImpl: parallel429Fetch, now: () => nowMs + 1000, random: () => 0 }),
    ]);
    assert.equal(waveCalls, 3);
    assert.equal(getStringCooldownState(nowMs + 1000).consecutive429Count, 1);
  });

  it('deduplicates identical Gemini functionCalls, preserves distinct calls, caps max tool calls, and skips casual chat', async () => {
    assert.equal(getStringMaxToolCalls(), 3);

    // Casual turns skip Gemini router + String completely
    assert.equal(
      shouldConsiderWebResearch({ userText: 'Hey! Sounds good to me.', hasAudio: false }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({ userText: 'What do you think?', hasAudio: false }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({ userText: 'How do you feel about working from home?', hasAudio: false }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({ userText: 'Can you explain that idiom to me?', hasAudio: false }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({ userText: 'What does serendipity mean?', hasAudio: false }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Today I went to the coffee shop and practiced speaking.',
        hasAudio: false,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Yesterday I cooked pasta for dinner.',
        hasAudio: false,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: "I'm currently studying software engineering.",
        hasAudio: false,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Tomorrow I have a meeting.',
        hasAudio: false,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: '',
        hasAudio: true,
        audioBase64Length: 3000,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: '',
        hasAudio: true,
        audioBase64Length: 64000,
      }),
      false
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: "What is today's weather in Seoul?",
        hasAudio: false,
      }),
      true
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Could you recommend books by Haruki Murakami?',
        hasAudio: false,
      }),
      true
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Who won the latest Champions League final?',
        hasAudio: false,
      }),
      true
    );
    assert.equal(
      shouldConsiderWebResearch({
        userText: 'Can you read https://example.com/news ?',
        hasAudio: false,
      }),
      true
    );

    let geminiCalls = 0;
    let stringSearchCalls = 0;
    let capturedFunctionResponseCount = 0;

    const fakeAi = {
      models: {
        generateContent: async (req: { contents: unknown }) => {
          geminiCalls += 1;
          if (geminiCalls === 1) {
            // Router emits 2 identical normalized search calls + 1 distinct search + 2 extra distinct calls beyond cap(3)
            return {
              candidates: [
                {
                  content: {
                    role: 'model',
                    parts: [
                      {
                        functionCall: {
                          id: 'call-1',
                          name: 'searchWebWithString',
                          args: { query: '  Tokyo   weather today ' },
                        },
                      },
                      {
                        functionCall: {
                          id: 'call-2',
                          name: 'searchWebWithString',
                          args: { query: 'tokyo weather today' },
                        },
                      },
                      {
                        functionCall: {
                          id: 'call-3',
                          name: 'searchWebWithString',
                          args: { query: 'Osaka weather today' },
                        },
                      },
                      {
                        functionCall: {
                          id: 'call-4',
                          name: 'searchWebWithString',
                          args: { query: 'Kyoto weather today' },
                        },
                      },
                      {
                        functionCall: {
                          id: 'call-5',
                          name: 'searchWebWithString',
                          args: { query: 'Sapporo weather today' },
                        },
                      },
                    ],
                  },
                },
              ],
              functionCalls: [
                { id: 'call-1', name: 'searchWebWithString', args: { query: '  Tokyo   weather today ' } },
                { id: 'call-2', name: 'searchWebWithString', args: { query: 'tokyo weather today' } },
                { id: 'call-3', name: 'searchWebWithString', args: { query: 'Osaka weather today' } },
                { id: 'call-4', name: 'searchWebWithString', args: { query: 'Kyoto weather today' } },
                { id: 'call-5', name: 'searchWebWithString', args: { query: 'Sapporo weather today' } },
              ],
            };
          }

          // Second call is synthesis receiving functionResponse parts for all 5 calls
          const contentsArr = req.contents as Array<{ parts?: Array<{ functionResponse?: unknown }> }>;
          const lastTurn = contentsArr[contentsArr.length - 1];
          capturedFunctionResponseCount = (lastTurn.parts || []).filter(
            (p) => Boolean(p.functionResponse)
          ).length;

          return {
            text: '- Tokyo is 18°C and sunny today.\n- Osaka is 19°C with light clouds.',
          };
        },
      },
    } as unknown as GoogleGenAI;

    const mockStringFetch: typeof fetch = async (_input, init) => {
      stringSearchCalls += 1;
      const body = JSON.parse(String(init?.body || '{}')) as { query?: string };
      return new Response(
        JSON.stringify({
          results: [
            {
              position: 1,
              title: `Weather for ${body.query}`,
              url: `https://weather.example.com/${encodeURIComponent(body.query || 'city')}`,
              displayText: 'weather.example.com',
              snippet: `Live forecast for ${body.query}`,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    // Casual turn & pure-audio turn without lookup cues must NOT invoke Gemini or String
    const casualOutcome = await resolveStringWebResearchContext(fakeAi, {
      userText: 'Hey, I agree with you!',
      historyLines: '',
      currentTopic: 'Daily Habits',
      accent: 'en-US',
      fetchImpl: mockStringFetch,
    });
    assert.equal(casualOutcome, null);
    const pureAudioOutcome = await resolveStringWebResearchContext(fakeAi, {
      userText: '',
      audioBase64: 'A'.repeat(40000),
      mimeType: 'audio/webm',
      historyLines: '',
      currentTopic: 'Daily Habits',
      accent: 'en-US',
      fetchImpl: mockStringFetch,
    });
    assert.equal(pureAudioOutcome, null);
    assert.equal(geminiCalls, 0);
    assert.equal(stringSearchCalls, 0);

    // Current-info turn executes unique calls up to max(3), deduplicates call-2, skips call-5
    const webOutcome = await resolveStringWebResearchContext(fakeAi, {
      userText: 'What is the weather today in Tokyo, Osaka, Kyoto, and Sapporo?',
      historyLines: '',
      currentTopic: 'Travel',
      accent: 'en-US',
      fetchImpl: mockStringFetch,
    });

    assert.ok(webOutcome);
    assert.equal(geminiCalls, 2, 'Should run 1 router call + 1 synthesis call');
    assert.equal(stringSearchCalls, 3, 'Duplicate call-2 deduplicated and call-5 capped at max 3');
    assert.equal(webOutcome.executedToolCalls, 3);
    assert.equal(webOutcome.deduplicatedToolCalls, 1);
    assert.equal(capturedFunctionResponseCount, 5);
    assert.match(webOutcome.brief, /Tokyo is 18°C/);
    assert.ok(webOutcome.sources.length >= 2);
    assert.equal(typeof webOutcome.timingsMs.routerMs, 'number');
    assert.equal(typeof webOutcome.timingsMs.stringApiMs, 'number');
    assert.equal(typeof webOutcome.timingsMs.synthMs, 'number');
  });

  it('sanitizes webSources on frontend without inventing titles/URLs and blocks unsafe schemes/SSRF targets', () => {
    assert.equal(validatePublicWebUrl('http://127.0.0.1:3000/test'), null);
    assert.equal(validatePublicWebUrl('http://169.254.169.254/latest/meta-data'), null);
    assert.ok(validatePublicWebUrl('https://www.bbc.com/news'));

    const sanitized = sanitizeWebSources([
      { title: 'BBC News', url: 'https://www.bbc.com/news' },
      { title: 'Duplicate URL', url: 'https://www.bbc.com/news' },
      { title: 'Bad XSS Scheme', url: 'javascript:alert(1)' },
      { title: '', url: 'https://example.com/missing-title' },
      { title: 'Missing URL', url: '' },
      { title: 'NASA Science', url: 'https://science.nasa.gov/missions/' },
    ]);

    assert.deepEqual(sanitized, [
      { title: 'BBC News', url: 'https://www.bbc.com/news' },
      { title: 'NASA Science', url: 'https://science.nasa.gov/missions/' },
    ]);
    assert.deepEqual(sanitizeWebSources(undefined), []);
    assert.deepEqual(sanitizeWebSources([]), []);
  });

  it('keeps STRING_API_KEY strictly backend-only and never leaks it in frontend files', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const stack = [srcDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          const code = fs.readFileSync(full, 'utf8');
          assert.doesNotMatch(code, /STRING_API_KEY/);
          assert.doesNotMatch(code, /VITE_STRING/);
          assert.doesNotMatch(code, /usestring\.ai/);
        }
      }
    }
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isMobileBrowser } from './src/lib/microphone.ts';
import {
  createCompatibleAudioContext,
  isAudioContextPausedState,
} from './src/lib/pcmAudio.ts';

describe('Mobile Browser Detection & AudioContext Compatibility', () => {
  it('detects iPhone, Android, iPadOS desktop-mode Safari, and desktop browsers accurately', () => {
    assert.equal(
      isMobileBrowser({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        maxTouchPoints: 5,
      }),
      true
    );
    assert.equal(
      isMobileBrowser({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        maxTouchPoints: 5,
      }),
      true
    );
    // iPadOS Safari in desktop mode sends Macintosh UA with multi-touch points
    assert.equal(
      isMobileBrowser({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        maxTouchPoints: 5,
      }),
      true
    );
    // Regular macOS / Windows desktop must remain false
    assert.equal(
      isMobileBrowser({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
      }),
      false
    );
    assert.equal(
      isMobileBrowser({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
      }),
      false
    );
    assert.equal(isMobileBrowser(undefined), false);
  });

  it('falls back to default device sample rate when custom sampleRate option throws on mobile/Bluetooth hardware', () => {
    const calls: Array<AudioContextOptions | undefined> = [];
    class FallbackAudioContext {
      state = 'running';
      constructor(opts?: AudioContextOptions) {
        calls.push(opts);
        if (opts && typeof opts.sampleRate === 'number') {
          throw new DOMException('Unsupported sample rate', 'NotSupportedError');
        }
      }
    }

    const ctx = createCompatibleAudioContext(
      FallbackAudioContext as unknown as typeof AudioContext,
      24000
    );
    assert.ok(ctx);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0], { sampleRate: 24000 });
    assert.equal(calls[1], undefined);
  });

  it('treats both suspended and iOS interrupted states as paused audio states', () => {
    assert.equal(isAudioContextPausedState('suspended'), true);
    assert.equal(isAudioContextPausedState('interrupted'), true);
    assert.equal(isAudioContextPausedState('running'), false);
    assert.equal(isAudioContextPausedState('closed'), false);
  });
});

describe('Mobile Audio Interruption Recovery & PWA Readiness Invariants', () => {
  it('wires visibilitychange and pagehide recovery in SpeakingStudio and LiveReadingDashboard and avoids mobile SpeechRecognition conflicts', () => {
    const speakingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    assert.equal(speakingSrc.includes("addEventListener('visibilitychange'"), true);
    assert.equal(speakingSrc.includes("addEventListener('pagehide'"), true);

    const readingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/LiveReadingDashboard.tsx'),
      'utf8'
    );
    assert.equal(readingSrc.includes("addEventListener('visibilitychange'"), true);
    assert.equal(readingSrc.includes("addEventListener('pagehide'"), true);
    assert.equal(readingSrc.includes('!isMobileBrowser()'), true);
    assert.equal(readingSrc.includes('createCompatibleAudioContext'), true);
  });

  it('keeps service worker safe in dev & production, removes notification misuse, and configures viewport/manifest properly', () => {
    const swSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    for (const bypass of ['/api/', '/src/', '/@', '/node_modules/']) {
      assert.equal(swSrc.includes(bypass), true, `Service worker missing bypass for ${bypass}`);
    }
    assert.equal(swSrc.includes("event.request.method !== 'GET'"), true);
    assert.equal(swSrc.includes('isValidFluentraShellResponse'), true);
    assert.equal(swSrc.includes('SERVICE WAKING UP'), true);

    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    assert.equal(mainSrc.includes('import.meta.env.PROD'), true);
    assert.equal(mainSrc.includes('reg.unregister()'), true);

    const pwaBtnSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PWAInstallButton.tsx'),
      'utf8'
    );
    assert.equal(pwaBtnSrc.includes('Notification.requestPermission'), false);

    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8')
    ) as { display?: string; icons?: Array<{ src: string; sizes: string }> };
    assert.equal(manifest.display, 'standalone');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

    const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    assert.equal(htmlSrc.includes('viewport-fit=cover'), true);
    assert.equal(htmlSrc.includes('apple-touch-icon'), true);
    assert.equal(htmlSrc.includes('#07030D'), true);

    const cssSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    assert.equal(cssSrc.includes('font-size: 16px'), true);

    const splashSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/FluentraSplashIntro.tsx'),
      'utf8'
    );
    assert.equal(splashSrc.includes("mode = 'intro'"), true);
    assert.equal(splashSrc.includes('min-h-dvh'), true);
    assert.equal(splashSrc.includes('safe-area-inset-bottom'), true);
    assert.equal(splashSrc.includes("from 'motion/react'"), true);
    assert.equal(splashSrc.includes('<style>'), false);
    assert.equal(splashSrc.includes('#07030D'), true);
    assert.equal(splashSrc.includes('Fluentra'), true);

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.equal(appSrc.includes('<FluentraSplashIntro mode="loader" statusLabel={label} />'), true);
    assert.equal(htmlSrc.includes('Starting Fluentra'), true);
  });
});

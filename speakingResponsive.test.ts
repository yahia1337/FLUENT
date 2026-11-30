import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clampAudioProgress,
  computeConversationThreadMaxHeight,
  computeWaveformBarLevels,
  DEFAULT_WAVEFORM_BAR_COUNT,
  formatAudioTime,
  IDLE_WAVEFORM_LEVELS,
  isEditableTextElement,
  isMobileKeyboardLikelyOpen,
} from './src/lib/audioCoachUi.ts';

describe('Audio Coach Responsive UI Helpers', () => {
  it('computes bounded normalized waveform bars across voice frequencies and handles empty/invalid input safely', () => {
    const emptyBars = computeWaveformBarLevels(null, 24);
    assert.equal(emptyBars.length, 24);
    assert.ok(emptyBars.every((v) => v >= 0.14 && v <= 1 && Number.isFinite(v)));

    const loudBins = new Uint8Array(64).fill(255);
    const loudBars = computeWaveformBarLevels(loudBins, DEFAULT_WAVEFORM_BAR_COUNT);
    assert.equal(loudBars.length, DEFAULT_WAVEFORM_BAR_COUNT);
    assert.ok(loudBars.every((v) => v === 1));

    const silentBins = new Uint8Array(64).fill(0);
    const silentBars = computeWaveformBarLevels(silentBins, 16);
    assert.equal(silentBars.length, 16);
    assert.ok(silentBars.every((v) => v === 0.14));

    const mixedBins = [12, 180, Number.NaN, 220, 40, -10, 400, 90];
    const mixedBars = computeWaveformBarLevels(mixedBins, 8);
    assert.equal(mixedBars.length, 8);
    assert.ok(mixedBars.every((v) => Number.isFinite(v) && v >= 0.14 && v <= 1));
    assert.equal(IDLE_WAVEFORM_LEVELS.length, DEFAULT_WAVEFORM_BAR_COUNT);
  });

  it('formats audio playback durations and clamps playback progress accurately', () => {
    assert.equal(formatAudioTime(0), '0:00');
    assert.equal(formatAudioTime(-5), '0:00');
    assert.equal(formatAudioTime(Number.NaN), '0:00');
    assert.equal(formatAudioTime(4.9), '0:04');
    assert.equal(formatAudioTime(65), '1:05');
    assert.equal(formatAudioTime(180), '3:00');

    assert.equal(clampAudioProgress(5, 0), 0);
    assert.equal(clampAudioProgress(-2, 20), 0);
    assert.equal(clampAudioProgress(10, 20), 0.5);
    assert.equal(clampAudioProgress(25, 20), 1);
    assert.equal(clampAudioProgress(Number.NaN, 20), 0);
  });

  it('detects editable inputs and mobile soft keyboard shrink on iOS Safari and Android Chrome', () => {
    assert.equal(isEditableTextElement({ tagName: 'TEXTAREA' }), true);
    assert.equal(
      isEditableTextElement({ tagName: 'INPUT', getAttribute: () => 'text' }),
      true
    );
    assert.equal(
      isEditableTextElement({ tagName: 'INPUT', getAttribute: () => 'range' }),
      false
    );
    assert.equal(
      isEditableTextElement({ tagName: 'INPUT', getAttribute: () => 'checkbox' }),
      false
    );
    assert.equal(isEditableTextElement({ tagName: 'BUTTON' }), false);

    // iPhone Safari: visualViewport shrinks when keyboard opens
    assert.equal(
      isMobileKeyboardLikelyOpen({
        viewportWidth: 390,
        visualViewportHeight: 490,
        baselineViewportHeight: 844,
        isInputFocused: true,
      }),
      true
    );

    // Desktop must remain false even if resized
    assert.equal(
      isMobileKeyboardLikelyOpen({
        viewportWidth: 1280,
        visualViewportHeight: 500,
        baselineViewportHeight: 900,
        isInputFocused: true,
      }),
      false
    );

    // Closed keyboard on phone
    assert.equal(
      isMobileKeyboardLikelyOpen({
        viewportWidth: 390,
        visualViewportHeight: 844,
        baselineViewportHeight: 844,
        isInputFocused: false,
      }),
      false
    );
  });

  it('computes compact conversation thread max-height when mobile keyboard is active vs resting', () => {
    const kbOpenHeight = computeConversationThreadMaxHeight({
      viewportHeight: 480,
      isCompactScreen: true,
      keyboardOpen: true,
    });
    assert.equal(kbOpenHeight, '163px');

    assert.equal(
      computeConversationThreadMaxHeight({
        viewportHeight: 800,
        isCompactScreen: true,
        keyboardOpen: false,
      }),
      'min(54dvh, 420px)'
    );

    assert.equal(
      computeConversationThreadMaxHeight({
        viewportHeight: 900,
        isCompactScreen: false,
        keyboardOpen: false,
      }),
      '430px'
    );
  });
});

describe('Responsive Audio AI Coach UI Invariants', () => {
  it('wires live AnalyserNode waveform containers, InlineAudioClipPlayer, overflow-safe transcripts, balanced coaching cards, and keyboard handling in SpeakingStudio and StudentDashboard', () => {
    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    const dashboardSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/StudentDashboard.tsx'),
      'utf8'
    );

    // Flexible waveform + real AnalyserNode sampling
    assert.equal(studioSrc.includes('createAnalyser()'), true);
    assert.equal(studioSrc.includes('LiveWaveformStrip'), true);
    assert.equal(studioSrc.includes('getByteFrequencyData'), true);

    // Properly sized inline audio players + seekable progress
    assert.equal(studioSrc.includes('InlineAudioClipPlayer'), true);
    assert.equal(studioSrc.includes('aria-label="Seek audio recording"'), true);

    // Overflow-safe transcripts and web sources
    assert.equal(studioSrc.includes('[overflow-wrap:anywhere]'), true);
    assert.equal(studioSrc.includes('overflow-x-hidden'), true);

    // Balanced coaching cards (no 3-col orphan slot) + accessible 44px Listen button
    assert.equal(studioSrc.includes('grid-cols-1 md:grid-cols-2'), true);
    assert.equal(studioSrc.includes('min-h-[44px]'), true);

    // Mobile keyboard handling: enterKeyHint, non-zooming 16px mobile text, visualViewport, bottom nav hide
    assert.equal(studioSrc.includes('enterKeyHint="send"'), true);
    assert.equal(studioSrc.includes('text-base sm:text-sm'), true);
    assert.equal(studioSrc.includes('window.visualViewport?.addEventListener'), true);
    assert.equal(dashboardSrc.includes('!activeLessonId && !mobileKeyboardOpen'), true);
  });
});

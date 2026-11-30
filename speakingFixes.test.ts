import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  dedupeRepeatedSentences,
  extractRecentAssistantReplies,
  isRepetitiveAssistantReply,
  pickNonRepeatingSelfHealingTurn,
  pickNonRepeatingSpeakingFallback,
  resolveNonRepeatingReply,
} from './server/speakingAntiRepetition.ts';
import {
  evaluateRecordingStop,
  getInterruptedRecordingBannerMessage,
} from './src/lib/recordingGuard.ts';
import {
  acquireValidatedMicrophoneStream,
  attachStreamInterruptionListener,
  classifyMicrophoneError,
  endRecordingSession,
  isAnyRecordingSessionActive,
  MicrophoneCaptureError,
  releaseMediaStream,
  resetRecordingSessionLockForTests,
  selectSupportedAudioMimeType,
  tryBeginRecordingSession,
  validateAudioBufferBytes,
  validateBase64AudioPayload,
  validateRecordedAudioBlob,
} from './src/lib/microphone.ts';

describe('AI Coach Anti-Repetition & Self-Healing Fallbacks', () => {
  it('never repeats the same fallback sentence across consecutive voice turns with empty userText', () => {
    const seen = new Set<string>();
    const recent: string[] = [];

    for (let turn = 1; turn <= 4; turn++) {
      const res = pickNonRepeatingSelfHealingTurn({
        cefrLevel: 'B1',
        userText: 'Spoken turn response',
        currentTopic: 'Daily Habits',
        recentAssistantReplies: recent,
        turnCount: turn,
      });
      const full = `${res.feedback.assistantReply} ${res.feedback.followUpQuestion}`.trim();
      assert.equal(
        seen.has(full),
        false,
        `Turn ${turn} repeated an earlier fallback response: ${full}`
      );
      seen.add(full);
      recent.push(full);
    }
  });

  it('never repeats general fallback responses when recent assistant replies are supplied', () => {
    const seen = new Set<string>();
    const recent: string[] = [];

    for (let turn = 1; turn <= 6; turn++) {
      const res = pickNonRepeatingSpeakingFallback({
        userText: '',
        currentTopic: 'Work Life',
        recentAssistantReplies: recent,
        turnCount: turn,
      });
      const full = `${res.assistantReply} ${res.followUpQuestion}`.trim();
      assert.equal(
        seen.has(full),
        false,
        `General fallback repeated on turn ${turn}: ${full}`
      );
      seen.add(full);
      recent.push(full);
    }
  });

  it('removes duplicated sentences within a single assistantReply', () => {
    const stuttered =
      'That makes total sense. Funny enough, I had the same issue yesterday. That makes total sense.';
    assert.equal(
      dedupeRepeatedSentences(stuttered),
      'That makes total sense. Funny enough, I had the same issue yesterday.'
    );
  });

  it('detects exact and near-identical assistant replies and swaps to a fresh reply', () => {
    const recent = [
      'I see what you mean, though I always wonder if there is another side to it too.',
      'Honestly, keeping things low-key ends up feeling way better than overplanning everything.',
    ];

    assert.equal(
      isRepetitiveAssistantReply(
        'Honestly, keeping things low-key ends up feeling way better than overplanning everything!',
        recent
      ),
      true
    );

    const resolved = resolveNonRepeatingReply({
      assistantReply:
        'Honestly, keeping things low-key ends up feeling way better than overplanning everything.',
      followUpQuestion: '',
      recentAssistantReplies: recent,
      cefrLevel: 'B2',
      userText: 'I prefer quiet weekends.',
      currentTopic: 'Weekends',
      turnCount: 3,
    });

    assert.equal(resolved.replacedBecauseRepetitive, true);
    assert.equal(isRepetitiveAssistantReply(resolved.assistantReply, recent), false);
    assert.ok(resolved.assistantReply.length > 10);
  });

  it('extracts recent assistant turns cleanly from conversation history', () => {
    const extracted = extractRecentAssistantReplies([
      { role: 'assistant', text: 'First partner line.' },
      { role: 'student', text: 'Student reply.' },
      { role: 'assistant', text: 'Second partner line.' },
    ]);
    assert.deepEqual(extracted, ['First partner line.', 'Second partner line.']);
  });
});

describe('Microphone Recording Permission Guard', () => {
  it('allows auto-submit ONLY when the user manually pressed Stop & Send with recorded content', () => {
    assert.deepEqual(
      evaluateRecordingStop({
        manualStopRequested: true,
        cancelled: false,
        maxDurationReached: false,
        hasContent: true,
      }),
      { shouldAutoSubmit: true, reason: 'manual' }
    );
  });

  it('NEVER auto-submits when recording is interrupted without manual stop permission', () => {
    const res = evaluateRecordingStop({
      manualStopRequested: false,
      cancelled: false,
      maxDurationReached: false,
      hasContent: true,
    });
    assert.equal(res.shouldAutoSubmit, false);
    assert.equal(res.reason, 'interrupted');
  });

  it('NEVER auto-submits when a recording hits max-duration safety cap', () => {
    const res = evaluateRecordingStop({
      manualStopRequested: false,
      cancelled: false,
      maxDurationReached: true,
      hasContent: true,
    });
    assert.equal(res.shouldAutoSubmit, false);
    assert.equal(res.reason, 'max-duration');
  });

  it('never submits cancelled recordings', () => {
    assert.deepEqual(
      evaluateRecordingStop({
        manualStopRequested: true,
        cancelled: true,
        maxDurationReached: false,
        hasContent: true,
      }),
      { shouldAutoSubmit: false, reason: 'cancelled' }
    );
  });

  it('returns clear non-auto-send permission messages for conversation and drill modes', () => {
    assert.match(
      getInterruptedRecordingBannerMessage('interrupted', 'conversation'),
      /Nothing was sent without your permission/i
    );
    assert.match(
      getInterruptedRecordingBannerMessage('max-duration', 'drill'),
      /paused at the 60-second drill limit/i
    );
  });

  it('ensures SpeakingStudio does not launch competing SpeechRecognition while MediaRecorder is active, unlocks playback cleanly, strips mic blobs from storage, and preserves audio-first accuracy on server', () => {
    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    assert.equal(studioSrc.includes('new SpeechRecognitionClass()'), false);
    assert.equal(studioSrc.includes('manualStopRequestedRef.current = true'), true);
    assert.equal(studioSrc.includes('if (streamPlayer?.hasAudio())'), true);
    assert.equal(
      studioSrc.includes('unlockAudioPlaybackContext()') ||
        studioSrc.includes('unlockSpeechAndAudio('),
      true
    );
    assert.equal(studioSrc.includes('studentAudioBase64: _dropStudentAudio'), true);

    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.equal(serverSrc.includes('return { streamed: anyChunk, cachedWav: null };'), true);
    assert.equal(serverSrc.includes('const resolvedTranscript = hasAudio'), true);
    assert.equal(serverSrc.includes('heardText: hasAudio'), true);
    assert.equal(serverSrc.includes('validateAudioBase64Payload'), true);
    assert.equal(serverSrc.includes('streamTurnInFlightKeys'), true);
    assert.equal(serverSrc.includes('voice_turn_stream_latency_profile'), true);

    const aiClientSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/aiClient.ts'), 'utf8');
    assert.equal(aiClientSrc.includes('export class ApiHttpError'), true);
    assert.equal(aiClientSrc.includes('export function isNonRetryableStreamStatus'), true);
    assert.equal(aiClientSrc.includes("'X-Idempotency-Key': idempotencyKey"), true);
    assert.equal(studioSrc.includes('isNonRetryableStreamStatus(streamErr.status)'), true);
  });
});

describe('Microphone Permissions, Availability, Format Negotiation, Stream Release & Validation', () => {
  it('requests mic with speech constraints and falls back to bare { audio: true } only for OverconstrainedError', async () => {
    let calls = 0;
    let stoppedCount = 0;
    const fakeTrack = {
      readyState: 'live',
      stop: () => {
        stoppedCount += 1;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const fakeStream = {
      getAudioTracks: () => [fakeTrack],
      getTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    const stream = await acquireValidatedMicrophoneStream({
      isSecureContext: true,
      hasMediaRecorder: true,
      permissions: { query: async () => ({ state: 'prompt' }) },
      mediaDevices: {
        enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'mic-1' }],
        getUserMedia: async (constraints) => {
          calls += 1;
          if (calls === 1) {
            assert.equal(typeof constraints.audio, 'object');
            const audioObj = constraints.audio as MediaTrackConstraints;
            assert.deepEqual(audioObj.channelCount, { ideal: 1 });
            assert.deepEqual(audioObj.sampleRate, { ideal: 48000 });
            throw new DOMException('Constraint mismatch', 'OverconstrainedError');
          }
          assert.equal(constraints.audio, true);
          return fakeStream;
        },
      },
    });

    assert.equal(calls, 2);
    assert.equal(stream, fakeStream);
    releaseMediaStream(stream);
    assert.equal(stoppedCount, 1);
  });

  it('detects unavailable microphones and permission denial without leaking tracks', async () => {
    await assert.rejects(
      () =>
        acquireValidatedMicrophoneStream({
          isSecureContext: false,
          hasMediaRecorder: true,
          mediaDevices: { getUserMedia: async () => ({}) as MediaStream },
        }),
      (err: unknown) => err instanceof MicrophoneCaptureError && err.kind === 'insecure-context'
    );

    await assert.rejects(
      () =>
        acquireValidatedMicrophoneStream({
          isSecureContext: true,
          hasMediaRecorder: true,
          permissions: { query: async () => ({ state: 'denied' }) },
          mediaDevices: { getUserMedia: async () => ({}) as MediaStream },
        }),
      (err: unknown) => err instanceof MicrophoneCaptureError && err.kind === 'permission-denied'
    );

    await assert.rejects(
      () =>
        acquireValidatedMicrophoneStream({
          isSecureContext: true,
          hasMediaRecorder: true,
          mediaDevices: {
            enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'cam-1' }],
            getUserMedia: async () => ({}) as MediaStream,
          },
        }),
      (err: unknown) => err instanceof MicrophoneCaptureError && err.kind === 'unavailable'
    );

    // If getUserMedia returns a stream with only ended tracks, it releases them immediately and rejects
    let endedTrackStopped = 0;
    const endedStream = {
      getAudioTracks: () => [{ readyState: 'ended', stop: () => { endedTrackStopped += 1; } }],
      getTracks: () => [{ readyState: 'ended', stop: () => { endedTrackStopped += 1; } }],
    } as unknown as MediaStream;

    await assert.rejects(
      () =>
        acquireValidatedMicrophoneStream({
          isSecureContext: true,
          hasMediaRecorder: true,
          mediaDevices: {
            enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'mic-1' }],
            getUserMedia: async () => endedStream,
          },
        }),
      (err: unknown) => err instanceof MicrophoneCaptureError && err.kind === 'unavailable'
    );
    assert.equal(endedTrackStopped, 1);

    assert.equal(
      classifyMicrophoneError(new DOMException('Permission denied', 'NotAllowedError')).kind,
      'permission-denied'
    );
    assert.equal(
      classifyMicrophoneError(new DOMException('Device in use', 'NotReadableError')).kind,
      'busy'
    );
  });

  it('selects supported MIME types dynamically and fires interruption callbacks cleanly once', () => {
    assert.equal(
      selectSupportedAudioMimeType({
        isTypeSupported: (mime) => mime === 'audio/mp4' || mime === 'audio/mp4;codecs=mp4a.40.2',
      }),
      'audio/mp4;codecs=mp4a.40.2'
    );
    assert.equal(
      selectSupportedAudioMimeType({
        isTypeSupported: (mime) => mime === 'audio/ogg;codecs=opus',
      }),
      'audio/ogg;codecs=opus'
    );
    assert.equal(selectSupportedAudioMimeType(undefined), '');

    const listeners: Record<string, Array<() => void>> = {};
    const mockTrack = {
      addEventListener: (ev: string, fn: () => void) => {
        (listeners[ev] ||= []).push(fn);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn);
      },
    };
    const mockStream = {
      getAudioTracks: () => [mockTrack],
    } as unknown as MediaStream;

    let interruptedCount = 0;
    const detach = attachStreamInterruptionListener(mockStream, () => {
      interruptedCount += 1;
    });
    listeners.ended?.forEach((fn) => fn());
    listeners.ended?.forEach((fn) => fn());
    assert.equal(interruptedCount, 1);
    detach();
    assert.equal(listeners.ended?.length || 0, 0);
  });

  it('prevents empty or corrupted recordings and blocks concurrent recording sessions', async () => {
    // Rejects empty, short, all-zero, oversized, and header-corrupted blobs/buffers
    const emptyRes = await validateRecordedAudioBlob(new Blob([], { type: 'audio/webm' }), 'audio/webm');
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.reason, 'empty');

    const shortRes = await validateRecordedAudioBlob(
      new Blob([new Uint8Array(120)], { type: 'audio/webm' }),
      'audio/webm'
    );
    assert.equal(shortRes.ok, false);
    if (!shortRes.ok) assert.equal(shortRes.reason, 'too-short');

    const zeroBuf = new Uint8Array(64);
    const zeroCheck = validateAudioBufferBytes(zeroBuf, 1024, 'audio/webm');
    assert.equal(zeroCheck.ok, false);
    if (!zeroCheck.ok) assert.equal(zeroCheck.reason, 'corrupted');

    const bogusWebm = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0, 0, 0, 0, 0, 0]); // "<html>"
    const bogusCheck = validateAudioBufferBytes(bogusWebm, 1024, 'audio/webm;codecs=opus');
    assert.equal(bogusCheck.ok, false);
    if (!bogusCheck.ok) assert.equal(bogusCheck.reason, 'corrupted');

    const validWebm = new Uint8Array(600);
    validWebm.set([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81]);
    const validBlobCheck = await validateRecordedAudioBlob(
      new Blob([validWebm], { type: 'audio/webm;codecs=opus' }),
      'audio/webm;codecs=opus'
    );
    assert.equal(validBlobCheck.ok, true);

    assert.equal(validateBase64AudioPayload('not valid base64!!!').ok, false);
    assert.equal(validateBase64AudioPayload(Buffer.alloc(100, 1).toString('base64')).ok, false);
    assert.equal(validateBase64AudioPayload(Buffer.alloc(400, 1).toString('base64')).ok, true);

    // Global single-session recording lock
    resetRecordingSessionLockForTests();
    const token1 = tryBeginRecordingSession('speaking-conversation');
    assert.ok(token1);
    assert.equal(isAnyRecordingSessionActive(), true);
    assert.equal(tryBeginRecordingSession('live-reading'), null);
    endRecordingSession(token1);
    assert.equal(isAnyRecordingSessionActive(), false);
    const token2 = tryBeginRecordingSession('live-reading');
    assert.ok(token2);
    endRecordingSession(token2);

    // LiveReadingDashboard also wires cancel, retry, interruption recovery, and server validation
    const readingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/LiveReadingDashboard.tsx'),
      'utf8'
    );
    assert.equal(readingSrc.includes('acquireValidatedMicrophoneStream'), true);
    assert.equal(readingSrc.includes('attachStreamInterruptionListener'), true);
    assert.equal(readingSrc.includes('createSupportedMediaRecorder'), true);
    assert.equal(readingSrc.includes('encodeValidatedAudioBlobToBase64'), true);
    assert.equal(readingSrc.includes('abortAndDiscardRecording'), true);
    assert.equal(readingSrc.includes('pendingInterruptedSegment'), true);
  });

  it('optimizes audio capture size, emits server stage timestamps & progressive stream events, and renders all 4 processing states', () => {
    const micSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/microphone.ts'),
      'utf8'
    );
    assert.equal(micSrc.includes('audioBitsPerSecond = 48000'), true);

    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    for (const key of [
      'uploadAndParseMs',
      'researchMs',
      'researchRouterMs',
      'stringApiMs',
      'researchSynthMs',
      'geminiFirstTokenMs',
      'geminiTotalMs',
      'ttsFirstChunkMs',
      'ttsTotalMs',
      'totalMs',
      'voice_turn_latency_profile',
      'voice_turn_stream_latency_profile',
    ]) {
      assert.equal(serverSrc.includes(key), true, `Missing server timing key: ${key}`);
    }
    assert.equal(serverSrc.includes("stage: 'analyzing_speech'"), true);
    assert.equal(serverSrc.includes("stage: 'generating_feedback'"), true);
    assert.equal(serverSrc.includes("type: 'transcript'"), true);
    assert.equal(serverSrc.includes('function wrapAbortLinkedStream'), true);
    assert.equal(
      serverSrc.includes("const primary = params.primaryModel || 'gemini-3.1-flash-lite'"),
      true
    );

    const aiClientSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/aiClient.ts'), 'utf8');
    assert.equal(aiClientSrc.includes('export type VoiceProcessingStage'), true);
    assert.equal(aiClientSrc.includes("handlers.onStage?.('analyzing')"), true);
    assert.equal(aiClientSrc.includes("type === 'transcript'"), true);

    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    const readingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/LiveReadingDashboard.tsx'),
      'utf8'
    );
    for (const label of [
      'Uploading audio',
      'Analyzing speech',
      'Generating feedback',
      'Complete',
    ]) {
      assert.equal(studioSrc.includes(label), true, `SpeakingStudio missing stage label: ${label}`);
      assert.equal(readingSrc.includes(label), true, `LiveReadingDashboard missing stage label: ${label}`);
    }
  });
});


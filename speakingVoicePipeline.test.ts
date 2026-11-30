import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';
import {
  buildNaturalConversationalTtsStyle,
  extractAllAudioInlineData,
  normalizeSttTranscriptOutput,
  prepareTextForNaturalSpeech,
  selectTtsVoicePersona,
  STT_MODEL,
  transcribeSpeechWithGemini,
  TTS_FALLBACK_MODEL,
  TTS_PRIMARY_MODEL,
} from './server/speakingVoicePipeline.ts';
import {
  getRecommendedRecorderTimesliceMs,
  normalizeMimeForAudioPlayback,
} from './src/lib/microphone.ts';
import { coalesceFloat32Chunks, PcmStreamPlayer } from './src/lib/pcmAudio.ts';
import { SILENT_WAV_DATA_URI } from './src/lib/speechTts.ts';

const TEST_SENTENCE =
  "Honestly, I've been working on improving my English because I want to communicate more confidently and naturally.";

describe('Dedicated Speech-to-Text (STT) Pipeline', () => {
  it('preserves contractions, connected speech, and natural punctuation verbatim', () => {
    assert.equal(normalizeSttTranscriptOutput(TEST_SENTENCE), TEST_SENTENCE);
    assert.equal(
      normalizeSttTranscriptOutput(`"Transcript: ${TEST_SENTENCE}"`),
      TEST_SENTENCE
    );
    assert.equal(
      normalizeSttTranscriptOutput(`\`\`\`text\n${TEST_SENTENCE}\n\`\`\``),
      TEST_SENTENCE
    );
  });

  it('maps silence/unintelligible markers strictly to empty string without hallucinating speech', () => {
    for (const marker of [
      '',
      '   ',
      '[[NO_SPEECH]]',
      '[no_speech]',
      '[silence]',
      '(inaudible)',
      '(unintelligible)',
    ]) {
      assert.equal(normalizeSttTranscriptOutput(marker), '');
    }
  });

  it('calls gemini-3.5-transcribe with temperature 0, inline audio, and verbatim instructions', async () => {
    let capturedCall: Record<string, unknown> | null = null;
    const mockAi = {
      models: {
        generateContent: async (req: Record<string, unknown>) => {
          capturedCall = req;
          return { text: TEST_SENTENCE };
        },
      },
    } as unknown as GoogleGenAI;

    const result = await transcribeSpeechWithGemini(mockAi, {
      audioBase64: 'AAAA',
      mimeType: 'audio/mp4',
      accent: 'en-US',
    });

    assert.equal(result.model, STT_MODEL);
    assert.equal(STT_MODEL, 'gemini-3.5-transcribe');
    assert.equal(result.transcript, TEST_SENTENCE);
    assert.ok(capturedCall);

    const req = capturedCall as {
      model: string;
      contents: { parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> };
      config: { temperature: number; maxOutputTokens: number };
    };
    assert.equal(req.model, 'gemini-3.5-transcribe');
    assert.equal(req.config.temperature, 0);
    assert.equal(req.contents.parts[0]?.inlineData?.mimeType, 'audio/mp4');
    assert.equal(req.contents.parts[0]?.inlineData?.data, 'AAAA');
    assert.match(req.contents.parts[1]?.text || '', /contractions/i);
    assert.match(req.contents.parts[1]?.text || '', /\[\[NO_SPEECH\]\]/);
  });

  it('returns empty transcript cleanly when audio has no recognizable speech', async () => {
    const mockAi = {
      models: {
        generateContent: async () => ({ text: '[[NO_SPEECH]]' }),
      },
    } as unknown as GoogleGenAI;

    const result = await transcribeSpeechWithGemini(mockAi, {
      audioBase64: 'BBBB',
      mimeType: 'audio/webm',
      accent: 'en-US',
    });

    assert.equal(result.transcript, '');
  });
});

describe('Natural Conversational AI Voice (TTS) Pipeline', () => {
  it('configures low-latency neural TTS primary with expressive fallback and distinct US/UK voice personas', () => {
    assert.equal(TTS_PRIMARY_MODEL, 'gemini-3.8-flash-lite-tts');
    assert.equal(TTS_FALLBACK_MODEL, 'gemini-3.8-flash-tts');
    assert.deepEqual(selectTtsVoicePersona('en-US'), {
      voiceName: 'Kore',
      dialect: 'American English',
    });
    assert.deepEqual(selectTtsVoicePersona('en-GB'), {
      voiceName: 'Charon',
      dialect: 'British English',
    });
  });

  it('extracts all audio inlineData chunks even when parts[0] contains non-audio metadata', () => {
    const chunks = extractAllAudioInlineData({
      content: {
        parts: [
          { inlineData: undefined },
          { inlineData: { data: 'AQID', mimeType: 'audio/L16;rate=24000' } },
          { inlineData: { data: '', mimeType: 'audio/L16;rate=24000' } },
          { inlineData: { data: 'BAUG', mimeType: 'audio/L16;rate=24000' } },
        ],
      },
    });
    assert.deepEqual(chunks, ['AQID', 'BAUG']);
    assert.deepEqual(extractAllAudioInlineData(null), []);
  });

  it('uses relaxed, organic human conversational pacing instead of rushed brisk speech across levels', () => {
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
      const style = buildNaturalConversationalTtsStyle('en-US', level);
      assert.match(style, /American/i);
      assert.match(style, /pause|breath|cadence|rhythm/i);
      assert.equal(/\bbrisk\b/i.test(style), false);
    }
  });

  it('prepares natural speech text cleanly without truncating typical coaching replies', () => {
    const dirty = '**Great point!** `Really`, I think you handled that w/ confidence.Next step?';
    const prepared = prepareTextForNaturalSpeech(dirty);
    assert.equal(
      prepared,
      'Great point! Really, I think you handled that with confidence. Next step?'
    );
  });
});

describe('Mobile Recorder Format & PCM Playback Smoothing', () => {
  it('avoids fragmented timeslice chunking on iOS Safari audio/mp4 while keeping 1s chunks for WebM', () => {
    assert.equal(getRecommendedRecorderTimesliceMs('audio/mp4', false), undefined);
    assert.equal(
      getRecommendedRecorderTimesliceMs('audio/mp4;codecs=mp4a.40.2', true),
      undefined
    );
    assert.equal(getRecommendedRecorderTimesliceMs('audio/aac', true), undefined);
    assert.equal(getRecommendedRecorderTimesliceMs('audio/webm;codecs=opus', false), 1000);
    assert.equal(getRecommendedRecorderTimesliceMs('audio/ogg;codecs=opus', true), 1000);
  });

  it('normalizes playback MIME strings consistently for iOS/Android blobs', () => {
    assert.equal(normalizeMimeForAudioPlayback('audio/mp4;codecs=mp4a.40.2'), 'audio/mp4');
    assert.equal(normalizeMimeForAudioPlayback('audio/m4a'), 'audio/mp4');
    assert.equal(normalizeMimeForAudioPlayback('audio/webm;codecs=opus'), 'audio/webm');
    assert.equal(normalizeMimeForAudioPlayback(undefined), 'audio/webm');
  });

  it('coalesces buffered PCM frames seamlessly into contiguous Float32Arrays', () => {
    const merged = coalesceFloat32Chunks([
      new Float32Array([0.1, 0.2]),
      new Float32Array([0.3, 0.4, 0.5]),
    ]);
    assert.equal(merged.length, 5);
    assert.ok(Math.abs(merged[0] - 0.1) < 1e-6);
    assert.ok(Math.abs(merged[4] - 0.5) < 1e-6);
  });

  it('resumes a suspended shared AudioContext inside PcmStreamPlayer.stop() so next turn plays cleanly', () => {
    let resumeCalls = 0;
    const player = new PcmStreamPlayer(24000) as unknown as {
      ctx: { state: string; resume: () => Promise<void>; close: () => Promise<void> } | null;
      ownsContext: boolean;
      stop: () => void;
    };

    player.ctx = {
      state: 'suspended',
      resume: async () => {
        resumeCalls += 1;
      },
      close: async () => {},
    };
    player.ownsContext = false;

    player.stop();
    assert.equal(resumeCalls, 1);
  });

  it('decodes SILENT_WAV_DATA_URI to a spec-compliant RIFF/WAVE header for genuine iOS HTMLAudioElement unlock', () => {
    const prefix = 'data:audio/wav;base64,';
    assert.equal(SILENT_WAV_DATA_URI.startsWith(prefix), true);
    const bytes = Buffer.from(SILENT_WAV_DATA_URI.slice(prefix.length), 'base64');
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WAVE');
    assert.equal(bytes.subarray(12, 16).toString('ascii'), 'fmt ');
    assert.equal(bytes.readUInt16LE(20), 1); // PCM
    assert.equal(bytes.readUInt16LE(22), 1); // Mono
    assert.equal(bytes.readUInt16LE(34), 16); // 16-bit
    assert.equal(bytes.subarray(36, 40).toString('ascii'), 'data');
    const dataSize = bytes.readUInt32LE(40);
    assert.equal(dataSize, bytes.length - 44);
    assert.equal(dataSize % 2, 0);
    assert.ok(dataSize >= 480);
  });

  it('buffers all PCM chunks while AudioContext is suspended and fires onPlaybackBlocked only on markStreamComplete', async () => {
    let blockedCalls = 0;
    const player = new PcmStreamPlayer(24000);
    const internal = player as unknown as {
      ctx: { state: string; resume: () => Promise<void>; close: () => Promise<void> } | null;
      ownsContext: boolean;
    };
    internal.ctx = {
      state: 'suspended',
      resume: async () => {
        throw new Error('NotAllowedError');
      },
      close: async () => {},
    };
    internal.ownsContext = false;

    player.onPlaybackBlocked(() => {
      blockedCalls += 1;
    });

    // Enqueue multiple chunks while AudioContext stays suspended — must keep buffering without firing mid-stream
    player.enqueueBytes(new Uint8Array(400));
    await new Promise((resolve) => setTimeout(resolve, 25));
    assert.equal(blockedCalls, 0);

    player.enqueueBytes(new Uint8Array(600));
    player.markStreamComplete();

    // Wait a tick for rejected resume() microtask
    await new Promise((resolve) => setTimeout(resolve, 15));
    assert.equal(blockedCalls, 1);
    assert.equal(player.didStartPlayback(), false);
    assert.equal(player.hasAudio(), true);
    const wavB64 = player.buildWavBase64();
    assert.ok(wavB64);
    const wavBytes = Buffer.from(wavB64!, 'base64');
    assert.equal(wavBytes.readUInt32LE(40), 1000);

    player.stop();
  });
});

describe('Two-Stage Backend & Client Pipeline Contracts', () => {
  it('enforces Stage 1 STT before Stage 2 Coach and hardens mobile streaming recovery', () => {
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.equal(serverSrc.includes("'/api/ai/speaking/transcribe'"), true);
    assert.equal(serverSrc.includes('transcribeSpeechWithGemini'), true);
    assert.equal(serverSrc.includes('TTS_PRIMARY_MODEL'), true);
    assert.equal(serverSrc.includes('TTS_FALLBACK_MODEL'), true);
    assert.equal(serverSrc.includes('buildNaturalConversationalTtsStyle'), true);
    assert.equal(serverSrc.includes('extractAllAudioInlineData'), true);
    assert.equal(serverSrc.includes('ensureWavBase64'), true);
    assert.equal(serverSrc.includes('stripLeadingWavHeaderIfPresent'), true);
    assert.equal(serverSrc.includes("sendEvent({ type: 'ping' })"), true);

    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    assert.equal(studioSrc.includes('/api/ws/transcribe'), false);
    assert.equal(studioSrc.includes('createScriptProcessor'), false);
    assert.equal(studioSrc.includes('synthesizeAiSpeech'), true);
    assert.equal(studioSrc.includes('getRecommendedRecorderTimesliceMs'), true);
    assert.equal(studioSrc.includes('getReusableUnlockedAudioElement'), true);
    assert.equal(studioSrc.includes('prepareAudioElementForPlayback'), true);
    assert.equal(studioSrc.includes('onPlaybackBlocked'), true);

    const aiClientSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/aiClient.ts'), 'utf8');
    assert.equal(aiClientSrc.includes('export async function transcribeSpeakingAudio'), true);
    assert.equal(aiClientSrc.includes('readStreamChunkWithIdleTimeout'), true);
  });
});

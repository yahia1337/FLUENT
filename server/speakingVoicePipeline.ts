import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import {
  classifyGeminiError,
  isAbortLikeError,
  runWithControlledRetry,
} from './aiReliability.ts';

export const STT_MODEL = 'gemini-3.5-transcribe';
export const TTS_PRIMARY_MODEL = 'gemini-3.8-flash-lite-tts';
export const TTS_FALLBACK_MODEL = 'gemini-3.8-flash-tts';

const STT_CACHE_TTL_MS = 2 * 60 * 1000;
const STT_CACHE_MAX_ENTRIES = 200;
const sttTranscriptCache = new Map<string, { transcript: string; expiresAt: number }>();

function getCachedSttTranscript(cacheKey: string): string | null {
  const entry = sttTranscriptCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sttTranscriptCache.delete(cacheKey);
    return null;
  }
  return entry.transcript;
}

function setCachedSttTranscript(cacheKey: string, transcript: string): void {
  const now = Date.now();
  if (sttTranscriptCache.size >= STT_CACHE_MAX_ENTRIES) {
    for (const [k, v] of sttTranscriptCache.entries()) {
      if (v.expiresAt <= now) sttTranscriptCache.delete(k);
    }
    while (sttTranscriptCache.size >= STT_CACHE_MAX_ENTRIES) {
      const oldest = sttTranscriptCache.keys().next().value;
      if (!oldest) break;
      sttTranscriptCache.delete(oldest);
    }
  }
  sttTranscriptCache.set(cacheKey, { transcript, expiresAt: now + STT_CACHE_TTL_MS });
}

export function extractAllAudioInlineData(candidate: {
  content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
} | null | undefined): string[] {
  const parts = candidate?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return [];
  const chunks: string[] = [];
  for (const part of parts) {
    const data = part?.inlineData?.data;
    if (typeof data === 'string' && data.length > 0) {
      chunks.push(data);
    }
  }
  return chunks;
}

const VALID_CEFR_SET = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export function selectTtsVoicePersona(accent: string): {
  voiceName: string;
  dialect: 'American English' | 'British English';
} {
  if (accent === 'en-GB') {
    return { voiceName: 'Charon', dialect: 'British English' };
  }
  return { voiceName: 'Kore', dialect: 'American English' };
}

export function buildNaturalConversationalTtsStyle(
  accent: string,
  cefrLevel = 'B1'
): string {
  const level = VALID_CEFR_SET.has(cefrLevel) ? cefrLevel : 'B1';
  const dialect = accent === 'en-GB' ? 'British' : 'American';

  switch (level) {
    case 'A1':
      return `Warm, empathetic native ${dialect} English coach speaking calmly at a gentle, unhurried pace with crisp consonants, natural breathing pauses between sentences, and warm conversational intonation.`;
    case 'A2':
      return `Warm, friendly native ${dialect} English partner speaking clearly at an easy everyday pace with natural breathing rhythm, relaxed clause pauses, and clean pronunciation.`;
    case 'B1':
      return `Warm, natural native ${dialect} English conversational partner speaking smoothly at a relaxed human pace with expressive intonation, natural breathing pauses, and clear articulation.`;
    case 'B2':
      return `Natural, expressive native ${dialect} English conversational partner speaking smoothly at a comfortable human pace with authentic rhythm, organic clause pauses, and clear pronunciation of advanced vocabulary.`;
    case 'C1':
    case 'C2':
      return `Articulate, warm native ${dialect} English conversational partner speaking effortlessly with rich natural intonation, organic breath pauses, subtle emphasis, and clear diction.`;
    default:
      return `Warm, natural native ${dialect} English conversational partner with authentic human cadence, relaxed pauses, and smooth sentence transitions.`;
  }
}

export function prepareTextForNaturalSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`~#]/g, '')
    .replace(/\bw\/(?=\s|$)/gi, 'with')
    .replace(/\s+\.\.\.\s+/g, '... ')
    .replace(/([.!?])([A-Za-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);
}

const NO_SPEECH_MARKERS = new Set([
  '',
  '[[no_speech]]',
  '[no_speech]',
  '[silence]',
  '[inaudible]',
  '[unintelligible]',
  '[music]',
  '(silence)',
  '(no speech)',
  '(inaudible)',
  '(unintelligible)',
]);

export function normalizeSttTranscriptOutput(rawText: string): string {
  let cleaned = (rawText || '').trim();
  if (!cleaned) return '';

  // Strip accidental code blocks or surrounding quotes returned by models
  cleaned = cleaned
    .replace(/^```(?:text|txt|transcript)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2)
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  cleaned = cleaned
    .replace(/^(?:transcript|spoken\s*text|transcription)\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (NO_SPEECH_MARKERS.has(cleaned.toLowerCase())) {
    return '';
  }

  return cleaned.slice(0, 1500);
}

function withAbortableTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function transcribeSpeechWithGemini(
  ai: GoogleGenAI,
  params: {
    audioBase64: string;
    mimeType: string;
    accent?: string;
    signal?: AbortSignal;
    timeoutMs?: number;
  }
): Promise<{ transcript: string; model: string }> {
  const canUseSttCache = params.audioBase64.length >= 256;
  const cacheKey = canUseSttCache
    ? `${crypto.createHash('sha256').update(params.audioBase64).digest('hex').slice(0, 24)}:${params.mimeType}:${params.accent || 'en-US'}`
    : '';
  if (cacheKey) {
    const cached = getCachedSttTranscript(cacheKey);
    if (cached !== null) {
      return { transcript: cached, model: STT_MODEL };
    }
  }

  const accentLabel =
    params.accent === 'en-GB' ? 'British English' : 'American English';
  const prompt = [
    `Transcribe the speaker's spoken ${accentLabel} audio verbatim.`,
    'Rules:',
    '1. Preserve every word exactly as spoken, including natural contractions (such as "I\'ve", "don\'t", "we\'re", "it\'s"), connected speech, and conversational phrasing.',
    '2. Do NOT paraphrase, rewrite, summarize, translate, or grammatically "correct" what the speaker actually said.',
    '3. Do NOT guess or invent words that were not spoken.',
    '4. Output ONLY the plain transcribed English text with standard punctuation and capitalization (no labels, no timestamps, no quotes, no commentary).',
    '5. If the audio contains only silence, breathing, background noise, or completely unintelligible sounds with no recognizable words, output exactly: [[NO_SPEECH]]',
  ].join('\n');

  const timeoutMs = params.timeoutMs ?? 9000;

  const res = await runWithControlledRetry({
    maxRetries: 1,
    baseDelayMs: 200,
    maxJitterMs: 120,
    signal: params.signal,
    operation: async () => {
      const controller = new AbortController();
      const onExtAbort = () => controller.abort(params.signal?.reason);
      if (params.signal) {
        if (params.signal.aborted) {
          controller.abort(params.signal.reason);
        } else {
          params.signal.addEventListener('abort', onExtAbort, { once: true });
        }
      }
      try {
        return await withAbortableTimeout(
          ai.models.generateContent({
            model: STT_MODEL,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: params.mimeType,
                    data: params.audioBase64,
                  },
                },
                { text: prompt },
              ],
            },
            config: {
              temperature: 0,
              maxOutputTokens: 768,
              abortSignal: controller.signal,
            },
          }),
          timeoutMs,
          `Speech-to-Text (${STT_MODEL})`
        );
      } catch (err) {
        controller.abort(err);
        if (params.signal?.aborted || isAbortLikeError(err)) {
          throw err;
        }
        const classified = classifyGeminiError(err);
        if (!classified.retryable) {
          throw err;
        }
        throw err;
      } finally {
        if (params.signal) {
          params.signal.removeEventListener('abort', onExtAbort);
        }
      }
    },
  });

  const transcript = normalizeSttTranscriptOutput(res.text ?? '');
  if (cacheKey && transcript) {
    setCachedSttTranscript(cacheKey, transcript);
  }
  return { transcript, model: STT_MODEL };
}

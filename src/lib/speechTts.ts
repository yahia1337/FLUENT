import { AccentCode } from '../types';
import { unlockAudioPlaybackContext } from './pcmAudio';

export type SpeechPlaybackStatus = 'idle' | 'playing' | 'paused';

export interface SpeechSequenceItem {
  text: string;
  lineIndex?: number;
}

export interface SpeechPlaybackHandlers {
  onStatusChange?: (status: SpeechPlaybackStatus) => void;
  onLineChange?: (lineIndex: number) => void;
  onError?: (message: string) => void;
  onEnded?: () => void;
}

/**
 * Splits text into <= maxLen chunks along sentence/clause boundaries.
 * Short chunks (<=145 chars) prevent Chrome Android's ~15-second TTS cutoff
 * and give instant pause/resume granularity on iOS Safari.
 */
export function splitTextIntoSafeChunks(text: string, maxLen = 145): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentenceParts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
  const chunks: string[] = [];
  let current = '';

  const flushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const rawPart of sentenceParts) {
    const part = rawPart.trim();
    if (!part) continue;

    if (part.length <= maxLen) {
      if (current && current.length + part.length + 1 > maxLen) {
        flushCurrent();
      }
      current = current ? `${current} ${part}` : part;
      continue;
    }

    // Long sentence: break at commas/semicolons/colons first, then words
    flushCurrent();
    const subClauses = part.match(/[^,;:\u2014]+[,;:\u2014]?/g) || [part];
    for (const rawClause of subClauses) {
      const clause = rawClause.trim();
      if (!clause) continue;
      if (clause.length <= maxLen) {
        if (current && current.length + clause.length + 1 > maxLen) {
          flushCurrent();
        }
        current = current ? `${current} ${clause}` : clause;
        continue;
      }

      flushCurrent();
      const words = clause.split(/\s+/);
      for (const word of words) {
        if (!word) continue;
        if (word.length > maxLen) {
          flushCurrent();
          for (let i = 0; i < word.length; i += maxLen) {
            chunks.push(word.slice(i, i + maxLen));
          }
          continue;
        }
        if (current && current.length + word.length + 1 > maxLen) {
          flushCurrent();
        }
        current = current ? `${current} ${word}` : word;
      }
    }
  }

  flushCurrent();
  return chunks.length > 0 ? chunks : [cleaned];
}

export interface VoiceCandidateLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export function pickBestEnglishVoice<T extends VoiceCandidateLike>(
  voices: T[],
  accent: AccentCode = 'en-US'
): T | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const targetLang = accent.toLowerCase();
  const secondaryCode = targetLang.split('-')[0]; // 'en'

  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().replace('_', '-').startsWith(secondaryCode)
  );
  if (englishVoices.length === 0) return null;

  const scoreVoice = (v: T): number => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    const name = v.name.toLowerCase();
    let score = 0;

    if (lang === targetLang) score += 100;
    else if (lang.startsWith(targetLang)) score += 85;
    else if (
      accent === 'en-GB' &&
      /uk|british|daniel|serena|kate|oliver|george|libby|sonia|ryan|martha|arthur/.test(
        name
      )
    ) {
      score += 70;
    } else if (
      accent === 'en-US' &&
      /us|american|samantha|alex|aria|guy|jenny|ava|allison|nicky|aaron/.test(name)
    ) {
      score += 70;
    } else {
      score += 20;
    }

    if (
      /natural|neural|online|premium|enhanced|siri|google us|google uk|aria|jenny|guy|sonia|libby|samantha|daniel|ava|serena/.test(
        name
      )
    ) {
      score += 35;
    }
    if (/compact/.test(name)) score -= 5;
    if (/espeak|festival|mbrola|eloquence/.test(name)) score -= 60;
    if (v.localService) score += 5;

    return score;
  };

  let best = englishVoices[0];
  let bestScore = scoreVoice(best);
  for (let i = 1; i < englishVoices.length; i++) {
    const s = scoreVoice(englishVoices[i]);
    if (s > bestScore) {
      best = englishVoices[i];
      bestScore = s;
    }
  }
  return best;
}

export function loadSpeechVoices(
  onVoices: (voices: SpeechSynthesisVoice[]) => void
): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  const synth = window.speechSynthesis;
  let disposed = false;

  const emit = () => {
    if (disposed) return;
    try {
      const list = synth.getVoices();
      if (list && list.length > 0) {
        onVoices(list);
      }
    } catch {
      // Ignore mobile speechSynthesis initialization errors
    }
  };

  emit();

  if (typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', emit);
  }

  // Mobile Safari & Chrome Android often populate voices asynchronously without firing voiceschanged cleanly
  let polls = 0;
  const pollTimer = window.setInterval(() => {
    polls += 1;
    emit();
    const hasVoices = (synth.getVoices()?.length || 0) > 0;
    if (hasVoices || polls >= 8) {
      window.clearInterval(pollTimer);
    }
  }, 250);

  return () => {
    disposed = true;
    window.clearInterval(pollTimer);
    if (typeof synth.removeEventListener === 'function') {
      synth.removeEventListener('voiceschanged', emit);
    }
  };
}

let reusableUnlockedAudioEl: HTMLAudioElement | null = null;
let audioElementUnlocked = false;

function buildSilentWavDataUri(): string {
  // Valid 24kHz mono 16-bit PCM silent WAV (44-byte RIFF header + 480 zero bytes = 10ms)
  const sampleRate = 24000;
  const dataBytes = 480;
  const totalBytes = 44 + dataBytes;
  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, totalBytes - 8, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

// Spec-compliant 10ms silent 16-bit PCM WAV to genuinely unlock HTMLAudioElement inside a user tap on iOS/Android
export const SILENT_WAV_DATA_URI = buildSilentWavDataUri();

export function isAudioElementAutoplayUnlocked(): boolean {
  return audioElementUnlocked;
}

export function prepareAudioElementForPlayback(audio: HTMLAudioElement): void {
  audio.onloadedmetadata = null;
  audio.ondurationchange = null;
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;
  audio.preload = 'auto';
  audio.muted = false;
  audio.volume = 1;
  audio.playbackRate = 1;
  audio.setAttribute('playsinline', 'true');
  audio.setAttribute('webkit-playsinline', 'true');
}

export function getReusableUnlockedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!reusableUnlockedAudioEl) {
    try {
      reusableUnlockedAudioEl = new Audio();
      reusableUnlockedAudioEl.preload = 'auto';
      reusableUnlockedAudioEl.setAttribute('playsinline', 'true');
      reusableUnlockedAudioEl.setAttribute('webkit-playsinline', 'true');
    } catch {
      return null;
    }
  }
  return reusableUnlockedAudioEl;
}

/**
 * Call ONLY synchronously inside user click/tap handlers before any async work.
 * Unlocks WebAudio context + primes reusable HTMLAudioElement via a valid silent WAV on iOS Safari & Chrome Android.
 */
export function unlockSpeechAndAudio(existingAudio?: HTMLAudioElement | null): void {
  unlockAudioPlaybackContext();
  if (typeof window === 'undefined') return;

  const targetEl = existingAudio || getReusableUnlockedAudioElement();
  if (!targetEl) return;

  const hasAssignedRealAudio =
    Boolean(targetEl.src) && targetEl.src !== SILENT_WAV_DATA_URI;
  const isPlayingRealAudio = !targetEl.paused && hasAssignedRealAudio;
  if (isPlayingRealAudio) {
    audioElementUnlocked = true;
    return;
  }

  if (!audioElementUnlocked) {
    // Never clobber an active non-silent source with silent WAV; only unlock when idle/empty
    if (hasAssignedRealAudio && !targetEl.ended) {
      return;
    }
    try {
      targetEl.setAttribute('playsinline', 'true');
      targetEl.setAttribute('webkit-playsinline', 'true');
      targetEl.muted = true;
      targetEl.volume = 0;
      targetEl.src = SILENT_WAV_DATA_URI;
      const playPromise = targetEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        void playPromise
          .then(() => {
            if (targetEl.src === SILENT_WAV_DATA_URI) {
              targetEl.pause();
              targetEl.currentTime = 0;
              targetEl.removeAttribute('src');
              targetEl.muted = false;
              targetEl.volume = 1;
            }
            audioElementUnlocked = true;
          })
          .catch(() => {
            if (targetEl.src === SILENT_WAV_DATA_URI) {
              targetEl.removeAttribute('src');
              targetEl.muted = false;
              targetEl.volume = 1;
            }
          });
      }
    } catch {
      if (targetEl.src === SILENT_WAV_DATA_URI) {
        targetEl.removeAttribute('src');
      }
      targetEl.muted = false;
      targetEl.volume = 1;
    }
    return;
  }

  if (existingAudio && !existingAudio.src) {
    try {
      existingAudio.load();
    } catch {
      // Ignore
    }
  }
}

// Single active controller registry so multiple speakers never overlap across components
let activeController: SpeechPlaybackController | null = null;

export function stopAllSpeechPlayback(): void {
  if (activeController) {
    activeController.stop();
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export class SpeechPlaybackController {
  private queue: Array<{ text: string; lineIndex: number }> = [];
  private currentIndex = 0;
  private status: SpeechPlaybackStatus = 'idle';
  private accent: AccentCode = 'en-US';
  private rate = 1.0;
  private voices: SpeechSynthesisVoice[] = [];
  private sessionToken = 0;
  private watchdogTimer: number | null = null;
  private startDelayTimer: number | null = null;
  private handlers: SpeechPlaybackHandlers = {};
  private cleanupVoices: (() => void) | null = null;
  private destroyed = false;

  constructor(handlers: SpeechPlaybackHandlers = {}) {
    this.handlers = handlers;
    this.cleanupVoices = loadSpeechVoices((loaded) => {
      this.voices = loaded;
    });
  }

  public updateHandlers(handlers: SpeechPlaybackHandlers): void {
    this.handlers = handlers;
  }

  public getStatus(): SpeechPlaybackStatus {
    return this.status;
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public playItems(
    items: SpeechSequenceItem[],
    options?: {
      accent?: AccentCode;
      rate?: number;
      startItemIndex?: number;
      maxChunkLen?: number;
    }
  ): boolean {
    if (this.destroyed) return false;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.handlers.onError?.(
        'Speech audio playback is not supported in this browser.'
      );
      return false;
    }

    unlockSpeechAndAudio();

    if (activeController && activeController !== this) {
      activeController.stop();
    }
    activeController = this;

    const maxLen = options?.maxChunkLen ?? 145;
    const expanded: Array<{ text: string; lineIndex: number }> = [];
    let firstQueueIndexForStart = 0;
    const targetStartItem = options?.startItemIndex ?? 0;

    items.forEach((item, idx) => {
      const lineIdx = typeof item.lineIndex === 'number' ? item.lineIndex : idx;
      if (idx === targetStartItem) {
        firstQueueIndexForStart = expanded.length;
      }
      const chunks = splitTextIntoSafeChunks(item.text, maxLen);
      for (const chunk of chunks) {
        expanded.push({ text: chunk, lineIndex: lineIdx });
      }
    });

    if (expanded.length === 0) {
      this.stop();
      return false;
    }

    if (options?.accent) this.accent = options.accent;
    if (typeof options?.rate === 'number') this.rate = clampSpeechRate(options.rate);

    this.queue = expanded;
    this.currentIndex = Math.max(0, Math.min(firstQueueIndexForStart, expanded.length - 1));

    this.beginPlaybackAtCurrentIndex();
    return true;
  }

  public playText(
    text: string,
    options?: { accent?: AccentCode; rate?: number }
  ): boolean {
    return this.playItems([{ text, lineIndex: 0 }], options);
  }

  /**
   * Mobile-safe pause: cancels active utterance and remembers exact chunk index
   * rather than calling broken native speechSynthesis.pause() on iOS/Android.
   */
  public pause(): void {
    if (this.status !== 'playing') return;
    this.clearTimers();
    this.sessionToken += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    this.setStatus('paused');
  }

  /**
   * Must be called synchronously from a user tap/click handler on mobile.
   */
  public resume(): void {
    if (this.destroyed || this.status !== 'paused' || this.queue.length === 0) return;
    unlockSpeechAndAudio();
    if (activeController && activeController !== this) {
      activeController.stop();
    }
    activeController = this;
    this.beginPlaybackAtCurrentIndex();
  }

  public togglePause(): void {
    if (this.status === 'playing') {
      this.pause();
    } else if (this.status === 'paused') {
      this.resume();
    }
  }

  public replay(): void {
    if (this.destroyed || this.queue.length === 0) return;
    unlockSpeechAndAudio();
    if (activeController && activeController !== this) {
      activeController.stop();
    }
    activeController = this;
    this.currentIndex = 0;
    this.beginPlaybackAtCurrentIndex();
  }

  public setRate(nextRate: number): void {
    this.rate = clampSpeechRate(nextRate);
    if (this.status === 'playing' && this.queue.length > 0) {
      this.beginPlaybackAtCurrentIndex();
    }
  }

  public setAccent(nextAccent: AccentCode): void {
    this.accent = nextAccent;
    if (this.status === 'playing' && this.queue.length > 0) {
      this.beginPlaybackAtCurrentIndex();
    }
  }

  public stop(): void {
    this.clearTimers();
    this.sessionToken += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (activeController === this) {
      activeController = null;
    }
    this.currentIndex = 0;
    this.handlers.onLineChange?.(-1);
    this.setStatus('idle');
  }

  public destroy(): void {
    this.destroyed = true;
    this.stop();
    this.queue = [];
    this.cleanupVoices?.();
    this.cleanupVoices = null;
  }

  private setStatus(next: SpeechPlaybackStatus): void {
    if (this.status !== next) {
      this.status = next;
      this.handlers.onStatusChange?.(next);
    }
  }

  private clearTimers(): void {
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.startDelayTimer !== null) {
      window.clearTimeout(this.startDelayTimer);
      this.startDelayTimer = null;
    }
  }

  private beginPlaybackAtCurrentIndex(): void {
    this.clearTimers();
    this.sessionToken += 1;
    const token = this.sessionToken;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    // Only cancel if already speaking/pending to avoid Chrome Android swallowing subsequent speak()
    const needsReset = synth.speaking || synth.pending;
    if (needsReset) {
      try {
        synth.cancel();
      } catch {}
    }

    this.setStatus('playing');

    const kick = () => {
      if (this.destroyed || this.sessionToken !== token) return;
      this.speakChunkAt(this.currentIndex, token);
    };

    if (needsReset) {
      this.startDelayTimer = window.setTimeout(kick, 45);
    } else {
      kick();
    }
  }

  private speakChunkAt(index: number, token: number): void {
    if (this.destroyed || this.sessionToken !== token) return;
    if (index >= this.queue.length) {
      this.stop();
      this.handlers.onEnded?.();
      return;
    }

    this.currentIndex = index;
    const item = this.queue[index];
    this.handlers.onLineChange?.(item.lineIndex);

    const synth = window.speechSynthesis;
    if (this.voices.length === 0) {
      try {
        this.voices = synth.getVoices();
      } catch {}
    }

    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = this.accent;
    utterance.rate = this.rate;
    utterance.pitch = 1.0;

    const chosen = pickBestEnglishVoice(this.voices, this.accent);
    if (chosen) {
      utterance.voice = chosen;
    }

    let settled = false;
    const finishChunk = (advance: boolean, errorMessage?: string) => {
      if (settled) return;
      settled = true;
      this.clearTimers();
      if (this.destroyed || this.sessionToken !== token) return;
      if (errorMessage) {
        this.stop();
        this.handlers.onError?.(errorMessage);
        return;
      }
      if (advance) {
        this.speakChunkAt(index + 1, token);
      }
    };

    utterance.onend = () => {
      finishChunk(true);
    };

    utterance.onerror = (ev) => {
      const errCode = (ev as SpeechSynthesisErrorEvent)?.error;
      if (errCode === 'interrupted' || errCode === 'canceled') {
        settled = true;
        this.clearTimers();
        return;
      }
      finishChunk(
        false,
        'Audio speech was interrupted by the browser. Tap Listen or Replay to try again.'
      );
    };

    // Watchdog: ~16s max per <=145 char chunk at normal speed; advances or flags stall cleanly
    const estimatedMs = Math.max(
      9000,
      Math.round((item.text.length / Math.max(0.5, this.rate)) * 115) + 5000
    );
    this.watchdogTimer = window.setTimeout(() => {
      if (settled || this.destroyed || this.sessionToken !== token) return;
      if (!synth.speaking && !synth.pending) {
        finishChunk(true);
      } else {
        try {
          synth.cancel();
        } catch {}
        finishChunk(
          false,
          'Audio playback stalled on this device. Tap Replay to restart audio.'
        );
      }
    }, estimatedMs);

    try {
      synth.speak(utterance);
    } catch {
      finishChunk(false, 'Unable to start speech playback on this browser.');
    }
  }
}

function clampSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1.0;
  return Math.max(0.6, Math.min(1.5, rate));
}

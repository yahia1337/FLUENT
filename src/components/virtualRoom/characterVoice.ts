import { CefrLevel } from '../../types';
import { fetchAiCapabilities, synthesizeAiSpeech } from '../../lib/aiClient';
import {
  loadSpeechVoices,
  stopAllSpeechPlayback,
  unlockSpeechAndAudio,
  VoiceCandidateLike,
} from '../../lib/speechTts';
import { CharacterVoiceProfile } from './characterData';

export function pickBrowserVoiceForProfile<T extends VoiceCandidateLike>(
  voices: T[],
  profile: CharacterVoiceProfile
): T | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().replace('_', '-').startsWith('en')
  );
  if (englishVoices.length === 0) return null;

  const targetLang = profile.accent.toLowerCase();
  const preferredLower = profile.preferredBrowserVoices.map((n) => n.toLowerCase());
  const maleHints = /\b(guy|daniel|ryan|george|oliver|mark|david|alex|aaron|andrew|davis|matthew|arthur|male)\b/i;
  const femaleHints = /\b(aria|jenny|ava|samantha|allison|sonia|serena|kate|libby|martha|hazel|zira|female)\b/i;

  const scoreVoice = (v: T): number => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    const name = v.name.toLowerCase();
    let score = 0;

    if (lang === targetLang) score += 120;
    else if (lang.startsWith(targetLang)) score += 95;
    else if (profile.accent === 'en-GB' && /uk|british|daniel|serena|kate|oliver|george|libby|sonia|ryan|martha/.test(name)) {
      score += 75;
    } else if (profile.accent === 'en-US' && /us|american|samantha|alex|aria|guy|jenny|ava|allison|aaron|mark|david/.test(name)) {
      score += 75;
    } else {
      score += 15;
    }

    const prefIdx = preferredLower.findIndex((pref) => name.includes(pref));
    if (prefIdx !== -1) {
      score += 80 - prefIdx * 6;
    }

    if (profile.gender === 'male') {
      if (maleHints.test(name)) score += 55;
      if (femaleHints.test(name)) score -= 45;
    } else {
      if (femaleHints.test(name)) score += 55;
      if (maleHints.test(name)) score -= 45;
    }

    if (/natural|neural|online|premium|enhanced/i.test(name)) score += 25;
    if (/espeak|festival|mbrola|eloquence/i.test(name)) score -= 60;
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

export interface CharacterVoicePlayerHandlers {
  onStatusChange?: (status: 'idle' | 'loading' | 'playing') => void;
  onError?: (msg: string | null) => void;
}

export class CharacterVoicePlayer {
  private voices: SpeechSynthesisVoice[] = [];
  private cleanupVoices: (() => void) | null = null;
  private abortCtrl: AbortController | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private watchdogTimer: number | null = null;
  private wavCache = new Map<string, string>();
  private runToken = 0;
  private destroyed = false;
  private handlers: CharacterVoicePlayerHandlers;

  constructor(handlers: CharacterVoicePlayerHandlers = {}) {
    this.handlers = handlers;
    this.cleanupVoices = loadSpeechVoices((loaded) => {
      this.voices = loaded;
    });
  }

  public updateHandlers(handlers: CharacterVoicePlayerHandlers): void {
    this.handlers = handlers;
  }

  public stop(): void {
    this.runToken += 1;
    if (this.abortCtrl) {
      this.abortCtrl.abort();
      this.abortCtrl = null;
    }
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
        this.activeAudio.onended = null;
        this.activeAudio.onerror = null;
        this.activeAudio.removeAttribute('src');
      } catch {
        // Ignore cleanup errors
      }
      this.activeAudio = null;
    }
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore cleanup errors
      }
      this.activeObjectUrl = null;
    }
    stopAllSpeechPlayback();
    if (!this.destroyed) {
      this.handlers.onStatusChange?.('idle');
    }
  }

  public async speakWithProfile(
    text: string,
    profile: CharacterVoiceProfile,
    cefrLevel: CefrLevel = 'B1'
  ): Promise<void> {
    if (this.destroyed) return;
    const cleanText = text.trim();
    if (!cleanText) return;

    unlockSpeechAndAudio();
    this.stop();
    this.handlers.onError?.(null);

    const token = ++this.runToken;
    const abortCtrl = new AbortController();
    this.abortCtrl = abortCtrl;

    const cacheKey = `${profile.id}:${cefrLevel}:${cleanText}`;
    let wavBase64: string | null = this.wavCache.get(cacheKey) || null;

    if (!wavBase64) {
      this.handlers.onStatusChange?.('loading');
      try {
        const caps = await fetchAiCapabilities();
        if (this.destroyed || token !== this.runToken || abortCtrl.signal.aborted) {
          return;
        }
        if (caps?.configured) {
          wavBase64 = await synthesizeAiSpeech(
            cleanText,
            profile.accent,
            abortCtrl.signal,
            cefrLevel,
            undefined,
            {
              voiceName: profile.geminiVoiceName,
              voiceStyle: profile.ttsStyleDirective,
            }
          );
          if (wavBase64) {
            this.wavCache.set(cacheKey, wavBase64);
          }
        }
      } catch {
        wavBase64 = null;
      }
    }

    if (this.destroyed || token !== this.runToken || abortCtrl.signal.aborted) {
      return;
    }

    if (wavBase64) {
      const played = await this.playWavBase64(wavBase64, token);
      if (played) return;
    }

    if (this.destroyed || token !== this.runToken || abortCtrl.signal.aborted) {
      return;
    }

    await this.playWithBrowserSpeech(cleanText, profile, token);
  }

  private playWavBase64(wavBase64: string, token: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (this.destroyed || token !== this.runToken || typeof Audio === 'undefined') {
        resolve(false);
        return;
      }
      try {
        const binary = atob(wavBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        this.activeObjectUrl = url;

        const audio = new Audio(url);
        audio.setAttribute('playsinline', 'true');
        audio.setAttribute('webkit-playsinline', 'true');
        this.activeAudio = audio;

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (this.activeObjectUrl === url) {
            URL.revokeObjectURL(url);
            this.activeObjectUrl = null;
          }
          if (this.activeAudio === audio) {
            this.activeAudio = null;
          }
          if (!this.destroyed && token === this.runToken) {
            this.handlers.onStatusChange?.('idle');
          }
          resolve(ok);
        };

        audio.onended = () => finish(true);
        audio.onerror = () => finish(false);
        this.handlers.onStatusChange?.('playing');
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.catch(() => finish(false));
        }
      } catch {
        resolve(false);
      }
    });
  }

  private playWithBrowserSpeech(
    text: string,
    profile: CharacterVoiceProfile,
    token: number
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (
        this.destroyed ||
        token !== this.runToken ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        if (!this.destroyed && token === this.runToken) {
          this.handlers.onStatusChange?.('idle');
          this.handlers.onError?.('Speech synthesis is unavailable in this browser.');
        }
        resolve();
        return;
      }

      const synth = window.speechSynthesis;
      if (this.voices.length === 0) {
        try {
          this.voices = synth.getVoices();
        } catch {
          this.voices = [];
        }
      }

      try {
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
      } catch {
        // Ignore
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = profile.accent;
      utterance.pitch = profile.browserPitch;
      utterance.rate = profile.browserRate;

      const chosen = pickBrowserVoiceForProfile(this.voices, profile);
      if (chosen) {
        utterance.voice = chosen;
      }

      let settled = false;
      const done = (errorMessage?: string) => {
        if (settled) return;
        settled = true;
        if (this.watchdogTimer !== null) {
          window.clearTimeout(this.watchdogTimer);
          this.watchdogTimer = null;
        }
        if (!this.destroyed && token === this.runToken) {
          this.handlers.onStatusChange?.('idle');
          if (errorMessage) {
            this.handlers.onError?.(errorMessage);
          }
        }
        resolve();
      };

      utterance.onend = () => done();
      utterance.onerror = (ev) => {
        const errCode = (ev as SpeechSynthesisErrorEvent)?.error;
        if (errCode === 'interrupted' || errCode === 'canceled') {
          done();
          return;
        }
        done('Unable to play voice preview in this browser.');
      };

      const estimatedMs = Math.max(8500, Math.round(text.length * 105) + 4000);
      this.watchdogTimer = window.setTimeout(() => {
        try {
          synth.cancel();
        } catch {
          // Ignore
        }
        done();
      }, estimatedMs);

      this.handlers.onStatusChange?.('playing');
      window.setTimeout(() => {
        if (this.destroyed || token !== this.runToken || settled) {
          done();
          return;
        }
        try {
          synth.speak(utterance);
        } catch {
          done('Unable to start browser voice synthesis.');
        }
      }, 30);
    });
  }

  public destroy(): void {
    this.destroyed = true;
    this.stop();
    this.wavCache.clear();
    this.cleanupVoices?.();
    this.cleanupVoices = null;
  }
}

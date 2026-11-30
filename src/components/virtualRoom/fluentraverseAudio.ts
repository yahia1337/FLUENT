import { AccentCode } from '../../types';
import {
  acquireSharedPlaybackAudioContext,
  isAudioContextPausedState,
  unlockAudioPlaybackContext,
} from '../../lib/pcmAudio';
import {
  SpeechPlaybackController,
  stopAllSpeechPlayback,
  unlockSpeechAndAudio,
} from '../../lib/speechTts';

export const INTRO_ROBOTIC_LINE = 'Welcome to Fluentraverse.';

export const INTRO_GUIDE_PHRASES = [
  'Welcome, explorer.',
  "You've just entered a new kind of learning environment.",
  "Here, you won't simply study English.",
  "You'll interact, explore, express yourself, and experience real conversations inside an intelligent virtual world.",
  'Your journey begins now.',
] as const;

export const INTRO_GUIDE_FULL_TEXT = INTRO_GUIDE_PHRASES.join(' ');

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function buildSciFiChamberImpulse(ctx: AudioContext, durationSec = 1.35): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.75);
      // Slight pre-delay shimmer + smooth diffused tail
      const earlyTap = i === Math.floor(sampleRate * 0.018) ? 0.35 : 0;
      channelData[i] = ((Math.random() * 2 - 1) * 0.45 + earlyTap) * decay;
    }
  }
  return impulse;
}

export class FluentraverseAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private ambienceStopFn: (() => void) | null = null;
  private activeVoiceStopFn: (() => void) | null = null;
  private fallbackSpeechCtrl: SpeechPlaybackController | null = null;
  private muted = false;
  private destroyed = false;

  private ensureGraph(): AudioContext | null {
    if (this.destroyed) return null;
    if (this.ctx && (this.ctx.state as string) !== 'closed') {
      return this.ctx;
    }

    const acquired = acquireSharedPlaybackAudioContext();
    if (!acquired) return null;
    const ctx = acquired.ctx;
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 1;
    master.connect(ctx.destination);
    this.masterGain = master;

    const ambience = ctx.createGain();
    ambience.gain.value = 0.24;
    ambience.connect(master);
    this.ambienceGain = ambience;

    const sfx = ctx.createGain();
    sfx.gain.value = 0.72;
    sfx.connect(master);
    this.sfxGain = sfx;

    const voice = ctx.createGain();
    voice.gain.value = 0.95;
    voice.connect(master);
    this.voiceGain = voice;

    try {
      const convolver = ctx.createConvolver();
      convolver.buffer = buildSciFiChamberImpulse(ctx, 1.35);
      this.reverbNode = convolver;
    } catch {
      this.reverbNode = null;
    }

    return ctx;
  }

  public isAudioRunning(): boolean {
    const ctx = this.ensureGraph();
    if (!ctx) return false;
    return (ctx.state as string) === 'running';
  }

  public async unlockSynchronously(): Promise<boolean> {
    unlockSpeechAndAudio();
    unlockAudioPlaybackContext();
    const ctx = this.ensureGraph();
    if (!ctx) return false;
    if (isAudioContextPausedState(ctx.state as string)) {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return (ctx.state as string) === 'running';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(nextMuted ? 0 : 1, now, 0.035);
    }
    if (nextMuted && this.fallbackSpeechCtrl) {
      this.fallbackSpeechCtrl.stop();
    }
  }

  public startAmbience(level = 0.24): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.ambienceGain || this.ambienceStopFn) return;

    const now = ctx.currentTime;
    this.ambienceGain.gain.setValueAtTime(0.0001, now);
    this.ambienceGain.gain.linearRampToValueAtTime(level, now + 1.8);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 2.4;
    filter.connect(this.ambienceGain);

    // Subtle LFO filter sweep for living laboratory respiration
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 55; // A1 deep foundation
    g1.gain.value = 0.36;

    osc2.type = 'triangle';
    osc2.frequency.value = 110.4; // subtle warmth detune
    g2.gain.value = 0.16;

    osc3.type = 'sine';
    osc3.frequency.value = 164.81; // E3 ethereal harmonic
    g3.gain.value = 0.09;

    osc1.connect(g1).connect(filter);
    osc2.connect(g2).connect(filter);
    osc3.connect(g3).connect(filter);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    this.ambienceStopFn = () => {
      try {
        const stopAt = ctx.currentTime + 0.25;
        this.ambienceGain?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        osc1.stop(stopAt);
        osc2.stop(stopAt);
        osc3.stop(stopAt);
        lfo.stop(stopAt);
      } catch {
        // Ignore already stopped oscillators
      }
      this.ambienceStopFn = null;
    };
  }

  public setAmbienceVolume(level: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    this.ambienceGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.45);
  }

  public stopAmbience(): void {
    this.ambienceStopFn?.();
    this.ambienceStopFn = null;
  }

  public playSystemActivationSfx(): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Deep sub-bass power-up sweep
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(42, now);
    sub.frequency.exponentialRampToValueAtTime(92, now + 0.85);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(subGain).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);

    // Rising futuristic harmonic chime tones (A3, E4, B4, C#5)
    const freqs = [220, 329.63, 493.88, 554.37];
    freqs.forEach((freq, idx) => {
      const start = now + 0.18 + idx * 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(g);
      g.connect(this.sfxGain!);
      if (this.reverbNode) {
        const wet = ctx.createGain();
        wet.gain.value = 0.25;
        g.connect(wet).connect(this.reverbNode).connect(this.sfxGain!);
      }
      osc.start(start);
      osc.stop(start + 1.15);
    });
  }

  public playEnterConfirmationSfx(): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [329.63, 493.88, 659.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  public playDoorToggleSfx(opening: boolean): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Subtle tonal keypad chirp
    const chirp = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(opening ? 440 : 540, now);
    chirp.frequency.exponentialRampToValueAtTime(opening ? 660 : 340, now + 0.14);
    chirpGain.gain.setValueAtTime(0.0001, now);
    chirpGain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    chirpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    chirp.connect(chirpGain).connect(this.sfxGain);
    chirp.start(now);
    chirp.stop(now + 0.17);

    // Smooth pneumatic slide envelope
    const slideOsc = ctx.createOscillator();
    const slideFilter = ctx.createBiquadFilter();
    const slideGain = ctx.createGain();
    slideOsc.type = 'triangle';
    slideOsc.frequency.setValueAtTime(opening ? 95 : 135, now + 0.05);
    slideOsc.frequency.exponentialRampToValueAtTime(opening ? 140 : 75, now + 0.42);
    slideFilter.type = 'lowpass';
    slideFilter.frequency.value = 320;
    slideGain.gain.setValueAtTime(0.0001, now + 0.05);
    slideGain.gain.linearRampToValueAtTime(0.14, now + 0.12);
    slideGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    slideOsc.connect(slideFilter).connect(slideGain).connect(this.sfxGain);
    slideOsc.start(now + 0.05);
    slideOsc.stop(now + 0.48);
  }

  public stopActiveVoice(): void {
    this.activeVoiceStopFn?.();
    this.activeVoiceStopFn = null;
    if (this.fallbackSpeechCtrl) {
      this.fallbackSpeechCtrl.stop();
    }
    stopAllSpeechPlayback();
  }

  /**
   * Plays Voice 1 ("Welcome to Fluentraverse.") with alien robotic DSP.
   * Uses decoded server TTS WAV routed through ring-modulation + metallic comb + chamber reverb,
   * or falls back to a genuine Web Audio Formant-Synthesized Alien Vocoder (never a plain human narrator).
   */
  public async playRoboticGreeting(wavBase64: string | null): Promise<void> {
    this.stopActiveVoice();
    if (this.destroyed) return;

    const ctx = this.ensureGraph();
    if (!ctx || !this.voiceGain) {
      await new Promise<void>((r) => window.setTimeout(r, 2200));
      return;
    }

    if (wavBase64) {
      try {
        const decoded = await ctx.decodeAudioData(base64ToArrayBuffer(wavBase64));
        if (this.destroyed) return;
        await this.playDecodedRoboticBuffer(ctx, decoded);
        return;
      } catch {
        // Fall through to Web Audio robotic formant synthesizer
      }
    }

    await this.playRoboticFormantFallback(ctx);
  }

  private playDecodedRoboticBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.destroyed || !this.voiceGain) {
        resolve();
        return;
      }

      const now = ctx.currentTime;
      const mainSrc = ctx.createBufferSource();
      mainSrc.buffer = buffer;
      mainSrc.playbackRate.value = 0.94;

      const subSrc = ctx.createBufferSource();
      subSrc.buffer = buffer;
      subSrc.playbackRate.value = 0.79;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;

      const sumBus = ctx.createGain();
      sumBus.gain.value = 1.0;
      mainSrc.connect(sumBus);
      subSrc.connect(subGain).connect(sumBus);

      // Robotic metallic formant focus EQ
      const formantFilter = ctx.createBiquadFilter();
      formantFilter.type = 'bandpass';
      formantFilter.frequency.value = 1180;
      formantFilter.Q.value = 0.9;

      // Ring modulator for unmistakable synthetic alien vocal texture
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.value = 54;
      const ringWet = ctx.createGain();
      ringWet.gain.value = 0;
      carrier.connect(ringWet.gain);

      const dryVoice = ctx.createGain();
      dryVoice.gain.value = 0.56;

      const ringOut = ctx.createGain();
      ringOut.gain.value = 0.58;

      sumBus.connect(formantFilter);
      formantFilter.connect(dryVoice);
      formantFilter.connect(ringWet);
      ringWet.connect(ringOut);

      // Short metallic comb delay (11 ms)
      const combDelay = ctx.createDelay(0.05);
      combDelay.delayTime.value = 0.011;
      const combFb = ctx.createGain();
      combFb.gain.value = 0.34;
      combDelay.connect(combFb).connect(combDelay);

      const postBus = ctx.createGain();
      postBus.gain.value = 1.1;

      dryVoice.connect(postBus);
      ringOut.connect(postBus);
      ringOut.connect(combDelay).connect(postBus);

      postBus.connect(this.voiceGain);
      if (this.reverbNode) {
        const wet = ctx.createGain();
        wet.gain.value = 0.26;
        postBus.connect(wet).connect(this.reverbNode).connect(this.voiceGain);
      }

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        try {
          mainSrc.stop();
          subSrc.stop();
          carrier.stop();
        } catch {}
        if (this.activeVoiceStopFn === stopAndResolve) {
          this.activeVoiceStopFn = null;
        }
        resolve();
      };

      const stopAndResolve = () => cleanup();
      this.activeVoiceStopFn = stopAndResolve;

      mainSrc.onended = cleanup;
      carrier.start(now);
      mainSrc.start(now);
      subSrc.start(now);
    });
  }

  private playRoboticFormantFallback(ctx: AudioContext): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.destroyed || !this.voiceGain) {
        resolve();
        return;
      }

      const now = ctx.currentTime;
      // 7 syllables: "Wel-come to Flu-en-tra-verse."
      const syllables: Array<{
        start: number;
        dur: number;
        pitch: number;
        f1: number;
        f2: number;
      }> = [
        { start: 0.04, dur: 0.26, pitch: 108, f1: 520, f2: 1450 },
        { start: 0.31, dur: 0.26, pitch: 98, f1: 600, f2: 1120 },
        { start: 0.62, dur: 0.18, pitch: 104, f1: 380, f2: 1050 },
        { start: 0.88, dur: 0.26, pitch: 116, f1: 360, f2: 980 },
        { start: 1.15, dur: 0.22, pitch: 110, f1: 540, f2: 1720 },
        { start: 1.38, dur: 0.22, pitch: 102, f1: 640, f2: 1320 },
        { start: 1.61, dur: 0.48, pitch: 88, f1: 480, f2: 1380 },
      ];

      const totalDur = 2.25;

      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'square';

      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.35;

      const glottalBus = ctx.createGain();
      glottalBus.gain.value = 0.0001;

      oscA.connect(glottalBus);
      oscB.connect(oscBGain).connect(glottalBus);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.value = 5.5;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.value = 7.0;

      const fMix = ctx.createGain();
      fMix.gain.value = 0.9;
      glottalBus.connect(f1).connect(fMix);
      glottalBus.connect(f2).connect(fMix);

      // Alien ring modulation + metallic comb delay
      const ringCarrier = ctx.createOscillator();
      ringCarrier.type = 'sine';
      ringCarrier.frequency.value = 58;
      const ringGain = ctx.createGain();
      ringGain.gain.value = 0;
      ringCarrier.connect(ringGain.gain);
      fMix.connect(ringGain);

      const combDelay = ctx.createDelay(0.05);
      combDelay.delayTime.value = 0.012;
      const combFb = ctx.createGain();
      combFb.gain.value = 0.38;
      combDelay.connect(combFb).connect(combDelay);

      const finalOut = ctx.createGain();
      finalOut.gain.value = 0.55;
      fMix.connect(finalOut);
      ringGain.connect(finalOut);
      ringGain.connect(combDelay).connect(finalOut);

      finalOut.connect(this.voiceGain);
      if (this.reverbNode) {
        const wet = ctx.createGain();
        wet.gain.value = 0.32;
        finalOut.connect(wet).connect(this.reverbNode).connect(this.voiceGain);
      }

      for (const s of syllables) {
        const t0 = now + s.start;
        const t1 = t0 + s.dur;
        oscA.frequency.setValueAtTime(s.pitch, t0);
        oscB.frequency.setValueAtTime(s.pitch * 0.5, t0);
        f1.frequency.setValueAtTime(s.f1, t0);
        f2.frequency.setValueAtTime(s.f2, t0);

        glottalBus.gain.setValueAtTime(0.0001, t0);
        glottalBus.gain.linearRampToValueAtTime(0.55, t0 + 0.025);
        glottalBus.gain.setValueAtTime(0.48, Math.max(t0 + 0.03, t1 - 0.04));
        glottalBus.gain.exponentialRampToValueAtTime(0.0001, t1);
      }

      let finished = false;
      let timerId: number | null = null;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        if (timerId !== null) window.clearTimeout(timerId);
        try {
          oscA.stop();
          oscB.stop();
          ringCarrier.stop();
        } catch {}
        if (this.activeVoiceStopFn === cleanup) {
          this.activeVoiceStopFn = null;
        }
        resolve();
      };

      this.activeVoiceStopFn = cleanup;
      oscA.start(now);
      oscB.start(now);
      ringCarrier.start(now);
      oscA.stop(now + totalDur);
      oscB.stop(now + totalDur);
      ringCarrier.stop(now + totalDur);
      timerId = window.setTimeout(cleanup, Math.ceil(totalDur * 1000) + 60);
    });
  }

  /**
   * Plays Voice 2 (calm, intelligent, welcoming synthetic AI introduction).
   * Fires `onPhraseChange(index)` synchronized to the spoken phrases.
   */
  public async playAiGuideIntro(
    wavBase64: string | null,
    accent: AccentCode,
    onPhraseChange: (phraseIndex: number) => void
  ): Promise<void> {
    this.stopActiveVoice();
    if (this.destroyed) return;

    const ctx = this.ensureGraph();
    if (wavBase64 && ctx && this.voiceGain) {
      try {
        const decoded = await ctx.decodeAudioData(base64ToArrayBuffer(wavBase64));
        if (this.destroyed) return;
        await this.playDecodedAiGuideBuffer(ctx, decoded, onPhraseChange);
        return;
      } catch {
        // Fall through to controlled Web Speech / timed subtitle guide
      }
    }

    await this.playAiGuideFallback(accent, onPhraseChange);
  }

  private playDecodedAiGuideBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    onPhraseChange: (phraseIndex: number) => void
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.destroyed || !this.voiceGain) {
        resolve();
        return;
      }

      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 85;

      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 3200;
      presence.Q.value = 0.9;
      presence.gain.value = 2.8;

      // Subtle holographic micro-doubler (12ms @ -16dB)
      const microDelay = ctx.createDelay(0.05);
      microDelay.delayTime.value = 0.012;
      const microGain = ctx.createGain();
      microGain.gain.value = 0.14;

      src.connect(hp).connect(presence);
      presence.connect(this.voiceGain);
      presence.connect(microDelay).connect(microGain).connect(this.voiceGain);

      if (this.reverbNode) {
        const wet = ctx.createGain();
        wet.gain.value = 0.16;
        presence.connect(wet).connect(this.reverbNode).connect(this.voiceGain);
      }

      // Compute weighted phrase timestamps matched to actual audioBuffer duration
      const weights = INTRO_GUIDE_PHRASES.map((p) => p.length + 10);
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      const durationMs = Math.max(4000, buffer.duration * 1000);
      const timers: number[] = [];

      let accumWeight = 0;
      INTRO_GUIDE_PHRASES.forEach((_phrase, idx) => {
        const triggerMs = Math.round((accumWeight / totalWeight) * durationMs);
        const id = window.setTimeout(() => {
          if (!this.destroyed) {
            onPhraseChange(idx);
          }
        }, triggerMs);
        timers.push(id);
        accumWeight += weights[idx];
      });

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        for (const id of timers) window.clearTimeout(id);
        try {
          src.stop();
        } catch {}
        if (this.activeVoiceStopFn === cleanup) {
          this.activeVoiceStopFn = null;
        }
        resolve();
      };

      this.activeVoiceStopFn = cleanup;
      src.onended = cleanup;
      src.start(now);
    });
  }

  private playAiGuideFallback(
    accent: AccentCode,
    onPhraseChange: (phraseIndex: number) => void
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.destroyed) {
        resolve();
        return;
      }

      const hasSpeech =
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        !this.muted;

      if (!hasSpeech) {
        // Timed graceful progression when muted or speechSynthesis unavailable
        const timers: number[] = [];
        const durations = [1650, 3150, 2650, 5200, 2100];
        let elapsed = 0;
        durations.forEach((d, idx) => {
          timers.push(
            window.setTimeout(() => {
              if (!this.destroyed) onPhraseChange(idx);
            }, elapsed)
          );
          elapsed += d;
        });

        let finished = false;
        const doneTimer = window.setTimeout(() => {
          cleanup();
        }, elapsed);
        timers.push(doneTimer);

        const cleanup = () => {
          if (finished) return;
          finished = true;
          for (const t of timers) window.clearTimeout(t);
          if (this.activeVoiceStopFn === cleanup) {
            this.activeVoiceStopFn = null;
          }
          resolve();
        };
        this.activeVoiceStopFn = cleanup;
        return;
      }

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        this.fallbackSpeechCtrl?.stop();
        if (this.activeVoiceStopFn === cleanup) {
          this.activeVoiceStopFn = null;
        }
        resolve();
      };

      if (!this.fallbackSpeechCtrl) {
        this.fallbackSpeechCtrl = new SpeechPlaybackController();
      }
      this.fallbackSpeechCtrl.updateHandlers({
        onLineChange: (idx) => {
          if (!this.destroyed && idx >= 0 && idx < INTRO_GUIDE_PHRASES.length) {
            onPhraseChange(idx);
          }
        },
        onEnded: cleanup,
        onError: () => {
          // Gracefully finish without stalling intro
          cleanup();
        },
      });

      this.activeVoiceStopFn = cleanup;
      const started = this.fallbackSpeechCtrl.playItems(
        INTRO_GUIDE_PHRASES.map((text, lineIndex) => ({ text, lineIndex })),
        { accent, rate: 0.94 }
      );
      if (!started) {
        cleanup();
      }
    });
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopActiveVoice();
    this.stopAmbience();
    if (this.fallbackSpeechCtrl) {
      this.fallbackSpeechCtrl.destroy();
      this.fallbackSpeechCtrl = null;
    }
    try {
      this.masterGain?.disconnect();
      this.ambienceGain?.disconnect();
      this.sfxGain?.disconnect();
      this.voiceGain?.disconnect();
      this.reverbNode?.disconnect();
    } catch {}
    this.masterGain = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.voiceGain = null;
    this.reverbNode = null;
    this.ctx = null;
  }
}

/**
 * Robust AudioController utility (src/lib/audioController.ts)
 * Manages AudioContext lifecycle, user-interaction resume() pattern,
 * and safe playback/pause controls for AI speech responses across all browsers.
 */

import { SILENT_WAV_DATA_URI } from './speechTts';

export type AudioControllerState = 'uninitialized' | 'suspended' | 'running' | 'closed' | 'interrupted';

export class AudioController {
  private static instance: AudioController | null = null;
  private ctx: AudioContext | null = null;
  private initializedByGesture = false;
  private gestureListenersAttached = false;
  private boundGestureHandler: (() => void) | null = null;
  private primedHtmlAudio: HTMLAudioElement | null = null;
  private activeSpeechElement: HTMLAudioElement | null = null;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.attachGestureListeners();
    }
  }

  public static getInstance(): AudioController {
    if (!AudioController.instance) {
      AudioController.instance = new AudioController();
    }
    return AudioController.instance;
  }

  private getAudioContextClass(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
      null
    );
  }

  public getContext(): AudioContext | null {
    if (this.ctx && (this.ctx.state as string) !== 'closed') {
      return this.ctx;
    }
    const AudioCtx = this.getAudioContextClass();
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
    } catch {
      try {
        this.ctx = new (AudioCtx as unknown as { new (): AudioContext })();
      } catch {
        this.ctx = null;
      }
    }
    return this.ctx;
  }

  public getState(): AudioControllerState {
    const context = this.getContext();
    if (!context) return 'uninitialized';
    return context.state as AudioControllerState;
  }

  public isPaused(): boolean {
    const state = this.getState();
    return state === 'suspended' || state === 'interrupted' || state === 'uninitialized';
  }

  public async ensureRunning(): Promise<boolean> {
    const context = this.getContext();
    if (!context) return false;

    if ((context.state as string) === 'running') {
      return true;
    }

    try {
      await context.resume();
      if ((context.state as string) === 'running') {
        this.primeSilentBuffer(context);
        return true;
      }
    } catch {
      // Resume blocked without user interaction
    }
    return (context.state as string) === 'running';
  }

  private primeSilentBuffer(ctx: AudioContext): void {
    if ((ctx.state as string) !== 'running') return;
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore autoplay restriction errors
    }
  }

  private primeHtmlAudioElement(): void {
    if (typeof document === 'undefined') return;
    try {
      if (!this.primedHtmlAudio) {
        const audio = document.createElement('audio');
        audio.src = SILENT_WAV_DATA_URI;
        audio.setAttribute('preload', 'auto');
        audio.setAttribute('playsinline', 'true');
        audio.setAttribute('webkit-playsinline', 'true');
        audio.muted = true;
        this.primedHtmlAudio = audio;
      }
      void this.primedHtmlAudio.play().catch(() => {});
    } catch {
      // Ignore
    }
  }

  public unlock(): void {
    this.initializedByGesture = true;
    this.primeHtmlAudioElement();
    const context = this.getContext();
    if (context) {
      if ((context.state as string) === 'suspended' || (context.state as string) === 'interrupted') {
        void context.resume().then(() => {
          if ((context.state as string) === 'running') {
            this.primeSilentBuffer(context);
          }
        }).catch(() => {});
      } else if ((context.state as string) === 'running') {
        this.primeSilentBuffer(context);
      }
    }
  }

  public async playSpeech(audioElement: HTMLAudioElement): Promise<void> {
    this.unlock();
    await this.ensureRunning();
    if (this.activeSpeechElement && this.activeSpeechElement !== audioElement) {
      try {
        this.activeSpeechElement.pause();
        this.activeSpeechElement.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.activeSpeechElement = audioElement;
    try {
      audioElement.setAttribute('playsinline', 'true');
      audioElement.setAttribute('webkit-playsinline', 'true');
      await audioElement.play();
    } catch (err) {
      throw err;
    }
  }

  public pauseSpeech(audioElement?: HTMLAudioElement): void {
    const target = audioElement || this.activeSpeechElement;
    if (target) {
      try {
        target.pause();
      } catch {
        // Ignore
      }
    }
    if (!audioElement || this.activeSpeechElement === audioElement) {
      this.activeSpeechElement = null;
    }
  }

  private attachGestureListeners(): void {
    if (this.gestureListenersAttached || typeof window === 'undefined') return;
    this.gestureListenersAttached = true;

    this.boundGestureHandler = () => {
      this.unlock();
      this.detachGestureListeners();
    };

    const events = ['click', 'touchstart', 'touchend', 'keydown'];
    for (const ev of events) {
      window.addEventListener(ev, this.boundGestureHandler, { passive: true, once: true });
    }
  }

  private detachGestureListeners(): void {
    if (!this.gestureListenersAttached || typeof window === 'undefined' || !this.boundGestureHandler) return;
    const events = ['click', 'touchstart', 'touchend', 'keydown'];
    for (const ev of events) {
      window.removeEventListener(ev, this.boundGestureHandler);
    }
    this.gestureListenersAttached = false;
  }

  public destroy(): void {
    this.detachGestureListeners();
    if (this.activeSpeechElement) {
      this.pauseSpeech(this.activeSpeechElement);
    }
    if (this.ctx && (this.ctx.state as string) !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.primedHtmlAudio = null;
    this.activeSpeechElement = null;
    AudioController.instance = null;
  }
}

export function getAudioController(): AudioController {
  return AudioController.getInstance();
}

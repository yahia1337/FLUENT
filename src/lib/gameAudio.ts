// Procedural Web Audio API synthesizer for Lexicon Arena tactile feedback

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playTilePlace(): void {
    this.playTone(520, 0.07, 'triangle', 0.07);
  }

  public playTileRemove(): void {
    this.playTone(340, 0.06, 'sine', 0.05);
  }

  public playHint(): void {
    this.playTone(660, 0.12, 'sine', 0.06, 0);
    this.playTone(880, 0.14, 'sine', 0.05, 0.06);
  }

  public playError(): void {
    this.playTone(190, 0.14, 'sawtooth', 0.04, 0);
    this.playTone(155, 0.18, 'sawtooth', 0.04, 0.08);
  }

  public playSuccess(streak = 1): void {
    const base = 440 * Math.pow(1.06, Math.min(streak, 6));
    this.playTone(base, 0.14, 'triangle', 0.08, 0);
    this.playTone(base * 1.25, 0.16, 'triangle', 0.08, 0.07);
    this.playTone(base * 1.5, 0.22, 'sine', 0.09, 0.14);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.08, idx * 0.09);
    });
  }
}

export const gameAudio = new GameAudioEngine();

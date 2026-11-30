export function float32ToInt16PcmBuffer(input: Float32Array): ArrayBuffer {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buf;
}

export function downsampleFloat32ToInt16Pcm(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): ArrayBuffer {
  if (!Number.isFinite(inputSampleRate) || inputSampleRate <= targetSampleRate) {
    return float32ToInt16PcmBuffer(input);
  }
  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const buf = new ArrayBuffer(outputLength * 2);
  const view = new DataView(buf);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < outputLength) {
    const nextOffsetBuffer = Math.min(
      input.length,
      Math.round((offsetResult + 1) * ratio)
    );
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : input[Math.min(offsetBuffer, input.length - 1)] || 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offsetResult * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return buf;
}

export function pcmChunksToWavBase64(chunks: Uint8Array[], sampleRate = 24000): string | null {
  let totalBytes = 0;
  for (const c of chunks) totalBytes += c.byteLength;
  const alignedBytes = totalBytes - (totalBytes % 2);
  if (alignedBytes <= 0) return null;

  const wavBuffer = new ArrayBuffer(44 + alignedBytes);
  const view = new DataView(wavBuffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + alignedBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(36, 'data');
  view.setUint32(40, alignedBytes, true);

  const out = new Uint8Array(wavBuffer, 44);
  let offset = 0;
  for (const c of chunks) {
    const remaining = alignedBytes - offset;
    if (remaining <= 0) break;
    const slice = c.byteLength > remaining ? c.subarray(0, remaining) : c;
    out.set(slice, offset);
    offset += slice.byteLength;
  }

  const fullBytes = new Uint8Array(wavBuffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < fullBytes.length; i += chunkSize) {
    const sub = fullBytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

let sharedPlaybackProbeCtx: AudioContext | null = null;
let sharedWebAudioBufferPrimed = false;

export function createCompatibleAudioContext(
  AudioCtx: typeof AudioContext,
  preferredSampleRate?: number
): AudioContext {
  if (typeof preferredSampleRate === 'number' && preferredSampleRate > 0) {
    try {
      return new AudioCtx({ sampleRate: preferredSampleRate });
    } catch {
      // Some iOS / Bluetooth hardware outputs reject custom sample rates (e.g. 24kHz)
    }
  }
  return new AudioCtx();
}

export function isAudioContextPausedState(state: string): boolean {
  return state === 'suspended' || state === 'interrupted';
}

function primeSilentWebAudioNode(ctx: AudioContext): void {
  if (sharedWebAudioBufferPrimed || ctx.state === 'closed') return;
  try {
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    sharedWebAudioBufferPrimed = true;
  } catch {
    // Ignore hardware/autoplay errors before user activation
  }
}

export function unlockAudioPlaybackContext(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sharedPlaybackProbeCtx || sharedPlaybackProbeCtx.state === 'closed') {
      // Use native hardware sample rate (typically 44.1kHz / 48kHz) so mic teardown
      // never conflicts with a forced 24kHz hardware output sample rate on mobile.
      sharedPlaybackProbeCtx = createCompatibleAudioContext(AudioCtx);
      sharedWebAudioBufferPrimed = false;
    }
    if (isAudioContextPausedState(sharedPlaybackProbeCtx.state)) {
      void sharedPlaybackProbeCtx
        .resume()
        .then(() => {
          if (sharedPlaybackProbeCtx?.state === 'running') {
            primeSilentWebAudioNode(sharedPlaybackProbeCtx);
          }
        })
        .catch(() => {});
    } else if (sharedPlaybackProbeCtx.state === 'running') {
      primeSilentWebAudioNode(sharedPlaybackProbeCtx);
    }
  } catch {
    // Ignore restricted autoplay contexts
  }
}

export function acquireSharedPlaybackAudioContext(): {
  ctx: AudioContext;
  ownsContext: boolean;
} | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (sharedPlaybackProbeCtx && sharedPlaybackProbeCtx.state !== 'closed') {
    if (isAudioContextPausedState(sharedPlaybackProbeCtx.state)) {
      void sharedPlaybackProbeCtx.resume().catch(() => {});
    }
    return { ctx: sharedPlaybackProbeCtx, ownsContext: false };
  }

  try {
    const created = createCompatibleAudioContext(AudioCtx);
    sharedPlaybackProbeCtx = created;
    sharedWebAudioBufferPrimed = false;
    if (isAudioContextPausedState(created.state)) {
      void created.resume().catch(() => {});
    }
    return { ctx: created, ownsContext: false };
  } catch {
    return null;
  }
}

export function coalesceFloat32Chunks(chunks: Float32Array[]): Float32Array {
  if (chunks.length === 1) return chunks[0];
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.length;
  }
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

const DEFAULT_PREBUFFER_SAMPLES = 1920; // ~80ms at 24kHz balances snappy start and smooth framing on mobile networks

export class PcmStreamPlayer {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private nextStartTime = 0;
  private pendingByte: number | null = null;
  private pendingBuffers: Float32Array[] = [];
  private pendingSampleCount = 0;
  private hasStartedPlayback = false;
  private initialScheduledCtxTime: number | null = null;
  private initialScheduledWallMs: number | null = null;
  private resumeInFlight: Promise<void> | null = null;
  private blockedCheckTimer: ReturnType<typeof setTimeout> | null = null;
  private stallCheckTimer: ReturnType<typeof setTimeout> | null = null;
  private blockedNotified = false;
  private activeSources = new Set<AudioBufferSourceNode>();
  private rawChunks: Uint8Array[] = [];
  private streamDone = false;
  private stopped = false;
  private onEndedCb: (() => void) | null = null;
  private onBlockedCb: (() => void) | null = null;
  private readonly sampleRate: number;

  constructor(sampleRate = 24000) {
    this.sampleRate = sampleRate;
    // Reuse pre-unlocked AudioContext and resume immediately when instantiated
    this.ensureContext();
  }

  private clearBlockedCheckTimer(): void {
    if (this.blockedCheckTimer !== null) {
      clearTimeout(this.blockedCheckTimer);
      this.blockedCheckTimer = null;
    }
  }

  private clearStallCheckTimer(): void {
    if (this.stallCheckTimer !== null) {
      clearTimeout(this.stallCheckTimer);
      this.stallCheckTimer = null;
    }
  }

  private notifyBlocked(): void {
    if (this.stopped || this.blockedNotified) return;
    this.blockedNotified = true;
    this.clearBlockedCheckTimer();
    this.clearStallCheckTimer();
    this.onBlockedCb?.();
  }

  private scheduleFrozenClockCheck(delayMs = 550): void {
    if (this.stopped || this.blockedNotified || this.stallCheckTimer !== null) return;
    this.stallCheckTimer = setTimeout(() => {
      this.stallCheckTimer = null;
      if (this.stopped || this.blockedNotified || !this.ctx) return;
      if (
        this.hasStartedPlayback &&
        this.activeSources.size > 0 &&
        this.initialScheduledCtxTime !== null &&
        typeof this.ctx.currentTime === 'number' &&
        this.ctx.currentTime <= this.initialScheduledCtxTime + 0.001
      ) {
        // Hardware audio clock remained completely frozen after scheduling -> fall back cleanly to HTMLAudioElement WAV
        this.notifyBlocked();
      }
    }, delayMs);
  }

  private ensureContext(): AudioContext | null {
    if (this.stopped) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const acquired = acquireSharedPlaybackAudioContext();
      if (!acquired) return null;
      this.ctx = acquired.ctx;
      this.ownsContext = acquired.ownsContext;
    }
    if (this.ctx && isAudioContextPausedState(this.ctx.state) && !this.resumeInFlight) {
      const activeCtx = this.ctx;
      this.resumeInFlight = activeCtx
        .resume()
        .catch(() => {})
        .finally(() => {
          this.resumeInFlight = null;
          if (!this.stopped && this.ctx === activeCtx && activeCtx.state === 'running') {
            this.clearBlockedCheckTimer();
            this.flushPendingBuffers(this.streamDone);
          }
        });
    }
    return this.ctx;
  }

  private scheduleFloat32(ctx: AudioContext, float32: Float32Array): void {
    if (this.stopped || float32.length === 0) return;
    this.clearBlockedCheckTimer();

    // Subtle 2.5ms fade-in on very first frame prevents hardware wake-up click on mobile speakers
    if (!this.hasStartedPlayback) {
      const rampSamples = Math.min(64, float32.length);
      for (let i = 0; i < rampSamples; i++) {
        float32[i] *= i / rampSamples;
      }
      this.initialScheduledCtxTime = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      this.initialScheduledWallMs = Date.now();
      this.scheduleFrozenClockCheck(550);
    }

    const buffer = ctx.createBuffer(1, float32.length, this.sampleRate);
    buffer.getChannelData(0).set(float32);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const leadTime = this.hasStartedPlayback ? 0.005 : 0.02;
    const startAt = Math.max(ctx.currentTime + leadTime, this.nextStartTime);
    this.nextStartTime = startAt + buffer.duration;
    this.hasStartedPlayback = true;
    this.activeSources.add(src);

    src.onended = () => {
      this.activeSources.delete(src);
      if (this.activeSources.size === 0) {
        this.clearStallCheckTimer();
      }
      if (
        this.streamDone &&
        this.activeSources.size === 0 &&
        this.pendingBuffers.length === 0 &&
        !this.stopped &&
        !this.blockedNotified
      ) {
        this.onEndedCb?.();
      }
    };

    src.start(startAt);
  }

  private flushPendingBuffers(force = false): void {
    if (this.stopped || !this.ctx || this.ctx.state !== 'running') return;
    if (this.pendingBuffers.length === 0) return;
    if (
      !force &&
      !this.hasStartedPlayback &&
      !this.streamDone &&
      this.pendingSampleCount < DEFAULT_PREBUFFER_SAMPLES
    ) {
      return;
    }
    const batch = this.pendingBuffers;
    this.pendingBuffers = [];
    this.pendingSampleCount = 0;
    const merged = coalesceFloat32Chunks(batch);
    this.scheduleFloat32(this.ctx, merged);
  }

  onEnded(cb: () => void): void {
    this.onEndedCb = cb;
    if (
      this.streamDone &&
      this.activeSources.size === 0 &&
      this.pendingBuffers.length === 0 &&
      this.hasStartedPlayback &&
      !this.stopped &&
      !this.blockedNotified
    ) {
      cb();
    }
  }

  onPlaybackBlocked(cb: () => void): void {
    this.onBlockedCb = cb;
    if (this.blockedNotified && !this.stopped) {
      cb();
    }
  }

  didStartPlayback(): boolean {
    if (!this.hasStartedPlayback) return false;
    if (
      this.ctx &&
      this.initialScheduledCtxTime !== null &&
      this.initialScheduledWallMs !== null &&
      Date.now() - this.initialScheduledWallMs > 450 &&
      typeof this.ctx.currentTime === 'number' &&
      this.ctx.currentTime <= this.initialScheduledCtxTime + 0.001
    ) {
      return false;
    }
    return true;
  }

  enqueueBase64(b64: string): void {
    if (this.stopped || !b64) return;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    this.enqueueBytes(bytes);
  }

  enqueueBytes(bytes: Uint8Array): void {
    if (this.stopped || bytes.byteLength === 0) return;
    this.rawChunks.push(bytes);

    let combined: Uint8Array;
    if (this.pendingByte !== null) {
      combined = new Uint8Array(bytes.byteLength + 1);
      combined[0] = this.pendingByte;
      combined.set(bytes, 1);
      this.pendingByte = null;
    } else {
      combined = bytes;
    }

    const usableLen = combined.byteLength - (combined.byteLength % 2);
    if (combined.byteLength % 2 === 1) {
      this.pendingByte = combined[combined.byteLength - 1];
    }
    if (usableLen === 0) return;

    const ctx = this.ensureContext();
    if (!ctx) {
      // Buffer rawChunks cleanly until markStreamComplete() can hand the full WAV to HTMLAudioElement
      return;
    }

    const sampleCount = usableLen / 2;
    const float32 = new Float32Array(sampleCount);
    const view = new DataView(combined.buffer, combined.byteOffset, usableLen);
    for (let i = 0; i < sampleCount; i++) {
      float32[i] = view.getInt16(i * 2, true) / 32768;
    }

    this.pendingBuffers.push(float32);
    this.pendingSampleCount += sampleCount;

    if (isAudioContextPausedState(ctx.state)) {
      // Keep buffering the full stream; attempt resume() silently without killing playback mid-stream
      return;
    }

    if (this.hasStartedPlayback || this.pendingSampleCount >= DEFAULT_PREBUFFER_SAMPLES) {
      this.flushPendingBuffers(true);
    }
  }

  markStreamComplete(): void {
    this.streamDone = true;
    const ctx = this.ctx;
    if (!ctx) {
      if (this.rawChunks.length > 0 && !this.stopped) {
        this.notifyBlocked();
      } else if (!this.stopped) {
        this.onEndedCb?.();
      }
      return;
    }

    if (isAudioContextPausedState(ctx.state) && this.pendingBuffers.length > 0) {
      this.clearBlockedCheckTimer();
      this.blockedCheckTimer = setTimeout(() => {
        this.blockedCheckTimer = null;
        if (this.stopped || this.hasStartedPlayback || this.blockedNotified) return;
        if (this.ctx && this.ctx.state === 'running') {
          this.flushPendingBuffers(true);
          return;
        }
        if (this.rawChunks.length > 0) {
          this.notifyBlocked();
        }
      }, 450);

      void ctx
        .resume()
        .then(() => {
          if (this.stopped || this.blockedNotified) return;
          if (ctx.state === 'running') {
            this.clearBlockedCheckTimer();
            this.flushPendingBuffers(true);
          }
        })
        .catch(() => {
          if (!this.stopped && !this.hasStartedPlayback && this.rawChunks.length > 0) {
            this.notifyBlocked();
          }
        });
      return;
    }

    this.flushPendingBuffers(true);
    if (
      this.hasStartedPlayback &&
      this.activeSources.size > 0 &&
      this.initialScheduledCtxTime !== null &&
      typeof ctx.currentTime === 'number' &&
      ctx.currentTime <= this.initialScheduledCtxTime + 0.001
    ) {
      this.scheduleFrozenClockCheck(300);
    }

    if (this.activeSources.size === 0 && this.pendingBuffers.length === 0 && !this.stopped) {
      if (!this.hasStartedPlayback && this.rawChunks.length > 0) {
        this.notifyBlocked();
        return;
      }
      this.onEndedCb?.();
    }
  }

  hasAudio(): boolean {
    return this.rawChunks.length > 0;
  }

  buildWavBase64(): string | null {
    return pcmChunksToWavBase64(this.rawChunks, this.sampleRate);
  }

  pause(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resume(): void {
    if (this.ctx && isAudioContextPausedState(this.ctx.state)) {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') {
            this.clearBlockedCheckTimer();
            this.flushPendingBuffers(true);
          }
        })
        .catch(() => {});
    }
  }

  stop(): void {
    this.stopped = true;
    this.clearBlockedCheckTimer();
    this.clearStallCheckTimer();
    this.blockedNotified = false;
    this.pendingBuffers = [];
    this.pendingSampleCount = 0;
    this.nextStartTime = 0;
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {}
    }
    this.activeSources.clear();
    if (this.ctx) {
      if (this.ownsContext) {
        void this.ctx.close().catch(() => {});
      } else if (isAudioContextPausedState(this.ctx.state)) {
        // Ensure a paused stream does not leave the shared playback AudioContext suspended for future turns
        void this.ctx.resume().catch(() => {});
      }
      this.ctx = null;
    }
  }
}

export const CANDIDATE_AUDIO_MIMES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/aac',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/wav',
] as const;

export const MIN_VALID_AUDIO_BYTES = 350;
export const MAX_VALID_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB (aligns with 11M base64 char server cap)

export type MicrophoneErrorKind =
  | 'unsupported'
  | 'insecure-context'
  | 'unavailable'
  | 'permission-denied'
  | 'security-blocked'
  | 'busy'
  | 'overconstrained'
  | 'interrupted'
  | 'session-conflict'
  | 'unknown';

export class MicrophoneCaptureError extends Error {
  kind: MicrophoneErrorKind;
  constructor(kind: MicrophoneErrorKind, message: string) {
    super(message);
    this.name = 'MicrophoneCaptureError';
    this.kind = kind;
  }
}

export interface MediaDevicesLike {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  enumerateDevices?: () => Promise<Array<{ kind: string; deviceId?: string; label?: string }>>;
}

export interface PermissionsLike {
  query?: (descriptor: { name: string }) => Promise<{ state: string }>;
}

export interface NavigatorMicEnv {
  isSecureContext?: boolean;
  mediaDevices?: MediaDevicesLike;
  permissions?: PermissionsLike;
  hasMediaRecorder?: boolean;
}

// Module-level session lock prevents concurrent recording sessions across views/modes
let activeRecordingSession: { token: string; owner: string } | null = null;
let sessionSeq = 0;

export function isMobileBrowser(
  nav: { userAgent?: string; maxTouchPoints?: number } | undefined =
    typeof navigator !== 'undefined' ? navigator : undefined
): boolean {
  if (!nav) return false;
  const ua = nav.userAgent || '';
  if (/android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini|silk/i.test(ua)) {
    return true;
  }
  // iPadOS Safari desktop-mode exposes Macintosh UA alongside multi-touch points
  if (/macintosh/i.test(ua) && (nav.maxTouchPoints ?? 0) > 1) {
    return true;
  }
  return false;
}

export function tryBeginRecordingSession(owner: string): string | null {
  if (activeRecordingSession) {
    return null;
  }
  sessionSeq += 1;
  const token = `mic_${sessionSeq}_${Date.now()}`;
  activeRecordingSession = { token, owner };
  return token;
}

export function endRecordingSession(token: string | null | undefined): void {
  if (!token || !activeRecordingSession) return;
  if (activeRecordingSession.token === token) {
    activeRecordingSession = null;
  }
}

export function isAnyRecordingSessionActive(): boolean {
  return activeRecordingSession !== null;
}

export function getActiveRecordingOwner(): string | null {
  return activeRecordingSession?.owner ?? null;
}

export function resetRecordingSessionLockForTests(): void {
  activeRecordingSession = null;
  sessionSeq = 0;
}

export function selectSupportedAudioMimeType(
  mediaRecorderApi: { isTypeSupported?: (mime: string) => boolean } | undefined =
    typeof MediaRecorder !== 'undefined' ? MediaRecorder : undefined
): string {
  if (!mediaRecorderApi) {
    return '';
  }
  if (typeof mediaRecorderApi.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  for (const candidate of CANDIDATE_AUDIO_MIMES) {
    try {
      if (mediaRecorderApi.isTypeSupported(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore browser quirks throwing on specific codec strings
    }
  }
  return '';
}

export function getRecommendedRecorderTimesliceMs(
  mimeType: string,
  mobile = isMobileBrowser()
): number | undefined {
  const baseMime = mimeType.trim().toLowerCase().split(';')[0];
  if (baseMime === 'audio/mp4' || baseMime === 'audio/m4a' || baseMime === 'audio/aac') {
    // iOS Safari and MP4/AAC encoders produce corrupted/truncated tails when fragmented into small timeslices
    return undefined;
  }
  return mobile ? 1000 : 1000;
}

export function normalizeMimeForAudioPlayback(mimeType: string | undefined): string {
  const raw = (mimeType || '').trim();
  if (!raw) return 'audio/webm';
  const base = raw.toLowerCase().split(';')[0].trim();
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  return base || raw;
}

export function createSupportedMediaRecorder(
  stream: MediaStream,
  audioBitsPerSecond = 48000
): { recorder: MediaRecorder; mimeType: string } {
  const preferred = selectSupportedAudioMimeType();
  if (preferred) {
    try {
      return {
        recorder: new MediaRecorder(stream, {
          mimeType: preferred,
          audioBitsPerSecond,
        }),
        mimeType: preferred,
      };
    } catch {
      try {
        return {
          recorder: new MediaRecorder(stream, { mimeType: preferred }),
          mimeType: preferred,
        };
      } catch {
        // Fall through to browser default MediaRecorder constructor
      }
    }
  }
  const fallback = new MediaRecorder(stream);
  return {
    recorder: fallback,
    mimeType: fallback.mimeType || 'audio/webm',
  };
}

export function classifyMicrophoneError(err: unknown): {
  kind: MicrophoneErrorKind;
  message: string;
} {
  if (err instanceof MicrophoneCaptureError) {
    return { kind: err.kind, message: err.message };
  }

  const name = (err as { name?: string })?.name || '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    msg.includes('permission denied') ||
    msg.includes('permission') ||
    msg.includes('not allowed') ||
    msg.includes('denied') ||
    msg.includes('dismissed')
  ) {
    return {
      kind: 'permission-denied',
      message:
        'Microphone permission was denied. Click the lock or microphone icon in your browser address bar to allow microphone access, then try again.',
    };
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    msg.includes('requested device not found') ||
    msg.includes('no microphone') ||
    msg.includes('not found')
  ) {
    return {
      kind: 'unavailable',
      message:
        'No microphone was detected on this device. Please connect a microphone or use text input instead.',
    };
  }

  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    msg.includes('in use') ||
    msg.includes('busy') ||
    msg.includes('could not start')
  ) {
    return {
      kind: 'busy',
      message:
        'Your microphone is currently in use by another app or tab, or could not be started. Close other audio apps and retry.',
    };
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return {
      kind: 'overconstrained',
      message: 'The requested audio settings are not supported by your microphone.',
    };
  }

  if (name === 'SecurityError' || msg.includes('policy') || msg.includes('secure context')) {
    return {
      kind: 'security-blocked',
      message:
        'Microphone access is blocked by browser security policy or requires HTTPS. Open Fluentra in a secure top-level tab and grant permission.',
    };
  }

  return {
    kind: 'unknown',
    message:
      'Microphone access could not be started. Check your browser permissions and microphone connection, then try again.',
  };
}

function getDefaultMicEnv(): NavigatorMicEnv {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  return {
    isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : true,
    mediaDevices: nav?.mediaDevices,
    permissions: nav?.permissions as PermissionsLike | undefined,
    hasMediaRecorder: typeof MediaRecorder !== 'undefined',
  };
}

export async function checkMicrophoneEnvironment(
  env: NavigatorMicEnv = getDefaultMicEnv()
): Promise<void> {
  if (env.isSecureContext === false) {
    throw new MicrophoneCaptureError(
      'insecure-context',
      'Microphone recording requires a secure HTTPS connection.'
    );
  }

  if (!env.mediaDevices?.getUserMedia || env.hasMediaRecorder === false) {
    throw new MicrophoneCaptureError(
      'unsupported',
      'Audio recording is not supported in this browser. Please use an up-to-date Chrome, Edge, Firefox, or Safari browser.'
    );
  }

  // Pre-check Permissions API if supported; never fail when browser rejects 'microphone' descriptor
  if (typeof env.permissions?.query === 'function') {
    try {
      const status = await env.permissions.query({ name: 'microphone' });
      if (status?.state === 'denied') {
        throw new MicrophoneCaptureError(
          'permission-denied',
          'Microphone permission is currently blocked in your browser settings. Allow microphone access in the address bar and click Retry.'
        );
      }
    } catch (permErr) {
      if (permErr instanceof MicrophoneCaptureError) {
        throw permErr;
      }
    }
  }

  // Detect completely absent audioinput hardware when enumerateDevices returns device entries
  if (typeof env.mediaDevices.enumerateDevices === 'function') {
    try {
      const devices = await env.mediaDevices.enumerateDevices();
      if (Array.isArray(devices) && devices.length > 0) {
        const hasAudioInput = devices.some((d) => d.kind === 'audioinput');
        if (!hasAudioInput) {
          throw new MicrophoneCaptureError(
            'unavailable',
            'No microphone was detected on this device. Please connect a microphone and try again.'
          );
        }
      }
    } catch (enumErr) {
      if (enumErr instanceof MicrophoneCaptureError) {
        throw enumErr;
      }
    }
  }
}

export function releaseMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    for (const track of stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Ignore already-stopped track errors
      }
    }
  } catch {
    // Ignore track iteration errors
  }
}

export function attachStreamInterruptionListener(
  stream: MediaStream,
  onInterrupted: () => void
): () => void {
  const audioTracks = stream.getAudioTracks();
  let fired = false;
  const handleEnded = () => {
    if (fired) return;
    fired = true;
    onInterrupted();
  };
  for (const track of audioTracks) {
    track.addEventListener('ended', handleEnded);
  }
  return () => {
    for (const track of audioTracks) {
      try {
        track.removeEventListener('ended', handleEnded);
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

export async function acquireValidatedMicrophoneStream(
  env: NavigatorMicEnv = getDefaultMicEnv()
): Promise<MediaStream> {
  await checkMicrophoneEnvironment(env);

  const getUserMedia = env.mediaDevices?.getUserMedia;
  if (!getUserMedia) {
    throw new MicrophoneCaptureError(
      'unsupported',
      'Microphone capture is unavailable in this browser.'
    );
  }

  let stream: MediaStream;
  try {
    stream = await getUserMedia.call(env.mediaDevices, {
      audio: {
        channelCount: { ideal: 1 },
        sampleRate: { ideal: 48000 },
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = (err as { name?: string })?.name || '';
    // Only fall back to bare { audio: true } for constraint incompatibility errors
    if (
      name === 'OverconstrainedError' ||
      name === 'ConstraintNotSatisfiedError' ||
      name === 'TypeError'
    ) {
      stream = await getUserMedia.call(env.mediaDevices, { audio: true });
    } else {
      const classified = classifyMicrophoneError(err);
      throw new MicrophoneCaptureError(classified.kind, classified.message);
    }
  }

  const audioTracks = typeof stream.getAudioTracks === 'function' ? stream.getAudioTracks() : [];
  const hasLiveTrack = audioTracks.some((track) => track.readyState === 'live');
  if (audioTracks.length === 0 || !hasLiveTrack) {
    releaseMediaStream(stream);
    throw new MicrophoneCaptureError(
      'unavailable',
      'No active microphone input track was available. Check your microphone connection and try again.'
    );
  }

  return stream;
}

export type AudioValidationResult =
  | { ok: true; byteLength: number }
  | {
      ok: false;
      reason: 'empty' | 'too-short' | 'too-large' | 'corrupted';
      error: string;
    };

export function validateAudioBufferBytes(
  bytes: Uint8Array,
  totalByteLength: number,
  mimeType = '',
  minBytes = MIN_VALID_AUDIO_BYTES,
  maxBytes = MAX_VALID_AUDIO_BYTES
): AudioValidationResult {
  if (!Number.isFinite(totalByteLength) || totalByteLength <= 0) {
    return {
      ok: false,
      reason: 'empty',
      error: 'Recording was empty. Please speak clearly into your microphone and try again.',
    };
  }
  if (totalByteLength < minBytes) {
    return {
      ok: false,
      reason: 'too-short',
      error: 'Recording was too short to capture clear speech. Please hold recording while speaking.',
    };
  }
  if (totalByteLength > maxBytes) {
    return {
      ok: false,
      reason: 'too-large',
      error: 'Recording exceeds the 8 MB limit. Please keep voice clips shorter and try again.',
    };
  }

  if (bytes.length > 0 && bytes.every((b) => b === 0)) {
    return {
      ok: false,
      reason: 'corrupted',
      error: 'Recorded audio contained only blank data. Check your microphone input and try again.',
    };
  }

  const baseMime = mimeType.trim().toLowerCase().split(';')[0];
  if (bytes.length >= 12) {
    if (baseMime === 'audio/webm') {
      const isEbml =
        bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
      if (!isEbml) {
        return {
          ok: false,
          reason: 'corrupted',
          error: 'Recorded WebM audio appears corrupted or incomplete. Please try recording again.',
        };
      }
    } else if (baseMime === 'audio/ogg') {
      const isOgg =
        bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53;
      if (!isOgg) {
        return {
          ok: false,
          reason: 'corrupted',
          error: 'Recorded Ogg audio appears corrupted or incomplete. Please try recording again.',
        };
      }
    } else if (baseMime === 'audio/wav' || baseMime === 'audio/wave') {
      const isRiff =
        bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
      if (!isRiff) {
        return {
          ok: false,
          reason: 'corrupted',
          error: 'Recorded WAV audio appears corrupted or incomplete. Please try recording again.',
        };
      }
    } else if (baseMime === 'audio/mp4' || baseMime === 'audio/m4a') {
      // MP4 ISO-BMFF starts with size (4 bytes) + 'ftyp' at bytes 4..7 (or close to start)
      let hasFtyp = false;
      for (let i = 4; i <= Math.min(12, bytes.length - 4); i++) {
        if (
          bytes[i] === 0x66 &&
          bytes[i + 1] === 0x74 &&
          bytes[i + 2] === 0x79 &&
          bytes[i + 3] === 0x70
        ) {
          hasFtyp = true;
          break;
        }
      }
      if (!hasFtyp) {
        return {
          ok: false,
          reason: 'corrupted',
          error: 'Recorded MP4 audio appears corrupted or incomplete. Please try recording again.',
        };
      }
    }
  }

  return { ok: true, byteLength: totalByteLength };
}

export async function validateRecordedAudioBlob(
  blob: Blob | null | undefined,
  mimeType = '',
  options?: { minBytes?: number; maxBytes?: number }
): Promise<AudioValidationResult> {
  const minBytes = options?.minBytes ?? MIN_VALID_AUDIO_BYTES;
  const maxBytes = options?.maxBytes ?? MAX_VALID_AUDIO_BYTES;

  if (!blob || !(blob instanceof Blob) || blob.size <= 0) {
    return {
      ok: false,
      reason: 'empty',
      error: 'Recording was empty. Please speak clearly into your microphone and try again.',
    };
  }
  if (blob.size < minBytes) {
    return {
      ok: false,
      reason: 'too-short',
      error: 'Recording was too short to capture clear speech. Please hold recording while speaking.',
    };
  }
  if (blob.size > maxBytes) {
    return {
      ok: false,
      reason: 'too-large',
      error: 'Recording exceeds the 8 MB limit. Please keep voice clips shorter and try again.',
    };
  }

  try {
    const headerSlice = blob.slice(0, 64);
    const buf = await headerSlice.arrayBuffer();
    return validateAudioBufferBytes(
      new Uint8Array(buf),
      blob.size,
      mimeType || blob.type,
      minBytes,
      maxBytes
    );
  } catch {
    return {
      ok: false,
      reason: 'corrupted',
      error: 'Could not read recorded audio data. Please try recording again.',
    };
  }
}

export function validateBase64AudioPayload(
  audioBase64: string | null | undefined,
  minBytes = 200,
  maxBytes = MAX_VALID_AUDIO_BYTES
): { ok: true; decodedByteLength: number } | { ok: false; error: string } {
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    return { ok: false, error: 'Recorded audio is empty.' };
  }
  const compact = audioBase64.replace(/\s+/g, '');
  if (compact.length < 32 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 === 1) {
    return {
      ok: false,
      error: 'Recorded audio payload is invalid or corrupted. Please try recording again.',
    };
  }
  const padding = compact.endsWith('==') ? 2 : compact.endsWith('=') ? 1 : 0;
  const decodedByteLength = Math.floor((compact.length * 3) / 4) - padding;
  if (decodedByteLength < minBytes) {
    return {
      ok: false,
      error: 'Recorded audio was too short or silent. Please try recording again.',
    };
  }
  if (decodedByteLength > maxBytes) {
    return {
      ok: false,
      error: 'Recorded audio is too large (max 8 MB). Please keep recordings shorter.',
    };
  }
  return { ok: true, decodedByteLength };
}

export async function encodeValidatedAudioBlobToBase64(
  blob: Blob | null | undefined,
  mimeType = '',
  options?: { minBytes?: number; maxBytes?: number }
): Promise<
  | { ok: true; audioBase64: string; mimeType: string; byteLength: number }
  | { ok: false; reason: string; error: string }
> {
  const effectiveMime = mimeType || blob?.type || 'audio/webm';
  const blobValidation = await validateRecordedAudioBlob(blob, effectiveMime, options);
  if (blobValidation.ok === false) {
    return { ok: false, reason: blobValidation.reason, error: blobValidation.error };
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not encode audio recording.'));
    reader.readAsDataURL(blob!);
  }).catch(() => '');

  const b64Validation = validateBase64AudioPayload(
    base64,
    options?.minBytes ?? 200,
    options?.maxBytes ?? MAX_VALID_AUDIO_BYTES
  );
  if (b64Validation.ok === false) {
    return { ok: false, reason: 'corrupted', error: b64Validation.error };
  }

  return {
    ok: true,
    audioBase64: base64,
    mimeType: effectiveMime,
    byteLength: blobValidation.byteLength,
  };
}

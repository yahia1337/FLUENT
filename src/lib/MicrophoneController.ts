/**
 * Robust MicrophoneController utility for managing MediaRecorder state,
 * permission acquisition with clear user feedback, and stream resource cleanup
 * on iOS Safari and Android Chrome.
 */

import {
  acquireValidatedMicrophoneStream,
  attachStreamInterruptionListener,
  classifyMicrophoneError,
  createSupportedMediaRecorder,
  endRecordingSession,
  getRecommendedRecorderTimesliceMs,
  releaseMediaStream,
  tryBeginRecordingSession,
} from './microphone';

export type MicrophoneControllerState = 'idle' | 'requesting' | 'recording' | 'stopped' | 'error';

export interface RecordedAudioResult {
  blob: Blob;
  mimeType: string;
}

export class MicrophoneController {
  private static instance: MicrophoneController | null = null;
  private state: MicrophoneControllerState = 'idle';
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private sessionToken: string | null = null;
  private recordedChunks: Blob[] = [];
  private activeMimeType = 'audio/webm';
  private lastError: string | null = null;
  private interruptionCleanup: (() => void) | null = null;
  private ownerId = 'MicrophoneController';

  private constructor() {}

  public static getInstance(): MicrophoneController {
    if (!MicrophoneController.instance) {
      MicrophoneController.instance = new MicrophoneController();
    }
    return MicrophoneController.instance;
  }

  public getState(): MicrophoneControllerState {
    return this.state;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public getActiveStream(): MediaStream | null {
    return this.mediaStream;
  }

  public async startRecording(
    onDataChunk?: (chunk: Blob) => void
  ): Promise<string> {
    if (this.state === 'recording') {
      throw new Error('Microphone is already recording.');
    }

    const token = tryBeginRecordingSession(this.ownerId);
    if (!token) {
      this.state = 'error';
      this.lastError = 'Another recording session is already active in Fluentra.';
      throw new Error(this.lastError);
    }
    this.sessionToken = token;
    this.state = 'requesting';
    this.lastError = null;
    this.recordedChunks = [];

    try {
      const stream = await acquireValidatedMicrophoneStream();
      this.mediaStream = stream;

      const { recorder, mimeType } = createSupportedMediaRecorder(stream);
      this.mediaRecorder = recorder;
      this.activeMimeType = mimeType;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
          if (typeof onDataChunk === 'function') {
            try {
              onDataChunk(event.data);
            } catch {
              // Ignore callback error
            }
          }
        }
      };

      const timeslice = getRecommendedRecorderTimesliceMs(mimeType);
      if (typeof timeslice === 'number' && timeslice > 0) {
        recorder.start(timeslice);
      } else {
        recorder.start();
      }

      this.state = 'recording';

      this.interruptionCleanup = attachStreamInterruptionListener(stream, () => {
        if (this.state === 'recording') {
          void this.stopRecording().catch(() => {});
        }
      });

      return mimeType;
    } catch (err) {
      this.state = 'error';
      const classified = classifyMicrophoneError(err);
      this.lastError = classified.message;
      this.cleanupResources();
      throw new Error(this.lastError);
    }
  }

  public async stopRecording(): Promise<RecordedAudioResult> {
    if (this.state !== 'recording' || !this.mediaRecorder) {
      const emptyBlob = new Blob([], { type: this.activeMimeType });
      this.cleanupResources();
      return { blob: emptyBlob, mimeType: this.activeMimeType };
    }

    return new Promise((resolve) => {
      const recorder = this.mediaRecorder;
      if (!recorder) {
        this.cleanupResources();
        resolve({
          blob: new Blob(this.recordedChunks, { type: this.activeMimeType }),
          mimeType: this.activeMimeType,
        });
        return;
      }

      const handleStop = () => {
        const finalBlob = new Blob(this.recordedChunks, { type: this.activeMimeType });
        this.cleanupResources();
        resolve({ blob: finalBlob, mimeType: this.activeMimeType });
      };

      recorder.onstop = handleStop;
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          handleStop();
        }
      } catch {
        handleStop();
      }
    });
  }

  public cancelRecording(): void {
    try {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    } catch {
      // Ignore
    }
    this.cleanupResources();
  }

  private cleanupResources(): void {
    if (this.interruptionCleanup) {
      try {
        this.interruptionCleanup();
      } catch {
        // Ignore
      }
      this.interruptionCleanup = null;
    }

    if (this.mediaStream) {
      releaseMediaStream(this.mediaStream);
      this.mediaStream = null;
    }

    this.mediaRecorder = null;
    if (this.sessionToken) {
      endRecordingSession(this.sessionToken);
      this.sessionToken = null;
    }

    this.state = 'idle';
  }
}

export function getMicrophoneController(): MicrophoneController {
  return MicrophoneController.getInstance();
}

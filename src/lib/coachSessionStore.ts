import { AccentCode, CefrLevel, SpeakingTurnFeedback, WebSource } from '../types';
import { PronunciationCheckResponse } from './aiClient';

export interface CoachChatTurn {
  id: string;
  role: 'assistant' | 'student';
  text: string;
  feedback?: SpeakingTurnFeedback;
  audioWavBase64?: string | null;
  studentAudioBase64?: string | null;
  studentAudioMimeType?: string | null;
  webSources?: WebSource[];
}

export interface PendingTurnPayload {
  userMessage?: string;
  audioBase64?: string;
  mimeType?: string;
}

export interface PendingRecordedTurnPayload extends PendingTurnPayload {
  durationSeconds: number;
  reason: 'interrupted' | 'max-duration';
}

export interface PendingDrillPayload {
  spokenText?: string;
  audioBase64?: string;
  mimeType?: string;
  reason?: 'interrupted' | 'max-duration' | 'failed';
}

export interface CoachSessionSnapshot {
  studentUid: string;
  sessionId: string;
  startedAtMs: number;
  currentTopic: string;
  practiceFocus: string;
  cefrLevel: CefrLevel;
  accent: AccentCode;
  voiceSpeedMode: 'instant' | 'studio';
  autoSpeak: boolean;
  studioMode: 'conversation' | 'pronunciation';
  turns: CoachChatTurn[];
  savedSessionKey: string | null;
  retainTranscript: boolean;
  lastTurnFailed: boolean;
  activeDrillId: string;
  drillResult: PronunciationCheckResponse | null;
  lastDrillAudio: { base64: string; mimeType: string } | null;
  pendingRetryDrill: PendingDrillPayload | null;
  pendingDrillAttempt: PendingDrillPayload | null;
  pendingRetryTurn: PendingTurnPayload | null;
  pendingRecordedTurn: PendingRecordedTurnPayload | null;
  savedBanner: string | null;
  errorMsg: string | null;
  updatedAtMs: number;
}

const sessionStore = new Map<string, CoachSessionSnapshot>();

export function getCoachSessionSnapshot(uid: string): CoachSessionSnapshot | null {
  if (!uid) return null;
  return sessionStore.get(uid) || null;
}

export function setCoachSessionSnapshot(
  uid: string,
  snapshot: CoachSessionSnapshot
): void {
  if (!uid) return;
  sessionStore.set(uid, {
    ...snapshot,
    updatedAtMs: Date.now(),
  });
}

export function clearCoachSessionSnapshot(uid: string): void {
  if (!uid) return;
  sessionStore.delete(uid);
}

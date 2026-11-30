import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearCoachSessionSnapshot,
  getCoachSessionSnapshot,
  setCoachSessionSnapshot,
  type CoachSessionSnapshot,
} from './coachSessionStore.ts';

function createMockSnapshot(uid: string): CoachSessionSnapshot {
  return {
    studentUid: uid,
    sessionId: `sess-${uid}`,
    startedAtMs: 1700000000000,
    currentTopic: 'Ordering Coffee & Small Talk',
    practiceFocus: 'Real-Life Roleplay',
    cefrLevel: 'B1',
    accent: 'en-US',
    voiceSpeedMode: 'instant',
    autoSpeak: true,
    studioMode: 'conversation',
    turns: [
      {
        id: 't-1',
        role: 'assistant',
        text: 'Welcome to the cafe! What can I get for you today?',
        audioWavBase64: 'AAAA',
      },
      {
        id: 't-2',
        role: 'student',
        text: 'I would like an iced latte, please.',
        studentAudioBase64: 'BBBB',
        studentAudioMimeType: 'audio/mp4',
      },
    ],
    savedSessionKey: null,
    retainTranscript: true,
    lastTurnFailed: false,
    activeDrillId: 'drill-1',
    drillResult: null,
    lastDrillAudio: { base64: 'CCCC', mimeType: 'audio/webm' },
    pendingRetryDrill: {
      audioBase64: 'DDDD',
      mimeType: 'audio/webm',
      reason: 'failed',
    },
    pendingDrillAttempt: null,
    pendingRetryTurn: null,
    pendingRecordedTurn: null,
    savedBanner: null,
    errorMsg: null,
    updatedAtMs: Date.now(),
  };
}

describe('coachSessionStore tab navigation persistence', () => {
  it('preserves turns, audio clips, practice focus, and pending retries by student uid', () => {
    const uid = 'student-alpha';
    clearCoachSessionSnapshot(uid);

    const snapshot = createMockSnapshot(uid);
    setCoachSessionSnapshot(uid, snapshot);

    const restored = getCoachSessionSnapshot(uid);
    assert.ok(restored);
    assert.equal(restored.practiceFocus, 'Real-Life Roleplay');
    assert.equal(restored.turns.length, 2);
    assert.equal(restored.turns[1].studentAudioBase64, 'BBBB');
    assert.equal(restored.lastDrillAudio?.base64, 'CCCC');
    assert.equal(restored.pendingRetryDrill?.audioBase64, 'DDDD');

    clearCoachSessionSnapshot(uid);
    assert.equal(getCoachSessionSnapshot(uid), null);
  });

  it('isolates snapshots across multiple student UIDs', () => {
    const uidA = 'student-a';
    const uidB = 'student-b';
    setCoachSessionSnapshot(uidA, createMockSnapshot(uidA));
    setCoachSessionSnapshot(uidB, {
      ...createMockSnapshot(uidB),
      practiceFocus: 'Job Interview',
    });

    clearCoachSessionSnapshot(uidA);
    assert.equal(getCoachSessionSnapshot(uidA), null);
    assert.equal(getCoachSessionSnapshot(uidB)?.practiceFocus, 'Job Interview');

    clearCoachSessionSnapshot(uidB);
  });
});

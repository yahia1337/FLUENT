export type RecordingStopReason = 'manual' | 'cancelled' | 'interrupted' | 'max-duration';

export interface RecordingStopEvaluation {
  shouldAutoSubmit: boolean;
  reason: RecordingStopReason;
}

/**
 * Guarantees that a voice recording is ONLY auto-submitted when the user
 * explicitly pressed Stop & Send. Any unexpected browser/OS microphone
 * interruption or safety timer cutoff must pause into a pending confirmation
 * draft instead of sending automatically without user permission.
 */
export function evaluateRecordingStop(params: {
  manualStopRequested: boolean;
  cancelled: boolean;
  maxDurationReached: boolean;
  hasContent: boolean;
}): RecordingStopEvaluation {
  if (params.cancelled) {
    return { shouldAutoSubmit: false, reason: 'cancelled' };
  }
  if (params.manualStopRequested) {
    return {
      shouldAutoSubmit: params.hasContent,
      reason: 'manual',
    };
  }
  return {
    shouldAutoSubmit: false,
    reason: params.maxDurationReached ? 'max-duration' : 'interrupted',
  };
}

export function getInterruptedRecordingBannerMessage(
  reason: 'interrupted' | 'max-duration',
  kind: 'conversation' | 'drill'
): string {
  if (reason === 'max-duration') {
    return kind === 'drill'
      ? 'Recording paused at the 60-second drill limit. Review and choose Check Pronunciation or Discard.'
      : 'Recording paused at the 3-minute limit. Nothing was sent—choose Send Recording when ready, or Discard.';
  }
  return kind === 'drill'
    ? 'Microphone recording was interrupted before you clicked Stop. Nothing was sent—choose Check Pronunciation or Discard.'
    : 'Microphone recording was interrupted before you clicked Stop & Send. Nothing was sent without your permission—choose Send Recording or Discard.';
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  MessageCircle,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  PRONUNCIATION_DRILLS,
  PronunciationDrill,
} from '../data/speakingScenarios';
import {
  ApiHttpError,
  checkPronunciationAttempt,
  isNonRetryableStreamStatus,
  PronunciationCheckResponse,
  sanitizeWebSources,
  sendSpeakingTurn,
  sendSpeakingTurnStream,
  startAutonomousSpeakingSession,
  streamAiSpeechPcm,
  synthesizeAiSpeech,
  VoiceProcessingStage,
} from '../lib/aiClient';
import {
  acquireValidatedMicrophoneStream,
  attachStreamInterruptionListener,
  classifyMicrophoneError,
  createSupportedMediaRecorder,
  encodeValidatedAudioBlobToBase64,
  endRecordingSession,
  getRecommendedRecorderTimesliceMs,
  normalizeMimeForAudioPlayback,
  releaseMediaStream,
  selectSupportedAudioMimeType,
  tryBeginRecordingSession,
  validateBase64AudioPayload,
} from '../lib/microphone';
import {
  createCompatibleAudioContext,
  PcmStreamPlayer,
} from '../lib/pcmAudio';
import {
  getReusableUnlockedAudioElement,
  prepareAudioElementForPlayback,
  SpeechPlaybackController,
  unlockSpeechAndAudio,
} from '../lib/speechTts';
import {
  clearCoachSessionSnapshot,
  getCoachSessionSnapshot,
  PendingDrillPayload,
  setCoachSessionSnapshot,
} from '../lib/coachSessionStore';
import {
  clampAudioProgress,
  computeConversationThreadMaxHeight,
  computeWaveformBarLevels,
  DEFAULT_WAVEFORM_BAR_COUNT,
  formatAudioTime,
  IDLE_WAVEFORM_LEVELS,
  isMobileKeyboardLikelyOpen,
} from '../lib/audioCoachUi';
import {
  evaluateRecordingStop,
  getInterruptedRecordingBannerMessage,
} from '../lib/recordingGuard';
import { recordSpeakingSession } from '../lib/fluentraService';
import {
  createIdempotencyKey,
  isNetworkOrOfflineError,
  LIMITS,
  sanitizeId,
} from '../lib/validation';
import {
  AccentCode,
  CefrLevel,
  SpeakingScenarioType,
  SpeakingSession,
  SpeakingSessionStatus,
  SpeakingTurnFeedback,
  UserProfile,
  WebSource,
} from '../types';

interface SpeakingStudioProps {
  student: UserProfile;
  speakingSessions: SpeakingSession[];
}

interface ChatTurn {
  id: string;
  role: 'assistant' | 'student';
  text: string;
  feedback?: SpeakingTurnFeedback;
  audioWavBase64?: string | null;
  studentAudioBase64?: string | null;
  studentAudioMimeType?: string | null;
  webSources?: WebSource[];
}

interface StoredSpeakingDraft {
  sessionId: string;
  studentUid: string;
  startedAtMs: number;
  currentTopic: string;
  cefrLevel: CefrLevel;
  accent: AccentCode;
  turns: ChatTurn[];
  savedSessionKey: string | null;
  retainTranscript: boolean;
  lastTurnFailed: boolean;
  updatedAtMs: number;
}

interface PendingSpeakingSyncItem {
  sessionId: string;
  studentUid: string;
  scenarioId: string;
  scenarioTitle: string;
  scenarioType: SpeakingScenarioType;
  cefrLevel: CefrLevel;
  accent: AccentCode;
  turnsCount: number;
  startedAtMs: number;
  duration: number;
  transcript: string;
  retainTranscript: boolean;
  feedback: string;
  summaryFeedback: string;
  status: SpeakingSessionStatus;
  requestId: string;
  grammarScore: number;
  vocabularyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  overallScore: number;
}

const MAX_RECENT_TOPICS = 15;
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface SpeakingFocusOption {
  id: string;
  label: string;
  promptHint: string;
}

const SPEAKING_FOCUS_MODES: SpeakingFocusOption[] = [
  { id: 'free-chat', label: 'Free Chat', promptHint: 'Open spontaneous everyday conversation' },
  { id: 'job-interview', label: 'Job Interview', promptHint: 'Realistic job interview roleplay with behavioral follow-up questions' },
  { id: 'roleplay', label: 'Real-Life Roleplay', promptHint: 'Practical daily situation roleplay (travel, restaurant, workplace, or appointments)' },
  { id: 'phrasal-verbs', label: 'Phrasal Verbs', promptHint: 'Casual discussion naturally practicing everyday English phrasal verbs' },
  { id: 'fillers', label: 'Natural Fillers', promptHint: 'Fluid conversation practicing natural discourse markers and conversational fillers' },
  { id: 'exam-prep', label: 'Exam Prep', promptHint: 'IELTS, TOEFL, and Cambridge structured speaking prompt with opinion follow-ups' },
];

const getDraftStorageKey = (uid: string) => `fluentra_speaking_draft_${uid}`;
const getPendingSyncStorageKey = (uid: string) =>
  `fluentra_speaking_pending_sync_${uid}`;

function loadSpeakingDraft(uid: string): StoredSpeakingDraft | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSpeakingDraft>;
    if (
      !parsed ||
      parsed.studentUid !== uid ||
      !Array.isArray(parsed.turns) ||
      parsed.turns.length === 0 ||
      typeof parsed.updatedAtMs !== 'number' ||
      Date.now() - parsed.updatedAtMs > DRAFT_MAX_AGE_MS
    ) {
      return null;
    }
    return {
      sessionId:
        typeof parsed.sessionId === 'string' && parsed.sessionId
          ? parsed.sessionId
          : createIdempotencyKey('conv'),
      studentUid: uid,
      startedAtMs:
        typeof parsed.startedAtMs === 'number' && Number.isFinite(parsed.startedAtMs)
          ? parsed.startedAtMs
          : Date.now(),
      currentTopic:
        typeof parsed.currentTopic === 'string' && parsed.currentTopic.trim()
          ? parsed.currentTopic
          : 'Live Conversation',
      cefrLevel: parsed.cefrLevel || 'B1',
      accent: parsed.accent === 'en-GB' ? 'en-GB' : 'en-US',
      turns: parsed.turns
        .filter(
          (t): t is ChatTurn =>
            Boolean(t) &&
            typeof t.id === 'string' &&
            (t.role === 'assistant' || t.role === 'student') &&
            typeof t.text === 'string'
        )
        .map((t) => {
          const validSources = sanitizeWebSources(t.webSources);
          return validSources.length > 0
            ? { ...t, webSources: validSources }
            : { ...t, webSources: undefined };
        }),
      savedSessionKey:
        typeof parsed.savedSessionKey === 'string' ? parsed.savedSessionKey : null,
      retainTranscript: parsed.retainTranscript !== false,
      lastTurnFailed: Boolean(parsed.lastTurnFailed),
      updatedAtMs: parsed.updatedAtMs,
    };
  } catch {
    return null;
  }
}

function saveSpeakingDraft(uid: string, draft: StoredSpeakingDraft): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    // Never store large base64 audio blobs inside localStorage drafts
    const compactTurns = draft.turns.slice(-40).map(
      ({
        audioWavBase64: _dropWav,
        studentAudioBase64: _dropStudentAudio,
        studentAudioMimeType: _dropStudentMime,
        ...rest
      }) => rest
    );
    window.localStorage.setItem(
      getDraftStorageKey(uid),
      JSON.stringify({ ...draft, turns: compactTurns })
    );
  } catch {
    // Ignore storage quota issues
  }
}

function clearSpeakingDraft(uid: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(getDraftStorageKey(uid));
  } catch {
    // Ignore
  }
}

function loadPendingSpeakingSyncs(uid: string): PendingSpeakingSyncItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(getPendingSyncStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is PendingSpeakingSyncItem =>
            Boolean(item) &&
            item.studentUid === uid &&
            typeof item.requestId === 'string' &&
            typeof item.sessionId === 'string'
        )
      : [];
  } catch {
    return [];
  }
}

function savePendingSpeakingSyncs(
  uid: string,
  items: PendingSpeakingSyncItem[]
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(getPendingSyncStorageKey(uid));
    } else {
      window.localStorage.setItem(
        getPendingSyncStorageKey(uid),
        JSON.stringify(items.slice(-25))
      );
    }
  } catch {
    // Ignore storage quota issues
  }
}

function enqueuePendingSpeakingSync(
  uid: string,
  item: PendingSpeakingSyncItem
): PendingSpeakingSyncItem[] {
  const existing = loadPendingSpeakingSyncs(uid).filter(
    (entry) => entry.requestId !== item.requestId
  );
  const next = [...existing, item];
  savePendingSpeakingSyncs(uid, next);
  return next;
}

function buildSpeakingTranscript(turns: ChatTurn[]): string {
  const formatted = turns
    .map((t) => `${t.role === 'assistant' ? 'Coach' : 'Student'}: ${t.text.trim()}`)
    .filter(Boolean)
    .join('\n');
  if (formatted.length <= LIMITS.SPEAKING_TRANSCRIPT_MAX) {
    return formatted;
  }
  return formatted.slice(-LIMITS.SPEAKING_TRANSCRIPT_MAX);
}

function formatDurationLabel(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '—';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

const getCefrBadgeClass = (level: CefrLevel) => {
  switch (level) {
    case 'A1':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'A2':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case 'B1':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'B2':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'C1':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    case 'C2':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
};

function getAdaptiveBrowserSpeechRate(level: CefrLevel): number {
  switch (level) {
    case 'A1':
      return 0.88;
    case 'A2':
      return 0.94;
    case 'B1':
      return 1.0;
    case 'B2':
      return 1.04;
    case 'C1':
      return 1.08;
    case 'C2':
      return 1.1;
    default:
      return 1.0;
  }
}

function loadRecentTopics(uid: string): string[] {
  try {
    const raw = window.localStorage.getItem(`fluentra_ai_coach_topics_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(-MAX_RECENT_TOPICS)
      : [];
  } catch {
    return [];
  }
}

function saveRecentTopic(uid: string, topic: string): string[] {
  const clean = topic.trim();
  if (!clean) return loadRecentTopics(uid);
  const prev = loadRecentTopics(uid).filter(
    (t) => t.toLowerCase() !== clean.toLowerCase()
  );
  const next = [...prev, clean].slice(-MAX_RECENT_TOPICS);
  try {
    window.localStorage.setItem(`fluentra_ai_coach_topics_${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function getSupportedVoiceMimeType(): string {
  return selectSupportedAudioMimeType();
}

function getMicErrorMessage(err: unknown): string {
  return classifyMicrophoneError(err).message;
}

interface LiveWaveformStripProps {
  bars: number[];
  active: boolean;
  tone?: 'light' | 'dark';
}

const LiveWaveformStrip: React.FC<LiveWaveformStripProps> = ({
  bars,
  active,
  tone = 'light',
}) => {
  const containerClass =
    tone === 'dark'
      ? 'bg-slate-900/90 border-slate-700'
      : 'bg-white border-blue-200/80';
  const barColorClass =
    tone === 'dark'
      ? active
        ? 'bg-sky-400'
        : 'bg-slate-600'
      : active
        ? 'bg-[#1D4ED8]'
        : 'bg-blue-200';

  return (
    <div
      aria-hidden="true"
      className={`w-full min-w-0 h-10 sm:h-11 px-2.5 rounded-lg border flex items-center gap-[2px] sm:gap-[3px] overflow-hidden ${containerClass}`}
    >
      {bars.map((level, idx) => {
        const clamped = Math.max(0.14, Math.min(1, level));
        return (
          <span
            key={idx}
            className={`flex-1 min-w-[2px] rounded-full transition-[height] duration-75 ${barColorClass}`}
            style={{ height: `${Math.round(clamped * 100)}%` }}
          />
        );
      })}
    </div>
  );
};

interface InlineAudioClipPlayerProps {
  playbackId: string;
  activePlaybackId: string | null;
  playbackStatus: 'idle' | 'playing' | 'paused';
  currentTime: number;
  duration: number;
  onPlay: () => void;
  onTogglePause: () => void;
  onSeek?: (seconds: number) => void;
  playLabel: string;
  pauseLabel?: string;
  resumeLabel?: string;
  tone?: 'student-bubble' | 'amber-banner' | 'emerald-card';
}

const InlineAudioClipPlayer: React.FC<InlineAudioClipPlayerProps> = ({
  playbackId,
  activePlaybackId,
  playbackStatus,
  currentTime,
  duration,
  onPlay,
  onTogglePause,
  onSeek,
  playLabel,
  pauseLabel = 'Pause',
  resumeLabel = 'Resume',
  tone = 'student-bubble',
}) => {
  const isThisPlayback = activePlaybackId === playbackId && playbackStatus !== 'idle';
  const isPlaying = isThisPlayback && playbackStatus === 'playing';
  const isPaused = isThisPlayback && playbackStatus === 'paused';
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const progressRatio = isThisPlayback
    ? clampAudioProgress(currentTime, safeDuration)
    : 0;

  const wrapperStyles =
    tone === 'student-bubble'
      ? 'bg-white/15 border-white/25 text-white'
      : tone === 'emerald-card'
        ? 'bg-white border-emerald-300 text-emerald-950'
        : 'bg-white border-amber-300 text-slate-900';

  const buttonStyles =
    tone === 'student-bubble'
      ? 'bg-white text-[#1D4ED8] hover:bg-sky-50'
      : tone === 'emerald-card'
        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
        : 'bg-slate-900 text-white hover:bg-slate-800';

  const timeStyles =
    tone === 'student-bubble' ? 'text-sky-100' : 'text-slate-600';

  const trackBgStyles =
    tone === 'student-bubble' ? 'bg-white/25' : 'bg-slate-200';

  const trackFillStyles =
    tone === 'student-bubble'
      ? 'bg-white'
      : tone === 'emerald-card'
        ? 'bg-emerald-600'
        : 'bg-[#1D4ED8]';

  const handleActionClick = () => {
    if (isThisPlayback) {
      onTogglePause();
      return;
    }
    onPlay();
  };

  return (
    <div
      className={`w-full min-w-0 max-w-full rounded-lg border px-2.5 py-2 flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 ${wrapperStyles}`}
    >
      <button
        type="button"
        onClick={handleActionClick}
        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[36px] text-xs font-semibold rounded-md transition-colors cursor-pointer shrink-0 whitespace-nowrap ${buttonStyles}`}
      >
        {isPlaying ? (
          <>
            <Pause className="w-3.5 h-3.5 shrink-0" />
            <span>{pauseLabel}</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>{isPaused ? resumeLabel : playLabel}</span>
          </>
        )}
      </button>

      <div className="flex-1 min-w-[110px] flex items-center gap-2">
        <div className="relative flex-1 min-w-0 h-5 flex items-center">
          <div className={`w-full h-1.5 rounded-full overflow-hidden ${trackBgStyles}`}>
            <div
              className={`h-full rounded-full transition-[width] duration-75 ${trackFillStyles}`}
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
          {onSeek && isThisPlayback && safeDuration > 0 && (
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.05}
              value={Math.min(currentTime, safeDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek audio recording"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          )}
        </div>
        <span className={`font-mono text-[11px] tabular-nums shrink-0 ${timeStyles}`}>
          {isThisPlayback
            ? safeDuration > 0
              ? `${formatAudioTime(currentTime)} / ${formatAudioTime(safeDuration)}`
              : formatAudioTime(currentTime)
            : 'Audio'}
        </span>
      </div>
    </div>
  );
};

export const SpeakingStudio: React.FC<SpeakingStudioProps> = ({
  student,
  speakingSessions,
}) => {
  const initialSnap = useMemo(
    () => getCoachSessionSnapshot(student.uid),
    [student.uid]
  );

  const [studioMode, setStudioMode] = useState<'conversation' | 'pronunciation'>(
    () => initialSnap?.studioMode || 'conversation'
  );
  const [accent, setAccent] = useState<AccentCode>(
    () => initialSnap?.accent || 'en-US'
  );
  const [autoSpeak, setAutoSpeak] = useState(
    () => initialSnap?.autoSpeak ?? true
  );
  const [voiceSpeedMode, setVoiceSpeedMode] = useState<'instant' | 'studio'>(
    () => initialSnap?.voiceSpeedMode || 'studio'
  );
  const [practiceFocus, setPracticeFocus] = useState<string>(
    () => initialSnap?.practiceFocus || 'free-chat'
  );

  const [currentTopic, setCurrentTopic] = useState<string>(
    () => initialSnap?.currentTopic || 'Live Conversation'
  );
  const [turns, setTurns] = useState<ChatTurn[]>(
    () => initialSnap?.turns || []
  );
  const [starterLoading, setStarterLoading] = useState<boolean>(
    () => !(initialSnap && initialSnap.turns.length > 0)
  );

  const [typedInput, setTypedInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [processingStage, setProcessingStage] =
    useState<VoiceProcessingStage | null>(null);
  const [startingMic, setStartingMic] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    () => initialSnap?.errorMsg || null
  );
  const [micRetryTarget, setMicRetryTarget] = useState<'conversation' | 'drill' | null>(null);
  const [pendingRetryTurn, setPendingRetryTurn] = useState<{
    userMessage?: string;
    audioBase64?: string;
    mimeType?: string;
  } | null>(() => initialSnap?.pendingRetryTurn || null);
  const [pendingRecordedTurn, setPendingRecordedTurn] = useState<{
    userMessage?: string;
    audioBase64?: string;
    mimeType?: string;
    durationSeconds: number;
    reason: 'interrupted' | 'max-duration';
  } | null>(() => initialSnap?.pendingRecordedTurn || null);
  const [pendingDrillAttempt, setPendingDrillAttempt] = useState<{
    spokenText?: string;
    audioBase64?: string;
    mimeType?: string;
    reason: 'interrupted' | 'max-duration';
  } | null>(() =>
    initialSnap?.pendingDrillAttempt
      ? {
          spokenText: initialSnap.pendingDrillAttempt.spokenText,
          audioBase64: initialSnap.pendingDrillAttempt.audioBase64,
          mimeType: initialSnap.pendingDrillAttempt.mimeType,
          reason:
            initialSnap.pendingDrillAttempt.reason === 'max-duration'
              ? 'max-duration'
              : 'interrupted',
        }
      : null
  );
  const [pendingRetryDrill, setPendingRetryDrill] =
    useState<PendingDrillPayload | null>(
      () => initialSnap?.pendingRetryDrill || null
    );
  const [savedBanner, setSavedBanner] = useState<string | null>(
    () => initialSnap?.savedBanner || null
  );
  const [savingSession, setSavingSession] = useState(false);
  const [savedSessionKey, setSavedSessionKey] = useState<string | null>(
    () => initialSnap?.savedSessionKey || null
  );
  const [retainTranscript, setRetainTranscript] = useState<boolean>(
    () => initialSnap?.retainTranscript ?? true
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    loadPendingSpeakingSyncs(student.uid).length
  );
  const [syncingPending, setSyncingPending] = useState<boolean>(false);

  // Pronunciation drill state
  const [activeDrill, setActiveDrill] = useState<PronunciationDrill>(() => {
    if (initialSnap?.activeDrillId) {
      const found = PRONUNCIATION_DRILLS.find(
        (d) => d.id === initialSnap.activeDrillId
      );
      if (found) return found;
    }
    return PRONUNCIATION_DRILLS[0];
  });
  const [drillRecording, setDrillRecording] = useState(false);
  const [drillRecordSeconds, setDrillRecordSeconds] = useState(0);
  const [drillChecking, setDrillChecking] = useState(false);
  const [drillResult, setDrillResult] =
    useState<PronunciationCheckResponse | null>(
      () => initialSnap?.drillResult || null
    );
  const [lastDrillAudio, setLastDrillAudio] = useState<{
    base64: string;
    mimeType: string;
  } | null>(() => initialSnap?.lastDrillAudio || null);

  const [voicePlayback, setVoicePlayback] = useState<{
    id: string | null;
    status: 'idle' | 'playing' | 'paused';
  }>({ id: null, status: 'idle' });
  const [playbackProgress, setPlaybackProgress] = useState<{
    id: string | null;
    currentTime: number;
    duration: number;
  }>({ id: null, currentTime: 0, duration: 0 });
  const [waveformBars, setWaveformBars] = useState<number[]>(() => [
    ...IDLE_WAVEFORM_LEVELS,
  ]);
  const [keyboardLayout, setKeyboardLayout] = useState<{
    keyboardOpen: boolean;
    viewportHeight: number;
    isCompactScreen: boolean;
  }>(() => ({
    keyboardOpen: false,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 800,
    isCompactScreen: typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  }));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const speechCtrlRef = useRef<SpeechPlaybackController | null>(null);
  const speechTargetIdRef = useRef<string | null>(null);
  const isUnmountedRef = useRef<boolean>(false);
  const isRecordingRef = useRef<boolean>(false);
  const startingMicRef = useRef<boolean>(false);
  const recordingSessionTokenRef = useRef<string | null>(null);
  const trackInterruptionCleanupRef = useRef<(() => void) | null>(null);
  const manualStopRequestedRef = useRef<boolean>(false);
  const cancelledRecordingRef = useRef<boolean>(false);
  const maxDurationReachedRef = useRef<boolean>(false);
  const recordSecondsRef = useRef<number>(0);
  const manualDrillStopRequestedRef = useRef<boolean>(false);
  const cancelledDrillRecordingRef = useRef<boolean>(false);
  const maxDrillDurationReachedRef = useRef<boolean>(false);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const drillTimerRef = useRef<number | null>(null);
  const completeStageTimerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const pcmPlayerRef = useRef<PcmStreamPlayer | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const starterAbortRef = useRef<AbortController | null>(null);
  const activeStreamedTurnIdRef = useRef<string | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const typedDockRef = useRef<HTMLDivElement | null>(null);
  const typedInputRef = useRef<HTMLInputElement | null>(null);
  const baselineViewportHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const hasAutoStartedRef = useRef(false);
  const conversationIdRef = useRef<string>(
    initialSnap?.sessionId || createIdempotencyKey('conv')
  );
  const sessionStartMsRef = useRef<number>(
    initialSnap?.startedAtMs || Date.now()
  );
  const lastTurnFailedRef = useRef<boolean>(
    initialSnap?.lastTurnFailed || false
  );
  const flushPendingInFlightRef = useRef<boolean>(false);
  const turnInFlightRef = useRef(false);
  const savingSessionRef = useRef(false);

  const studentCefr: CefrLevel = student.cefrLevel || 'B1';

  const audioObjectUrlRef = useRef<string | null>(null);

  const stopMediaStreamTracks = useCallback(() => {
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (activeStreamRef.current) {
      releaseMediaStream(activeStreamRef.current);
      activeStreamRef.current = null;
    }
    if (recordingSessionTokenRef.current) {
      endRecordingSession(recordingSessionTokenRef.current);
      recordingSessionTokenRef.current = null;
    }
  }, []);

  const cleanupMicAudioNodes = useCallback(() => {
    if (micAnalyserRef.current) {
      try {
        micAnalyserRef.current.disconnect();
      } catch {}
      micAnalyserRef.current = null;
    }
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {}
      micSourceRef.current = null;
    }
    if (micAudioCtxRef.current) {
      try {
        void micAudioCtxRef.current.close().catch(() => {});
      } catch {}
      micAudioCtxRef.current = null;
    }
  }, []);

  const stopMicWaveformMonitor = useCallback(() => {
    isRecordingRef.current = false;
    cleanupMicAudioNodes();
  }, [cleanupMicAudioNodes]);

  const ensureSpeechController = useCallback(() => {
    if (!speechCtrlRef.current) {
      speechCtrlRef.current = new SpeechPlaybackController({
        onStatusChange: (status) => {
          if (isUnmountedRef.current) return;
          const activeId = speechTargetIdRef.current;
          if (status === 'idle') {
            setVoicePlayback((prev) =>
              prev.id === activeId ? { id: null, status: 'idle' } : prev
            );
            speechTargetIdRef.current = null;
          } else if (activeId) {
            setVoicePlayback({ id: activeId, status });
          }
        },
        onError: (msg) => {
          if (isUnmountedRef.current) return;
          setErrorMsg((prev) => prev || msg);
        },
      });
    }
    return speechCtrlRef.current;
  }, []);

  const stopAllPlayback = useCallback(() => {
    if (pcmPlayerRef.current) {
      pcmPlayerRef.current.stop();
      pcmPlayerRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.onloadedmetadata = null;
        audioElRef.current.ondurationchange = null;
        audioElRef.current.ontimeupdate = null;
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
        audioElRef.current.removeAttribute('src');
      } catch {}
      audioElRef.current = null;
    }
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    speechTargetIdRef.current = null;
    if (speechCtrlRef.current) {
      speechCtrlRef.current.stop();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setVoicePlayback({ id: null, status: 'idle' });
    setPlaybackProgress({ id: null, currentTime: 0, duration: 0 });
  }, []);

  const clearProcessingCompleteTimer = useCallback(() => {
    if (completeStageTimerRef.current) {
      window.clearTimeout(completeStageTimerRef.current);
      completeStageTimerRef.current = null;
    }
  }, []);

  const markProcessingComplete = useCallback(() => {
    clearProcessingCompleteTimer();
    setProcessingStage('complete');
    completeStageTimerRef.current = window.setTimeout(() => {
      completeStageTimerRef.current = null;
      setProcessingStage((prev) => (prev === 'complete' ? null : prev));
    }, 2200);
  }, [clearProcessingCompleteTimer]);

  const interruptAssistant = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (starterAbortRef.current) {
      starterAbortRef.current.abort();
      starterAbortRef.current = null;
    }
    stopAllPlayback();
    if (activeStreamedTurnIdRef.current) {
      const turnToRemove = activeStreamedTurnIdRef.current;
      activeStreamedTurnIdRef.current = null;
      setTurns((prev) => prev.filter((t) => t.id !== turnToRemove));
    }
    turnInFlightRef.current = false;
    clearProcessingCompleteTimer();
    setProcessingStage(null);
    setAiLoading(false);
    setStarterLoading(false);
  };

  const speakWithBrowserSpeechSynthesis = useCallback(
    (text: string, targetId: string | null) => {
      if (!text.trim()) {
        setVoicePlayback((prev) =>
          prev.id === targetId ? { id: null, status: 'idle' } : prev
        );
        return;
      }
      const ctrl = ensureSpeechController();
      speechTargetIdRef.current = targetId;
      const started = ctrl.playText(text, {
        accent,
        rate: getAdaptiveBrowserSpeechRate(studentCefr),
      });
      if (!started) {
        speechTargetIdRef.current = null;
        setVoicePlayback((prev) =>
          prev.id === targetId ? { id: null, status: 'idle' } : prev
        );
      }
    },
    [accent, ensureSpeechController, studentCefr]
  );

  const playCapturedMicAudio = useCallback(
    (
      audioBase64: string,
      mimeType: string | undefined,
      playbackId: string,
      fallbackDurationSec = 0
    ) => {
      stopAllPlayback();
      try {
        const binStr = atob(audioBase64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        const resolvedMime = normalizeMimeForAudioPlayback(mimeType);
        const blob = new Blob([bytes], { type: resolvedMime });
        const blobUrl = URL.createObjectURL(blob);
        audioObjectUrlRef.current = blobUrl;
        const audio = getReusableUnlockedAudioElement() || new Audio();
        prepareAudioElementForPlayback(audio);
        audio.src = blobUrl;
        audio.load();
        audioElRef.current = audio;
        const safeFallbackDur =
          Number.isFinite(fallbackDurationSec) && fallbackDurationSec > 0
            ? fallbackDurationSec
            : 0;
        setVoicePlayback({ id: playbackId, status: 'playing' });
        setPlaybackProgress({
          id: playbackId,
          currentTime: 0,
          duration: safeFallbackDur,
        });
        const syncTiming = () => {
          if (audioElRef.current !== audio) return;
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : safeFallbackDur;
          setPlaybackProgress({
            id: playbackId,
            currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
            duration: dur,
          });
        };
        const cleanup = () => {
          audio.onloadedmetadata = null;
          audio.ondurationchange = null;
          audio.ontimeupdate = null;
          audio.onended = null;
          audio.onerror = null;
          if (audioElRef.current === audio) {
            audioElRef.current = null;
          }
          if (audioObjectUrlRef.current === blobUrl) {
            URL.revokeObjectURL(blobUrl);
            audioObjectUrlRef.current = null;
          }
          setVoicePlayback((prev) =>
            prev.id === playbackId ? { id: null, status: 'idle' } : prev
          );
          setPlaybackProgress((prev) =>
            prev.id === playbackId
              ? { id: null, currentTime: 0, duration: 0 }
              : prev
          );
        };
        audio.onloadedmetadata = syncTiming;
        audio.ondurationchange = syncTiming;
        audio.ontimeupdate = syncTiming;
        audio.onended = cleanup;
        audio.onerror = () => {
          cleanup();
          setErrorMsg('Could not play back the captured microphone clip in this browser.');
        };
        void audio.play().catch(() => {
          cleanup();
          setErrorMsg('Audio playback was blocked by the browser. Tap Play Recording again to listen.');
        });
      } catch {
        setVoicePlayback((prev) =>
          prev.id === playbackId ? { id: null, status: 'idle' } : prev
        );
        setPlaybackProgress((prev) =>
          prev.id === playbackId ? { id: null, currentTime: 0, duration: 0 } : prev
        );
        setErrorMsg('Captured microphone audio could not be decoded for playback.');
      }
    },
    [stopAllPlayback]
  );

  const playAssistantVoice = useCallback(
    (text: string, wavBase64?: string | null, playbackId?: string) => {
      if (pcmPlayerRef.current) {
        pcmPlayerRef.current.stop();
        pcmPlayerRef.current = null;
      }
      if (audioElRef.current) {
        audioElRef.current.onloadedmetadata = null;
        audioElRef.current.ondurationchange = null;
        audioElRef.current.ontimeupdate = null;
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
        audioObjectUrlRef.current = null;
      }
      speechTargetIdRef.current = null;
      speechCtrlRef.current?.stop();
      const targetId = playbackId || null;
      if (wavBase64) {
        try {
          const binStr = atob(wavBase64);
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) {
            bytes[i] = binStr.charCodeAt(i);
          }
          const wavBlob = new Blob([bytes], { type: 'audio/wav' });
          const blobUrl = URL.createObjectURL(wavBlob);
          audioObjectUrlRef.current = blobUrl;
          // Reuse the gesture-unlocked HTMLAudioElement so mobile iOS Safari / Android Chrome allow playback after async STT + Coach + TTS
          const audio = getReusableUnlockedAudioElement() || new Audio();
          prepareAudioElementForPlayback(audio);
          audio.src = blobUrl;
          audio.load();
          audioElRef.current = audio;
          setVoicePlayback({ id: targetId, status: 'playing' });
          setPlaybackProgress({ id: targetId, currentTime: 0, duration: 0 });
          const syncTiming = () => {
            if (audioElRef.current !== audio) return;
            const dur =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : 0;
            setPlaybackProgress({
              id: targetId,
              currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
              duration: dur,
            });
          };
          const cleanupUrl = () => {
            audio.onloadedmetadata = null;
            audio.ondurationchange = null;
            audio.ontimeupdate = null;
            audio.onended = null;
            audio.onerror = null;
            if (audioElRef.current === audio) {
              audioElRef.current = null;
            }
            if (audioObjectUrlRef.current === blobUrl) {
              URL.revokeObjectURL(blobUrl);
              audioObjectUrlRef.current = null;
            }
            setVoicePlayback((prev) =>
              prev.id === targetId ? { id: null, status: 'idle' } : prev
            );
            setPlaybackProgress((prev) =>
              prev.id === targetId
                ? { id: null, currentTime: 0, duration: 0 }
                : prev
            );
          };
          const fallbackToSpeech = (playErr?: unknown) => {
            const errName = (playErr as { name?: string } | undefined)?.name || '';
            cleanupUrl();
            if (errName === 'NotAllowedError') {
              setErrorMsg(
                'Mobile browser paused automatic audio playback. Tap Listen on the AI Coach message to play the voice reply.'
              );
              return;
            }
            if (text.trim()) {
              speakWithBrowserSpeechSynthesis(text, targetId);
            }
          };
          audio.onloadedmetadata = syncTiming;
          audio.ondurationchange = syncTiming;
          audio.ontimeupdate = syncTiming;
          audio.onended = cleanupUrl;
          audio.onerror = () => fallbackToSpeech();
          void audio.play().catch((err) => fallbackToSpeech(err));
          return;
        } catch {
          // Fallback to browser voice synthesis below
        }
      }
      setPlaybackProgress({ id: targetId, currentTime: 0, duration: 0 });
      speakWithBrowserSpeechSynthesis(text, targetId);
    },
    [speakWithBrowserSpeechSynthesis]
  );

  const playStreamedNeuralSpeech = useCallback(
    async (
      text: string,
      playbackId: string,
      signal?: AbortSignal,
      onWavReady?: (wavBase64: string) => void,
      skipStreamRetry = false
    ) => {
      stopAllPlayback();

      if (!skipStreamRetry) {
        const player = new PcmStreamPlayer(24000);
        pcmPlayerRef.current = player;
        setVoicePlayback({ id: playbackId, status: 'playing' });
        player.onEnded(() => {
          if (pcmPlayerRef.current === player) {
            pcmPlayerRef.current = null;
            setVoicePlayback((prev) =>
              prev.id === playbackId ? { id: null, status: 'idle' } : prev
            );
          }
        });

        let handledViaBlockedFallback = false;
        player.onPlaybackBlocked(() => {
          if (handledViaBlockedFallback || signal?.aborted || pcmPlayerRef.current !== player) {
            return;
          }
          handledViaBlockedFallback = true;
          const blockedWav = player.buildWavBase64();
          player.stop();
          if (pcmPlayerRef.current === player) {
            pcmPlayerRef.current = null;
          }
          if (blockedWav) {
            onWavReady?.(blockedWav);
            playAssistantVoice(text, blockedWav, playbackId);
            return;
          }
          void (async () => {
            const wavFallback = await synthesizeAiSpeech(text, accent, signal, studentCefr);
            if (signal?.aborted) return;
            if (wavFallback) {
              onWavReady?.(wavFallback);
              playAssistantVoice(text, wavFallback, playbackId);
              return;
            }
            playAssistantVoice(text, null, playbackId);
          })();
        });

        let usedCachedWav = false;
        const ok = await streamAiSpeechPcm(
          text,
          accent,
          {
            onPcmChunk: (chunk) => {
              if (signal?.aborted || pcmPlayerRef.current !== player || handledViaBlockedFallback) {
                return;
              }
              player.enqueueBytes(chunk);
            },
            onCachedWav: (wav) => {
              if (signal?.aborted || handledViaBlockedFallback) return;
              usedCachedWav = true;
              player.stop();
              if (pcmPlayerRef.current === player) {
                pcmPlayerRef.current = null;
              }
              onWavReady?.(wav);
              playAssistantVoice(text, wav, playbackId);
            },
          },
          signal,
          studentCefr
        );

        if (handledViaBlockedFallback) return;

        if (signal?.aborted) {
          player.stop();
          if (pcmPlayerRef.current === player) pcmPlayerRef.current = null;
          return;
        }
        if (usedCachedWav) return;

        if (player.hasAudio()) {
          player.markStreamComplete();
          if (ok) {
            const wav = player.buildWavBase64();
            if (wav) {
              onWavReady?.(wav);
            }
          }
          return;
        }

        player.stop();
        if (pcmPlayerRef.current === player) {
          pcmPlayerRef.current = null;
        }
        if (signal?.aborted) return;
      }

      if (signal?.aborted) return;
      // Retry via REST neural TTS before falling back so users still receive Gemini natural voice
      const wavFallback = await synthesizeAiSpeech(text, accent, signal, studentCefr);
      if (signal?.aborted) return;
      if (wavFallback) {
        onWavReady?.(wavFallback);
        playAssistantVoice(text, wavFallback, playbackId);
        return;
      }

      playAssistantVoice(text, null, playbackId);
    },
    [accent, playAssistantVoice, stopAllPlayback, studentCefr]
  );

  const handleListenTurn = useCallback(
    (turn: ChatTurn) => {
      unlockSpeechAndAudio(getReusableUnlockedAudioElement());
      if (turn.audioWavBase64 || voiceSpeedMode !== 'studio') {
        playAssistantVoice(turn.text, turn.audioWavBase64, turn.id);
        return;
      }
      const activeConvId = conversationIdRef.current;
      void playStreamedNeuralSpeech(turn.text, turn.id, undefined, (wav) => {
        if (conversationIdRef.current !== activeConvId) return;
        setTurns((prev) =>
          prev.map((t) => (t.id === turn.id ? { ...t, audioWavBase64: wav } : t))
        );
      });
    },
    [playAssistantVoice, playStreamedNeuralSpeech, voiceSpeedMode]
  );

  const flushPendingSpeakingSyncs = useCallback(async () => {
    if (
      flushPendingInFlightRef.current ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      return;
    }
    const queue = loadPendingSpeakingSyncs(student.uid);
    if (queue.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    flushPendingInFlightRef.current = true;
    setSyncingPending(true);
    let remaining = [...queue];
    let syncedCount = 0;

    try {
      for (const item of queue) {
        try {
          await recordSpeakingSession({
            student,
            sessionId: item.sessionId,
            scenarioId: item.scenarioId,
            scenarioTitle: item.scenarioTitle,
            scenarioType: item.scenarioType,
            cefrLevel: item.cefrLevel,
            accent: item.accent,
            turnsCount: item.turnsCount,
            startedAtMs: item.startedAtMs,
            duration: item.duration,
            transcript: item.transcript,
            retainTranscript: item.retainTranscript,
            feedback: item.feedback,
            status: item.status,
            requestId: item.requestId,
            grammarScore: item.grammarScore,
            vocabularyScore: item.vocabularyScore,
            pronunciationScore: item.pronunciationScore,
            fluencyScore: item.fluencyScore,
            overallScore: item.overallScore,
            summaryFeedback: item.summaryFeedback,
            idempotencyKey: item.requestId,
          });
          remaining = remaining.filter((r) => r.requestId !== item.requestId);
          syncedCount += 1;
        } catch (err) {
          if (isNetworkOrOfflineError(err)) {
            break;
          }
          // Drop malformed item that cannot pass validation so queue never stalls
          remaining = remaining.filter((r) => r.requestId !== item.requestId);
        }
      }
      savePendingSpeakingSyncs(student.uid, remaining);
      setPendingSyncCount(remaining.length);
      if (syncedCount > 0) {
        setSavedBanner(
          `Synced ${syncedCount} offline speaking ${syncedCount === 1 ? 'session' : 'sessions'} to your learning record.`
        );
      }
    } finally {
      flushPendingInFlightRef.current = false;
      setSyncingPending(false);
    }
  }, [student]);

  const startFreshConversation = useCallback(
    async (options?: { speakOpening?: boolean; focusOverride?: string }) => {
      if (starterAbortRef.current) {
        starterAbortRef.current.abort();
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      stopAllPlayback();

      const resolvedFocusId = options?.focusOverride ?? practiceFocus;
      const focusOption =
        SPEAKING_FOCUS_MODES.find((f) => f.id === resolvedFocusId) ||
        SPEAKING_FOCUS_MODES[0];

      const controller = new AbortController();
      starterAbortRef.current = controller;
      conversationIdRef.current = createIdempotencyKey('conv');
      sessionStartMsRef.current = Date.now();
      lastTurnFailedRef.current = false;
      turnInFlightRef.current = false;
      clearSpeakingDraft(student.uid);
      clearCoachSessionSnapshot(student.uid);

      setStarterLoading(true);
      setAiLoading(false);
      setErrorMsg(null);
      setPendingRetryTurn(null);
      setPendingRecordedTurn(null);
      setSavedBanner(null);
      setSavedSessionKey(null);

      const avoidTopics = loadRecentTopics(student.uid);
      if (currentTopic && currentTopic !== 'Live Conversation') {
        saveRecentTopic(student.uid, currentTopic);
      }

      try {
        const res = await startAutonomousSpeakingSession(
          {
            cefrLevel: studentCefr,
            accent,
            includeVoiceAudio: false,
            avoidTopics,
            practiceFocus:
              focusOption.id === 'free-chat' ? undefined : focusOption.promptHint,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        const openingId = `init-${Date.now()}`;
        const resolvedTopic = res?.topicLabel?.trim() || 'Live Conversation';
        saveRecentTopic(student.uid, resolvedTopic);
        setCurrentTopic(resolvedTopic);
        setTurns([
          {
            id: openingId,
            role: 'assistant',
            text: res.openingLine,
            audioWavBase64: res.audioWavBase64,
          },
        ]);

        if (options?.speakOpening && autoSpeak && !controller.signal.aborted) {
          if (voiceSpeedMode === 'studio') {
            void playStreamedNeuralSpeech(
              res.openingLine,
              openingId,
              controller.signal,
              (wav) => {
                if (controller.signal.aborted) return;
                setTurns((prev) =>
                  prev.map((t) => (t.id === openingId ? { ...t, audioWavBase64: wav } : t))
                );
              }
            );
          } else {
            playAssistantVoice(res.openingLine, res.audioWavBase64, openingId);
          }
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          console.warn('Autonomous speaking session starter failed:', err);
          const rateLimitHint =
            err instanceof ApiHttpError && err.status === 429 && err.retryAfterSeconds && !/wait|retry|second/i.test(err.message)
              ? ` Please wait ~${err.retryAfterSeconds}s before starting a new AI session.`
              : '';
          setErrorMsg(
            err instanceof Error
              ? `${err.message}${rateLimitHint}`
              : 'Unable to start AI Speaking Coach session. Please try again.'
          );
          setTurns([]);
        }
      } finally {
        if (starterAbortRef.current === controller) {
          starterAbortRef.current = null;
        }
        setStarterLoading(false);
      }
    },
    [accent, autoSpeak, currentTopic, playAssistantVoice, playStreamedNeuralSpeech, practiceFocus, stopAllPlayback, student.uid, studentCefr, voiceSpeedMode]
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushPendingSpeakingSyncs();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushPendingSpeakingSyncs]);

  // Mobile lifecycle resilience: pause audio playback cleanly and preserve in-progress
  // recordings when user switches tabs, backgrounds the browser, or locks the phone screen.
  useEffect(() => {
    const handleBackgroundInterruption = () => {
      if (isRecordingRef.current && mediaRecorderRef.current) {
        const rec = mediaRecorderRef.current;
        if (rec.state === 'recording') {
          manualStopRequestedRef.current = false;
          manualDrillStopRequestedRef.current = false;
          isRecordingRef.current = false;
          try {
            rec.stop();
          } catch {}
        }
      }
      if (pcmPlayerRef.current || audioElRef.current) {
        pcmPlayerRef.current?.pause();
        audioElRef.current?.pause();
        setVoicePlayback((prev) =>
          prev.status === 'playing' ? { ...prev, status: 'paused' } : prev
        );
      } else if (speechCtrlRef.current?.getStatus() === 'playing') {
        speechCtrlRef.current.pause();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBackgroundInterruption();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', handleBackgroundInterruption);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', handleBackgroundInterruption);
    };
  }, []);

  const latestDraftRef = useRef<StoredSpeakingDraft | null>(null);
  useEffect(() => {
    if (starterLoading) return;
    const draft: StoredSpeakingDraft = {
      sessionId: conversationIdRef.current,
      studentUid: student.uid,
      startedAtMs: sessionStartMsRef.current,
      currentTopic,
      cefrLevel: studentCefr,
      accent,
      turns,
      savedSessionKey,
      retainTranscript,
      lastTurnFailed: lastTurnFailedRef.current,
      updatedAtMs: Date.now(),
    };
    if (turns.length > 0) {
      latestDraftRef.current = draft;
    }
    setCoachSessionSnapshot(student.uid, {
      studentUid: student.uid,
      sessionId: conversationIdRef.current,
      startedAtMs: sessionStartMsRef.current,
      currentTopic,
      practiceFocus,
      cefrLevel: studentCefr,
      accent,
      voiceSpeedMode,
      autoSpeak,
      studioMode,
      turns,
      savedSessionKey,
      retainTranscript,
      lastTurnFailed: lastTurnFailedRef.current,
      activeDrillId: activeDrill.id,
      drillResult,
      lastDrillAudio,
      pendingRetryDrill,
      pendingDrillAttempt,
      pendingRetryTurn,
      pendingRecordedTurn,
      savedBanner,
      errorMsg,
      updatedAtMs: Date.now(),
    });
  }, [
    accent,
    activeDrill.id,
    autoSpeak,
    currentTopic,
    drillResult,
    errorMsg,
    lastDrillAudio,
    pendingDrillAttempt,
    pendingRecordedTurn,
    pendingRetryDrill,
    pendingRetryTurn,
    practiceFocus,
    retainTranscript,
    savedBanner,
    savedSessionKey,
    starterLoading,
    student.uid,
    studentCefr,
    studioMode,
    turns,
    voiceSpeedMode,
  ]);

  useEffect(() => {
    isUnmountedRef.current = false;
    ensureSpeechController();
    if (!hasAutoStartedRef.current) {
      hasAutoStartedRef.current = true;
      if (initialSnap && (initialSnap.turns.length > 0 || initialSnap.drillResult || initialSnap.pendingRetryDrill)) {
        conversationIdRef.current = initialSnap.sessionId;
        sessionStartMsRef.current = initialSnap.startedAtMs;
        lastTurnFailedRef.current = initialSnap.lastTurnFailed;
        setStarterLoading(false);
      } else {
        const recovered = loadSpeakingDraft(student.uid);
        if (recovered) {
          conversationIdRef.current = recovered.sessionId;
          sessionStartMsRef.current = recovered.startedAtMs;
          lastTurnFailedRef.current = recovered.lastTurnFailed;
          setCurrentTopic(recovered.currentTopic);
          setAccent(recovered.accent);
          setTurns(recovered.turns);
          setSavedSessionKey(recovered.savedSessionKey);
          setRetainTranscript(recovered.retainTranscript);
          setStarterLoading(false);
          const hasUnsavedStudentWork =
            recovered.turns.some((t) => t.role === 'student' && t.feedback) &&
            !recovered.savedSessionKey;
          if (hasUnsavedStudentWork) {
            setSavedBanner(
              'Restored your active speaking session from local device storage so no work was lost.'
            );
          }
        } else {
          void startFreshConversation({ speakOpening: false });
        }
      }
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void flushPendingSpeakingSyncs();
      }
    }
    return () => {
      isUnmountedRef.current = true;
      cancelledRecordingRef.current = true;
      cancelledDrillRecordingRef.current = true;
      startingMicRef.current = false;
      if (latestDraftRef.current && latestDraftRef.current.turns.length > 0) {
        saveSpeakingDraft(student.uid, {
          ...latestDraftRef.current,
          updatedAtMs: Date.now(),
        });
      }
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (drillTimerRef.current) window.clearInterval(drillTimerRef.current);
      if (completeStageTimerRef.current) window.clearTimeout(completeStageTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.ondataavailable = null;
          mediaRecorderRef.current.onerror = null;
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {}
        mediaRecorderRef.current = null;
      }
      stopMediaStreamTracks();
      cleanupMicAudioNodes();
      stopMicWaveformMonitor();
      if (starterAbortRef.current) {
        starterAbortRef.current.abort();
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      stopAllPlayback();
      speechCtrlRef.current?.destroy();
      speechCtrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (starterLoading || turns.length === 0) return;
    const timer = window.setTimeout(() => {
      saveSpeakingDraft(student.uid, {
        sessionId: conversationIdRef.current,
        studentUid: student.uid,
        startedAtMs: sessionStartMsRef.current,
        currentTopic,
        cefrLevel: studentCefr,
        accent,
        turns,
        savedSessionKey,
        retainTranscript,
        lastTurnFailed: lastTurnFailedRef.current,
        updatedAtMs: Date.now(),
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    accent,
    currentTopic,
    retainTranscript,
    savedSessionKey,
    starterLoading,
    student.uid,
    studentCefr,
    turns,
  ]);

  useEffect(() => {
    if (threadScrollRef.current) {
      threadScrollRef.current.scrollTop = threadScrollRef.current.scrollHeight;
    }
  }, [turns, recording, aiLoading, keyboardLayout.keyboardOpen]);

  // Adapt conversation height cleanly when the mobile soft keyboard opens or closes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastWidth = window.innerWidth;
    let blurTimer: number | null = null;

    const syncViewportMetrics = () => {
      const width = window.innerWidth;
      const innerH = window.innerHeight;
      if (Math.abs(width - lastWidth) > 40) {
        lastWidth = width;
        baselineViewportHeightRef.current = innerH;
      } else if (innerH > baselineViewportHeightRef.current) {
        baselineViewportHeightRef.current = innerH;
      }

      const vvHeight = window.visualViewport?.height ?? innerH;
      const isInputFocused =
        Boolean(typedInputRef.current) &&
        document.activeElement === typedInputRef.current;

      const open = isMobileKeyboardLikelyOpen({
        viewportWidth: width,
        visualViewportHeight: vvHeight,
        baselineViewportHeight: baselineViewportHeightRef.current,
        isInputFocused,
      });

      setKeyboardLayout({
        keyboardOpen: open,
        viewportHeight: vvHeight,
        isCompactScreen: width < 640,
      });
    };

    const handleFocusChange = () => {
      if (blurTimer) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (document.activeElement === typedInputRef.current) {
        syncViewportMetrics();
        return;
      }
      blurTimer = window.setTimeout(syncViewportMetrics, 120);
    };

    syncViewportMetrics();
    window.addEventListener('resize', syncViewportMetrics);
    window.visualViewport?.addEventListener('resize', syncViewportMetrics);
    document.addEventListener('focusin', handleFocusChange);
    document.addEventListener('focusout', handleFocusChange);

    return () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      window.removeEventListener('resize', syncViewportMetrics);
      window.visualViewport?.removeEventListener('resize', syncViewportMetrics);
      document.removeEventListener('focusin', handleFocusChange);
      document.removeEventListener('focusout', handleFocusChange);
    };
  }, []);

  // Drive responsive waveform levels from AnalyserNode while recording
  useEffect(() => {
    if (!recording && !drillRecording) {
      setWaveformBars([...IDLE_WAVEFORM_LEVELS]);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setWaveformBars([...IDLE_WAVEFORM_LEVELS]);
      return;
    }

    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    const intervalId = window.setInterval(() => {
      const analyser = micAnalyserRef.current;
      if (analyser) {
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(freqBuf);
        setWaveformBars(computeWaveformBarLevels(freqBuf, DEFAULT_WAVEFORM_BAR_COUNT));
      } else {
        setWaveformBars([...IDLE_WAVEFORM_LEVELS]);
      }
    }, 55);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [recording, drillRecording]);

  const studentTurns = useMemo(
    () => turns.filter((t) => t.role === 'student' && t.feedback),
    [turns]
  );

  const rollingScores = useMemo(() => {
    if (studentTurns.length === 0) return null;
    const sum = studentTurns.reduce(
      (acc, t) => ({
        grammar: acc.grammar + (t.feedback?.grammarScore ?? 0),
        vocabulary: acc.vocabulary + (t.feedback?.vocabularyScore ?? 0),
        pronunciation: acc.pronunciation + (t.feedback?.pronunciationScore ?? 0),
        fluency: acc.fluency + (t.feedback?.fluencyScore ?? 0),
        overall: acc.overall + (t.feedback?.overallScore ?? 0),
      }),
      { grammar: 0, vocabulary: 0, pronunciation: 0, fluency: 0, overall: 0 }
    );
    const n = studentTurns.length;
    return {
      grammar: Math.round(sum.grammar / n),
      vocabulary: Math.round(sum.vocabulary / n),
      pronunciation: Math.round(sum.pronunciation / n),
      fluency: Math.round(sum.fluency / n),
      overall: Math.round(sum.overall / n),
    };
  }, [studentTurns]);

  const handleToggleVoicePause = (playbackId: string) => {
    if (voicePlayback.id !== playbackId || voicePlayback.status === 'idle') {
      return;
    }
    if (pcmPlayerRef.current) {
      if (voicePlayback.status === 'playing') {
        pcmPlayerRef.current.pause();
        setVoicePlayback({ id: playbackId, status: 'paused' });
      } else {
        pcmPlayerRef.current.resume();
        setVoicePlayback({ id: playbackId, status: 'playing' });
      }
      return;
    }
    if (audioElRef.current) {
      if (voicePlayback.status === 'playing') {
        audioElRef.current.pause();
        setVoicePlayback({ id: playbackId, status: 'paused' });
      } else {
        void audioElRef.current.play().catch(() => {});
        setVoicePlayback({ id: playbackId, status: 'playing' });
      }
      return;
    }
    if (speechCtrlRef.current && speechTargetIdRef.current === playbackId) {
      speechCtrlRef.current.togglePause();
    }
  };

  const handleSeekPlayback = useCallback(
    (playbackId: string, seconds: number) => {
      if (voicePlayback.id !== playbackId || !audioElRef.current) return;
      const audio = audioElRef.current;
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const clamped = dur > 0 ? Math.max(0, Math.min(dur, seconds)) : Math.max(0, seconds);
      try {
        audio.currentTime = clamped;
        setPlaybackProgress((prev) =>
          prev.id === playbackId ? { ...prev, currentTime: clamped } : prev
        );
      } catch {}
    },
    [voicePlayback.id]
  );

  const NATURAL_FALLBACK_REPLIES = useMemo(
    () => [
      'Hmm, I see why you\'d say that, but couldn\'t the opposite happen in some situations?',
      'Wait, really? What makes you lean toward that conclusion?',
      'Fair point, though I kind of look at it from another angle—what happens if things don\'t go as planned?',
      'I\'m not entirely convinced on that one. How would you justify that to someone who strongly disagrees?',
      'That\'s one perspective, but couldn\'t you also argue the exact reverse?',
      'Interesting thought, though I wonder if that holds up in practice. Can you walk me through your reasoning?',
      'See, I might push back a little on that—what led you to that viewpoint?',
      'I can see that side of it, but what would you say to someone who sees it completely differently?',
      'Honestly, that sounds like a tough tradeoff. Do you really think the benefits outweigh the downsides?',
    ],
    []
  );

  const getRandomNaturalReply = useCallback(() => {
    return NATURAL_FALLBACK_REPLIES[
      Math.floor(Math.random() * NATURAL_FALLBACK_REPLIES.length)
    ];
  }, [NATURAL_FALLBACK_REPLIES]);

  const normalizeTurnFeedback = (
    feedback: Partial<SpeakingTurnFeedback>
  ): SpeakingTurnFeedback => {
    const replyClean = (feedback.assistantReply || '').trim();
    const followClean = (feedback.followUpQuestion || '').trim();
    const assistantFullText =
      (followClean && !replyClean.toLowerCase().includes(followClean.toLowerCase())
        ? `${replyClean} ${followClean}`.trim()
        : replyClean) || getRandomNaturalReply();
    return {
      assistantReply: replyClean || assistantFullText,
      followUpQuestion: followClean,
      topicLabel: feedback.topicLabel?.trim() || currentTopic || 'Live Conversation',
      grammarFeedback:
        feedback.grammarFeedback || 'Clear phrasing and conversational control.',
      correctedSentence: feedback.correctedSentence || '',
      vocabularyUpgrade:
        feedback.vocabularyUpgrade || 'Keep using natural everyday expressions.',
      pronunciationTip:
        feedback.pronunciationTip ||
        'Maintain steady stress and rhythm across clauses.',
      grammarScore:
        typeof feedback.grammarScore === 'number' ? feedback.grammarScore : 84,
      vocabularyScore:
        typeof feedback.vocabularyScore === 'number' ? feedback.vocabularyScore : 84,
      pronunciationScore:
        typeof feedback.pronunciationScore === 'number'
          ? feedback.pronunciationScore
          : 84,
      fluencyScore:
        typeof feedback.fluencyScore === 'number' ? feedback.fluencyScore : 85,
      overallScore:
        typeof feedback.overallScore === 'number' ? feedback.overallScore : 84,
    };
  };

  const processSpeakingTurn = async (params: {
    userMessage?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    if (turnInFlightRef.current) return;
    const spokenText = (params.userMessage || '').trim();
    if (params.audioBase64) {
      const audioCheck = validateBase64AudioPayload(params.audioBase64);
      if (audioCheck.ok === false && !spokenText) {
        setErrorMsg(audioCheck.error);
        setMicRetryTarget('conversation');
        return;
      }
    }
    if (!params.audioBase64 && !spokenText) {
      setErrorMsg('Please record a voice message or type your response before sending.');
      setMicRetryTarget('conversation');
      return;
    }

    turnInFlightRef.current = true;
    clearProcessingCompleteTimer();
    setProcessingStage(params.audioBase64 ? 'uploading' : 'analyzing');
    setErrorMsg(null);
    setMicRetryTarget(null);
    setPendingRetryTurn(null);
    setAiLoading(true);
    const tempStudentId = `stu-opt-${Date.now()}`;

    if (spokenText) {
      setTurns((prev) => [
        ...prev,
        {
          id: tempStudentId,
          role: 'student',
          text: spokenText,
          studentAudioBase64: params.audioBase64 || null,
          studentAudioMimeType: params.mimeType || null,
        },
      ]);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const history = turns
        .map((t) => ({
          role: t.role,
          text: t.text,
        }))
        .slice(-6);

      const turnPayload = {
        cefrLevel: studentCefr,
        accent,
        userMessage: spokenText || undefined,
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
        includeVoiceAudio: false,
        includeVoiceStream: voiceSpeedMode === 'studio' && autoSpeak,
        currentTopic,
        avoidTopics: loadRecentTopics(student.uid),
        turnCount: studentTurns.length + 1,
        history,
      };

      const activeConvId = conversationIdRef.current;
      const turnIdempotencyKey = createIdempotencyKey('spkturn');
      let streamedReplyReceived = false;
      let streamedAssistantId = `ai-${Date.now() + 1}`;
      let streamedReplyText = '';
      let streamPlayer: PcmStreamPlayer | null = null;
      activeStreamedTurnIdRef.current = null;

      let streamCompleted = false;
      let streamAudioFinalized = false;
      try {
        streamCompleted = await sendSpeakingTurnStream(
          turnPayload,
          {
            onStage: (stage) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return;
              setProcessingStage((prev) => (prev === 'complete' ? prev : stage));
            },
            onTranscript: (transcript) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return;
              const clean = transcript.trim();
              if (!clean) return;
              setProcessingStage((prev) => (prev === 'complete' ? prev : 'generating'));
              setTurns((prev) => {
                if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return prev;
                const idx = prev.findIndex((t) => t.id === tempStudentId);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = {
                    ...next[idx],
                    text: clean,
                  };
                  return next;
                }
                return [
                  ...prev,
                  {
                    id: tempStudentId,
                    role: 'student',
                    text: clean,
                    studentAudioBase64: params.audioBase64 || null,
                    studentAudioMimeType: params.mimeType || null,
                  },
                ];
              });
            },
            onReply: ({ transcript, assistantReply, followUpQuestion }) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return;
              streamedReplyReceived = true;
              streamedAssistantId = `ai-${Date.now() + 1}`;
              activeStreamedTurnIdRef.current = streamedAssistantId;
              const replyClean = assistantReply.trim();
              const followClean = followUpQuestion.trim();
              streamedReplyText =
                (followClean &&
                !replyClean.toLowerCase().includes(followClean.toLowerCase())
                  ? `${replyClean} ${followClean}`.trim()
                  : replyClean) || getRandomNaturalReply();

              setProcessingStage((prev) => (prev === 'complete' ? prev : 'generating'));
              setAiLoading(false);
              setTurns((prev) => {
                if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return prev;
                const stuText = transcript.trim() || spokenText || 'Transcribing speech...';
                const assistantTurn: ChatTurn = {
                  id: streamedAssistantId,
                  role: 'assistant',
                  text: streamedReplyText,
                  audioWavBase64: null,
                };
                const existingIdx = prev.findIndex((t) => t.id === tempStudentId);
                if (existingIdx >= 0) {
                  const next = [...prev];
                  next[existingIdx] = {
                    ...next[existingIdx],
                    text: stuText,
                    studentAudioBase64: params.audioBase64 || next[existingIdx].studentAudioBase64 || null,
                    studentAudioMimeType: params.mimeType || next[existingIdx].studentAudioMimeType || null,
                  };
                  next.push(assistantTurn);
                  return next;
                }
                return [
                  ...prev,
                  {
                    id: tempStudentId,
                    role: 'student',
                    text: stuText,
                    studentAudioBase64: params.audioBase64 || null,
                    studentAudioMimeType: params.mimeType || null,
                  },
                  assistantTurn,
                ];
              });

              if (autoSpeak && streamedReplyText && !controller.signal.aborted && conversationIdRef.current === activeConvId) {
                if (voiceSpeedMode === 'studio') {
                  stopAllPlayback();
                  const player = new PcmStreamPlayer(24000);
                  streamPlayer = player;
                  pcmPlayerRef.current = player;
                  setVoicePlayback({ id: streamedAssistantId, status: 'playing' });
                  const targetId = streamedAssistantId;
                  const replyTextSnapshot = streamedReplyText;
                  player.onEnded(() => {
                    if (pcmPlayerRef.current === player) {
                      pcmPlayerRef.current = null;
                      setVoicePlayback((prev) =>
                        prev.id === targetId ? { id: null, status: 'idle' } : prev
                      );
                    }
                  });
                  player.onPlaybackBlocked(() => {
                    if (
                      controller.signal.aborted ||
                      conversationIdRef.current !== activeConvId ||
                      pcmPlayerRef.current !== player
                    ) {
                      return;
                    }
                    streamAudioFinalized = true;
                    const wav = player.buildWavBase64();
                    player.stop();
                    if (pcmPlayerRef.current === player) {
                      pcmPlayerRef.current = null;
                    }
                    if (streamPlayer === player) {
                      streamPlayer = null;
                    }
                    if (wav) {
                      setTurns((prev) =>
                        prev.map((t) =>
                          t.id === targetId ? { ...t, audioWavBase64: wav } : t
                        )
                      );
                      playAssistantVoice(replyTextSnapshot, wav, targetId);
                    } else {
                      void playStreamedNeuralSpeech(
                        replyTextSnapshot,
                        targetId,
                        controller.signal,
                        (fetchedWav) => {
                          if (
                            controller.signal.aborted ||
                            conversationIdRef.current !== activeConvId
                          ) {
                            return;
                          }
                          setTurns((prev) =>
                            prev.map((t) =>
                              t.id === targetId ? { ...t, audioWavBase64: fetchedWav } : t
                            )
                          );
                        },
                        true
                      );
                    }
                  });
                } else {
                  playAssistantVoice(streamedReplyText, null, streamedAssistantId);
                }
              }
            },
            onAudioChunk: (pcmB64) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                if (streamPlayer) {
                  streamPlayer.stop();
                  if (pcmPlayerRef.current === streamPlayer) pcmPlayerRef.current = null;
                  streamPlayer = null;
                }
                return;
              }
              if (
                streamPlayer &&
                pcmPlayerRef.current === streamPlayer &&
                !controller.signal.aborted
              ) {
                streamPlayer.enqueueBase64(pcmB64);
              }
            },
            onCachedWav: (wav) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                if (streamPlayer) {
                  streamPlayer.stop();
                  if (pcmPlayerRef.current === streamPlayer) pcmPlayerRef.current = null;
                  streamPlayer = null;
                }
                return;
              }
              streamAudioFinalized = true;
              if (streamPlayer) {
                streamPlayer.stop();
                if (pcmPlayerRef.current === streamPlayer) {
                  pcmPlayerRef.current = null;
                }
                streamPlayer = null;
              }
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === streamedAssistantId ? { ...t, audioWavBase64: wav } : t
                )
              );
              if (autoSpeak && streamedReplyText && !controller.signal.aborted && conversationIdRef.current === activeConvId) {
                playAssistantVoice(streamedReplyText, wav, streamedAssistantId);
              }
            },
            onAudioEnd: () => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                if (streamPlayer) {
                  streamPlayer.stop();
                  if (pcmPlayerRef.current === streamPlayer) pcmPlayerRef.current = null;
                  streamPlayer = null;
                }
                return;
              }
              streamAudioFinalized = true;
              if (!streamPlayer) return;
              streamPlayer.markStreamComplete();
              const wav = streamPlayer.buildWavBase64();
              if (wav && conversationIdRef.current === activeConvId) {
                setTurns((prev) =>
                  prev.map((t) =>
                    t.id === streamedAssistantId ? { ...t, audioWavBase64: wav } : t
                  )
                );
              }
            },
            onAudioFallback: () => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                if (streamPlayer) {
                  streamPlayer.stop();
                  if (pcmPlayerRef.current === streamPlayer) pcmPlayerRef.current = null;
                  streamPlayer = null;
                }
                return;
              }
              streamAudioFinalized = true;
              if (streamPlayer?.hasAudio()) {
                // Partial neural PCM already started playing; finish it instead of
                // interrupting and repeating the entire sentence from the beginning.
                streamPlayer.markStreamComplete();
                const wav = streamPlayer.buildWavBase64();
                if (wav && conversationIdRef.current === activeConvId) {
                  setTurns((prev) =>
                    prev.map((t) =>
                      t.id === streamedAssistantId ? { ...t, audioWavBase64: wav } : t
                    )
                  );
                }
                return;
              }
              if (streamPlayer) {
                streamPlayer.stop();
                if (pcmPlayerRef.current === streamPlayer) {
                  pcmPlayerRef.current = null;
                }
                streamPlayer = null;
              }
              if (
                autoSpeak &&
                streamedReplyText &&
                !controller.signal.aborted &&
                conversationIdRef.current === activeConvId
              ) {
                const targetId = streamedAssistantId;
                void playStreamedNeuralSpeech(
                  streamedReplyText,
                  targetId,
                  controller.signal,
                  (wav) => {
                    if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                      return;
                    }
                    setTurns((prev) =>
                      prev.map((t) =>
                        t.id === targetId ? { ...t, audioWavBase64: wav } : t
                      )
                    );
                  },
                  true
                );
              }
            },
            onFeedback: ({ transcript, feedback, webSources }) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return;
              if (feedback.topicLabel) {
                const nextTopic = feedback.topicLabel.trim();
                if (nextTopic && nextTopic !== currentTopic) {
                  setCurrentTopic(nextTopic);
                  saveRecentTopic(student.uid, nextTopic);
                }
              }
              lastTurnFailedRef.current = false;
              const normalizedFeedback = normalizeTurnFeedback(feedback);
              const validSources = sanitizeWebSources(webSources);
              setTurns((prev) =>
                prev.map((t) => {
                  if (t.id === tempStudentId) {
                    return {
                      ...t,
                      text: transcript.trim() || t.text,
                      feedback: normalizedFeedback,
                    };
                  }
                  if (t.id === streamedAssistantId && validSources.length > 0) {
                    return {
                      ...t,
                      webSources: validSources,
                    };
                  }
                  return t;
                })
              );
            },
            onDone: () => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return;
              activeStreamedTurnIdRef.current = null;
              markProcessingComplete();
            },
          },
          controller.signal,
          turnIdempotencyKey
        );
      } catch (streamErr) {
        if (
          controller.signal.aborted ||
          (streamErr as Error)?.name === 'AbortError' ||
          (streamErr instanceof ApiHttpError && isNonRetryableStreamStatus(streamErr.status))
        ) {
          throw streamErr;
        }
        console.warn(
          'Streaming speaking turn error, seamlessly falling back to REST turn:',
          streamErr
        );
        streamCompleted = false;
      }

      if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
        if (streamPlayer) {
          (streamPlayer as PcmStreamPlayer).stop();
          if (pcmPlayerRef.current === streamPlayer) {
            pcmPlayerRef.current = null;
          }
          streamPlayer = null;
        }
        return;
      }

      if (streamCompleted || streamedReplyReceived) {
        activeStreamedTurnIdRef.current = null;
        markProcessingComplete();
        if (streamPlayer && !streamAudioFinalized) {
          const activePlayer: PcmStreamPlayer = streamPlayer;
          if (activePlayer.hasAudio() && !controller.signal.aborted) {
            activePlayer.markStreamComplete();
            const wav = activePlayer.buildWavBase64();
            if (wav && conversationIdRef.current === activeConvId && !controller.signal.aborted) {
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === streamedAssistantId ? { ...t, audioWavBase64: wav } : t
                )
              );
            }
          } else {
            activePlayer.stop();
            if (pcmPlayerRef.current === activePlayer) {
              pcmPlayerRef.current = null;
            }
            if (
              autoSpeak &&
              streamedReplyText &&
              !controller.signal.aborted &&
              conversationIdRef.current === activeConvId
            ) {
              const targetId = streamedAssistantId;
              void playStreamedNeuralSpeech(
                streamedReplyText,
                targetId,
                controller.signal,
                (wav) => {
                  if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                    return;
                  }
                  setTurns((prev) =>
                    prev.map((t) =>
                      t.id === targetId ? { ...t, audioWavBase64: wav } : t
                    )
                  );
                },
                true
              );
            }
          }
        }
        return;
      }

      if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
        return;
      }

      setProcessingStage('analyzing');
      const res = await sendSpeakingTurn(
        {
          cefrLevel: studentCefr,
          accent,
          userMessage: spokenText || undefined,
          audioBase64: params.audioBase64,
          mimeType: params.mimeType,
          includeVoiceAudio: autoSpeak,
          currentTopic,
          avoidTopics: loadRecentTopics(student.uid),
          turnCount: studentTurns.length + 1,
          history,
        },
        1,
        controller.signal,
        turnIdempotencyKey
      );

      if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
        return;
      }

      setProcessingStage('generating');
      const feedback = res?.feedback;
      if (!feedback || typeof feedback !== 'object') {
        throw new Error('AI Coach returned an incomplete response. Please click Retry.');
      }

      if (feedback.topicLabel) {
        const nextTopic = feedback.topicLabel.trim();
        if (nextTopic && nextTopic !== currentTopic) {
          setCurrentTopic(nextTopic);
          saveRecentTopic(student.uid, nextTopic);
        }
      }

      lastTurnFailedRef.current = false;
      const normalizedFeedback = normalizeTurnFeedback(feedback);
      const replyClean = normalizedFeedback.assistantReply;
      const followClean = normalizedFeedback.followUpQuestion;
      const assistantFullText =
        (followClean && !replyClean.toLowerCase().includes(followClean.toLowerCase())
          ? `${replyClean} ${followClean}`.trim()
          : replyClean) || getRandomNaturalReply();

      if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
        return;
      }

      const assistantTurnId = `ai-${Date.now() + 1}`;
      activeStreamedTurnIdRef.current = assistantTurnId;
      setTurns((prev) => {
        if (controller.signal.aborted || conversationIdRef.current !== activeConvId) return prev;
        const studentTurn: ChatTurn = {
          id: tempStudentId,
          role: 'student',
          text: res.transcript || spokenText || 'Voice message',
          feedback: normalizedFeedback,
          studentAudioBase64: params.audioBase64 || null,
          studentAudioMimeType: params.mimeType || null,
        };
        const validSources = sanitizeWebSources(res.webSources);
        const assistantTurn: ChatTurn = {
          id: assistantTurnId,
          role: 'assistant',
          text: assistantFullText,
          audioWavBase64: res.audioWavBase64 || null,
          ...(validSources.length > 0 ? { webSources: validSources } : {}),
        };

        const existingIdx = prev.findIndex((t) => t.id === tempStudentId);
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = studentTurn;
          next.push(assistantTurn);
          return next;
        }
        return [...prev, studentTurn, assistantTurn];
      });
      activeStreamedTurnIdRef.current = null;
      markProcessingComplete();

      if (autoSpeak && !controller.signal.aborted && conversationIdRef.current === activeConvId) {
        if (!res.audioWavBase64 && voiceSpeedMode === 'studio' && assistantFullText) {
          void playStreamedNeuralSpeech(
            assistantFullText,
            assistantTurnId,
            controller.signal,
            (wav) => {
              if (controller.signal.aborted || conversationIdRef.current !== activeConvId) {
                return;
              }
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === assistantTurnId ? { ...t, audioWavBase64: wav } : t
                )
              );
            }
          );
        } else {
          playAssistantVoice(assistantFullText, res.audioWavBase64, assistantTurnId);
        }
      }
    } catch (err) {
      clearProcessingCompleteTimer();
      setProcessingStage(null);
      if ((err as Error).name !== 'AbortError') {
        console.warn('Speaking turn request failed:', err);
        lastTurnFailedRef.current = true;
        setPendingRetryTurn({
          userMessage: spokenText || undefined,
          audioBase64: params.audioBase64,
          mimeType: params.mimeType,
        });
        const offlineFailure = isNetworkOrOfflineError(err);
        const browserOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        const rateLimitSuffix =
          err instanceof ApiHttpError &&
          err.status === 429 &&
          err.retryAfterSeconds &&
          !/wait|retry|second/i.test(err.message)
            ? ` Please wait ~${err.retryAfterSeconds}s before retrying.`
            : '';
        setErrorMsg(
          browserOffline
            ? 'Connection lost before your message reached the AI Coach. Your conversation state is safely preserved on this device—retry once online.'
            : offlineFailure
              ? 'Could not reach the AI Coach right now. Your conversation state is safely preserved on this device—click Retry to resend.'
              : err instanceof Error
                ? `${err.message}${rateLimitSuffix}`
                : 'Unable to reach AI Speaking Assistant.'
        );
        if (spokenText) {
          setTurns((prev) => prev.filter((t) => t.id !== tempStudentId));
          setTypedInput((prev) => prev || spokenText);
        }
      }
    } finally {
      activeStreamedTurnIdRef.current = null;
      turnInFlightRef.current = false;
      setAiLoading(false);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const startMicWaveformMonitor = (stream: MediaStream) => {
    stopMicWaveformMonitor();
    isRecordingRef.current = true;

    // Use a read-only AnalyserNode at the browser/device's native sample rate strictly
    // for waveform visualization. Never run window.SpeechRecognition or a 16kHz
    // ScriptProcessorNode->destination graph concurrently with MediaRecorder, as doing so
    // degrades iOS Safari / Android Chrome microphone audio capture.
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : undefined;

    if (!AudioCtx) {
      return;
    }

    try {
      const audioCtx = createCompatibleAudioContext(AudioCtx);
      micAudioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      micSourceRef.current = source;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      micAnalyserRef.current = analyser;
    } catch {
      micAnalyserRef.current = null;
    }
  };

  const startConversationRecording = async () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    if (isRecordingRef.current || startingMicRef.current || aiLoading || starterLoading) {
      return;
    }
    const sessionToken = tryBeginRecordingSession('speaking-conversation');
    if (!sessionToken) {
      return;
    }
    recordingSessionTokenRef.current = sessionToken;
    startingMicRef.current = true;
    setStartingMic(true);

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    clearProcessingCompleteTimer();
    setProcessingStage(null);
    setErrorMsg(null);
    setMicRetryTarget(null);
    setPendingRecordedTurn(null);
    manualStopRequestedRef.current = false;
    cancelledRecordingRef.current = false;
    maxDurationReachedRef.current = false;
    recordSecondsRef.current = 0;
    stopAllPlayback();

    try {
      isRecordingRef.current = true;
      const stream = await acquireValidatedMicrophoneStream();
      if (
        isUnmountedRef.current ||
        cancelledRecordingRef.current ||
        recordingSessionTokenRef.current !== sessionToken
      ) {
        releaseMediaStream(stream);
        endRecordingSession(sessionToken);
        if (recordingSessionTokenRef.current === sessionToken) {
          recordingSessionTokenRef.current = null;
        }
        isRecordingRef.current = false;
        return;
      }

      activeStreamRef.current = stream;
      const { recorder, mimeType } = createSupportedMediaRecorder(stream);
      chunksRef.current = [];
      let recorderErrorCaptured = false;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      const stopLiveCaptureAndTracks = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        cleanupMicAudioNodes();
        stopMediaStreamTracks();
      };

      trackInterruptionCleanupRef.current = attachStreamInterruptionListener(stream, () => {
        if (!isRecordingRef.current || cancelledRecordingRef.current) return;
        manualStopRequestedRef.current = false;
        isRecordingRef.current = false;
        setRecording(false);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            stopLiveCaptureAndTracks();
            stopMicWaveformMonitor();
            setErrorMsg(
              'Microphone connection was interrupted. Reconnect your microphone and click Retry Mic.'
            );
            setMicRetryTarget('conversation');
          }
        } else {
          stopLiveCaptureAndTracks();
        }
      });

      startMicWaveformMonitor(stream);

      const handleStopOrError = (fromError: boolean) => {
        const wasManualStop = fromError ? false : manualStopRequestedRef.current;
        const wasCancelled = cancelledRecordingRef.current;
        const reachedMax = maxDurationReachedRef.current;
        const capturedSeconds = recordSecondsRef.current;
        manualStopRequestedRef.current = false;
        maxDurationReachedRef.current = false;
        isRecordingRef.current = false;
        setRecording(false);

        stopLiveCaptureAndTracks();

        const finalizeRecordingStop = async () => {
          stopMicWaveformMonitor();
          const mime = recorder.mimeType || mimeType || 'audio/webm';
          const capturedChunks = chunksRef.current;
          chunksRef.current = [];
          const blob =
            capturedChunks.length > 0 ? new Blob(capturedChunks, { type: mime }) : null;

          const preEval = evaluateRecordingStop({
            manualStopRequested: wasManualStop,
            cancelled: wasCancelled,
            maxDurationReached: reachedMax,
            hasContent: Boolean(blob && blob.size > 0),
          });

          if (preEval.reason === 'cancelled') {
            clearProcessingCompleteTimer();
            setProcessingStage(null);
            return;
          }

          if (wasManualStop) {
            clearProcessingCompleteTimer();
            setProcessingStage('uploading');
          }

          let encodedAudio:
            | { ok: true; audioBase64: string; mimeType: string }
            | { ok: false; reason: string; error: string } = {
            ok: false,
            reason: 'empty',
            error: 'Recording was empty.',
          };
          if (blob && blob.size > 0) {
            encodedAudio = await encodeValidatedAudioBlobToBase64(blob, mime);
          }

          const hasValidAudio = encodedAudio.ok === true;
          const evaluation = evaluateRecordingStop({
            manualStopRequested: wasManualStop,
            cancelled: wasCancelled,
            maxDurationReached: reachedMax,
            hasContent: hasValidAudio,
          });

          if (!encodedAudio.ok) {
            clearProcessingCompleteTimer();
            setProcessingStage(null);
            if (evaluation.reason === 'interrupted' || fromError) {
              setErrorMsg(
                'Microphone recording was interrupted before clear speech was captured. Click Retry Mic to try again.'
              );
            } else if (blob && blob.size > 0) {
              setErrorMsg(encodedAudio.error);
            } else {
              setErrorMsg(
                'Could not detect clear speech in your recording. Speak into your microphone and try again, or type below.'
              );
            }
            setMicRetryTarget('conversation');
            return;
          }

          if (evaluation.shouldAutoSubmit) {
            // Audio-first pure STT pipeline: never inject client preview text when audio is present
            void processSpeakingTurn({
              audioBase64: encodedAudio.audioBase64,
              mimeType: encodedAudio.mimeType,
            });
            return;
          }

          clearProcessingCompleteTimer();
          setProcessingStage(null);
          // Never auto-send when the user did not explicitly click Stop & Send
          const pauseReason: 'interrupted' | 'max-duration' =
            evaluation.reason === 'max-duration' ? 'max-duration' : 'interrupted';
          setPendingRecordedTurn({
            audioBase64: encodedAudio.audioBase64,
            mimeType: encodedAudio.mimeType,
            durationSeconds: capturedSeconds,
            reason: pauseReason,
          });
        };

        void finalizeRecordingStop();
      };

      recorder.onerror = () => {
        if (recorderErrorCaptured) return;
        recorderErrorCaptured = true;
        handleStopOrError(true);
      };

      recorder.onstop = () => {
        if (recorderErrorCaptured) return;
        handleStopOrError(false);
      };

      mediaRecorderRef.current = recorder;
      const timesliceMs = getRecommendedRecorderTimesliceMs(mimeType);
      if (typeof timesliceMs === 'number') {
        recorder.start(timesliceMs);
      } else {
        recorder.start();
      }
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          const next = s + 1;
          recordSecondsRef.current = next;
          // Pause safely at 180s without auto-sending so the user always decides when to send
          if (next >= 180) {
            maxDurationReachedRef.current = true;
            window.setTimeout(() => {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
              }
            }, 0);
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      console.warn('Microphone capture error:', err);
      isRecordingRef.current = false;
      manualStopRequestedRef.current = false;
      chunksRef.current = [];
      stopMicWaveformMonitor();
      stopMediaStreamTracks();
      setErrorMsg(getMicErrorMessage(err));
      setMicRetryTarget('conversation');
    } finally {
      startingMicRef.current = false;
      if (!isUnmountedRef.current) {
        setStartingMic(false);
      }
    }
  };

  const stopConversationRecording = () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    manualStopRequestedRef.current = true;
    cancelledRecordingRef.current = false;
    isRecordingRef.current = false;
    clearProcessingCompleteTimer();
    setProcessingStage('uploading');
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupMicAudioNodes();
        stopMediaStreamTracks();
      }
    } else {
      cleanupMicAudioNodes();
      stopMediaStreamTracks();
    }
    setRecording(false);
  };

  const cancelConversationRecording = useCallback(() => {
    cancelledRecordingRef.current = true;
    manualStopRequestedRef.current = false;
    maxDurationReachedRef.current = false;
    isRecordingRef.current = false;
    startingMicRef.current = false;
    setStartingMic(false);
    clearProcessingCompleteTimer();
    setProcessingStage(null);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onerror = null;
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    chunksRef.current = [];
    setRecording(false);
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    setPendingRecordedTurn(null);
    setMicRetryTarget(null);
    stopMicWaveformMonitor();
    stopMediaStreamTracks();
    cleanupMicAudioNodes();
  }, [cleanupMicAudioNodes, clearProcessingCompleteTimer, stopMediaStreamTracks, stopMicWaveformMonitor]);

  const handleSendTypedTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    const cleaned = typedInput.trim();
    if (!cleaned || aiLoading || starterLoading) return;
    setTypedInput('');
    await processSpeakingTurn({ userMessage: cleaned });
  };

  const currentSaveKey =
    studentTurns.length > 0
      ? `${conversationIdRef.current}_t${studentTurns.length}`
      : null;
  const isCurrentSessionSaved = Boolean(
    currentSaveKey && savedSessionKey === currentSaveKey
  );

  const buildSessionRecordPayload = (
    status: SpeakingSessionStatus,
    requestId: string
  ): PendingSpeakingSyncItem => {
    const durationSeconds = Math.max(
      0,
      Math.min(
        LIMITS.SPEAKING_DURATION_MAX,
        Math.round((Date.now() - sessionStartMsRef.current) / 1000)
      )
    );
    const lastFeedback = studentTurns[studentTurns.length - 1]?.feedback;
    const summaryFeedback =
      lastFeedback?.grammarFeedback ||
      (status === 'completed'
        ? 'Completed autonomous AI live conversation practice.'
        : status === 'failed'
          ? 'Speaking session encountered a connectivity or processing failure.'
          : 'Speaking session paused before completion.');
    const fullFeedback = [
      lastFeedback?.grammarFeedback,
      lastFeedback?.vocabularyUpgrade,
      lastFeedback?.pronunciationTip,
    ]
      .filter(Boolean)
      .join(' · ') || summaryFeedback;

    const sessionTitle =
      currentTopic && currentTopic.trim().length >= 2
        ? currentTopic.trim()
        : 'Autonomous AI Conversation';

    const sessionId = sanitizeId(`spk_${student.uid}_${conversationIdRef.current}`);

    return {
      sessionId,
      studentUid: student.uid,
      scenarioId: conversationIdRef.current,
      scenarioTitle: sessionTitle,
      scenarioType: 'everyday',
      cefrLevel: studentCefr,
      accent,
      turnsCount: studentTurns.length,
      startedAtMs: sessionStartMsRef.current,
      duration: durationSeconds,
      transcript: retainTranscript ? buildSpeakingTranscript(turns) : '',
      retainTranscript,
      feedback: fullFeedback.slice(0, LIMITS.SPEAKING_FEEDBACK_MAX),
      summaryFeedback: summaryFeedback.slice(0, LIMITS.SPEAKING_SUMMARY_MAX),
      status,
      requestId: sanitizeId(requestId),
      grammarScore: rollingScores?.grammar ?? 0,
      vocabularyScore: rollingScores?.vocabulary ?? 0,
      pronunciationScore: rollingScores?.pronunciation ?? 0,
      fluencyScore: rollingScores?.fluency ?? 0,
      overallScore: rollingScores?.overall ?? 0,
    };
  };

  const persistOrQueueSpeakingSession = async (
    status: SpeakingSessionStatus,
    requestId: string
  ): Promise<{ xp: number; queuedOffline: boolean }> => {
    const item = buildSessionRecordPayload(status, requestId);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const nextQueue = enqueuePendingSpeakingSync(student.uid, item);
      setPendingSyncCount(nextQueue.length);
      return { xp: 0, queuedOffline: true };
    }

    try {
      const xp = await recordSpeakingSession({
        student,
        sessionId: item.sessionId,
        scenarioId: item.scenarioId,
        scenarioTitle: item.scenarioTitle,
        scenarioType: item.scenarioType,
        cefrLevel: item.cefrLevel,
        accent: item.accent,
        turnsCount: item.turnsCount,
        startedAtMs: item.startedAtMs,
        duration: item.duration,
        transcript: item.transcript,
        retainTranscript: item.retainTranscript,
        feedback: item.feedback,
        status: item.status,
        requestId: item.requestId,
        grammarScore: item.grammarScore,
        vocabularyScore: item.vocabularyScore,
        pronunciationScore: item.pronunciationScore,
        fluencyScore: item.fluencyScore,
        overallScore: item.overallScore,
        summaryFeedback: item.summaryFeedback,
        idempotencyKey: item.requestId,
      });
      return { xp, queuedOffline: false };
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const nextQueue = enqueuePendingSpeakingSync(student.uid, item);
        setPendingSyncCount(nextQueue.length);
        return { xp: 0, queuedOffline: true };
      }
      throw err;
    }
  };

  const handleSaveFluencySession = async () => {
    if (
      !rollingScores ||
      !currentSaveKey ||
      savingSessionRef.current ||
      savedSessionKey === currentSaveKey
    ) {
      return;
    }
    savingSessionRef.current = true;
    setSavingSession(true);
    setErrorMsg(null);
    try {
      const { xp, queuedOffline } = await persistOrQueueSpeakingSession(
        'completed',
        currentSaveKey
      );
      setSavedSessionKey(currentSaveKey);
      if (queuedOffline) {
        setSavedBanner(
          `You are offline. Your completed speaking session (${rollingScores.overall}% fluency) is preserved locally and will sync automatically when you reconnect.`
        );
      } else {
        setSavedBanner(
          xp > 0
            ? `Saved speaking assessment (${rollingScores.overall}% overall fluency) to your private progress (+${xp} XP).`
            : `Speaking assessment (${rollingScores.overall}% overall fluency) is already saved to your progress.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save speaking session.'
      );
    } finally {
      savingSessionRef.current = false;
      setSavingSession(false);
    }
  };

  const handleStartNewConversation = async () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    if (
      !isCurrentSessionSaved &&
      (studentTurns.length > 0 || lastTurnFailedRef.current)
    ) {
      const endStatus: SpeakingSessionStatus =
        lastTurnFailedRef.current && studentTurns.length === 0
          ? 'failed'
          : lastTurnFailedRef.current
            ? 'failed'
            : 'interrupted';
      const endRequestId = `${conversationIdRef.current}_${endStatus}_t${studentTurns.length}`;
      try {
        await persistOrQueueSpeakingSession(endStatus, endRequestId);
      } catch {
        // Non-blocking archival for interrupted/failed sessions
      }
    }
    await startFreshConversation({ speakOpening: true });
  };

  const evaluatePronunciationPayload = async (params: {
    spokenText?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    const cleanSpoken = (params.spokenText || '').trim();
    if (params.audioBase64) {
      const check = validateBase64AudioPayload(params.audioBase64);
      if (check.ok === false && !cleanSpoken) {
        setErrorMsg(check.error);
        setMicRetryTarget('drill');
        return;
      }
    }
    if (!params.audioBase64 && !cleanSpoken) {
      setErrorMsg('Recording was empty. Please read the phrase clearly and try again.');
      setMicRetryTarget('drill');
      return;
    }

    setErrorMsg(null);
    setMicRetryTarget(null);
    setDrillChecking(true);
    setPendingDrillAttempt(null);
    setPendingRetryDrill(null);
    setLastDrillAudio(
      params.audioBase64
        ? { base64: params.audioBase64, mimeType: params.mimeType || 'audio/webm' }
        : null
    );
    try {
      const res = await checkPronunciationAttempt({
        targetPhrase: activeDrill.targetPhrase,
        focusSound: activeDrill.focusSound,
        accent,
        audioBase64: params.audioBase64,
        mimeType: params.audioBase64 ? params.mimeType : undefined,
        spokenText: cleanSpoken || undefined,
      });
      setDrillResult(res);
    } catch (err) {
      console.warn('Pronunciation evaluation failed:', err);
      setPendingRetryDrill({
        spokenText: cleanSpoken || undefined,
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
        reason: 'failed',
      });
      const rateLimitSuffix =
        err instanceof ApiHttpError &&
        err.status === 429 &&
        err.retryAfterSeconds &&
        !/wait|retry|second/i.test(err.message)
          ? ` Please wait ~${err.retryAfterSeconds}s before retrying.`
          : '';
      setErrorMsg(
        err instanceof Error
          ? `${err.message}${rateLimitSuffix}`
          : 'Pronunciation evaluation failed.'
      );
    } finally {
      setDrillChecking(false);
    }
  };

  const startDrillRecording = async () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    if (isRecordingRef.current || startingMicRef.current || drillChecking) {
      return;
    }
    const sessionToken = tryBeginRecordingSession('speaking-drill');
    if (!sessionToken) {
      return;
    }
    recordingSessionTokenRef.current = sessionToken;
    startingMicRef.current = true;
    setStartingMic(true);

    if (drillTimerRef.current) {
      window.clearInterval(drillTimerRef.current);
      drillTimerRef.current = null;
    }
    setErrorMsg(null);
    setMicRetryTarget(null);
    setDrillResult(null);
    setLastDrillAudio(null);
    setPendingDrillAttempt(null);
    setPendingRetryDrill(null);
    manualDrillStopRequestedRef.current = false;
    cancelledDrillRecordingRef.current = false;
    maxDrillDurationReachedRef.current = false;

    try {
      isRecordingRef.current = true;
      const stream = await acquireValidatedMicrophoneStream();
      if (
        isUnmountedRef.current ||
        cancelledDrillRecordingRef.current ||
        recordingSessionTokenRef.current !== sessionToken
      ) {
        releaseMediaStream(stream);
        endRecordingSession(sessionToken);
        if (recordingSessionTokenRef.current === sessionToken) {
          recordingSessionTokenRef.current = null;
        }
        isRecordingRef.current = false;
        return;
      }

      activeStreamRef.current = stream;
      const { recorder, mimeType } = createSupportedMediaRecorder(stream);
      chunksRef.current = [];
      let recorderErrorCaptured = false;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      const stopDrillCaptureAndTracks = () => {
        if (drillTimerRef.current) {
          window.clearInterval(drillTimerRef.current);
          drillTimerRef.current = null;
        }
        cleanupMicAudioNodes();
        stopMediaStreamTracks();
      };

      trackInterruptionCleanupRef.current = attachStreamInterruptionListener(stream, () => {
        if (!isRecordingRef.current || cancelledDrillRecordingRef.current) return;
        manualDrillStopRequestedRef.current = false;
        isRecordingRef.current = false;
        setDrillRecording(false);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            stopDrillCaptureAndTracks();
            stopMicWaveformMonitor();
            setErrorMsg(
              'Microphone connection was interrupted during your drill. Reconnect your microphone and click Retry Mic.'
            );
            setMicRetryTarget('drill');
          }
        } else {
          stopDrillCaptureAndTracks();
        }
      });

      startMicWaveformMonitor(stream);

      const handleDrillStopOrError = (fromError: boolean) => {
        const wasManualStop = fromError ? false : manualDrillStopRequestedRef.current;
        const wasCancelled = cancelledDrillRecordingRef.current;
        const reachedMax = maxDrillDurationReachedRef.current;
        manualDrillStopRequestedRef.current = false;
        maxDrillDurationReachedRef.current = false;
        isRecordingRef.current = false;
        setDrillRecording(false);

        stopDrillCaptureAndTracks();

        const finalizeDrillStop = async () => {
          stopMicWaveformMonitor();
          const mime = recorder.mimeType || mimeType || 'audio/webm';
          const capturedChunks = chunksRef.current;
          chunksRef.current = [];
          const blob =
            capturedChunks.length > 0 ? new Blob(capturedChunks, { type: mime }) : null;

          const preEval = evaluateRecordingStop({
            manualStopRequested: wasManualStop,
            cancelled: wasCancelled,
            maxDurationReached: reachedMax,
            hasContent: Boolean(blob && blob.size > 0),
          });

          if (preEval.reason === 'cancelled') {
            return;
          }

          let encodedAudio:
            | { ok: true; audioBase64: string; mimeType: string }
            | { ok: false; reason: string; error: string } = {
            ok: false,
            reason: 'empty',
            error: 'Recording was empty.',
          };
          if (blob && blob.size > 0) {
            encodedAudio = await encodeValidatedAudioBlobToBase64(blob, mime);
          }

          const hasValidAudio = encodedAudio.ok === true;
          const evaluation = evaluateRecordingStop({
            manualStopRequested: wasManualStop,
            cancelled: wasCancelled,
            maxDurationReached: reachedMax,
            hasContent: hasValidAudio,
          });

          if (!encodedAudio.ok) {
            if (evaluation.reason === 'interrupted' || fromError) {
              setErrorMsg(
                'Microphone recording was interrupted before the phrase finished. Click Retry Mic to try again.'
              );
            } else if (blob && blob.size > 0) {
              setErrorMsg(encodedAudio.error);
            } else {
              setErrorMsg('Recording was too short. Please read the full target phrase.');
            }
            setMicRetryTarget('drill');
            return;
          }

          if (evaluation.shouldAutoSubmit) {
            void evaluatePronunciationPayload({
              audioBase64: encodedAudio.audioBase64,
              mimeType: encodedAudio.mimeType,
            });
            return;
          }
          const pauseReason: 'interrupted' | 'max-duration' =
            evaluation.reason === 'max-duration' ? 'max-duration' : 'interrupted';
          setPendingDrillAttempt({
            audioBase64: encodedAudio.audioBase64,
            mimeType: encodedAudio.mimeType,
            reason: pauseReason,
          });
        };

        void finalizeDrillStop();
      };

      recorder.onerror = () => {
        if (recorderErrorCaptured) return;
        recorderErrorCaptured = true;
        handleDrillStopOrError(true);
      };

      recorder.onstop = () => {
        if (recorderErrorCaptured) return;
        handleDrillStopOrError(false);
      };

      setDrillRecordSeconds(0);
      let drillSecs = 0;
      drillTimerRef.current = window.setInterval(() => {
        drillSecs++;
        setDrillRecordSeconds(drillSecs);
        if (drillSecs >= 60) {
          maxDrillDurationReachedRef.current = true;
          window.setTimeout(() => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              mediaRecorderRef.current.stop();
            }
          }, 0);
        }
      }, 1000);

      mediaRecorderRef.current = recorder;
      const timesliceMs = getRecommendedRecorderTimesliceMs(mimeType);
      if (typeof timesliceMs === 'number') {
        recorder.start(timesliceMs);
      } else {
        recorder.start();
      }
      setDrillRecording(true);
    } catch (err) {
      console.warn('Drill microphone capture error:', err);
      isRecordingRef.current = false;
      manualDrillStopRequestedRef.current = false;
      chunksRef.current = [];
      stopMicWaveformMonitor();
      stopMediaStreamTracks();
      setErrorMsg(getMicErrorMessage(err));
      setMicRetryTarget('drill');
    } finally {
      startingMicRef.current = false;
      if (!isUnmountedRef.current) {
        setStartingMic(false);
      }
    }
  };

  const stopDrillRecording = () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    manualDrillStopRequestedRef.current = true;
    cancelledDrillRecordingRef.current = false;
    isRecordingRef.current = false;
    if (drillTimerRef.current) {
      window.clearInterval(drillTimerRef.current);
      drillTimerRef.current = null;
    }
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupMicAudioNodes();
        stopMediaStreamTracks();
      }
    } else {
      cleanupMicAudioNodes();
      stopMediaStreamTracks();
    }
    setDrillRecording(false);
    setDrillRecordSeconds(0);
  };

  const cancelDrillRecording = useCallback(() => {
    cancelledDrillRecordingRef.current = true;
    manualDrillStopRequestedRef.current = false;
    maxDrillDurationReachedRef.current = false;
    isRecordingRef.current = false;
    startingMicRef.current = false;
    setStartingMic(false);
    if (drillTimerRef.current) {
      window.clearInterval(drillTimerRef.current);
      drillTimerRef.current = null;
    }
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onerror = null;
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    chunksRef.current = [];
    setDrillRecording(false);
    setDrillRecordSeconds(0);
    setPendingDrillAttempt(null);
    setMicRetryTarget(null);
    stopMicWaveformMonitor();
    stopMediaStreamTracks();
    cleanupMicAudioNodes();
  }, [cleanupMicAudioNodes, stopMediaStreamTracks, stopMicWaveformMonitor]);

  const handlePlayTargetPhrase = async (phrase: string) => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    if (voiceSpeedMode === 'studio') {
      void playStreamedNeuralSpeech(phrase, 'drill-target');
      return;
    }
    playAssistantVoice(phrase, null, 'drill-target');
  };

  const handleListenPronunciation = useCallback(
    (tip: string, fallback?: string) => {
      const pronunciationAudioId = 'pronunciation-tip-listen';
      if (
        voicePlayback.id === pronunciationAudioId &&
        voicePlayback.status === 'playing'
      ) {
        stopAllPlayback();
        return;
      }

      // Extract target words/phrase between quotes first ('word', "word", ‘word’, “word”)
      const matches = Array.from(tip.matchAll(/['"‘“]([a-zA-Z\s-]+)['"’”]/g))
        .map((m) => m[1].trim())
        .filter((w) => w.length > 0 && !/^(the|a|an)$/i.test(w));

      let speechText = '';
      if (matches.length > 0) {
        // Pronounce target word clearly
        speechText =
          matches.length === 1
            ? `${matches[0]} ... ${matches[0]}`
            : matches.join(' ... ');
      } else {
        // Look for candidate English words in the tip
        const englishWords = tip
          .match(/\b[A-Za-z]{3,}\b/g)
          ?.filter(
            (w) =>
              ![
                'Focus',
                'Pronounce',
                'Pay',
                'Practice',
                'Listen',
                'Notice',
                'Make',
                'Your',
                'Sound',
                'Word',
                'Letter',
                'Sounds',
                'With',
                'Using',
                'Rather',
                'Than',
              ].includes(w)
          );
        if (englishWords && englishWords.length > 0) {
          speechText = `${englishWords[0]} ... ${englishWords[0]}`;
        } else if (fallback && fallback.trim()) {
          speechText = fallback.trim();
        } else {
          speechText = tip;
        }
      }

      unlockSpeechAndAudio(getReusableUnlockedAudioElement());
      if (voiceSpeedMode === 'studio') {
        void playStreamedNeuralSpeech(speechText, pronunciationAudioId);
      } else {
        playAssistantVoice(speechText, null, pronunciationAudioId);
      }
    },
    [
      playAssistantVoice,
      playStreamedNeuralSpeech,
      stopAllPlayback,
      voicePlayback.id,
      voicePlayback.status,
      voiceSpeedMode,
    ]
  );

  const latestFeedback =
    studentTurns.length > 0
      ? studentTurns[studentTurns.length - 1]?.feedback
      : undefined;

  const threadMaxHeight = computeConversationThreadMaxHeight({
    viewportHeight: keyboardLayout.viewportHeight,
    isCompactScreen: keyboardLayout.isCompactScreen,
    keyboardOpen: keyboardLayout.keyboardOpen,
  });

  return (
    <section className="space-y-4 sm:space-y-6 min-w-0 overflow-x-hidden">
      {/* Studio Banner & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-7 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 pb-4 sm:pb-5 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <p className="text-xs text-[#1D4ED8] dark:text-sky-400">
                Skill Track B · Fluentra AI Live Agent
              </p>
              <span
                className={`px-2 py-0.5 text-[11px] font-mono rounded border ${getCefrBadgeClass(studentCefr)}`}
              >
                CEFR {studentCefr}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-semibold text-slate-900">
              Fluentra AI Live Agent
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Jump straight into spontaneous, natural, emotionally aware English conversations.
              Your conversational partner communicates as a genuine human friend, responds directly to
              your thoughts with personality, humor, and curiosity, and provides subtle fluency guidance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full xs:w-auto">
              <button
                type="button"
                onClick={() => setAccent('en-US')}
                className={`flex-1 xs:flex-initial px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  accent === 'en-US'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                US Accent
              </button>
              <button
                type="button"
                onClick={() => setAccent('en-GB')}
                className={`flex-1 xs:flex-initial px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  accent === 'en-GB'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                UK Accent
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setVoiceSpeedMode((m) => (m === 'studio' ? 'instant' : 'studio'))
              }
              title={
                voiceSpeedMode === 'studio'
                  ? 'Natural Neural Voice: Human-sounding Gemini voice synthesis'
                  : 'Browser Fast Voice: Instant offline device speech'
              }
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                voiceSpeedMode === 'studio'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {voiceSpeedMode === 'studio' ? 'Natural Neural Voice' : 'Browser Fast Voice'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                autoSpeak
                  ? 'border-[#1D4ED8]/30 bg-[#1D4ED8]/5 text-[#1D4ED8]'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              {autoSpeak ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  Voice Replies On
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                  Voice Replies Muted
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="pt-4 sm:pt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                if (drillRecording) cancelDrillRecording();
                setStudioMode('conversation');
              }}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md cursor-pointer min-w-0 ${
                studioMode === 'conversation'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">AI Live Conversation</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (recording) cancelConversationRecording();
                setStudioMode('pronunciation');
              }}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md cursor-pointer min-w-0 ${
                studioMode === 'pronunciation'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pronunciation Drills</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={retainTranscript}
                onChange={(e) => setRetainTranscript(e.target.checked)}
                className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              Save transcript
            </label>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {speakingSessions.length} fluency assessments saved
            </span>
          </div>
        </div>
      </div>

      {(!isOnline || pendingSyncCount > 0) && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3 min-w-0"
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {!isOnline
                ? 'Offline mode active — your speaking conversation and completed scores are preserved safely on this device and will sync automatically when you reconnect.'
                : `${pendingSyncCount} preserved speaking ${pendingSyncCount === 1 ? 'session' : 'sessions'} ready to sync to your record.`}
            </span>
          </div>
          {isOnline && pendingSyncCount > 0 && (
            <button
              type="button"
              disabled={syncingPending}
              onClick={() => void flushPendingSpeakingSyncs()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] font-semibold bg-amber-700 text-white rounded-md hover:bg-amber-800 disabled:opacity-60 cursor-pointer shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingPending ? 'animate-spin' : ''}`}
              />
              {syncingPending ? 'Syncing...' : 'Sync Now'}
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
        >
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{errorMsg}</span>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            {turns.length === 0 && !starterLoading && (
              <button
                type="button"
                onClick={() => void startFreshConversation({ speakOpening: false })}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
            {pendingRetryTurn && (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => {
                  const payload = pendingRetryTurn;
                  if (payload.userMessage) {
                    setTypedInput('');
                  }
                  void processSpeakingTurn(payload);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
                Retry
              </button>
            )}
            {micRetryTarget && !pendingRetryTurn && !recording && !drillRecording && (
              <button
                type="button"
                disabled={startingMic || aiLoading || drillChecking}
                onClick={() => {
                  const target = micRetryTarget;
                  setErrorMsg(null);
                  setMicRetryTarget(null);
                  if (target === 'drill') {
                    setStudioMode('pronunciation');
                    void startDrillRecording();
                  } else {
                    setStudioMode('conversation');
                    void startConversationRecording();
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[36px] font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                Retry Mic
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setPendingRetryTurn(null);
                setMicRetryTarget(null);
              }}
              className="px-2.5 py-2 min-h-[44px] sm:min-h-[36px] font-semibold text-red-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {savedBanner && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3 min-w-0">
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{savedBanner}</span>
          <button
            type="button"
            onClick={() => setSavedBanner(null)}
            className="px-2.5 py-1.5 min-h-[40px] sm:min-h-0 font-semibold text-emerald-800 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {studioMode === 'conversation' ? (
        <div className="space-y-4 sm:space-y-6 min-w-0">
          {/* Autonomous Conversation Workspace */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden min-w-0">
            {/* Active Coach Header */}
            <div className="bg-slate-900 text-white px-3.5 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs text-sky-300 font-medium truncate">
                  Autonomous AI Partner · CEFR {studentCefr} ·{' '}
                  {accent === 'en-GB' ? 'British English' : 'American English'}
                </p>
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  {starterLoading ? 'Starting a fresh conversation...' : currentTopic}
                </h2>
              </div>
              <button
                type="button"
                disabled={starterLoading || aiLoading || recording}
                onClick={() => void handleStartNewConversation()}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Conversation</span>
              </button>
            </div>

            {/* Conversation Focus Mode Strip */}
            <div className="px-3 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[11px] font-semibold text-slate-500 shrink-0 mr-1">
                Focus:
              </span>
              {SPEAKING_FOCUS_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  disabled={starterLoading || aiLoading || recording}
                  onClick={() => {
                    if (practiceFocus === mode.id) return;
                    setPracticeFocus(mode.id);
                    void startFreshConversation({
                      speakOpening: false,
                      focusOverride: mode.id,
                    });
                  }}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors ${
                    practiceFocus === mode.id
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Conversation Thread */}
            <div
              ref={threadScrollRef}
              style={{ maxHeight: threadMaxHeight }}
              className="p-3 sm:p-6 space-y-3.5 sm:space-y-4 min-h-[160px] overflow-y-auto overflow-x-hidden bg-[#F8FAFC] transition-[max-height] duration-150"
            >
              {starterLoading && turns.length === 0 ? (
                <div className="py-10 sm:py-12 text-center text-sm text-slate-500">
                  Your AI conversation partner is picking a fresh subject for you...
                </div>
              ) : (
                turns.map((turn) => {
                  const isActiveAssistantPlayback =
                    turn.role === 'assistant' &&
                    voicePlayback.id === turn.id &&
                    voicePlayback.status !== 'idle';
                  const assistantProgressRatio =
                    isActiveAssistantPlayback &&
                    playbackProgress.id === turn.id &&
                    playbackProgress.duration > 0
                      ? clampAudioProgress(
                          playbackProgress.currentTime,
                          playbackProgress.duration
                        )
                      : 0;

                  return (
                    <div
                      key={turn.id}
                      className={`flex flex-col min-w-0 ${
                        turn.role === 'student' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`w-fit max-w-[94%] sm:max-w-[78%] min-w-0 rounded-xl px-3.5 sm:px-4 py-3 text-sm leading-relaxed space-y-2 ${
                          turn.role === 'student'
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                          <span
                            className={`text-[11px] font-semibold truncate ${
                              turn.role === 'student'
                                ? 'text-sky-100'
                                : 'text-slate-500'
                            }`}
                          >
                            {turn.role === 'student'
                              ? student.displayName
                              : 'Fluentra AI Coach'}
                          </span>
                          {turn.role === 'assistant' && (
                            <div className="inline-flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleListenTurn(turn)}
                                className="inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md bg-slate-50 hover:bg-blue-50 border border-slate-200 text-[11px] font-semibold text-[#1D4ED8] cursor-pointer"
                              >
                                {turn.audioWavBase64 || isActiveAssistantPlayback ? (
                                  <>
                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                    <span>Replay</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Listen</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleVoicePause(turn.id)}
                                disabled={
                                  voicePlayback.id !== turn.id ||
                                  voicePlayback.status === 'idle'
                                }
                                className="inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 dark:text-neutral-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {voicePlayback.id === turn.id &&
                                voicePlayback.status === 'paused' ? (
                                  <>
                                    <Play className="w-3 h-3 fill-current shrink-0" />
                                    <span>Resume</span>
                                  </>
                                ) : (
                                  <>
                                    <Pause className="w-3 h-3 shrink-0" />
                                    <span>Pause</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {isActiveAssistantPlayback &&
                          playbackProgress.id === turn.id &&
                          playbackProgress.duration > 0 && (
                            <div className="w-full min-w-0 flex items-center gap-2 pt-0.5">
                              <div className="relative flex-1 min-w-[80px] h-4 flex items-center">
                                <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#1D4ED8] transition-[width] duration-75"
                                    style={{
                                      width: `${Math.round(assistantProgressRatio * 100)}%`,
                                    }}
                                  />
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={playbackProgress.duration}
                                  step={0.05}
                                  value={Math.min(
                                    playbackProgress.currentTime,
                                    playbackProgress.duration
                                  )}
                                  onChange={(e) =>
                                    handleSeekPlayback(turn.id, Number(e.target.value))
                                  }
                                  aria-label="Seek coach audio"
                                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                              </div>
                              <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                                {formatAudioTime(playbackProgress.currentTime)} /{' '}
                                {formatAudioTime(playbackProgress.duration)}
                              </span>
                            </div>
                          )}

                        <p
                          dir="auto"
                          className="break-words [overflow-wrap:anywhere] whitespace-pre-wrap"
                        >
                          {turn.text}
                        </p>

                        {turn.role === 'student' && turn.studentAudioBase64 && (
                          <InlineAudioClipPlayer
                            playbackId={turn.id}
                            activePlaybackId={voicePlayback.id}
                            playbackStatus={voicePlayback.status}
                            currentTime={
                              playbackProgress.id === turn.id
                                ? playbackProgress.currentTime
                                : 0
                            }
                            duration={
                              playbackProgress.id === turn.id
                                ? playbackProgress.duration
                                : 0
                            }
                            onPlay={() =>
                              playCapturedMicAudio(
                                turn.studentAudioBase64!,
                                turn.studentAudioMimeType || undefined,
                                turn.id
                              )
                            }
                            onTogglePause={() => handleToggleVoicePause(turn.id)}
                            onSeek={(sec) => handleSeekPlayback(turn.id, sec)}
                            playLabel="Play Recording"
                            tone="student-bubble"
                          />
                        )}

                        {turn.role === 'assistant' &&
                          turn.webSources &&
                          turn.webSources.length > 0 && (
                            <div className="mt-2 pt-2.5 border-t border-slate-100 space-y-1.5 min-w-0">
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                                <Globe className="w-3 h-3 text-[#1D4ED8] shrink-0" />
                                <span>Web Sources</span>
                              </div>
                              <ul className="flex flex-wrap gap-1.5 min-w-0">
                                {turn.webSources.map((source) => {
                                  let hostLabel = '';
                                  try {
                                    hostLabel = new URL(source.url).hostname.replace(
                                      /^www\./,
                                      ''
                                    );
                                  } catch {
                                    hostLabel = '';
                                  }
                                  return (
                                    <li key={source.url} className="max-w-full min-w-0">
                                      <a
                                        href={source.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={source.url}
                                        className="inline-flex items-center gap-1.5 max-w-full min-w-0 px-2.5 py-1.5 min-h-[36px] rounded-md bg-slate-50 border border-slate-200 text-[11px] text-[#1D4ED8] hover:bg-blue-50 hover:border-blue-200 transition-colors overflow-hidden"
                                      >
                                        <span className="truncate font-medium min-w-0">
                                          {source.title}
                                        </span>
                                        {hostLabel && (
                                          <span className="text-[10px] text-slate-400 shrink-0 hidden xs:inline">
                                            ({hostLabel})
                                          </span>
                                        )}
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })
              )}

              {recording && (
                <div className="flex flex-col items-end min-w-0">
                  <div className="w-full sm:max-w-[78%] min-w-0 rounded-xl px-3.5 sm:px-4 py-3 text-sm bg-blue-50 border border-blue-200 text-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#1D4ED8]">
                      <span>Live Voice Capture</span>
                      <span className="font-mono tabular-nums">
                        {formatAudioTime(recordSeconds)} / 3:00
                      </span>
                    </div>
                    <LiveWaveformStrip bars={waveformBars} active={recording} tone="light" />
                    <p
                      dir="auto"
                      className="italic text-xs sm:text-sm text-slate-700 max-h-24 overflow-y-auto break-words [overflow-wrap:anywhere]"
                    >
                      Speak naturally. Tap Stop &amp; Send Voice when you are ready.
                    </p>
                  </div>
                </div>
              )}

              {(processingStage || aiLoading) && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 sm:px-3.5 py-2.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 text-xs min-w-0"
                >
                  {(
                    [
                      { key: 'uploading', label: 'Uploading audio' },
                      { key: 'analyzing', label: 'Analyzing speech' },
                      { key: 'generating', label: 'Generating feedback' },
                      { key: 'complete', label: 'Complete' },
                    ] as const
                  ).map((step, idx) => {
                    const order: Record<VoiceProcessingStage, number> = {
                      uploading: 0,
                      analyzing: 1,
                      generating: 2,
                      complete: 3,
                    };
                    const activeIdx = processingStage ? order[processingStage] : 1;
                    const isDone =
                      processingStage === 'complete' ? idx <= 3 : idx < activeIdx;
                    const isCurrent =
                      processingStage !== 'complete' && idx === activeIdx;
                    return (
                      <span
                        key={step.key}
                        className={`inline-flex items-center gap-1.5 font-medium min-w-0 ${
                          isDone
                            ? 'text-emerald-700'
                            : isCurrent
                              ? 'text-[#1D4ED8]'
                              : 'text-slate-400'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : isCurrent ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                        )}
                        <span className="truncate">{step.label}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {pendingRecordedTurn && !recording && (
              <div
                role="status"
                className="mx-3 sm:mx-5 mt-3.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-3 min-w-0"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold break-words [overflow-wrap:anywhere]">
                    {getInterruptedRecordingBannerMessage(
                      pendingRecordedTurn.reason,
                      'conversation'
                    )}
                  </p>
                  <p className="text-amber-800 break-words [overflow-wrap:anywhere]">
                    Captured {pendingRecordedTurn.durationSeconds}s
                    {pendingRecordedTurn.userMessage
                      ? ` · “${pendingRecordedTurn.userMessage}”`
                      : ' of voice audio'}
                  </p>
                </div>

                {pendingRecordedTurn.audioBase64 && (
                  <InlineAudioClipPlayer
                    playbackId="pending-recorded-turn"
                    activePlaybackId={voicePlayback.id}
                    playbackStatus={voicePlayback.status}
                    currentTime={
                      playbackProgress.id === 'pending-recorded-turn'
                        ? playbackProgress.currentTime
                        : 0
                    }
                    duration={
                      playbackProgress.id === 'pending-recorded-turn'
                        ? playbackProgress.duration
                        : 0
                    }
                    onPlay={() =>
                      playCapturedMicAudio(
                        pendingRecordedTurn.audioBase64!,
                        pendingRecordedTurn.mimeType,
                        'pending-recorded-turn',
                        pendingRecordedTurn.durationSeconds
                      )
                    }
                    onTogglePause={() => handleToggleVoicePause('pending-recorded-turn')}
                    onSeek={(sec) => handleSeekPlayback('pending-recorded-turn', sec)}
                    playLabel="Play Recording"
                    tone="amber-banner"
                  />
                )}

                <div className="grid grid-cols-1 xs:grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => {
                      unlockSpeechAndAudio(getReusableUnlockedAudioElement());
                      const draft = pendingRecordedTurn;
                      setPendingRecordedTurn(null);
                      void processSpeakingTurn({
                        userMessage: draft.userMessage,
                        audioBase64: draft.audioBase64,
                        mimeType: draft.mimeType,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>Send Recording</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading || startingMic}
                    onClick={() => {
                      if (voicePlayback.id === 'pending-recorded-turn') {
                        stopAllPlayback();
                      }
                      setPendingRecordedTurn(null);
                      void startConversationRecording();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-white text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Re-record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (voicePlayback.id === 'pending-recorded-turn') {
                        stopAllPlayback();
                      }
                      setPendingRecordedTurn(null);
                    }}
                    className="inline-flex items-center justify-center px-3 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {/* Voice & Text Input Dock */}
            <div
              ref={typedDockRef}
              className="p-3 sm:p-5 border-t border-slate-200 bg-white space-y-3 min-w-0"
            >
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 min-w-0">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto min-w-0">
                  {!recording ? (
                    <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={aiLoading || starterLoading || startingMic}
                        onClick={() => void startConversationRecording()}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 min-h-[48px] sm:min-h-[44px] text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                      >
                        <Mic className="w-4 h-4 shrink-0" />
                        <span>
                          {startingMic ? 'Requesting Microphone...' : 'Speak via Microphone'}
                        </span>
                      </button>
                      {micRetryTarget === 'conversation' && (
                        <button
                          type="button"
                          disabled={startingMic || aiLoading}
                          onClick={() => {
                            setErrorMsg(null);
                            setMicRetryTarget(null);
                            void startConversationRecording();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                          <span>Retry Mic</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="w-full sm:min-w-[340px] rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 sm:p-3 space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#1D4ED8]">
                        <span>Recording microphone audio...</span>
                        <span className="font-mono tabular-nums">
                          {formatAudioTime(recordSeconds)} / 3:00
                        </span>
                      </div>
                      <LiveWaveformStrip bars={waveformBars} active={recording} tone="light" />
                      <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:items-center gap-2">
                        <button
                          type="button"
                          onClick={stopConversationRecording}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[48px] sm:min-h-[44px] text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer tabular-nums shadow-sm whitespace-nowrap"
                        >
                          <Square className="w-4 h-4 fill-current shrink-0" />
                          <span>Stop &amp; Send Voice ({recordSeconds}s)</span>
                        </button>
                        <button
                          type="button"
                          onClick={cancelConversationRecording}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[48px] sm:min-h-[44px] text-xs font-semibold bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                          title="Cancel recording without sending"
                        >
                          <X className="w-4 h-4 shrink-0" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {(aiLoading || voicePlayback.status === 'playing') && (
                    <button
                      type="button"
                      onClick={interruptAssistant}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 cursor-pointer"
                      title="Interrupt assistant speaking or generating response (Barge-in)"
                    >
                      <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>Interrupt AI</span>
                    </button>
                  )}
                </div>

                {rollingScores && (
                  <button
                    type="button"
                    disabled={savingSession || isCurrentSessionSaved}
                    onClick={() => void handleSaveFluencySession()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-[40px] text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {savingSession
                        ? 'Saving Assessment...'
                        : isCurrentSessionSaved
                          ? 'Fluency Score Saved'
                          : `Finish & Save Fluency Score (${rollingScores.overall}%)`}
                    </span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSendTypedTurn} className="flex items-stretch gap-2 min-w-0">
                <input
                  ref={typedInputRef}
                  type="text"
                  enterKeyHint="send"
                  autoCapitalize="sentences"
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  onFocus={() => {
                    window.setTimeout(() => {
                      typedDockRef.current?.scrollIntoView({
                        block: 'nearest',
                        behavior: 'smooth',
                      });
                      if (threadScrollRef.current) {
                        threadScrollRef.current.scrollTop =
                          threadScrollRef.current.scrollHeight;
                      }
                    }, 180);
                  }}
                  disabled={aiLoading || recording || starterLoading}
                  placeholder="Speak above or type your response..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="submit"
                  disabled={aiLoading || recording || starterLoading || !typedInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>

          {/* Instant Coaching & Fluency Assessment Panel */}
          {latestFeedback && (
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-6 space-y-4 sm:space-y-5 min-w-0">
              <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                    Instant Turn Coaching &amp; Fluency Assessment
                  </h3>
                </div>
                {rollingScores && (
                  <span className="font-mono text-xs sm:text-sm font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                    Session Fluency: {rollingScores.overall}/100
                  </span>
                )}
              </div>

              {/* 4 Skill Sub-Scores */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-xs text-slate-500 truncate">Grammar</p>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {latestFeedback.grammarScore}%
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-xs text-slate-500 truncate">Vocabulary</p>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {latestFeedback.vocabularyScore}%
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-xs text-slate-500 truncate">Pronunciation</p>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {latestFeedback.pronunciationScore}%
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-xs text-slate-500 truncate">Fluency</p>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {latestFeedback.fluencyScore}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 text-xs leading-relaxed">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                  <p dir="auto" className="font-semibold text-slate-900 break-words">
                    Vocabulary &amp; Natural Expressions (كلمات وتعابير)
                  </p>
                  <p
                    dir="auto"
                    className="text-slate-700 break-words [overflow-wrap:anywhere]"
                  >
                    {latestFeedback.vocabularyUpgrade}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p dir="auto" className="font-semibold text-slate-900 break-words min-w-0 flex-1">
                      Pronunciation &amp; Sounds (الحروف والنطق)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleListenPronunciation(
                          latestFeedback.pronunciationTip,
                          latestFeedback.correctedSentence
                        )
                      }
                      disabled={aiLoading}
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold rounded-md transition-colors cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] ${
                        voicePlayback.id === 'pronunciation-tip-listen' &&
                        voicePlayback.status === 'playing'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-white text-slate-700 hover:text-slate-900 border border-slate-300 hover:bg-slate-100 shadow-sm'
                      }`}
                      title="Listen to target pronunciation"
                      aria-label="Listen to target pronunciation"
                    >
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          voicePlayback.id === 'pronunciation-tip-listen' &&
                          voicePlayback.status === 'playing'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      />
                      <span>
                        {voicePlayback.id === 'pronunciation-tip-listen' &&
                        voicePlayback.status === 'playing'
                          ? 'Stop'
                          : 'Listen'}
                      </span>
                    </button>
                  </div>
                  <p
                    dir="auto"
                    className="text-slate-700 break-words [overflow-wrap:anywhere]"
                  >
                    {latestFeedback.pronunciationTip}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                  <p dir="auto" className="font-semibold text-slate-900 break-words">
                    Things to Focus On (نقاط التركيز والتطوير)
                  </p>
                  <p
                    dir="auto"
                    className="text-slate-700 break-words [overflow-wrap:anywhere]"
                  >
                    {latestFeedback.grammarFeedback || 'Maintain steady rhythm, expand vocabulary variety, and focus on precise grammatical agreement.'}
                  </p>
                  {latestFeedback.correctedSentence && (
                    <div
                      dir="auto"
                      className="pt-1.5 border-t border-slate-200 text-[11px] text-slate-600 break-words [overflow-wrap:anywhere]"
                    >
                      <span className="font-semibold text-slate-800">Example / مثال:</span>{' '}
                      <span className="italic">
                        Apply this by structuring sentences like: “{latestFeedback.correctedSentence}”
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1.5 min-w-0">
                  <p dir="auto" className="font-semibold text-emerald-900 break-words">
                    Natural Alternatives (البدائل التعبيرية / Alternatives)
                  </p>
                  <p
                    dir="auto"
                    className="text-emerald-800 font-medium break-words [overflow-wrap:anywhere]"
                  >
                    {latestFeedback.correctedSentence
                      ? `“${latestFeedback.correctedSentence}”`
                      : 'Your phrasing was natural and fluent! Keep up the great chat.'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* PRONUNCIATION DRILLS TAB */
        <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start min-w-0">
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              Pronunciation &amp; Intonation Drills
            </h2>
            {PRONUNCIATION_DRILLS.map((drill) => (
              <button
                key={drill.id}
                type="button"
                onClick={() => {
                  setActiveDrill(drill);
                  setDrillResult(null);
                  setLastDrillAudio(null);
                  setPendingRetryDrill(null);
                  setErrorMsg(null);
                }}
                className={`w-full text-left p-3.5 min-h-[44px] rounded-lg border transition-colors cursor-pointer min-w-0 ${
                  activeDrill.id === drill.id
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/5'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-medium text-[#1D4ED8] truncate">
                    Pronunciation Drill
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold font-mono rounded border shrink-0 ${getCefrBadgeClass(drill.cefrLevel)}`}
                  >
                    CEFR {drill.cefrLevel}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 break-words">
                  {drill.title}
                </p>
                <p className="text-xs text-slate-600 mt-1 break-words [overflow-wrap:anywhere]">
                  {drill.focusSound}
                </p>
              </button>
            ))}
          </aside>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-3.5 sm:p-7 space-y-4 sm:space-y-6 min-w-0">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1D4ED8] mb-1 break-words">
                Target Sound Focus: {activeDrill.focusSound}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-semibold text-slate-900 break-words">
                {activeDrill.title}
              </h2>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-slate-900 text-white space-y-3.5 min-w-0">
              <p className="text-xs text-slate-400">Read aloud clearly:</p>
              <p className="text-base sm:text-xl font-medium leading-relaxed break-words [overflow-wrap:anywhere]">
                “{activeDrill.targetPhrase}”
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => void handlePlayTargetPhrase(activeDrill.targetPhrase)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>Hear Native Model ({accent === 'en-GB' ? 'UK' : 'US'})</span>
                </button>

                {!drillRecording ? (
                  <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={drillChecking || startingMic}
                      onClick={() => void startDrillRecording()}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                    >
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>
                        {startingMic
                          ? 'Requesting Microphone...'
                          : drillChecking
                            ? 'Analyzing Speech...'
                            : 'Record Your Attempt'}
                      </span>
                    </button>
                    {micRetryTarget === 'drill' && (
                      <button
                        type="button"
                        disabled={startingMic || drillChecking}
                        onClick={() => {
                          setErrorMsg(null);
                          setMicRetryTarget(null);
                          void startDrillRecording();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                        <span>Retry Mic</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={stopDrillRecording}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[48px] sm:min-h-[44px] text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer tabular-nums"
                    >
                      <Square className="w-4 h-4 fill-current shrink-0" />
                      <span>Stop &amp; Evaluate ({drillRecordSeconds}s)</span>
                    </button>
                    <button
                      type="button"
                      onClick={cancelDrillRecording}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[48px] sm:min-h-[44px] text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 cursor-pointer"
                      title="Cancel attempt without evaluating"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" />
                      <span>Cancel</span>
                    </button>
                  </div>
                )}
              </div>

              {drillRecording && (
                <div className="mt-2 p-3 rounded-lg bg-slate-800 border border-slate-700 text-xs text-sky-200 space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-sky-300 font-medium">
                    <span>Listening to pronunciation...</span>
                    <span className="font-mono tabular-nums">
                      {formatAudioTime(drillRecordSeconds)} / 1:00
                    </span>
                  </div>
                  <LiveWaveformStrip bars={waveformBars} active={drillRecording} tone="dark" />
                  <p className="max-h-20 overflow-y-auto break-words [overflow-wrap:anywhere]">
                    Read aloud cleanly. Tap Stop &amp; Evaluate when you finish.
                  </p>
                </div>
              )}
            </div>

            {pendingDrillAttempt && !drillRecording && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-3 min-w-0"
              >
                <span className="block break-words [overflow-wrap:anywhere] font-medium">
                  {getInterruptedRecordingBannerMessage(
                    pendingDrillAttempt.reason,
                    'drill'
                  )}
                </span>

                {pendingDrillAttempt.audioBase64 && (
                  <InlineAudioClipPlayer
                    playbackId="pending-drill-attempt"
                    activePlaybackId={voicePlayback.id}
                    playbackStatus={voicePlayback.status}
                    currentTime={
                      playbackProgress.id === 'pending-drill-attempt'
                        ? playbackProgress.currentTime
                        : 0
                    }
                    duration={
                      playbackProgress.id === 'pending-drill-attempt'
                        ? playbackProgress.duration
                        : 0
                    }
                    onPlay={() =>
                      playCapturedMicAudio(
                        pendingDrillAttempt.audioBase64!,
                        pendingDrillAttempt.mimeType,
                        'pending-drill-attempt'
                      )
                    }
                    onTogglePause={() => handleToggleVoicePause('pending-drill-attempt')}
                    onSeek={(sec) => handleSeekPlayback('pending-drill-attempt', sec)}
                    playLabel="Play Recording"
                    tone="amber-banner"
                  />
                )}

                <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={drillChecking}
                    onClick={() => {
                      unlockSpeechAndAudio(getReusableUnlockedAudioElement());
                      const draft = pendingDrillAttempt;
                      void evaluatePronunciationPayload({
                        spokenText: draft.spokenText,
                        audioBase64: draft.audioBase64,
                        mimeType: draft.mimeType,
                      });
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    Check Pronunciation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (voicePlayback.id === 'pending-drill-attempt') {
                        stopAllPlayback();
                      }
                      setPendingDrillAttempt(null);
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            <div className="p-3.5 sm:p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700 break-words [overflow-wrap:anywhere]">
              <strong className="text-slate-900">Articulation Tip: </strong>
              {activeDrill.tip}
            </div>

            {pendingRetryDrill && !drillRecording && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-3 min-w-0"
              >
                <p className="font-semibold break-words [overflow-wrap:anywhere]">
                  Your recorded pronunciation clip is saved locally. Retry evaluation without re-recording.
                </p>
                {pendingRetryDrill.audioBase64 && (
                  <InlineAudioClipPlayer
                    playbackId="pending-retry-drill"
                    activePlaybackId={voicePlayback.id}
                    playbackStatus={voicePlayback.status}
                    currentTime={
                      playbackProgress.id === 'pending-retry-drill'
                        ? playbackProgress.currentTime
                        : 0
                    }
                    duration={
                      playbackProgress.id === 'pending-retry-drill'
                        ? playbackProgress.duration
                        : 0
                    }
                    onPlay={() =>
                      playCapturedMicAudio(
                        pendingRetryDrill.audioBase64!,
                        pendingRetryDrill.mimeType,
                        'pending-retry-drill'
                      )
                    }
                    onTogglePause={() => handleToggleVoicePause('pending-retry-drill')}
                    onSeek={(sec) => handleSeekPlayback('pending-retry-drill', sec)}
                    playLabel="Play My Recording"
                    pauseLabel="Pause Recording"
                    tone="amber-banner"
                  />
                )}
                <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={drillChecking}
                    onClick={() => {
                      unlockSpeechAndAudio(getReusableUnlockedAudioElement());
                      const draft = pendingRetryDrill;
                      void evaluatePronunciationPayload({
                        spokenText: draft.spokenText,
                        audioBase64: draft.audioBase64,
                        mimeType: draft.mimeType,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${drillChecking ? 'animate-spin' : ''}`} />
                    <span>{drillChecking ? 'Retrying...' : 'Retry Evaluation (No Re-Recording)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (voicePlayback.id === 'pending-retry-drill') {
                        stopAllPlayback();
                      }
                      setPendingRetryDrill(null);
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {drillResult && (
              <div className="p-4 sm:p-5 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-3.5 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>AI Pronunciation Evaluation</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs font-semibold text-emerald-900 tabular-nums">
                    <span>Accuracy: {drillResult.accuracyScore}%</span>
                    <span>Rhythm: {drillResult.rhythmScore}%</span>
                  </div>
                </div>

                {lastDrillAudio && (
                  <InlineAudioClipPlayer
                    playbackId="drill-result-recording"
                    activePlaybackId={voicePlayback.id}
                    playbackStatus={voicePlayback.status}
                    currentTime={
                      playbackProgress.id === 'drill-result-recording'
                        ? playbackProgress.currentTime
                        : 0
                    }
                    duration={
                      playbackProgress.id === 'drill-result-recording'
                        ? playbackProgress.duration
                        : 0
                    }
                    onPlay={() =>
                      playCapturedMicAudio(
                        lastDrillAudio.base64,
                        lastDrillAudio.mimeType,
                        'drill-result-recording'
                      )
                    }
                    onTogglePause={() => handleToggleVoicePause('drill-result-recording')}
                    onSeek={(sec) => handleSeekPlayback('drill-result-recording', sec)}
                    playLabel="Play My Recording"
                    pauseLabel="Pause Recording"
                    tone="emerald-card"
                  />
                )}

                <p className="text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                  <strong>Transcribed speech:</strong> “{drillResult.heardText}”
                </p>
                <p className="text-sm text-slate-800 leading-relaxed break-words [overflow-wrap:anywhere]">
                  {drillResult.coachFeedback}
                </p>
                <p className="text-xs font-medium text-emerald-900 break-words [overflow-wrap:anywhere]">
                  Next adjustment: {drillResult.specificTip}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Speaking History */}
      {speakingSessions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">
            Your Speaking &amp; Fluency History
          </h2>

          {/* Mobile compact cards */}
          <div className="md:hidden space-y-3">
            {speakingSessions.map((s) => {
              const statusValue = s.status || 'completed';
              const statusClass =
                statusValue === 'completed'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : statusValue === 'interrupted'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-red-50 text-red-700 border-red-200';
              return (
                <div
                  key={`mob-${s.id}`}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {s.scenarioTitle}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                        CEFR {s.cefrLevel} · {formatDurationLabel(s.duration)}
                      </p>
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] font-medium capitalize rounded border shrink-0 ${statusClass}`}
                    >
                      {statusValue}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px] tabular-nums">
                    <div className="p-1.5 rounded bg-white border border-slate-200">
                      <div className="text-[10px] text-slate-500">Gram</div>
                      <div>{s.grammarScore}%</div>
                    </div>
                    <div className="p-1.5 rounded bg-white border border-slate-200">
                      <div className="text-[10px] text-slate-500">Vocab</div>
                      <div>{s.vocabularyScore}%</div>
                    </div>
                    <div className="p-1.5 rounded bg-white border border-slate-200">
                      <div className="text-[10px] text-slate-500">Pron</div>
                      <div>{s.pronunciationScore}%</div>
                    </div>
                    <div className="p-1.5 rounded bg-white border border-slate-200">
                      <div className="text-[10px] text-slate-500">Fluency</div>
                      <div>{s.fluencyScore}%</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs font-mono tabular-nums">
                    <span className="text-slate-500">Overall Score</span>
                    <span className="font-semibold text-[#059669]">
                      {s.overallScore}% ({s.xpEarned > 0 ? `+${s.xpEarned} XP` : '0 XP'})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Conversation</th>
                  <th className="py-2.5 px-3 font-medium">CEFR</th>
                  <th className="py-2.5 px-3 font-medium">Duration</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Grammar</th>
                  <th className="py-2.5 px-3 font-medium">Vocab</th>
                  <th className="py-2.5 px-3 font-medium">Pronun.</th>
                  <th className="py-2.5 px-3 font-medium">Fluency</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Overall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
                {speakingSessions.map((s) => {
                  const statusValue = s.status || 'completed';
                  const statusClass =
                    statusValue === 'completed'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : statusValue === 'interrupted'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-red-50 text-red-700 border-red-200';
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">
                        {s.scenarioTitle}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.cefrLevel}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {formatDurationLabel(s.duration)}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-medium capitalize rounded border ${statusClass}`}
                        >
                          {statusValue}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.grammarScore}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.vocabularyScore}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.pronunciationScore}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.fluencyScore}%
                      </td>
                      <td className="py-2.5 pl-3 font-mono text-xs text-right font-semibold text-[#059669]">
                        {s.overallScore}% ({s.xpEarned > 0 ? `+${s.xpEarned} XP` : '0 XP'})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

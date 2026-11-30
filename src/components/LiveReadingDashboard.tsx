import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  analyzeLiveReadingSegment,
  prepareReadingPassageIntelligence,
} from '../lib/aiClient';
import {
  acquireValidatedMicrophoneStream,
  attachStreamInterruptionListener,
  classifyMicrophoneError,
  createSupportedMediaRecorder,
  encodeValidatedAudioBlobToBase64,
  endRecordingSession,
  isMobileBrowser,
  releaseMediaStream,
  tryBeginRecordingSession,
  validateBase64AudioPayload,
} from '../lib/microphone';
import { createCompatibleAudioContext } from '../lib/pcmAudio';
import { evaluateRecordingStop } from '../lib/recordingGuard';
import {
  CefrLevel,
  LearningMaterial,
  ReadingFillerItem,
  ReadingGrammarFinding,
  ReadingIdiomItem,
  ReadingPronunciationFinding,
  ReadingSynonymItem,
  ReadingWordStatus,
} from '../types';

interface LiveReadingDashboardProps {
  material: LearningMaterial;
  cefrLevel: CefrLevel;
  activeClipKey: string | null;
  clipStatus: 'idle' | 'playing' | 'paused';
  playbackRate?: number;
  audioError?: string | null;
  onSpeakText: (text: string, clipKey: string, rate?: number) => void;
  onReplayText?: (text: string, clipKey: string, rate?: number) => void;
  onToggleClipPause: (clipKey: string) => void;
  onStopAudio?: () => void;
  onChangePlaybackRate?: (rate: number) => void;
  onDismissAudioError?: () => void;
}

interface PassageToken {
  id: number;
  paragraphIndex: number;
  raw: string;
  leadingPunct: string;
  cleanWord: string;
  normalized: string;
  trailingPunct: string;
}

interface WordEvaluationState {
  status: Exclude<ReadingWordStatus, 'pending' | 'current'>;
  spokenAs?: string;
  note?: string;
}

interface SegmentHistoryItem {
  segmentIndex: number;
  heardTranscript: string;
  pronunciationAccuracy: number | null;
  grammarMistakeCount: number;
  readingMistakeCount: number;
  pronunciationIssueCount: number;
}

interface LiveFillerCoaching {
  id: string;
  segmentIndex: number;
  triggerReason: string;
  expression: string;
  whenToUse: string;
  alternatives: string[];
}

function normalizeWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9']/g, '');
}

function isFuzzyWordMatch(expected: string, spoken: string): boolean {
  if (!expected || !spoken) return false;
  if (expected === spoken) return true;
  if (
    expected.length >= 4 &&
    spoken.length >= 4 &&
    (expected.startsWith(spoken.slice(0, 4)) || spoken.startsWith(expected.slice(0, 4)))
  ) {
    return true;
  }
  if (Math.abs(expected.length - spoken.length) <= 1 && expected.length >= 4) {
    let diffs = 0;
    const minLen = Math.min(expected.length, spoken.length);
    for (let i = 0; i < minLen; i++) {
      if (expected[i] !== spoken[i]) diffs++;
    }
    if (diffs <= 1) return true;
  }
  return false;
}

export const LiveReadingDashboard: React.FC<LiveReadingDashboardProps> = ({
  material,
  cefrLevel,
  activeClipKey,
  clipStatus,
  playbackRate = 1.0,
  audioError = null,
  onSpeakText,
  onReplayText,
  onToggleClipPause,
  onStopAudio,
  onChangePlaybackRate,
  onDismissAudioError,
}) => {
  // Mobile tab view: keep reading area and dashboard cleanly accessible on small screens
  const [mobilePanel, setMobilePanel] = useState<'reading' | 'dashboard'>('reading');

  // Tokenize reading passage into paragraphs & interactive word tokens
  const { paragraphs, allTokens } = useMemo(() => {
    const paras = material.lessonBody
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const tokens: PassageToken[] = [];
    const grouped: PassageToken[][] = [];

    paras.forEach((pText, pIdx) => {
      const pTokens: PassageToken[] = [];
      const rawParts = pText.split(/\s+/).filter(Boolean);
      for (const raw of rawParts) {
        const match = raw.match(/^([^A-Za-z0-9']*)([A-Za-z0-9'’-]+)([^A-Za-z0-9']*)$/);
        const leadingPunct = match ? match[1] : '';
        const cleanWord = match ? match[2] : raw;
        const trailingPunct = match ? match[3] : '';
        const normalized = normalizeWord(cleanWord);
        const tok: PassageToken = {
          id: tokens.length,
          paragraphIndex: pIdx,
          raw,
          leadingPunct,
          cleanWord,
          normalized,
          trailingPunct,
        };
        tokens.push(tok);
        pTokens.push(tok);
      }
      grouped.push(pTokens);
    });

    return { paragraphs: grouped, allTokens: tokens };
  }, [material.lessonBody]);

  // Passage intelligence (Section A Synonyms, Section B Idioms, Section E Smart Fillers)
  const [prepLoading, setPrepLoading] = useState(true);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [synonyms, setSynonyms] = useState<ReadingSynonymItem[]>([]);
  const [idioms, setIdioms] = useState<ReadingIdiomItem[]>([]);
  const [smartFillers, setSmartFillers] = useState<ReadingFillerItem[]>([]);

  // Live Reading Speech & Word Tracking State
  const [wordStates, setWordStates] = useState<Record<number, WordEvaluationState>>({});
  const [cursorIndex, setCursorIndex] = useState(0);
  const [liveWordIndex, setLiveWordIndex] = useState<number | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<number | null>(null);

  // Microphone & Waveform State (Manual Record -> Send workflow)
  const [isStartingMic, setIsStartingMic] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    new Array(24).fill(6)
  );
  const [analyzingStep, setAnalyzingStep] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [pendingInterruptedSegment, setPendingInterruptedSegment] = useState<{
    audioBase64?: string;
    mimeType: string;
    browserTranscript: string;
    segmentStartIdx: number;
    durationSeconds: number;
    reason: 'interrupted' | 'max-duration';
  } | null>(null);
  const [pendingRetrySegment, setPendingRetrySegment] = useState<{
    audioBase64?: string;
    mimeType: string;
    browserTranscript: string;
    segmentStartIdx: number;
  } | null>(null);

  // Accumulated Live Dashboard Findings (never wiped when mic stops)
  const [grammarFindings, setGrammarFindings] = useState<ReadingGrammarFinding[]>([]);
  const [pronunciationFindings, setPronunciationFindings] = useState<
    ReadingPronunciationFinding[]
  >([]);
  const [liveFillerUpdates, setLiveFillerUpdates] = useState<LiveFillerCoaching[]>([]);
  const [segmentHistory, setSegmentHistory] = useState<SegmentHistoryItem[]>([]);

  // Progressive Disclosure: show the most relevant section first without overloading screen
  const [openSections, setOpenSections] = useState({
    A: true,
    B: false,
    C: false,
    D: false,
    E: false,
    log: false,
  });
  const [showAllBySection, setShowAllBySection] = useState<Record<string, boolean>>({});

  // Refs for safe audio capture, submission locking & cleanup
  const isUnmountedRef = useRef(false);
  const isStartingRef = useRef(false);
  const isSendingRef = useRef(false);
  const manualStopRequestedRef = useRef(false);
  const maxDurationReachedRef = useRef(false);
  const discardOnStopRef = useRef(false);
  const recorderErrorHandledRef = useRef(false);
  const recordingSessionTokenRef = useRef<string | null>(null);
  const trackInterruptionCleanupRef = useRef<(() => void) | null>(null);
  const recordSecondsRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<unknown>(null);
  const liveTranscriptRef = useRef('');
  const timerRef = useRef<number | null>(null);
  const completeStepTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const cursorRef = useRef(0);
  const segmentStartIdxRef = useRef(0);

  useEffect(() => {
    cursorRef.current = cursorIndex;
  }, [cursorIndex]);

  // Reset tracking when switching materials
  useEffect(() => {
    abortAndDiscardRecording();
    setWordStates({});
    setCursorIndex(0);
    cursorRef.current = 0;
    setLiveWordIndex(null);
    setSelectedTokenId(null);
    setGrammarFindings([]);
    setPronunciationFindings([]);
    setLiveFillerUpdates([]);
    setSegmentHistory([]);
    setLiveTranscript('');
    setRecordSeconds(0);
    setAnalysisError(null);
    if (completeStepTimerRef.current) {
      window.clearTimeout(completeStepTimerRef.current);
      completeStepTimerRef.current = null;
    }
    setAnalyzingStep(0);
    setOpenSections({
      A: true,
      B: false,
      C: false,
      D: false,
      E: false,
      log: false,
    });
    setShowAllBySection({});
  }, [material.id]);

  // Load passage-grounded Synonyms, Idioms & CEFR Smart Fillers immediately
  useEffect(() => {
    let cancelled = false;
    setPrepLoading(true);
    setPrepError(null);

    prepareReadingPassageIntelligence({
      materialId: material.id,
      title: material.title,
      cefrLevel: material.cefrLevel || cefrLevel,
      lessonBody: material.lessonBody,
      vocabularyNotes: material.vocabularyNotes,
    })
      .then((res) => {
        if (cancelled) return;
        setSynonyms(res.synonyms || []);
        setIdioms(res.idioms || []);
        setSmartFillers(res.smartFillers || []);
      })
      .catch((err) => {
        if (cancelled) return;
        setPrepError(
          err instanceof Error
            ? err.message
            : 'Could not prepare passage vocabulary details.'
        );
      })
      .finally(() => {
        if (!cancelled) setPrepLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    cefrLevel,
    material.cefrLevel,
    material.id,
    material.lessonBody,
    material.title,
    material.vocabularyNotes,
  ]);

  // Cleanup audio & speech recognition on unmount
  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      discardOnStopRef.current = true;
      manualStopRequestedRef.current = false;
      isSendingRef.current = false;
      isStartingRef.current = false;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (trackInterruptionCleanupRef.current) {
        try {
          trackInterruptionCleanupRef.current();
        } catch {}
        trackInterruptionCleanupRef.current = null;
      }
      if (speechRecRef.current) {
        try {
          (speechRecRef.current as { abort: () => void }).abort();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.ondataavailable = null;
          mediaRecorderRef.current.onerror = null;
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      releaseMediaStream(streamRef.current);
      streamRef.current = null;
      if (recordingSessionTokenRef.current) {
        endRecordingSession(recordingSessionTokenRef.current);
        recordingSessionTokenRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Preserve captured reading audio safely if mobile screen locks or tab loses focus mid-take
  useEffect(() => {
    const handleBackgroundInterruption = () => {
      const rec = mediaRecorderRef.current;
      if (!rec || rec.state !== 'recording' || discardOnStopRef.current) {
        return;
      }
      manualStopRequestedRef.current = false;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      stopWaveformMonitor();
      if (speechRecRef.current) {
        try {
          (speechRecRef.current as { stop: () => void }).stop();
        } catch {}
        speechRecRef.current = null;
      }
      setIsRecording(false);
      try {
        rec.stop();
      } catch {}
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

  const stopWaveformMonitor = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setWaveformBars(new Array(24).fill(6));
  };

  const submitValidatedReadingSegment = async (params: {
    audioBase64?: string;
    mimeType: string;
    browserText: string;
    segmentStartIdx: number;
  }) => {
    const cleanBrowserText = params.browserText.trim();
    if (params.audioBase64) {
      const check = validateBase64AudioPayload(params.audioBase64);
      if (check.ok === false && !cleanBrowserText) {
        setAnalysisError(check.error);
        setLiveWordIndex(null);
        return;
      }
    }
    if (!params.audioBase64 && !cleanBrowserText) {
      setAnalysisError(
        'Recording was empty or too short to capture speech. Hold Record while reading a few words aloud.'
      );
      setLiveWordIndex(null);
      return;
    }

    setAnalysisError(null);
    setPendingInterruptedSegment(null);
    setPendingRetrySegment(null);
    setAnalyzingStep(2);

    try {
      // Send a generous window starting right before segmentStartIdx up to ~65 words ahead
      const winStart = Math.max(0, params.segmentStartIdx - 2);
      const winEnd = Math.min(allTokens.length, params.segmentStartIdx + 65);
      const windowTokens = allTokens.slice(winStart, winEnd);
      const expectedWindowText = windowTokens.map((t) => t.raw).join(' ');

      const result = await analyzeLiveReadingSegment({
        cefrLevel: material.cefrLevel || cefrLevel,
        passageText: material.lessonBody,
        expectedWindowText,
        browserTranscript: cleanBrowserText,
        audioBase64: params.audioBase64 || undefined,
        mimeType: params.mimeType || 'audio/webm',
      });

      setAnalyzingStep(3);

      if (!result.speechDetected) {
        setAnalysisError(
          'No clear spoken words were detected in that audio clip. Please read closer to your microphone.'
        );
        setLiveWordIndex(null);
        setAnalyzingStep(0);
        return;
      }

      const nextSegmentIdx = segmentHistory.length + 1;

      // Align AI-evaluated words sequentially onto actual passage tokens
      if (result.wordEvaluations.length > 0) {
        let searchPtr = winStart;
        const updates: Record<number, WordEvaluationState> = {};

        for (const ev of result.wordEvaluations) {
          const normTarget = normalizeWord(ev.targetWord);
          if (!normTarget) continue;
          const searchLimit = Math.min(winEnd, searchPtr + 10);
          for (let idx = searchPtr; idx < searchLimit; idx++) {
            if (isFuzzyWordMatch(allTokens[idx].normalized, normTarget)) {
              updates[idx] = {
                status: ev.status,
                spokenAs: ev.spokenAs,
                note: ev.note,
              };
              searchPtr = idx + 1;
              break;
            }
          }
        }

        setWordStates((prev) => ({ ...prev, ...updates }));
        const nextCursor = Math.min(searchPtr, allTokens.length);
        setCursorIndex(nextCursor);
        cursorRef.current = nextCursor;
      }

      setLiveWordIndex(null);

      // Append Grammar / Reading Mistake findings (preserving complete history)
      if (result.grammarFindings.length > 0) {
        const stampedGrammar: ReadingGrammarFinding[] = result.grammarFindings.map(
          (g, idx) => ({
            ...g,
            id: `g-${nextSegmentIdx}-${idx}-${Date.now()}`,
            segmentIndex: nextSegmentIdx,
          })
        );
        setGrammarFindings((prev) => [...stampedGrammar, ...prev]);
      }

      // Append Pronunciation Monitor findings (preserving history)
      if (result.pronunciationFindings.length > 0) {
        const stampedPron: ReadingPronunciationFinding[] =
          result.pronunciationFindings.map((p, idx) => ({
            ...p,
            id: `p-${nextSegmentIdx}-${idx}-${Date.now()}`,
            segmentIndex: nextSegmentIdx,
          }));
        setPronunciationFindings((prev) => [...stampedPron, ...prev]);
      }

      // Append any live filler coaching tip triggered by audible hesitation
      if (result.fillerSuggestionUpdate) {
        const upd = result.fillerSuggestionUpdate;
        setLiveFillerUpdates((prev) => [
          {
            id: `f-${nextSegmentIdx}-${Date.now()}`,
            segmentIndex: nextSegmentIdx,
            ...upd,
          },
          ...prev,
        ]);
      }

      const grammarMistakeCount = result.grammarFindings.filter(
        (f) => f.kind === 'grammar_mistake'
      ).length;
      const readingMistakeCount = result.grammarFindings.filter(
        (f) => f.kind === 'reading_mistake'
      ).length;

      setSegmentHistory((prev) => [
        {
          segmentIndex: nextSegmentIdx,
          heardTranscript: result.heardTranscript,
          pronunciationAccuracy: result.pronunciationAccuracy,
          grammarMistakeCount,
          readingMistakeCount,
          pronunciationIssueCount: result.pronunciationFindings.length,
        },
        ...prev,
      ]);

      // Automatically focus the most relevant live feedback section after Send
      setOpenSections((prev) => ({
        ...prev,
        A: false,
        C: result.grammarFindings.length > 0 ? true : prev.C,
        D:
          result.pronunciationFindings.length > 0 ||
          result.grammarFindings.length === 0
            ? true
            : prev.D,
        E: result.fillerSuggestionUpdate ? true : prev.E,
      }));
      setAnalyzingStep(4);
      if (completeStepTimerRef.current) {
        window.clearTimeout(completeStepTimerRef.current);
      }
      completeStepTimerRef.current = window.setTimeout(() => {
        completeStepTimerRef.current = null;
        setAnalyzingStep((prev) => (prev === 4 ? 0 : prev));
      }, 2200);
    } catch (err) {
      if (completeStepTimerRef.current) {
        window.clearTimeout(completeStepTimerRef.current);
        completeStepTimerRef.current = null;
      }
      setAnalyzingStep(0);
      setPendingRetrySegment({
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
        browserTranscript: cleanBrowserText,
        segmentStartIdx: params.segmentStartIdx,
      });
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Live audio analysis could not be completed.'
      );
      setLiveWordIndex(null);
    }
  };

  const advanceLivePointerFromTranscript = (transcript: string) => {
    const words = transcript
      .split(/\s+/)
      .map(normalizeWord)
      .filter(Boolean);
    if (words.length === 0 || allTokens.length === 0) return;

    let ptr = segmentStartIdxRef.current;
    for (const spokenWord of words) {
      const maxSearch = Math.min(allTokens.length, ptr + 7);
      for (let i = ptr; i < maxSearch; i++) {
        if (isFuzzyWordMatch(allTokens[i].normalized, spokenWord)) {
          ptr = i + 1;
          break;
        }
      }
    }
    const clampedCurrent = Math.min(ptr, allTokens.length - 1);
    setLiveWordIndex(clampedCurrent);
  };

  const finalizeReadingAudioCapture = async (params: {
    audioBlob: Blob | null;
    mimeType: string;
    browserText: string;
    segmentStartIdx: number;
    wasManualStop: boolean;
    wasCancelled: boolean;
    reachedMax: boolean;
    capturedSeconds: number;
    fromError: boolean;
  }) => {
    const cleanText = params.browserText.trim();
    const preEval = evaluateRecordingStop({
      manualStopRequested: params.fromError ? false : params.wasManualStop,
      cancelled: params.wasCancelled,
      maxDurationReached: params.reachedMax,
      hasContent: Boolean((params.audioBlob && params.audioBlob.size > 0) || cleanText),
    });

    if (preEval.reason === 'cancelled') {
      return;
    }

    setAnalyzingStep(1);
    let encoded:
      | { ok: true; audioBase64: string; mimeType: string }
      | { ok: false; reason: string; error: string } = {
      ok: false,
      reason: 'empty',
      error: 'Recording was empty.',
    };

    if (params.audioBlob && params.audioBlob.size > 0) {
      encoded = await encodeValidatedAudioBlobToBase64(params.audioBlob, params.mimeType);
    }

    const hasValidAudio = encoded.ok === true;
    const evaluation = evaluateRecordingStop({
      manualStopRequested: params.fromError ? false : params.wasManualStop,
      cancelled: params.wasCancelled,
      maxDurationReached: params.reachedMax,
      hasContent: Boolean(hasValidAudio || cleanText),
    });

    if (!hasValidAudio && !cleanText) {
      setAnalyzingStep(0);
      setLiveWordIndex(null);
      if (evaluation.reason === 'interrupted' || params.fromError) {
        setAnalysisError(
          'Microphone recording was interrupted before clear speech was captured. Click Record to try again.'
        );
      } else if (params.audioBlob && params.audioBlob.size > 0 && encoded.ok === false) {
        setAnalysisError(encoded.error);
      } else {
        setAnalysisError(
          'Recording was too short to capture speech. Hold Record while reading a few words aloud.'
        );
      }
      return;
    }

    const finalMime = encoded.ok ? encoded.mimeType : params.mimeType || 'audio/webm';
    const audioBase64 = encoded.ok ? encoded.audioBase64 : undefined;

    if (!evaluation.shouldAutoSubmit) {
      setAnalyzingStep(0);
      setLiveWordIndex(null);
      setPendingInterruptedSegment({
        audioBase64,
        mimeType: finalMime,
        browserTranscript: cleanText,
        segmentStartIdx: params.segmentStartIdx,
        durationSeconds: params.capturedSeconds,
        reason: evaluation.reason === 'max-duration' ? 'max-duration' : 'interrupted',
      });
      return;
    }

    await submitValidatedReadingSegment({
      audioBase64,
      mimeType: finalMime,
      browserText: cleanText,
      segmentStartIdx: params.segmentStartIdx,
    });
  };

  const cleanupStreamTracks = () => {
    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }
    if (streamRef.current) {
      releaseMediaStream(streamRef.current);
      streamRef.current = null;
    }
    if (recordingSessionTokenRef.current) {
      endRecordingSession(recordingSessionTokenRef.current);
      recordingSessionTokenRef.current = null;
    }
  };

  function abortAndDiscardRecording() {
    discardOnStopRef.current = true;
    manualStopRequestedRef.current = false;
    maxDurationReachedRef.current = false;
    isSendingRef.current = false;
    isStartingRef.current = false;
    setIsStartingMic(false);
    setIsSending(false);
    setIsRecording(false);
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    setLiveWordIndex(null);
    setPendingInterruptedSegment(null);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopWaveformMonitor();

    if (speechRecRef.current) {
      try {
        (speechRecRef.current as { abort: () => void }).abort();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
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
      } catch {
        // ignore
      }
      mediaRecorderRef.current = null;
    }
    chunksRef.current = [];
    cleanupStreamTracks();
  }

  const handleSendRecording = () => {
    if (!isRecording || isSendingRef.current || (analyzingStep > 0 && analyzingStep < 4)) return;
    isSendingRef.current = true;
    manualStopRequestedRef.current = true;
    discardOnStopRef.current = false;
    setIsSending(true);
    setIsRecording(false);
    if (completeStepTimerRef.current) {
      window.clearTimeout(completeStepTimerRef.current);
      completeStepTimerRef.current = null;
    }
    setAnalyzingStep(1);

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopWaveformMonitor();

    if (speechRecRef.current) {
      try {
        (speechRecRef.current as { stop: () => void }).stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }

    if (trackInterruptionCleanupRef.current) {
      try {
        trackInterruptionCleanupRef.current();
      } catch {}
      trackInterruptionCleanupRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        // Calling stop() triggers the final dataavailable event followed by onstop
        recorder.stop();
      } catch {
        cleanupStreamTracks();
        mediaRecorderRef.current = null;
        isSendingRef.current = false;
        setIsSending(false);
        setAnalysisError('Could not finalize recording. Please try recording again.');
      }
    } else {
      cleanupStreamTracks();
      mediaRecorderRef.current = null;
      const mime = recorder?.mimeType || 'audio/webm';
      const blob =
        chunksRef.current.length > 0
          ? new Blob(chunksRef.current, { type: mime })
          : null;
      chunksRef.current = [];
      isSendingRef.current = false;
      setIsSending(false);
      void finalizeReadingAudioCapture({
        audioBlob: blob,
        mimeType: mime,
        browserText: liveTranscriptRef.current,
        segmentStartIdx: segmentStartIdxRef.current,
        wasManualStop: true,
        wasCancelled: false,
        reachedMax: false,
        capturedSeconds: recordSecondsRef.current,
        fromError: false,
      });
    }
  };

  const handleStartRecording = async () => {
    if (
      isRecording ||
      isStartingRef.current ||
      isSendingRef.current ||
      (analyzingStep > 0 && analyzingStep < 4)
    ) {
      return;
    }
    if (completeStepTimerRef.current) {
      window.clearTimeout(completeStepTimerRef.current);
      completeStepTimerRef.current = null;
    }
    setAnalyzingStep(0);

    const sessionToken = tryBeginRecordingSession('live-reading');
    if (!sessionToken) {
      setAnalysisError(
        'Another microphone recording session is already active. Stop or cancel it before starting a new recording.'
      );
      return;
    }

    recordingSessionTokenRef.current = sessionToken;
    isStartingRef.current = true;
    setIsStartingMic(true);
    setAnalysisError(null);
    setPendingInterruptedSegment(null);
    setPendingRetrySegment(null);
    discardOnStopRef.current = false;
    manualStopRequestedRef.current = false;
    maxDurationReachedRef.current = false;
    recorderErrorHandledRef.current = false;
    recordSecondsRef.current = 0;

    try {
      const stream = await acquireValidatedMicrophoneStream();
      if (
        isUnmountedRef.current ||
        discardOnStopRef.current ||
        recordingSessionTokenRef.current !== sessionToken
      ) {
        releaseMediaStream(stream);
        endRecordingSession(sessionToken);
        if (recordingSessionTokenRef.current === sessionToken) {
          recordingSessionTokenRef.current = null;
        }
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      liveTranscriptRef.current = '';
      setLiveTranscript('');
      setRecordSeconds(0);

      const startIdx =
        cursorRef.current >= allTokens.length ? 0 : cursorRef.current;
      segmentStartIdxRef.current = startIdx;
      setLiveWordIndex(startIdx);

      // Start real Web Audio AnalyserNode for genuine live waveform bars
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = createCompatibleAudioContext(AudioCtx);
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;

          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const updateWave = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArr);
            const bars: number[] = [];
            for (let i = 0; i < 24; i++) {
              const bin = dataArr[i % dataArr.length] || 0;
              bars.push(Math.max(8, Math.min(100, Math.round((bin / 255) * 100))));
            }
            setWaveformBars(bars);
            rafRef.current = window.requestAnimationFrame(updateWave);
          };
          rafRef.current = window.requestAnimationFrame(updateWave);
        }
      } catch {
        // Waveform fallback remains safe
      }

      // Parallel browser SpeechRecognition strictly for desktop real-time word cursor tracking.
      // Never run concurrently on iOS/Android mobile browsers because claiming SpeechRecognition
      // steals exclusive audio focus and kills the active MediaRecorder track mid-take.
      const SpeechRecClass =
        typeof window !== 'undefined' && !isMobileBrowser()
          ? (
              window as unknown as {
                SpeechRecognition?: new () => {
                  continuous: boolean;
                  interimResults: boolean;
                  lang: string;
                  start: () => void;
                  stop: () => void;
                  abort: () => void;
                  onresult: (e: {
                    results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
                  }) => void;
                  onerror: () => void;
                };
                webkitSpeechRecognition?: new () => {
                  continuous: boolean;
                  interimResults: boolean;
                  lang: string;
                  start: () => void;
                  stop: () => void;
                  abort: () => void;
                  onresult: (e: {
                    results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
                  }) => void;
                  onerror: () => void;
                };
              }
            ).SpeechRecognition ||
            (
              window as unknown as {
                webkitSpeechRecognition?: new () => {
                  continuous: boolean;
                  interimResults: boolean;
                  lang: string;
                  start: () => void;
                  stop: () => void;
                  abort: () => void;
                  onresult: (e: {
                    results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
                  }) => void;
                  onerror: () => void;
                };
              }
            ).webkitSpeechRecognition
          : null;

      if (SpeechRecClass) {
        try {
          const rec = new SpeechRecClass();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = material.defaultAccent === 'en-GB' ? 'en-GB' : 'en-US';
          rec.onresult = (e) => {
            let text = '';
            for (let i = 0; i < e.results.length; i++) {
              text += e.results[i][0].transcript + ' ';
            }
            const clean = text.trim();
            if (clean) {
              liveTranscriptRef.current = clean;
              setLiveTranscript(clean);
              advanceLivePointerFromTranscript(clean);
            }
          };
          rec.onerror = () => {};
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // Audio recorder still handles full analysis
        }
      }

      const { recorder, mimeType: selectedMime } = createSupportedMediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      trackInterruptionCleanupRef.current = attachStreamInterruptionListener(stream, () => {
        if (discardOnStopRef.current || manualStopRequestedRef.current) return;
        manualStopRequestedRef.current = false;
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stopWaveformMonitor();
        if (speechRecRef.current) {
          try {
            (speechRecRef.current as { stop: () => void }).stop();
          } catch {}
          speechRecRef.current = null;
        }
        setIsRecording(false);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            cleanupStreamTracks();
            mediaRecorderRef.current = null;
            setAnalysisError('Microphone connection was interrupted. Click Record to try again.');
          }
        }
      });

      const finishRecorder = (fromError: boolean) => {
        const wasManualStop = fromError ? false : manualStopRequestedRef.current;
        const wasCancelled = discardOnStopRef.current;
        const reachedMax = maxDurationReachedRef.current;
        const capturedSeconds = recordSecondsRef.current;

        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stopWaveformMonitor();
        if (speechRecRef.current) {
          try {
            (speechRecRef.current as { stop: () => void }).stop();
          } catch {}
          speechRecRef.current = null;
        }
        cleanupStreamTracks();
        mediaRecorderRef.current = null;
        manualStopRequestedRef.current = false;
        maxDurationReachedRef.current = false;
        isSendingRef.current = false;
        setIsSending(false);
        setIsRecording(false);

        if (wasCancelled) {
          chunksRef.current = [];
          return;
        }

        const mime = recorder.mimeType || selectedMime || 'audio/webm';
        const capturedChunks = chunksRef.current;
        chunksRef.current = [];
        const blob =
          capturedChunks.length > 0
            ? new Blob(capturedChunks, { type: mime })
            : null;

        void finalizeReadingAudioCapture({
          audioBlob: blob,
          mimeType: mime,
          browserText: liveTranscriptRef.current,
          segmentStartIdx: segmentStartIdxRef.current,
          wasManualStop,
          wasCancelled,
          reachedMax,
          capturedSeconds,
          fromError,
        });
      };

      recorder.onerror = () => {
        if (recorderErrorHandledRef.current) return;
        recorderErrorHandledRef.current = true;
        finishRecorder(true);
      };
      recorder.onstop = () => {
        if (recorderErrorHandledRef.current) return;
        finishRecorder(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          const next = s + 1;
          recordSecondsRef.current = next;
          // Safely pause at 180s without auto-sending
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
      chunksRef.current = [];
      cleanupStreamTracks();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      stopWaveformMonitor();
      setIsRecording(false);
      setAnalysisError(classifyMicrophoneError(err).message);
    } finally {
      isStartingRef.current = false;
      if (!isUnmountedRef.current) {
        setIsStartingMic(false);
      }
    }
  };

  const handleResetReadingSession = () => {
    abortAndDiscardRecording();
    setWordStates({});
    setCursorIndex(0);
    cursorRef.current = 0;
    setLiveWordIndex(null);
    setSelectedTokenId(null);
    setGrammarFindings([]);
    setPronunciationFindings([]);
    setLiveFillerUpdates([]);
    setSegmentHistory([]);
    setLiveTranscript('');
    setRecordSeconds(0);
    setAnalysisError(null);
    setAnalyzingStep(0);
    setOpenSections({
      A: true,
      B: false,
      C: false,
      D: false,
      E: false,
      log: false,
    });
    setShowAllBySection({});
  };

  // Real session stats computed solely from analyzed words & segments
  const readingStats = useMemo(() => {
    const entries = Object.values(wordStates);
    const evaluatedCount = entries.length;
    const correctCount = entries.filter((e) => e.status === 'correct').length;
    const difficultyCount = entries.filter((e) => e.status === 'difficulty').length;
    const errorCount = entries.filter((e) => e.status === 'error').length;

    const realAccuracies = segmentHistory
      .map((s) => s.pronunciationAccuracy)
      .filter((a): a is number => typeof a === 'number');
    const avgPronunciationAccuracy =
      realAccuracies.length > 0
        ? Math.round(
            realAccuracies.reduce((sum, n) => sum + n, 0) / realAccuracies.length
          )
        : null;

    return {
      evaluatedCount,
      correctCount,
      difficultyCount,
      errorCount,
      avgPronunciationAccuracy,
      realSegmentScores: [...segmentHistory].reverse(),
    };
  }, [segmentHistory, wordStates]);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleShowAll = (sectionKey: string) => {
    setShowAllBySection((prev) => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const selectedToken =
    selectedTokenId !== null ? allTokens[selectedTokenId] || null : null;
  const selectedTokenEval =
    selectedTokenId !== null ? wordStates[selectedTokenId] || null : null;

  const matchedVocabNote = useMemo(() => {
    if (!selectedToken) return null;
    const cleanLower = selectedToken.cleanWord.toLowerCase();
    return (
      material.vocabularyNotes?.find(
        (v) => v.term.trim().toLowerCase() === cleanLower
      ) || null
    );
  }, [selectedToken, material.vocabularyNotes]);

  const matchedSynonym = useMemo(() => {
    if (!selectedToken) return null;
    const cleanLower = selectedToken.cleanWord.toLowerCase();
    return (
      synonyms.find((s) => s.word.trim().toLowerCase() === cleanLower) || null
    );
  }, [selectedToken, synonyms]);

  const isAnalyzing = isSending || (analyzingStep > 0 && analyzingStep < 4);
  const visibleSynonyms = showAllBySection.A ? synonyms : synonyms.slice(0, 3);
  const visibleIdioms = showAllBySection.B ? idioms : idioms.slice(0, 3);
  const visibleGrammar = showAllBySection.C
    ? grammarFindings
    : grammarFindings.slice(0, 3);
  const visiblePronunciation = showAllBySection.D
    ? pronunciationFindings
    : pronunciationFindings.slice(0, 3);
  const visibleFillers = showAllBySection.E
    ? smartFillers
    : smartFillers.slice(0, 3);

  return (
    <div className="space-y-4">
      {/* Mobile View Switcher (keeps reading area primary on small viewports) */}
      <div className="lg:hidden flex items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-2.5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-neutral-900 rounded-lg flex-1">
          <button
            type="button"
            onClick={() => setMobilePanel('reading')}
            className={`flex-1 py-2 px-3 min-h-[42px] text-xs rounded-md transition-colors cursor-pointer ${
              mobilePanel === 'reading'
                ? 'bg-white dark:bg-neutral-950 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-neutral-400'
            }`}
          >
            Reading Passage
          </button>
          <button
            type="button"
            onClick={() => setMobilePanel('dashboard')}
            className={`flex-1 py-2 px-3 min-h-[42px] text-xs rounded-md transition-colors cursor-pointer ${
              mobilePanel === 'dashboard'
                ? 'bg-white dark:bg-neutral-950 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-neutral-400'
            }`}
          >
            AI Assistant
            {grammarFindings.length + pronunciationFindings.length > 0
              ? ` (${grammarFindings.length + pronunciationFindings.length})`
              : ''}
          </button>
        </div>
        {isRecording && (
          <span className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 tabular-nums shrink-0 pl-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
            {formatTimer(recordSeconds)}
          </span>
        )}
      </div>

      {/* Balanced Reading-First Workspace */}
      <div className="grid lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* LEFT SIDE: MAIN FOCUS — READING PASSAGE & RECORDING BAR */}
        <section
          className={`lg:col-span-7 ${
            mobilePanel === 'reading' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200/90 dark:border-neutral-800 rounded-xl p-4 sm:p-8 space-y-5 sm:space-y-6">
            {/* Calm Passage Toolbar */}
            <div className="flex flex-col gap-3 pb-4 border-b border-slate-100 dark:border-neutral-800">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <h2 className="text-base text-slate-900 dark:text-white">
                    Reading Passage
                  </h2>
                  {readingStats.evaluatedCount > 0 && (
                    <span className="text-xs text-slate-400 dark:text-neutral-500 tabular-nums">
                      {readingStats.evaluatedCount}/{allTokens.length} words checked
                    </span>
                  )}
                </div>

                {/* Speech Speed Controls */}
                {onChangePlaybackRate && (
                  <div
                    role="group"
                    aria-label="Reading speech speed"
                    className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-neutral-900 rounded-lg font-mono"
                  >
                    {[0.75, 0.9, 1.0, 1.15].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => onChangePlaybackRate(rate)}
                        className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer tabular-nums ${
                          playbackRate === rate
                            ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeClipKey === 'lesson-body' && clipStatus !== 'idle') {
                      onToggleClipPause('lesson-body');
                    } else {
                      onSpeakText(material.lessonBody, 'lesson-body', playbackRate);
                    }
                  }}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[36px] text-xs border rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    activeClipKey === 'lesson-body' && clipStatus !== 'idle'
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white dark:bg-neutral-950 border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900'
                  }`}
                >
                  {activeClipKey === 'lesson-body' && clipStatus === 'playing' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </>
                  ) : activeClipKey === 'lesson-body' && clipStatus === 'paused' ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      Listen
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    (onReplayText || onSpeakText)(
                      material.lessonBody,
                      'lesson-body',
                      playbackRate
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[36px] text-xs bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Replay
                </button>

                {activeClipKey === 'lesson-body' && clipStatus !== 'idle' && onStopAudio && (
                  <button
                    type="button"
                    onClick={onStopAudio}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[36px] text-xs bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop
                  </button>
                )}
              </div>

              {audioError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2"
                >
                  <span>{audioError}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        (onReplayText || onSpeakText)(
                          material.lessonBody,
                          'lesson-body',
                          playbackRate
                        )
                      }
                      className="px-2.5 py-1 rounded bg-amber-700 text-white font-medium cursor-pointer"
                    >
                      Retry
                    </button>
                    {onDismissAudioError && (
                      <button
                        type="button"
                        onClick={onDismissAudioError}
                        className="text-amber-800 dark:text-amber-200 underline cursor-pointer"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean, Spacious Passage Text */}
            <div className="space-y-5 text-[16px] sm:text-[17px] leading-[1.95] text-slate-800 dark:text-neutral-100 max-w-[68ch] select-text">
              {paragraphs.map((pTokens, pIdx) => (
                <p key={pIdx}>
                  {pTokens.map((tok, tIdx) => {
                    const evalState = wordStates[tok.id];
                    const isCurrent =
                      liveWordIndex === tok.id ||
                      (isRecording && liveWordIndex === null && cursorIndex === tok.id);
                    const isCursor = !isRecording && cursorIndex === tok.id;
                    const isSelected = selectedTokenId === tok.id;
                    const isSpeakingThis =
                      activeClipKey === `tok-${tok.id}` && clipStatus === 'playing';

                    let tokenClass =
                      'hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded px-0.5 transition-colors cursor-pointer';
                    if (isSpeakingThis) {
                      tokenClass =
                        'bg-[#1D4ED8] text-white dark:bg-sky-500 dark:text-neutral-950 rounded px-1 font-semibold ring-2 ring-[#1D4ED8] shadow-sm transition-all cursor-pointer';
                    } else if (isSelected) {
                      tokenClass =
                        'bg-blue-100 dark:bg-blue-900/50 text-[#1D4ED8] dark:text-sky-300 font-semibold ring-1 ring-[#1D4ED8] rounded px-1 transition-all cursor-pointer';
                    } else if (isCurrent) {
                      tokenClass =
                        'bg-blue-50/90 dark:bg-blue-950/60 text-slate-950 dark:text-white underline decoration-[#1D4ED8] decoration-2 underline-offset-4 rounded px-0.5 cursor-pointer';
                    } else if (evalState?.status === 'correct') {
                      tokenClass =
                        'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 rounded px-0.5 cursor-pointer';
                    } else if (evalState?.status === 'difficulty') {
                      tokenClass =
                        'text-amber-800 dark:text-amber-300 underline decoration-amber-500 decoration-wavy underline-offset-4 rounded px-0.5 cursor-pointer';
                    } else if (evalState?.status === 'error') {
                      tokenClass =
                        'text-rose-700 dark:text-rose-300 underline decoration-rose-500 decoration-2 underline-offset-4 rounded px-0.5 cursor-pointer';
                    } else if (isCursor && tok.id > 0) {
                      tokenClass =
                        'border-b border-dashed border-[#1D4ED8] rounded px-0.5 cursor-pointer';
                    }

                    return (
                      <React.Fragment key={tok.id}>
                        {tok.leadingPunct}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setSelectedTokenId(tok.id);
                            onSpeakText(tok.cleanWord, `tok-${tok.id}`, 0.9);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedTokenId(tok.id);
                              onSpeakText(tok.cleanWord, `tok-${tok.id}`, 0.9);
                            }
                          }}
                          title={
                            evalState?.note
                              ? `${tok.cleanWord}: ${evalState.note}`
                              : `Hear pronunciation of "${tok.cleanWord}"`
                          }
                          className={tokenClass}
                        >
                          {tok.cleanWord}
                        </span>
                        {tok.trailingPunct}
                        {tIdx < pTokens.length - 1 ? ' ' : ''}
                      </React.Fragment>
                    );
                  })}
                </p>
              ))}
            </div>

            {/* Quiet 1-Line Highlight Key */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 dark:text-neutral-500">
              <span className="underline decoration-[#1D4ED8] decoration-2 underline-offset-2 text-slate-500 dark:text-neutral-400">
                Current
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                Clear
              </span>
              <span className="underline decoration-amber-500 decoration-wavy underline-offset-2 text-amber-700 dark:text-amber-400">
                Practice
              </span>
              <span className="underline decoration-rose-500 decoration-2 underline-offset-2 text-rose-700 dark:text-rose-400">
                Check error
              </span>
              <span className="text-slate-600 dark:text-neutral-300 font-medium">· اضغط على أي كلمة لنطقها فوراً (Click any word to hear pronunciation)</span>
            </div>

            {/* Word Inspector with Pronunciation and Meaning */}
            {selectedToken && (
              <div className="pt-3 pb-2 px-3 sm:px-4 bg-slate-50/80 dark:bg-neutral-900/70 border border-slate-200 dark:border-neutral-800 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
                <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-neutral-200 min-w-0">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    &ldquo;{selectedToken.cleanWord}&rdquo;
                  </span>
                  {matchedVocabNote && (
                    <span className="bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded text-[11px]">
                      {matchedVocabNote.partOfSpeech}: {matchedVocabNote.definition}
                    </span>
                  )}
                  {!matchedVocabNote && matchedSynonym && (
                    <span className="bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded text-[11px]">
                      Synonym: {matchedSynonym.synonyms.join(', ')}
                    </span>
                  )}
                  {selectedTokenEval && (
                    <span className="text-slate-500 dark:text-neutral-400">
                      ·{' '}
                      {selectedTokenEval.status === 'correct'
                        ? 'Clear'
                        : selectedTokenEval.status === 'difficulty'
                          ? 'Pronunciation practice'
                          : 'Needs correction'}
                    </span>
                  )}
                  {selectedTokenEval?.spokenAs &&
                    normalizeWord(selectedTokenEval.spokenAs) !== selectedToken.normalized && (
                      <span className="text-slate-500 dark:text-neutral-400">
                        (heard &ldquo;{selectedTokenEval.spokenAs}&rdquo;)
                      </span>
                    )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onSpeakText(selectedToken.cleanWord, `tok-${selectedToken.id}`, 0.9)
                    }
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                      activeClipKey === `tok-${selectedToken.id}` && clipStatus === 'playing'
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white dark:bg-neutral-900 text-[#1D4ED8] dark:text-sky-400 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50'
                    }`}
                  >
                    <Volume2
                      className={`w-3.5 h-3.5 ${
                        activeClipKey === `tok-${selectedToken.id}` && clipStatus === 'playing'
                          ? 'animate-bounce'
                          : ''
                      }`}
                    />
                    {activeClipKey === `tok-${selectedToken.id}` && clipStatus === 'playing'
                      ? 'Speaking...'
                      : 'Hear again'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCursorIndex(selectedToken.id);
                      cursorRef.current = selectedToken.id;
                      setSelectedTokenId(null);
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:underline cursor-pointer"
                  >
                    Start from here
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTokenId(null)}
                    aria-label="Close word inspector"
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Consistent Recording Control Bar */}
            <div className="pt-5 border-t border-slate-100 dark:border-neutral-800 space-y-3">
              {/* Calm Status + Timer + Compact Waveform Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isStartingMic ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 text-[#1D4ED8] animate-spin shrink-0" />
                      <span className="text-slate-600 dark:text-neutral-300">
                        Connecting microphone...
                      </span>
                    </>
                  ) : isRecording ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                      <span className="text-slate-900 dark:text-white tabular-nums">
                        Recording · {formatTimer(recordSeconds)}
                      </span>
                      <div
                        className="h-4 w-20 flex items-center gap-0.5 ml-1"
                        aria-label="Live microphone waveform"
                      >
                        {waveformBars.slice(0, 12).map((heightPct, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-sm bg-[#1D4ED8]/75 transition-[height] duration-75"
                            style={{ height: `${Math.max(18, heightPct)}%` }}
                          />
                        ))}
                      </div>
                    </>
                  ) : isAnalyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 text-[#1D4ED8] animate-spin shrink-0" />
                      <span className="text-[#1D4ED8]">
                        {analyzingStep <= 1
                          ? 'Uploading audio'
                          : analyzingStep === 2
                            ? 'Analyzing speech'
                            : 'Generating feedback'}
                      </span>
                    </>
                  ) : analyzingStep === 4 ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-emerald-700">Complete</span>
                    </>
                  ) : (
                    <span className="text-slate-500 dark:text-neutral-400">
                      {segmentHistory.length === 0
                        ? 'Tap Record when you are ready to read aloud.'
                        : `${segmentHistory.length} take${segmentHistory.length === 1 ? '' : 's'} analyzed · Tap Record to continue`}
                    </span>
                  )}
                </div>

                {segmentHistory.length > 0 && !isRecording && !isAnalyzing && (
                  <button
                    type="button"
                    onClick={handleResetReadingSession}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              {/* Subtle Live Speech Transcript while recording */}
              {isRecording && liveTranscript && (
                <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                  {liveTranscript}
                </p>
              )}

              {/* Interrupted Recording Confirmation Draft */}
              {pendingInterruptedSegment && !isRecording && !isAnalyzing && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <span>
                    {pendingInterruptedSegment.reason === 'max-duration'
                      ? 'Recording paused at the 3-minute limit. Send captured audio, re-record, or discard.'
                      : 'Microphone recording was interrupted before clicking Send. Send captured audio, re-record, or discard.'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const draft = pendingInterruptedSegment;
                        setPendingInterruptedSegment(null);
                        void submitValidatedReadingSegment({
                          audioBase64: draft.audioBase64,
                          mimeType: draft.mimeType,
                          browserText: draft.browserTranscript,
                          segmentStartIdx: draft.segmentStartIdx,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] sm:min-h-0 font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Send Captured
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingInterruptedSegment(null);
                        void handleStartRecording();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] sm:min-h-0 font-semibold bg-white text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Re-record
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingInterruptedSegment(null)}
                      className="px-3 py-2 min-h-[40px] sm:min-h-0 font-semibold bg-white text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              )}

              {/* Subtle Error Line with Retry */}
              {analysisError && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300 pt-1">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{analysisError}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {pendingRetrySegment && (
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => {
                          const retry = pendingRetrySegment;
                          void submitValidatedReadingSegment({
                            audioBase64: retry.audioBase64,
                            mimeType: retry.mimeType,
                            browserText: retry.browserTranscript,
                            segmentStartIdx: retry.segmentStartIdx,
                          });
                        }}
                        className="px-3 py-1.5 min-h-[38px] sm:min-h-0 font-semibold bg-rose-700 text-white rounded hover:bg-rose-800 cursor-pointer"
                      >
                        Retry Analysis
                      </button>
                    )}
                    {!pendingRetrySegment && !isRecording && !isStartingMic && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnalysisError(null);
                          void handleStartRecording();
                        }}
                        className="px-3 py-1.5 min-h-[38px] sm:min-h-0 font-semibold bg-rose-700 text-white rounded hover:bg-rose-800 cursor-pointer"
                      >
                        Try Again
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Consistent Record / Send / Cancel Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  disabled={isRecording || isStartingMic || isAnalyzing}
                  onClick={() => void handleStartRecording()}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] text-sm rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                    isRecording
                      ? 'bg-red-600 text-white'
                      : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                      <span>Recording...</span>
                    </>
                  ) : isStartingMic ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Starting...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>Record</span>
                    </>
                  )}
                </button>

                {/* Send and Cancel buttons stay clearly visible while recording or submitting */}
                {(isRecording || isAnalyzing) && (
                  <button
                    type="button"
                    disabled={!isRecording || isAnalyzing}
                    onClick={handleSendRecording}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] text-sm rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                      isRecording && !isAnalyzing
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-300'
                    }`}
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                        <span>Analyzing...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send</span>
                      </>
                    )}
                  </button>
                )}

                {isRecording && !isAnalyzing && (
                  <button
                    type="button"
                    onClick={abortAndDiscardRecording}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                    title="Cancel recording without sending"
                  >
                    <X className="w-4 h-4" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT SIDE: CALM, ORGANIZED AI READING ASSISTANT */}
        <aside
          className={`lg:col-span-5 lg:sticky lg:top-6 ${
            mobilePanel === 'dashboard' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200/90 dark:border-neutral-800 rounded-xl p-4 sm:p-6">
            {/* Minimal Header */}
            <div className="flex items-baseline justify-between gap-3 pb-4 border-b border-slate-100 dark:border-neutral-800">
              <div>
                <h2 className="text-base text-slate-900 dark:text-white">
                  AI Reading Assistant
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Expand any section for vocabulary or speech feedback
                </p>
              </div>

              {readingStats.avgPronunciationAccuracy !== null && (
                <span className="text-xs text-slate-600 dark:text-neutral-300 tabular-nums shrink-0">
                  {readingStats.avgPronunciationAccuracy}% clarity
                </span>
              )}
            </div>

            {prepError && (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                {prepError}
              </p>
            )}

            {/* Single-Level Hairline Accordion of All 5 Intelligence Features */}
            <div className="divide-y divide-slate-100 dark:divide-neutral-800">
              {/* A. SYNONYM CHART */}
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSection('A')}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-900 dark:text-white">
                    <span>Synonyms</span>
                    <span className="text-xs text-slate-400 dark:text-neutral-500 tabular-nums">
                      {synonyms.length}
                    </span>
                  </div>
                  {openSections.A ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {openSections.A && (
                  <div className="pt-3 space-y-3">
                    {prepLoading ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Preparing passage vocabulary...
                      </p>
                    ) : synonyms.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        No synonym entries extracted for this passage.
                      </p>
                    ) : (
                      <>
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                          {visibleSynonyms.map((item, idx) => (
                            <div key={`${item.word}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm text-slate-900 dark:text-white">
                                  <span>{item.word}</span>
                                  <span className="text-xs text-slate-400 dark:text-neutral-500 ml-2">
                                    {item.partOfSpeech}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onSpeakText(item.word, `syn-${idx}`, 0.95)}
                                  className="text-xs text-[#1D4ED8] hover:underline cursor-pointer shrink-0"
                                >
                                  Hear
                                </button>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                                {item.synonyms.join(', ') || '—'}
                                {item.advancedAlternatives.length > 0 && (
                                  <span className="text-slate-400 dark:text-neutral-500">
                                    {' · '}Advanced: {item.advancedAlternatives.join(', ')}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-neutral-400 italic">
                                &ldquo;{item.contextualExample}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>
                        {synonyms.length > 3 && (
                          <button
                            type="button"
                            onClick={() => toggleShowAll('A')}
                            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {showAllBySection.A
                              ? 'Show fewer'
                              : `Show all ${synonyms.length} words`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* B. IDIOM CHART */}
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSection('B')}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-900 dark:text-white">
                    <span>Idioms &amp; Expressions</span>
                    <span className="text-xs text-slate-400 dark:text-neutral-500 tabular-nums">
                      {idioms.length}
                    </span>
                  </div>
                  {openSections.B ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {openSections.B && (
                  <div className="pt-3 space-y-3">
                    {prepLoading ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Scanning passage expressions...
                      </p>
                    ) : idioms.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        This CEFR {material.cefrLevel} passage uses direct literal phrasing.
                      </p>
                    ) : (
                      <>
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                          {visibleIdioms.map((idItem, idx) => (
                            <div key={`${idItem.expression}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm text-slate-900 dark:text-white">
                                  &ldquo;{idItem.expression}&rdquo;
                                </span>
                                <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                                  {idItem.kind === 'idiom' ? 'Idiom' : 'Expression'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-neutral-300">
                                {idItem.meaning}
                              </p>
                              {idItem.relatedExpressions.length > 0 && (
                                <p className="text-xs text-slate-500 dark:text-neutral-400">
                                  Similar: {idItem.relatedExpressions.join(', ')}
                                </p>
                              )}
                              <p className="text-xs text-slate-500 dark:text-neutral-400 italic">
                                &ldquo;{idItem.practicalExample}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>
                        {idioms.length > 3 && (
                          <button
                            type="button"
                            onClick={() => toggleShowAll('B')}
                            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {showAllBySection.B
                              ? 'Show fewer'
                              : `Show all ${idioms.length} expressions`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* C. GRAMMAR MONITOR */}
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSection('C')}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-900 dark:text-white">
                    <span>Grammar Monitor</span>
                    <span
                      className={`text-xs tabular-nums ${
                        grammarFindings.length > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : segmentHistory.length > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-neutral-500'
                      }`}
                    >
                      {grammarFindings.length > 0
                        ? grammarFindings.length
                        : segmentHistory.length > 0
                          ? 'Clear'
                          : 'Waiting'}
                    </span>
                  </div>
                  {openSections.C ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {openSections.C && (
                  <div className="pt-3 space-y-3">
                    {segmentHistory.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Grammar and reading corrections appear here after you send a recording.
                      </p>
                    ) : grammarFindings.length === 0 ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          No grammar mistakes or reading slips detected across {segmentHistory.length}{' '}
                          take{segmentHistory.length === 1 ? '' : 's'}.
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                          {visibleGrammar.map((item) => (
                            <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={
                                    item.kind === 'grammar_mistake'
                                      ? 'text-rose-700 dark:text-rose-300'
                                      : 'text-amber-700 dark:text-amber-300'
                                  }
                                >
                                  {item.kind === 'grammar_mistake'
                                    ? 'Grammar mistake'
                                    : 'Reading slip'}
                                </span>
                                <span className="text-slate-400 dark:text-neutral-500 tabular-nums">
                                  Take {item.segmentIndex}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-neutral-300">
                                <span className="line-through text-rose-700 dark:text-rose-300">
                                  {item.whatLearnerSaid}
                                </span>
                                {' → '}
                                <span className="text-emerald-700 dark:text-emerald-300">
                                  {item.correctedVersion}
                                </span>
                              </p>
                              <p className="text-slate-500 dark:text-neutral-400">
                                {item.ruleExplanation}
                              </p>
                            </div>
                          ))}
                        </div>
                        {grammarFindings.length > 3 && (
                          <button
                            type="button"
                            onClick={() => toggleShowAll('C')}
                            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {showAllBySection.C
                              ? 'Show latest 3'
                              : `Show all ${grammarFindings.length} items`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* D. PRONUNCIATION MONITOR */}
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSection('D')}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-900 dark:text-white">
                    <span>Pronunciation</span>
                    <span
                      className={`text-xs tabular-nums ${
                        pronunciationFindings.length > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : readingStats.avgPronunciationAccuracy !== null
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-neutral-500'
                      }`}
                    >
                      {readingStats.avgPronunciationAccuracy !== null
                        ? `${readingStats.avgPronunciationAccuracy}%${
                            pronunciationFindings.length > 0
                              ? ` · ${pronunciationFindings.length} to practice`
                              : ''
                          }`
                        : 'Waiting'}
                    </span>
                  </div>
                  {openSections.D ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {openSections.D && (
                  <div className="pt-3 space-y-3">
                    {readingStats.realSegmentScores.length > 0 && (
                      <div className="space-y-1.5 pb-1">
                        {readingStats.realSegmentScores.map((seg) =>
                          seg.pronunciationAccuracy !== null ? (
                            <div key={seg.segmentIndex} className="flex items-center gap-2.5 text-xs">
                              <span className="w-12 text-slate-500 dark:text-neutral-400 tabular-nums">
                                Take {seg.segmentIndex}
                              </span>
                              <div className="flex-1 h-1 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#1D4ED8]"
                                  style={{ width: `${seg.pronunciationAccuracy}%` }}
                                />
                              </div>
                              <span className="w-8 text-right text-slate-600 dark:text-neutral-300 tabular-nums">
                                {seg.pronunciationAccuracy}%
                              </span>
                            </div>
                          ) : null
                        )}
                      </div>
                    )}

                    {segmentHistory.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Difficult words, IPA guides, and accuracy appear after your first recording.
                      </p>
                    ) : pronunciationFindings.length === 0 ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Clear pronunciation across {segmentHistory.length} analyzed clip
                          {segmentHistory.length === 1 ? '' : 's'}.
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                          {visiblePronunciation.map((pf) => (
                            <div key={pf.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm text-slate-900 dark:text-white">
                                  <span>{pf.word}</span>
                                  {pf.ipa && (
                                    <span className="text-xs text-slate-400 dark:text-neutral-500 ml-2">
                                      {pf.ipa}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3">
                                  <span
                                    className={
                                      pf.severity === 'error'
                                        ? 'text-rose-700 dark:text-rose-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }
                                  >
                                    {pf.severity === 'error' ? 'Mispronounced' : 'Practice'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onSpeakText(pf.word, `pf-${pf.id}`, 0.85)}
                                    className="text-[#1D4ED8] hover:underline cursor-pointer"
                                  >
                                    Hear
                                  </button>
                                </div>
                              </div>
                              <p className="text-slate-600 dark:text-neutral-300">
                                {pf.feedback}
                              </p>
                            </div>
                          ))}
                        </div>
                        {pronunciationFindings.length > 3 && (
                          <button
                            type="button"
                            onClick={() => toggleShowAll('D')}
                            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {showAllBySection.D
                              ? 'Show latest 3'
                              : `Show all ${pronunciationFindings.length} words`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* E. SMART FILLER SUGGESTIONS */}
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSection('E')}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-900 dark:text-white">
                    <span>Smart Fillers &amp; Linkers</span>
                    <span className="text-xs text-slate-400 dark:text-neutral-500 tabular-nums">
                      {smartFillers.length + liveFillerUpdates.length}
                    </span>
                  </div>
                  {openSections.E ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {openSections.E && (
                  <div className="pt-3 space-y-3">
                    {liveFillerUpdates.length > 0 && (
                      <div className="divide-y divide-slate-100 dark:divide-neutral-800/80 pb-2 border-b border-slate-100 dark:border-neutral-800">
                        {liveFillerUpdates.map((lu) => (
                          <div key={lu.id} className="py-2 first:pt-0 last:pb-0 space-y-1 text-xs">
                            <div className="flex items-center justify-between text-[#1D4ED8]">
                              <span>&ldquo;{lu.expression}&rdquo;</span>
                              <span className="tabular-nums text-slate-400 dark:text-neutral-500">
                                Take {lu.segmentIndex}
                              </span>
                            </div>
                            <p className="text-slate-600 dark:text-neutral-300">
                              {lu.triggerReason} — {lu.whenToUse}
                            </p>
                            {lu.alternatives.length > 0 && (
                              <p className="text-slate-500 dark:text-neutral-400">
                                Alternatives: {lu.alternatives.join(', ')}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {prepLoading ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Loading natural expressions for CEFR {material.cefrLevel}...
                      </p>
                    ) : (
                      <>
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                          {visibleFillers.map((f, idx) => (
                            <div key={`${f.expression}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm text-slate-900 dark:text-white">
                                  &ldquo;{f.expression}&rdquo;
                                </span>
                                <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                                  {f.category === 'linker' ? 'Linker' : 'Filler'}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-neutral-300">
                                {f.whenToUse}
                              </p>
                              {f.alternatives.length > 0 && (
                                <p className="text-slate-500 dark:text-neutral-400">
                                  Alternatives: {f.alternatives.join(', ')}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                        {smartFillers.length > 3 && (
                          <button
                            type="button"
                            onClick={() => toggleShowAll('E')}
                            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {showAllBySection.E
                              ? 'Show fewer'
                              : `Show all ${smartFillers.length} suggestions`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Quiet Collapsible Session History (preserved across takes) */}
              {segmentHistory.length > 0 && (
                <div className="py-3.5 pb-0">
                  <button
                    type="button"
                    onClick={() => toggleSection('log')}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                  >
                    <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                      Session transcript log ({segmentHistory.length} take
                      {segmentHistory.length === 1 ? '' : 's'})
                    </span>
                    {openSections.log ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  {openSections.log && (
                    <div className="pt-2.5 divide-y divide-slate-100 dark:divide-neutral-800/80 max-h-48 overflow-y-auto">
                      {segmentHistory.map((seg) => (
                        <div key={seg.segmentIndex} className="py-2 first:pt-0 last:pb-0 text-xs space-y-0.5">
                          <div className="flex items-center justify-between text-slate-400 dark:text-neutral-500 tabular-nums">
                            <span>Take {seg.segmentIndex}</span>
                            <span>
                              {seg.pronunciationAccuracy !== null
                                ? `${seg.pronunciationAccuracy}% clarity`
                                : 'Analyzed'}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-neutral-200">
                            &ldquo;{seg.heardTranscript}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

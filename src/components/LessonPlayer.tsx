import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { synthesizeListeningLessonAudio } from '../lib/aiClient';
import {
  getReusableUnlockedAudioElement,
  loadSpeechVoices,
  pickBestEnglishVoice,
  SpeechPlaybackController,
  splitTextIntoSafeChunks,
  unlockSpeechAndAudio,
} from '../lib/speechTts';
import { LiveReadingDashboard } from './LiveReadingDashboard';
import { ThemeSwitcher } from './ThemeSwitcher';
import {
  AccentCode,
  Assignment,
  LearningMaterial,
  ProgressRecord,
  UserProfile,
  WritingSubmission,
} from '../types';
import {
  submitLessonAssessment,
  submitWritingAssignment,
} from '../lib/fluentraService';
import { createIdempotencyKey } from '../lib/validation';

interface LessonPlayerProps {
  student: UserProfile;
  material: LearningMaterial;
  existingProgress?: ProgressRecord;
  matchingAssignment?: Assignment;
  writingSubmissions?: WritingSubmission[];
  onClose: () => void;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  student,
  material,
  existingProgress,
  matchingAssignment,
  writingSubmissions = [],
  onClose,
}) => {
  const isListening = material.category === 'listening';
  const isWriting = material.category === 'writing';
  const isReading = material.category === 'reading';
  const isAlreadyCompleted = existingProgress?.status === 'completed';

  const gaps = material.fillInGaps || [];
  const mcqs = material.quizQuestions || [];
  const tfs = material.trueFalseQuestions || [];
  const vocabNotes = material.vocabularyNotes || [];

  const [selectedAnswers, setSelectedAnswers] = useState<number[]>(() =>
    existingProgress?.answers?.length
      ? existingProgress.answers
      : new Array(mcqs.length).fill(-1)
  );
  const [gapInputs, setGapInputs] = useState<string[]>(() =>
    existingProgress?.gapAnswers?.length
      ? existingProgress.gapAnswers
      : new Array(gaps.length).fill('')
  );
  const [tfAnswers, setTfAnswers] = useState<(boolean | null)[]>(() =>
    new Array(tfs.length).fill(null)
  );
  const [revealedGapHints, setRevealedGapHints] = useState<Record<number, boolean>>({});

  const [submitted, setSubmitted] = useState(isAlreadyCompleted);
  const [submitting, setSubmitting] = useState(false);
  const [earnedXp, setEarnedXp] = useState<number | null>(
    existingProgress?.xpEarned ?? null
  );
  const [error, setError] = useState<string | null>(null);

  // Listening Audio Controls
  const [accent, setAccent] = useState<AccentCode>(
    material.defaultAccent || 'en-US'
  );
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [showTranscript, setShowTranscript] = useState<boolean>(!isListening);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'playing' | 'paused'>(
    'idle'
  );
  const [activeLineIdx, setActiveLineIdx] = useState<number>(-1);
  const [activeClipKey, setActiveClipKey] = useState<string | null>(null);
  const [clipStatus, setClipStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const clipPlaybackIdRef = useRef(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [aiAudioLoading, setAiAudioLoading] = useState(false);
  const [aiAudioNotice, setAiAudioNotice] = useState<string | null>(null);
  const [pendingAiWavDataUrl, setPendingAiWavDataUrl] = useState<string | null>(null);
  const aiAudioRef = useRef<HTMLAudioElement | null>(null);
  const aiPlaybackSessionRef = useRef(0);
  const speechControllerRef = useRef<SpeechPlaybackController | null>(null);
  const speechTargetRef = useRef<'script' | 'clip'>('script');
  const lastClipPayloadRef = useRef<{
    text: string;
    clipKey: string;
    rate?: number;
  } | null>(null);

  // Writing Composition State
  const [writingText, setWritingText] = useState('');
  const [writingSavedMsg, setWritingSavedMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const writingDraftKeyRef = useRef<string>(createIdempotencyKey('lwrite'));

  useEffect(() => {
    writingDraftKeyRef.current = createIdempotencyKey('lwrite');
  }, [material.id]);

  const stopAiHtmlAudio = () => {
    aiPlaybackSessionRef.current += 1;
    if (aiAudioRef.current) {
      try {
        aiAudioRef.current.onended = null;
        aiAudioRef.current.onerror = null;
        aiAudioRef.current.pause();
        aiAudioRef.current.currentTime = 0;
      } catch {}
      aiAudioRef.current = null;
    }
    setPendingAiWavDataUrl(null);
  };

  useEffect(() => {
    const cleanupVoices = loadSpeechVoices((loaded) => {
      setVoices(loaded);
    });

    const controller = new SpeechPlaybackController({
      onStatusChange: (status) => {
        if (speechTargetRef.current === 'script') {
          setAudioStatus(status);
        } else {
          setClipStatus(status);
          if (status === 'idle') {
            setActiveClipKey(null);
          }
        }
      },
      onLineChange: (lineIdx) => {
        if (speechTargetRef.current === 'script') {
          setActiveLineIdx(lineIdx);
        }
      },
      onError: (msg) => {
        setAiAudioNotice(msg);
      },
      onEnded: () => {
        if (speechTargetRef.current === 'script') {
          setAudioStatus('idle');
          setActiveLineIdx(-1);
        } else {
          setClipStatus('idle');
          setActiveClipKey(null);
        }
      },
    });
    speechControllerRef.current = controller;

    const handleBackgroundHide = () => {
      if (document.visibilityState === 'hidden') {
        stopAiHtmlAudio();
        controller.stop();
        setAudioStatus('idle');
        setActiveLineIdx(-1);
        setClipStatus('idle');
        setActiveClipKey(null);
      }
    };

    const handlePageHide = () => {
      stopAiHtmlAudio();
      controller.stop();
    };

    document.addEventListener('visibilitychange', handleBackgroundHide);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleBackgroundHide);
      window.removeEventListener('pagehide', handlePageHide);
      cleanupVoices();
      stopAiHtmlAudio();
      controller.destroy();
      speechControllerRef.current = null;
    };
  }, []);

  const activeVoiceLabel = useMemo(() => {
    const v = pickBestEnglishVoice(voices, accent);
    if (v) return v.name;
    return accent === 'en-GB' ? 'British English (en-GB)' : 'American English (en-US)';
  }, [accent, voices]);

  const scriptLines = useMemo(() => {
    const source = material.audioScript || material.lessonBody;
    return source
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }, [material.audioScript, material.lessonBody]);

  // Stop any playing audio immediately when switching lessons/passages
  useEffect(() => {
    stopAiHtmlAudio();
    speechControllerRef.current?.stop();
    setAudioStatus('idle');
    setActiveLineIdx(-1);
    setActiveClipKey(null);
    setClipStatus('idle');
    setAiAudioNotice(null);
    setAccent(material.defaultAccent || 'en-US');
  }, [material.id, material.defaultAccent]);

  const handleRateChange = (nextRate: number) => {
    setPlaybackRate(nextRate);
    if (aiAudioRef.current) {
      aiAudioRef.current.playbackRate = nextRate;
    }
    if (speechControllerRef.current && speechControllerRef.current.getStatus() !== 'idle') {
      speechControllerRef.current.setRate(nextRate);
    }
  };

  const playScriptFrom = (startIdx: number) => {
    unlockSpeechAndAudio();
    stopAiHtmlAudio();
    setAiAudioNotice(null);
    setActiveClipKey(null);
    setClipStatus('idle');
    speechTargetRef.current = 'script';

    const items = scriptLines.map((line, idx) => ({
      text: line.replace(/^[A-Za-z.\s]+:\s*/, ''),
      lineIndex: idx,
    }));

    const started = speechControllerRef.current?.playItems(items, {
      accent,
      rate: playbackRate,
      startItemIndex: startIdx,
    });
    if (!started) {
      setAudioStatus('idle');
    }
  };

  const handleTogglePlayPause = () => {
    unlockSpeechAndAudio();
    if (aiAudioRef.current) {
      if (audioStatus === 'playing') {
        aiAudioRef.current.pause();
        setAudioStatus('paused');
      } else if (audioStatus === 'paused') {
        void aiAudioRef.current
          .play()
          .then(() => setAudioStatus('playing'))
          .catch(() => {
            setAiAudioNotice('Tap Resume or Play Audio again to continue listening on this device.');
          });
      }
      return;
    }

    speechTargetRef.current = 'script';
    if (audioStatus === 'idle') {
      playScriptFrom(0);
    } else {
      speechControllerRef.current?.togglePause();
    }
  };

  const handleStopAudio = () => {
    stopAiHtmlAudio();
    speechControllerRef.current?.stop();
    setActiveClipKey(null);
    setClipStatus('idle');
    setAudioStatus('idle');
    setActiveLineIdx(-1);
  };

  const playAiWavQueue = async (
    wavChunks: string[],
    sessionToken: number,
    index = 0
  ) => {
    if (aiPlaybackSessionRef.current !== sessionToken || index >= wavChunks.length) {
      if (aiPlaybackSessionRef.current === sessionToken) {
        aiAudioRef.current = null;
        setAudioStatus('idle');
      }
      return;
    }

    const dataUrl = `data:audio/wav;base64,${wavChunks[index]}`;
    const audio = getReusableUnlockedAudioElement() || new Audio();
    audio.onended = null;
    audio.onerror = null;
    audio.src = dataUrl;
    audio.playbackRate = playbackRate;
    aiAudioRef.current = audio;

    audio.onended = () => {
      if (aiPlaybackSessionRef.current !== sessionToken) return;
      void playAiWavQueue(wavChunks, sessionToken, index + 1);
    };

    audio.onerror = () => {
      if (aiPlaybackSessionRef.current !== sessionToken) return;
      setAiAudioNotice('Audio playback encountered an error. Tap Play Full Lesson to use native voice.');
      setAudioStatus('idle');
    };

    try {
      setAudioStatus('playing');
      await audio.play();
    } catch {
      if (aiPlaybackSessionRef.current !== sessionToken) return;
      // iOS Safari may block audio.play() after async network latency; surface a tap-to-play trigger
      setPendingAiWavDataUrl(dataUrl);
      setAudioStatus('paused');
      setAiAudioNotice('Studio voice is ready — tap Play Audio below to start playback.');
    }
  };

  const handlePlayPendingStudioWav = async () => {
    if (!pendingAiWavDataUrl) return;
    unlockSpeechAndAudio();
    const audio = getReusableUnlockedAudioElement() || new Audio();
    audio.src = pendingAiWavDataUrl;
    audio.playbackRate = playbackRate;
    aiAudioRef.current = audio;
    audio.onended = () => {
      aiAudioRef.current = null;
      setAudioStatus('idle');
    };
    setPendingAiWavDataUrl(null);
    setAiAudioNotice(null);
    try {
      setAudioStatus('playing');
      await audio.play();
    } catch {
      setAiAudioNotice('Unable to start audio in this browser. Try Play Full Lesson instead.');
      setAudioStatus('idle');
    }
  };

  const handlePlayAiStudioVoice = async () => {
    unlockSpeechAndAudio(getReusableUnlockedAudioElement());
    handleStopAudio();
    setAiAudioNotice(null);
    setAiAudioLoading(true);
    const sessionToken = ++aiPlaybackSessionRef.current;

    const cleanScript = scriptLines
      .map((line) => line.replace(/^[A-Za-z.\s]+:\s*/, ''))
      .join(' ');
    const textChunks = splitTextIntoSafeChunks(cleanScript, 640).slice(0, 3);

    try {
      const wavList: string[] = [];
      for (const chunk of textChunks) {
        if (aiPlaybackSessionRef.current !== sessionToken) return;
        const b64 = await synthesizeListeningLessonAudio(chunk, accent);
        if (b64) wavList.push(b64);
      }

      if (aiPlaybackSessionRef.current !== sessionToken) return;

      if (wavList.length > 0) {
        await playAiWavQueue(wavList, sessionToken, 0);
      } else {
        setAiAudioNotice('Using your device’s native English voice for smooth mobile playback.');
        playScriptFrom(0);
      }
    } catch {
      if (aiPlaybackSessionRef.current === sessionToken) {
        setAiAudioNotice('Studio voice is busy right now — switched to device English voice.');
        playScriptFrom(0);
      }
    } finally {
      if (aiPlaybackSessionRef.current === sessionToken) {
        setAiAudioLoading(false);
      }
    }
  };

  const speakClip = (text: string, clipKey?: string, customRate?: number) => {
    unlockSpeechAndAudio();
    stopAiHtmlAudio();
    setAiAudioNotice(null);
    const key = clipKey || 'clip';
    const resolvedRate = customRate ?? playbackRate;
    lastClipPayloadRef.current = { text, clipKey: key, rate: resolvedRate };

    setAudioStatus('idle');
    setActiveLineIdx(-1);
    speechTargetRef.current = 'clip';
    setActiveClipKey(key);

    const started = speechControllerRef.current?.playText(text, {
      accent,
      rate: resolvedRate,
    });
    if (!started) {
      setActiveClipKey(null);
      setClipStatus('idle');
    }
  };

  const handleReplayClip = (text: string, clipKey: string, customRate?: number) => {
    speakClip(text, clipKey, customRate ?? playbackRate);
  };

  const handleToggleClipPause = (clipKey: string) => {
    unlockSpeechAndAudio();
    if (activeClipKey !== clipKey || clipStatus === 'idle') return;
    speechTargetRef.current = 'clip';
    speechControllerRef.current?.togglePause();
  };

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    if (submitted) return;
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[qIdx] = optIdx;
      return next;
    });
  };

  const handleGapChange = (gIdx: number, val: string) => {
    if (submitted) return;
    setGapInputs((prev) => {
      const next = [...prev];
      next[gIdx] = val;
      return next;
    });
  };

  const handleSelectTf = (tfIdx: number, val: boolean) => {
    if (submitted) return;
    setTfAnswers((prev) => {
      const next = [...prev];
      next[tfIdx] = val;
      return next;
    });
  };

  const mcqScore = mcqs.reduce(
    (acc, q, idx) => acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const gapScore = gaps.reduce((acc, g, idx) => {
    const given = (gapInputs[idx] || '').trim().toLowerCase();
    const expected = g.answer.trim().toLowerCase();
    return acc + (given === expected ? 1 : 0);
  }, 0);
  const tfScore = tfs.reduce(
    (acc, tf, idx) => acc + (tfAnswers[idx] === tf.isTrue ? 1 : 0),
    0
  );

  const totalScore = mcqScore + gapScore + tfScore;
  const maxScore = mcqs.length + gaps.length + tfs.length;

  const handleSubmitQuiz = async () => {
    if (submittingRef.current || submitted) return;
    if (tfs.length > 0 && tfAnswers.some((v) => v === null)) {
      setError('Please answer every True or False statement before submitting.');
      return;
    }
    if (mcqs.length > 0 && selectedAnswers.some((a) => a < 0)) {
      setError('Please answer every multiple-choice question before submitting.');
      return;
    }
    if (gaps.length > 0 && gapInputs.some((g) => !g.trim())) {
      setError('Please complete all fill-in-the-gap blanks before submitting.');
      return;
    }
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const xp = await submitLessonAssessment({
        student,
        material,
        answers: selectedAnswers,
        gapAnswers: gapInputs.map((g) => g.trim()),
        score: totalScore,
        maxScore,
        existingProgress,
        matchingAssignment,
      });
      setEarnedXp(xp);
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save assessment.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmitWriting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const trimmed = writingText.trim();
    if (trimmed.length < 20) {
      setError('Please write at least 20 characters before submitting.');
      return;
    }
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      await submitWritingAssignment({
        student,
        material,
        responseText: trimmed,
        matchingAssignment,
        idempotencyKey: writingDraftKeyRef.current,
      });
      writingDraftKeyRef.current = createIdempotencyKey('lwrite');
      setWritingText('');
      setWritingSavedMsg(
        'Your writing assignment was submitted to your teacher for grading and feedback (+50 XP).'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not submit writing.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const displayScore = isAlreadyCompleted ? existingProgress.score : totalScore;
  const wordCount = writingText.trim()
    ? writingText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className={`${isReading ? 'max-w-[1320px]' : 'max-w-[1160px]' } mx-auto px-3.5 sm:px-6 pb-[max(2rem,env(safe-area-inset-bottom))] ${isReading ? 'pt-4 sm:py-6' : 'pt-5 sm:py-8'}`}>
      <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
        <button
          type="button"
          onClick={() => {
            handleStopAudio();
            onClose();
          }}
          className="min-h-[44px] inline-flex items-center gap-2 pr-2 text-sm text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Back to Dashboard
        </button>
        <ThemeSwitcher compactOnMobile />
      </div>

      {/* Header */}
      {isReading ? (
        <header className="pb-5 mb-6 border-b border-slate-200/80 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400 mb-1.5">
            <span className="capitalize text-[#1D4ED8]">{material.category}</span>
            {material.topic && (
              <>
                <span aria-hidden="true">·</span>
                <span>{material.topic}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>CEFR {material.cefrLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{material.durationMinutes} min</span>
          </div>
          <h1 className="text-xl sm:text-2xl text-slate-900 dark:text-white mb-1">
            {material.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
            {material.summary}
          </p>
          {matchingAssignment?.teacherNote && (
            <p className="mt-3 text-xs text-slate-600 dark:text-neutral-300">
              <span className="text-slate-900 dark:text-white">Teacher note: </span>
              {matchingAssignment.teacherNote}
            </p>
          )}
        </header>
      ) : (
        <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-8 mb-6 sm:mb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400 mb-2">
            <span className="capitalize text-[#1D4ED8]">
              {material.category}
            </span>
            {material.topic && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-700 dark:text-neutral-200">{material.topic}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>CEFR {material.cefrLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{material.durationMinutes} min</span>
            <span aria-hidden="true">·</span>
            <span>By {material.teacherName}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-slate-900 dark:text-white mb-2">
            {material.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-neutral-300 leading-relaxed max-w-3xl">
            {material.summary}
          </p>

          {matchingAssignment?.teacherNote && (
            <div className="mt-5 p-4 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-sm text-slate-700 dark:text-neutral-200">
              <span className="text-slate-900 dark:text-white">Teacher Note: </span>
              {matchingAssignment.teacherNote}
            </div>
          )}
        </div>
      )}

      {/* LIVE AI READING WORKSPACE */}
      {isReading && (
        <div className="mb-10">
          <LiveReadingDashboard
            material={material}
            cefrLevel={student.cefrLevel}
            activeClipKey={activeClipKey}
            clipStatus={clipStatus}
            playbackRate={playbackRate}
            audioError={aiAudioNotice}
            onSpeakText={speakClip}
            onReplayText={handleReplayClip}
            onToggleClipPause={handleToggleClipPause}
            onStopAudio={handleStopAudio}
            onChangePlaybackRate={handleRateChange}
            onDismissAudioError={() => setAiAudioNotice(null)}
          />
        </div>
      )}

      {/* AUDIO STUDIO FOR LISTENING EXERCISES */}
      {isListening && (
        <section className="bg-slate-900 text-white rounded-xl p-4 sm:p-7 mb-6 sm:mb-8 border border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 pb-5 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs text-sky-300 font-medium mb-1">
                <Headphones className="w-4 h-4 shrink-0" />
                <span>Native Speaker Audio Studio · {activeVoiceLabel}</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                Listening Comprehension Player
              </h2>
            </div>

            {/* Accent Switcher: American vs British */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    handleStopAudio();
                    setAccent('en-US');
                  }}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    accent === 'en-US'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  American (US)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStopAudio();
                    setAccent('en-GB');
                  }}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    accent === 'en-GB'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  British (UK)
                </button>
              </div>

              {/* Speed Controls */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-800 rounded-lg font-mono">
                {[0.75, 0.9, 1.0, 1.15].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => handleRateChange(rate)}
                    className={`min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                      playbackRate === rate
                        ? 'bg-[#1D4ED8] text-white font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Playback Toolbar */}
          <div className="pt-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => playScriptFrom(0)}
                className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-sm bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {audioStatus === 'idle' ? 'Play Full Lesson' : 'Restart Audio'}
              </button>

              <button
                type="button"
                onClick={handleTogglePlayPause}
                disabled={audioStatus === 'idle'}
                className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs bg-slate-800 text-white border border-slate-700 rounded-lg hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                {audioStatus === 'paused' ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    Pause
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => playScriptFrom(0)}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>

              <button
                type="button"
                disabled={aiAudioLoading}
                onClick={() => void handlePlayAiStudioVoice()}
                className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiAudioLoading ? 'Synthesizing...' : 'Studio AI Voice'}
              </button>

              {audioStatus !== 'idle' && (
                <button
                  type="button"
                  onClick={handleStopAudio}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              {showTranscript ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide Transcript
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Show Transcript
                </>
              )}
            </button>
          </div>

          {(aiAudioNotice || pendingAiWavDataUrl) && (
            <div className="mt-3 p-3 rounded-lg bg-slate-800 border border-slate-700 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2.5">
              <span>{aiAudioNotice}</span>
              <div className="flex items-center gap-2 shrink-0">
                {pendingAiWavDataUrl && (
                  <button
                    type="button"
                    onClick={() => void handlePlayPendingStudioWav()}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-amber-400 text-slate-950 font-semibold hover:bg-amber-300 cursor-pointer"
                  >
                    Play Audio
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAiAudioNotice(null)}
                  className="min-h-[36px] px-2 text-slate-300 hover:text-white underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Optional Uploaded Audio File Player */}
          {material.audioUrl && (
            <div className="mt-4 pt-4 border-t border-slate-800">
              <p className="text-xs text-slate-400 mb-2">
                Teacher Audio Recording
              </p>
              <audio
                controls
                src={material.audioUrl}
                className="w-full h-10"
              />
            </div>
          )}

          {/* Transcript Lines */}
          {showTranscript && (
            <div className="mt-5 p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2">
              {scriptLines.map((line, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-md text-sm leading-relaxed flex items-start justify-between gap-3 transition-colors ${
                    activeLineIdx === idx
                      ? 'bg-[#1D4ED8]/30 text-white'
                      : 'text-slate-300'
                  }`}
                >
                  <span>{line}</span>
                  <button
                    type="button"
                    onClick={() =>
                      speakClip(line.replace(/^[A-Za-z.\s]+:\s*/, ''))
                    }
                    className="min-h-[34px] px-2 py-1 text-xs text-sky-300 hover:text-sky-200 shrink-0 cursor-pointer"
                  >
                    Play line
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Two-Zone Layout */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Zone 1: Lesson Guide, Vocabulary Explanations & Spoken Examples */}
        {(!isReading || vocabNotes.length > 0 || material.keyExamples.length > 0) && (
        <section className="lg:col-span-5 space-y-6">
          {!isReading && (
          <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg text-slate-900 dark:text-white">
                01. Lesson Guide
              </h2>
              {!isListening && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakClip(material.lessonBody, 'lesson-body', 0.95)}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-md transition-colors cursor-pointer ${
                      activeClipKey === 'lesson-body'
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-slate-50 dark:bg-neutral-900 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleClipPause('lesson-body')}
                    disabled={activeClipKey !== 'lesson-body' || clipStatus === 'idle'}
                    className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 rounded-md text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {activeClipKey === 'lesson-body' && clipStatus === 'paused' ? (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3" />
                        Pause
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-4 text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed whitespace-pre-line">
              {material.lessonBody}
            </div>
          </div>
          )}

          {vocabNotes.length > 0 && (
            <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7">
              <h2 className="text-lg text-slate-900 dark:text-white mb-4">
                {isReading ? 'Vocabulary Notes' : '02. Vocabulary Explanations'}
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                {vocabNotes.map((v, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <button
                          type="button"
                          onClick={() => speakClip(v.term, `vocab-term-${idx}`, 0.9)}
                          title={`Click to hear pronunciation of "${v.term}"`}
                          className="text-slate-900 dark:text-white text-sm font-semibold hover:text-[#1D4ED8] dark:hover:text-sky-400 text-left cursor-pointer transition-colors"
                        >
                          {v.term}
                        </button>
                        <span className="text-xs italic text-slate-500 dark:text-neutral-400">
                          {v.partOfSpeech}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            speakClip(`${v.term}. ${v.example}`, `vocab-${idx}`, 0.95)
                          }
                          className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded transition-colors cursor-pointer ${
                            activeClipKey === `vocab-${idx}`
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-[#1D4ED8] hover:bg-[#1D4ED8]/10'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Pronounce
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleClipPause(`vocab-${idx}`)}
                          disabled={activeClipKey !== `vocab-${idx}` || clipStatus === 'idle'}
                          className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-neutral-700 rounded text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {activeClipKey === `vocab-${idx}` && clipStatus === 'paused' ? (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              Resume
                            </>
                          ) : (
                            <>
                              <Pause className="w-3 h-3" />
                              Pause
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                      {v.definition}
                    </p>
                    {v.example && (
                      <p className="text-xs text-slate-500 dark:text-neutral-400 italic">
                        "{v.example}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {material.keyExamples.length > 0 && (
            <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="text-lg text-slate-900 dark:text-white">
                  {vocabNotes.length > 0 ? '03.' : '02.'} Spoken Models ({accent === 'en-GB' ? 'UK' : 'US'})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                {material.keyExamples.map((example, idx) => (
                  <div
                    key={idx}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-2.5"
                  >
                    <p className="text-sm text-slate-800 dark:text-neutral-200 leading-relaxed">
                      {example}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakClip(example, `example-${idx}`, 1.0)}
                        className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                          activeClipKey === `example-${idx}`
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-slate-50 dark:bg-neutral-900 text-slate-700 dark:text-neutral-200 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Listen 1.0x
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleClipPause(`example-${idx}`)}
                        disabled={activeClipKey !== `example-${idx}` || clipStatus === 'idle'}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {activeClipKey === `example-${idx}` && clipStatus === 'paused' ? (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Resume
                          </>
                        ) : (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            Pause
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => speakClip(example, `example-${idx}`, 0.78)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Slow 0.8x
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        )}

        {/* Zone 2: Interactive Exercises (Writing OR Fill-in-Gap + MCQ) */}
        <section
          className={`${
            !isReading || vocabNotes.length > 0 || material.keyExamples.length > 0
              ? 'lg:col-span-7'
              : 'lg:col-span-12'
          } bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7`}
        >
          {isWriting ? (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] mb-2">
                <FileText className="w-4 h-4" />
                <span>Writing Workshop · Teacher-Graded Assignment</span>
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mb-3">
                03. Writing Submission
              </h2>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed mb-5">
                {material.writingPrompt || material.summary}
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              {writingSavedMsg && (
                <div className="mb-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  {writingSavedMsg}
                </div>
              )}

              <form onSubmit={handleSubmitWriting} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                    <span>Your Response</span>
                    <span className="font-mono tabular-nums">
                      {wordCount} words
                    </span>
                  </div>
                  <textarea
                    rows={8}
                    required
                    minLength={20}
                    maxLength={10000}
                    value={writingText}
                    onChange={(e) => setWritingText(e.target.value)}
                    placeholder="Draft your structured English response here..."
                    className="w-full px-4 py-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] leading-relaxed"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Submitting...' : 'Submit Writing for Review'}
                  </button>
                </div>
              </form>

              {writingSubmissions.length > 0 && (
                <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Your Past Submissions ({writingSubmissions.length})
                  </h3>
                  {writingSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-600 tabular-nums">
                          {sub.wordCount} words
                        </span>
                        <span
                          className={`font-semibold ${
                            sub.status === 'reviewed'
                              ? 'text-[#059669]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {sub.status === 'reviewed'
                            ? `Reviewed · Score ${sub.score}/100`
                            : 'Awaiting Teacher Review'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-line">
                        {sub.responseText}
                      </p>
                      {sub.teacherFeedback && (
                        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                          <strong>Teacher Feedback:</strong>{' '}
                          {sub.teacherFeedback}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-neutral-800 mb-6">
                <div>
                  <h2 className="text-lg text-slate-900 dark:text-white">
                    {isReading ? 'Comprehension & Practice Checks' : '03. Comprehension & Practice Checks'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    {tfs.length > 0 && `${tfs.length} true/false · `}
                    {gaps.length > 0 && `${gaps.length} fill-in-the-gap · `}
                    {mcqs.length} multiple-choice · Saved to your private progress
                  </p>
                </div>
                {submitted && (
                  <div className="text-right">
                    <p className="font-mono text-lg text-slate-900 dark:text-white tabular-nums">
                      {displayScore}/{maxScore}
                    </p>
                    <p className="text-xs text-[#059669]">
                      Completed {earnedXp ? `· +${earnedXp} XP` : ''}
                    </p>
                  </div>
                )}
              </div>

              {existingProgress?.teacherFeedback && (
                <div className="mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 mb-1">
                    <MessageSquare className="w-4 h-4" />
                    <span>Teacher Feedback</span>
                  </div>
                  <p className="text-sm text-emerald-900 leading-relaxed">
                    {existingProgress.teacherFeedback}
                  </p>
                </div>
              )}

              {error && (
                <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              {/* Fill-in-the-Gap Exercises */}
              {gaps.length > 0 && (
                <div className="mb-8 space-y-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Part A — Fill-in-the-Gap Listening Dictation
                  </h3>
                  {gaps.map((g, gIdx) => {
                    const userVal = gapInputs[gIdx] || '';
                    const isRight =
                      userVal.trim().toLowerCase() ===
                      g.answer.trim().toLowerCase();
                    return (
                      <div
                        key={g.id}
                        className="p-4 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                            Gap {gIdx + 1}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {g.audioPrompt && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => speakClip(g.audioPrompt, `gap-${gIdx}`)}
                                  className={`min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border rounded-md transition-colors cursor-pointer ${
                                    activeClipKey === `gap-${gIdx}`
                                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                      : 'bg-white dark:bg-neutral-900 border-slate-300 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800'
                                  }`}
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                  Listen Clip
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleClipPause(`gap-${gIdx}`)}
                                  disabled={activeClipKey !== `gap-${gIdx}` || clipStatus === 'idle'}
                                  className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-700 rounded-md text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                >
                                  {activeClipKey === `gap-${gIdx}` && clipStatus === 'paused' ? (
                                    <>
                                      <Play className="w-3 h-3 fill-current" />
                                      Resume
                                    </>
                                  ) : (
                                    <>
                                      <Pause className="w-3 h-3" />
                                      Pause
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                            {g.hint && !submitted && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedGapHints((prev) => ({
                                    ...prev,
                                    [gIdx]: !prev[gIdx],
                                  }))
                                }
                                className="min-h-[40px] sm:min-h-[34px] px-2 text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                              >
                                {revealedGapHints[gIdx] ? 'Hide hint' : 'Hint'}
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm text-slate-900 leading-relaxed">
                          {g.sentenceBefore}
                          <input
                            type="text"
                            disabled={submitted}
                            value={userVal}
                            onChange={(e) =>
                              handleGapChange(gIdx, e.target.value)
                            }
                            placeholder="type word..."
                            className={`my-1 sm:my-0 mx-0 sm:mx-1.5 px-2.5 py-1 w-full max-w-[180px] sm:w-36 text-sm font-mono border rounded-md focus:outline-none ${
                              submitted
                                ? isRight
                                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                                  : 'border-red-400 bg-red-50 text-red-900'
                                : 'border-slate-300 bg-white focus:border-[#1D4ED8]'
                            }`}
                          />
                          {g.sentenceAfter}
                        </p>

                        {revealedGapHints[gIdx] && !submitted && (
                          <p className="text-xs text-slate-600">
                            Hint: {g.hint}
                          </p>
                        )}

                        {submitted && (
                          <p
                            className={`text-xs font-medium ${
                              isRight ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isRight
                              ? 'Correct!'
                              : `Expected word: "${g.answer}"`}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* True or False Comprehension Section */}
              {tfs.length > 0 && (
                <div className="mb-8 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    True or False Statements
                  </h3>
                  {tfs.map((tf, tfIdx) => {
                    const chosen = tfAnswers[tfIdx];
                    const hasLocalAnswer = chosen !== null;
                    return (
                      <div
                        key={tf.id}
                        className="p-4 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 space-y-3"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                          {tfIdx + 1}. {tf.statement}
                        </p>
                        <div className="flex items-center gap-2.5">
                          {[true, false].map((boolVal) => {
                            const isSelected = chosen === boolVal;
                            const isCorrectChoice = tf.isTrue === boolVal;
                            let btnClass =
                              'border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800';
                            if (submitted) {
                              if (isCorrectChoice) {
                                btnClass =
                                  'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 font-semibold';
                              } else if (hasLocalAnswer && isSelected && !isCorrectChoice) {
                                btnClass =
                                  'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200';
                              } else {
                                btnClass =
                                  'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-400';
                              }
                            } else if (isSelected) {
                              btnClass =
                                'border-[#1D4ED8] bg-[#1D4ED8] text-white font-semibold';
                            }

                            return (
                              <button
                                key={String(boolVal)}
                                type="button"
                                disabled={submitted}
                                onClick={() => handleSelectTf(tfIdx, boolVal)}
                                className={`flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-xs rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${btnClass}`}
                              >
                                {boolVal ? 'True' : 'False'}
                              </button>
                            );
                          })}
                        </div>
                        {submitted && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-semibold text-slate-800">
                              Answer: {tf.isTrue ? 'True' : 'False'} —{' '}
                            </span>
                            {tf.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Multiple Choice Listen-and-Answer / Comprehension */}
              <div className="space-y-6">
                {(gaps.length > 0 || tfs.length > 0) && mcqs.length > 0 && (
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {material.category === 'listening'
                      ? 'Part B — Listen & Answer Comprehension'
                      : 'Multiple-Choice Comprehension'}
                  </h3>
                )}

                {mcqs.map((q, qIdx) => {
                  const userChoice = selectedAnswers[qIdx];
                  return (
                    <div
                      key={q.id}
                      className="pb-6 border-b border-slate-100 dark:border-neutral-800 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <p className="text-sm text-slate-900 dark:text-white leading-relaxed">
                          {qIdx + 1}. {q.prompt}
                        </p>
                        {q.audioClip && (
                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => speakClip(q.audioClip!, `mcq-${qIdx}`)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                                activeClipKey === `mcq-${qIdx}`
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800'
                              }`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              Listen
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleClipPause(`mcq-${qIdx}`)}
                              disabled={activeClipKey !== `mcq-${qIdx}` || clipStatus === 'idle'}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 rounded-md text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              {activeClipKey === `mcq-${qIdx}` && clipStatus === 'paused' ? (
                                <>
                                  <Play className="w-3 h-3 fill-current" />
                                  Resume
                                </>
                              ) : (
                                <>
                                  <Pause className="w-3 h-3" />
                                  Pause
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = userChoice === optIdx;
                          const isCorrect = q.correctIndex === optIdx;
                          let btnStyle =
                            'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900';
                          if (submitted) {
                            if (isCorrect) {
                              btnStyle =
                                'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200';
                            } else if (isSelected && !isCorrect) {
                              btnStyle =
                                'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200';
                            } else {
                              btnStyle =
                                'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-500 dark:text-neutral-400';
                            }
                          } else if (isSelected) {
                            btnStyle =
                              'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-300';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={submitted}
                              onClick={() => handleSelectOption(qIdx, optIdx)}
                              className={`w-full min-h-[44px] text-left p-3 sm:px-3.5 sm:py-2.5 text-sm rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${btnStyle}`}
                            >
                              <span>{opt}</span>
                              {submitted && isCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              {submitted && isSelected && !isCorrect && (
                                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <p className="mt-2.5 text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                          <span className="text-slate-800 dark:text-white">
                            Explanation:{' '}
                          </span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submitted && maxScore > 0 && (
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    Scores save automatically to your private dashboard.
                  </span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitQuiz}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {submitting ? 'Submitting...' : 'Submit Answers'}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

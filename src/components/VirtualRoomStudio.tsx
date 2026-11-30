import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorClosed,
  DoorOpen,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Loader2,
  Moon,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AccentCode,
  Assignment,
  CefrLevel,
  FluentraverseCharacter,
  FluentraverseCharacterConfig,
  ProgressRecord,
  SpeakingSession,
  UserProfile,
  VocabWord,
  WritingSubmission,
} from '../types';
import { StudentTab } from '../lib/navigation';
import {
  getFluentraverseCharacter,
  saveFluentraverseCharacter,
} from '../lib/fluentraService';
import { fetchAiCapabilities, synthesizeAiSpeech } from '../lib/aiClient';
import {
  SpeechPlaybackController,
  SpeechPlaybackStatus,
  unlockSpeechAndAudio,
} from '../lib/speechTts';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  getCefrBand,
  ROOM_OBJECTS,
  RoomObjectId,
} from './virtualRoom/virtualRoomData';
import { buildVirtualRoomScene, BuiltVirtualRoom } from './virtualRoom/roomSceneBuilder';
import {
  FluentraverseAudioEngine,
  INTRO_GUIDE_FULL_TEXT,
  INTRO_GUIDE_PHRASES,
  INTRO_ROBOTIC_LINE,
} from './virtualRoom/fluentraverseAudio';
import {
  extractStudentFirstName,
  formatAuthProviderLabel,
  normalizeRecognizedCefr,
  recognizeAuthenticatedStudent,
  RecognizedStudentContext,
  saveVirtualRoomPreferences,
} from './virtualRoom/studentRecognition';
import { CharacterCreationStudio } from './virtualRoom/CharacterCreationStudio';
import { getVoiceProfileById } from './virtualRoom/characterData';
import { CharacterVoicePlayer } from './virtualRoom/characterVoice';

interface VirtualRoomStudioProps {
  student: UserProfile;
  speakingSessions?: SpeakingSession[];
  progressRecords?: ProgressRecord[];
  vocabWords?: VocabWord[];
  writingSubmissions?: WritingSubmission[];
  assignments?: Assignment[];
  onOpenTab: (tab: StudentTab) => void;
}

type IntroPhase =
  | 'autoplay_gate'
  | 'scene1_boot'
  | 'scene2_robot'
  | 'scene3_guide'
  | 'scene5_ready'
  | 'completed';

const INTRO_SESSION_PREFIX = 'fluentraverse_intro_completed_';

function readIntroCompleted(uid: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(`${INTRO_SESSION_PREFIX}${uid || 'student'}`) === '1';
  } catch {
    return false;
  }
}

function writeIntroCompleted(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${INTRO_SESSION_PREFIX}${uid || 'student'}`, '1');
  } catch {
    // Ignore restricted sessionStorage
  }
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (
        /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render Driver/i.test(
          rendererName
        )
      ) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return false;
  }
  return false;
}

export const VirtualRoomStudio: React.FC<VirtualRoomStudioProps> = ({
  student,
  speakingSessions,
  progressRecords,
  vocabWords,
  writingSubmissions,
  assignments,
  onOpenTab,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const builtRoomRef = useRef<BuiltVirtualRoom | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  const desiredCamPosRef = useRef(new THREE.Vector3(4.8, 3.3, 5.2));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 1.05, -0.2));
  const camTransitionActiveRef = useRef(false);
  const camDampSpeedRef = useRef(6.5);

  const speechControllerRef = useRef<SpeechPlaybackController | null>(null);
  const characterVoicePlayerRef = useRef<CharacterVoicePlayer | null>(null);
  const audioEngineRef = useRef<FluentraverseAudioEngine | null>(null);
  const introRunIdRef = useRef(0);
  const introAbortRef = useRef<AbortController | null>(null);
  const introPhaseRef = useRef<IntroPhase>('completed');
  const introRevealTargetRef = useRef(1);
  const introRevealCurrentRef = useRef(1);
  const sweepLightsRef = useRef(false);

  const [recognitionStatus, setRecognitionStatus] = useState<
    'recognizing' | 'recognized' | 'error'
  >('recognizing');
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const [recognizedStudent, setRecognizedStudent] =
    useState<RecognizedStudentContext | null>(null);
  const [identityPanelOpen, setIdentityPanelOpen] = useState(false);

  const [studioOpen, setStudioOpen] = useState(false);
  const [savedCharacter, setSavedCharacter] = useState<FluentraverseCharacter | null>(null);
  const savedCharacterRef = useRef<FluentraverseCharacter | null>(savedCharacter);
  savedCharacterRef.current = savedCharacter;
  const [characterLoading, setCharacterLoading] = useState(true);

  const [graphicsQuality, setGraphicsQuality] = useState<'low' | 'balanced' | 'high'>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768 ? 'balanced' : 'high';
    }
    return 'high';
  });
  const [controlsGuideOpen, setControlsGuideOpen] = useState(false);
  const [mobileMoving, setMobileMoving] = useState({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });
  const [mobileRunning, setMobileRunning] = useState(false);

  const [introPhase, setIntroPhase] = useState<IntroPhase>(() =>
    readIntroCompleted(student.uid) ? 'completed' : 'scene1_boot'
  );
  const [bootStep, setBootStep] = useState(0);
  const [subtitleSpeaker, setSubtitleSpeaker] = useState<'robot' | 'guide' | null>(null);
  const [subtitleText, setSubtitleText] = useState('');
  const [audioLoading, setAudioLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const [selectedObjectId, setSelectedObjectId] = useState<RoomObjectId | null>('desk');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [roomMood, setRoomMood] = useState<'lab' | 'daylight'>('lab');
  const roomMoodRef = useRef<'lab' | 'daylight'>(roomMood);
  roomMoodRef.current = roomMood;

  const [lampOn, setLampOn] = useState(true);
  const [doorOpen, setDoorOpen] = useState(false);
  const doorOpenRef = useRef(doorOpen);
  doorOpenRef.current = doorOpen;
  const [accent, setAccent] = useState<AccentCode>('en-US');
  const accentRef = useRef<AccentCode>(accent);
  accentRef.current = accent;
  const [speechStatus, setSpeechStatus] = useState<SpeechPlaybackStatus>('idle');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const effectiveUid = recognizedStudent?.uid || student.uid;
  const effectiveDisplayName =
    student.displayName || recognizedStudent?.displayName || 'Explorer';
  const effectiveFirstName = useMemo(
    () =>
      extractStudentFirstName(
        effectiveDisplayName,
        recognizedStudent?.email || student.email
      ),
    [effectiveDisplayName, recognizedStudent?.email, student.email]
  );
  const effectiveCefrLevel = useMemo(
    () =>
      normalizeRecognizedCefr(
        student.cefrLevel || recognizedStudent?.cefrLevel,
        'B1'
      ),
    [recognizedStudent?.cefrLevel, student.cefrLevel]
  );
  const effectiveFocusSkill =
    recognizedStudent?.preferences.focusSkill || 'Interactive Fluency';
  const effectiveVoiceRate =
    recognizedStudent?.preferences.voiceSpeedMode === 'studio' ? 0.92 : 0.96;

  const cefrBand = useMemo(
    () => getCefrBand(effectiveCefrLevel),
    [effectiveCefrLevel]
  );
  const activeObjectSpec = selectedObjectId ? ROOM_OBJECTS[selectedObjectId] : null;
  const activeLesson = activeObjectSpec ? activeObjectSpec.lessons[cefrBand] : null;

  useEffect(() => {
    introPhaseRef.current = introPhase;
    if (controlsRef.current) {
      controlsRef.current.enabled = introPhase === 'completed';
    }
    sweepLightsRef.current = introPhase === 'scene2_robot' || introPhase === 'scene3_guide';
  }, [introPhase]);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<'light' | 'dark'>).detail;
      const nextMood = detail === 'light' ? 'daylight' : 'lab';
      setRoomMood(nextMood);
      saveVirtualRoomPreferences(effectiveUid, { roomMood: nextMood });
    };
    window.addEventListener('fluentra-theme-change', onThemeChange);
    return () => window.removeEventListener('fluentra-theme-change', onThemeChange);
  }, [effectiveUid]);

  const mobileMovingRef = useRef(mobileMoving);
  mobileMovingRef.current = mobileMoving;
  const mobileRunningRef = useRef(mobileRunning);
  mobileRunningRef.current = mobileRunning;
  const keysDownRef = useRef<Set<string>>(new Set());

  // Keyboard navigation & controls listener (WASD, Space, Shift, E, ESC)
  useEffect(() => {
    if (introPhase !== 'completed' || studioOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      keysDownRef.current.add(e.code);
      if (e.code === 'KeyE') {
        if (selectedObjectId) {
          handleSelectRoomObject(selectedObjectId);
        }
      } else if (e.code === 'Escape') {
        setControlsGuideOpen(false);
        setIdentityPanelOpen(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysDownRef.current.clear();
    };
  }, [introPhase, studioOpen, selectedObjectId]);

  // Initialize SpeechPlaybackController and CharacterVoicePlayer for interactive room & character speech
  useEffect(() => {
    const ctrl = new SpeechPlaybackController({
      onStatusChange: (status) => setSpeechStatus(status),
      onError: (msg) => setSpeechError(msg),
      onEnded: () => setSpeechStatus('idle'),
    });
    speechControllerRef.current = ctrl;

    const voicePlayer = new CharacterVoicePlayer({
      onStatusChange: (status) => {
        if (status === 'loading' || status === 'playing') {
          setSpeechStatus('playing');
        } else {
          setSpeechStatus('idle');
        }
      },
      onError: (msg) => setSpeechError(msg),
    });
    characterVoicePlayerRef.current = voicePlayer;

    return () => {
      ctrl.destroy();
      speechControllerRef.current = null;
      voicePlayer.destroy();
      characterVoicePlayerRef.current = null;
    };
  }, []);

  const getAudioEngine = useCallback((): FluentraverseAudioEngine => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new FluentraverseAudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  const toggleMute = useCallback(() => {
    const engine = getAudioEngine();
    const next = !isMuted;
    setIsMuted(next);
    engine.setMuted(next);
    if (next) {
      speechControllerRef.current?.stop();
      characterVoicePlayerRef.current?.stop();
    }
  }, [getAudioEngine, isMuted]);

  const speakLessonEntry = useCallback(
    (word: string, example: string) => {
      setSpeechError(null);
      if (isMuted) return;
      unlockSpeechAndAudio();
      const activeChar = savedCharacterRef.current;
      const charPlayer = characterVoicePlayerRef.current;
      if (activeChar && charPlayer) {
        speechControllerRef.current?.stop();
        const profile = getVoiceProfileById(activeChar.voiceProfileId);
        void charPlayer.speakWithProfile(
          `${word}. ${example}`,
          profile,
          effectiveCefrLevel
        );
        return;
      }
      const ctrl = speechControllerRef.current;
      if (!ctrl) return;
      ctrl.playItems(
        [
          { text: word, lineIndex: 0 },
          { text: example, lineIndex: 1 },
        ],
        { accent, rate: effectiveVoiceRate }
      );
    },
    [accent, effectiveCefrLevel, effectiveVoiceRate, isMuted]
  );

  const speakCharacterGreeting = useCallback(() => {
    setSpeechError(null);
    if (isMuted) return;
    const activeChar = savedCharacterRef.current;
    const charPlayer = characterVoicePlayerRef.current;
    if (!activeChar || !charPlayer) return;
    unlockSpeechAndAudio();
    speechControllerRef.current?.stop();
    const profile = getVoiceProfileById(activeChar.voiceProfileId);
    void charPlayer.speakWithProfile(
      `Hi, I am ${effectiveFirstName}. ${profile.sampleLine}`,
      profile,
      effectiveCefrLevel
    );
  }, [effectiveCefrLevel, effectiveFirstName, isMuted]);

  const stopSpeaking = useCallback(() => {
    speechControllerRef.current?.stop();
    characterVoicePlayerRef.current?.stop();
  }, []);

  const setCameraGlide = useCallback(
    (pos: [number, number, number], target: [number, number, number], dampSpeed = 6.5) => {
      desiredCamPosRef.current.set(...pos);
      desiredTargetRef.current.set(...target);
      camDampSpeedRef.current = dampSpeed;
      camTransitionActiveRef.current = true;
    },
    []
  );

  const applyCameraPreset = useCallback(
    (presetId: CameraPresetId) => {
      const preset = CAMERA_PRESETS.find((p) => p.id === presetId) || CAMERA_PRESETS[0];
      setCameraGlide(preset.position, preset.target, 6.5);
      setActivePreset(preset.id);
    },
    [setCameraGlide]
  );

  const toggleDoor = useCallback(() => {
    const next = !doorOpenRef.current;
    doorOpenRef.current = next;
    setDoorOpen(next);
    builtRoomRef.current?.setDoorOpen(next);
    if (!isMuted) {
      const engine = getAudioEngine();
      void engine.unlockSynchronously().then(() => {
        engine.playDoorToggleSfx(next);
      });
    }
  }, [getAudioEngine, isMuted]);

  const handleSelectRoomObject = useCallback(
    (objectId: RoomObjectId) => {
      if (introPhaseRef.current !== 'completed') return;
      const spec = ROOM_OBJECTS[objectId];
      setSelectedObjectId(objectId);
      setSpeechError(null);
      applyCameraPreset(spec.presetId);

      if (objectId === 'lamp') {
        setLampOn((prev) => !prev);
      } else if (objectId === 'door') {
        toggleDoor();
      } else if (objectId === 'speaker') {
        const entry = spec.lessons[cefrBand];
        speakLessonEntry(entry.word, entry.example);
      }
    },
    [applyCameraPreset, cefrBand, speakLessonEntry, toggleDoor]
  );

  const preloadIntroVoices = useCallback(
    async (
      signal: AbortSignal,
      cefrOverride?: CefrLevel,
      accentOverride?: AccentCode
    ): Promise<{ robotWav: string | null; guideWav: string | null }> => {
      const targetCefr = cefrOverride || effectiveCefrLevel;
      const targetAccent = accentOverride || accentRef.current;
      try {
        const caps = await fetchAiCapabilities();
        if (signal.aborted || !caps?.configured) {
          return { robotWav: null, guideWav: null };
        }
        const timeoutCtrl = new AbortController();
        const onOuterAbort = () => timeoutCtrl.abort();
        signal.addEventListener('abort', onOuterAbort, { once: true });
        const timer = window.setTimeout(() => timeoutCtrl.abort(), 4500);

        try {
          const [robotWav, guideWav] = await Promise.all([
            synthesizeAiSpeech(
              INTRO_ROBOTIC_LINE,
              targetAccent,
              timeoutCtrl.signal,
              targetCefr,
              'robotic_alien'
            ),
            synthesizeAiSpeech(
              INTRO_GUIDE_FULL_TEXT,
              targetAccent,
              timeoutCtrl.signal,
              targetCefr,
              'ai_guide'
            ),
          ]);
          return { robotWav, guideWav };
        } finally {
          window.clearTimeout(timer);
          signal.removeEventListener('abort', onOuterAbort);
        }
      } catch {
        return { robotWav: null, guideWav: null };
      }
    },
    [effectiveCefrLevel]
  );

  const completeIntroToPlayable = useCallback(
    (playConfirmSound: boolean) => {
      introRunIdRef.current += 1;
      introAbortRef.current?.abort();
      introAbortRef.current = null;

      const engine = getAudioEngine();
      engine.stopActiveVoice();
      if (playConfirmSound && !isMuted) {
        engine.playEnterConfirmationSfx();
      }
      if (!isMuted) {
        engine.setAmbienceVolume(0.09);
      }

      introRevealTargetRef.current = 1;
      introRevealCurrentRef.current = 1;
      setSubtitleSpeaker(null);
      setSubtitleText('');
      setAudioLoading(false);
      writeIntroCompleted(effectiveUid);
      setIntroPhase('completed');
      setSelectedObjectId(
        recognizedStudent?.preferences.recommendedObjectId || 'desk'
      );
      applyCameraPreset('overview');
    },
    [
      applyCameraPreset,
      effectiveUid,
      getAudioEngine,
      isMuted,
      recognizedStudent?.preferences.recommendedObjectId,
    ]
  );

  const runIntroSequence = useCallback(
    async (
      mutedOverride = false,
      recognizedOverride?: RecognizedStudentContext | null
    ) => {
      const runId = ++introRunIdRef.current;
      introAbortRef.current?.abort();
      const abortCtrl = new AbortController();
      introAbortRef.current = abortCtrl;

      const activeAccent =
        recognizedOverride?.preferences.accent || accentRef.current;
      const activeCefr =
        recognizedOverride?.cefrLevel || effectiveCefrLevel;

      const isStale = () => runId !== introRunIdRef.current || abortCtrl.signal.aborted;
      const waitMs = (ms: number) =>
        new Promise<void>((resolve) => {
          const id = window.setTimeout(resolve, ms);
          abortCtrl.signal.addEventListener(
            'abort',
            () => {
              window.clearTimeout(id);
              resolve();
            },
            { once: true }
          );
        });

      const engine = getAudioEngine();
      engine.stopActiveVoice();
      engine.setMuted(mutedOverride);

      setIntroPhase('scene1_boot');
      setBootStep(1);
      setSubtitleSpeaker(null);
      setSubtitleText('');
      setAudioLoading(true);
      introRevealCurrentRef.current = 0.04;
      introRevealTargetRef.current = 0.72;

      // Scene 1: System Activation
      setCameraGlide([5.85, 1.95, 6.05], [0, 1.35, -0.9], 1.6);
      if (!mutedOverride) {
        engine.startAmbience(0.24);
        engine.playSystemActivationSfx();
      }

      const preloadPromise = preloadIntroVoices(
        abortCtrl.signal,
        activeCefr,
        activeAccent
      );

      await waitMs(850);
      if (isStale()) return;
      setBootStep(2);
      introRevealTargetRef.current = 0.88;

      await waitMs(950);
      if (isStale()) return;
      setBootStep(3);
      introRevealTargetRef.current = 1.0;

      const { robotWav, guideWav } = await preloadPromise;
      setAudioLoading(false);
      if (isStale()) return;

      await waitMs(650);
      if (isStale()) return;

      // Scene 2: Alien Robotic AI Greeting
      setIntroPhase('scene2_robot');
      setSubtitleSpeaker('robot');
      setSubtitleText(INTRO_ROBOTIC_LINE);
      setCameraGlide([3.15, 2.18, 3.45], [-0.45, 1.38, -1.42], 1.85);

      await engine.playRoboticGreeting(robotWav);
      if (isStale()) return;

      await waitMs(700);
      if (isStale()) return;

      // Scene 3 & 4: AI Guide World Introduction + Environmental Immersion Camera Sweep
      setIntroPhase('scene3_guide');
      setSubtitleSpeaker('guide');
      setSubtitleText(INTRO_GUIDE_PHRASES[0]);

      const cameraWaypoints: Array<{
        pos: [number, number, number];
        target: [number, number, number];
        speed: number;
      }> = [
        { pos: [1.45, 2.15, 2.95], target: [-1.75, 1.35, -1.75], speed: 1.05 },
        { pos: [0.35, 2.25, 2.85], target: [-0.25, 1.55, -2.15], speed: 0.95 },
        { pos: [3.25, 2.15, 2.55], target: [1.35, 1.25, -0.95], speed: 0.95 },
        { pos: [4.2, 2.85, 4.4], target: [0.1, 1.15, -0.45], speed: 0.95 },
        { pos: [4.8, 3.3, 5.2], target: [0, 1.05, -0.2], speed: 1.15 },
      ];

      setCameraGlide(
        cameraWaypoints[0].pos,
        cameraWaypoints[0].target,
        cameraWaypoints[0].speed
      );

      await engine.playAiGuideIntro(guideWav, activeAccent, (phraseIdx) => {
        if (isStale()) return;
        const clampedIdx = Math.max(0, Math.min(INTRO_GUIDE_PHRASES.length - 1, phraseIdx));
        setSubtitleText(INTRO_GUIDE_PHRASES[clampedIdx]);
        const wp = cameraWaypoints[clampedIdx] || cameraWaypoints[cameraWaypoints.length - 1];
        setCameraGlide(wp.pos, wp.target, wp.speed);
      });
      if (isStale()) return;

      await waitMs(500);
      if (isStale()) return;

      // Scene 5: Enter Fluentraverse Reveal
      setSubtitleSpeaker(null);
      setSubtitleText('');
      setIntroPhase('scene5_ready');
      setCameraGlide([4.8, 3.3, 5.2], [0, 1.05, -0.2], 2.0);
    },
    [effectiveCefrLevel, getAudioEngine, preloadIntroVoices, setCameraGlide]
  );

  // Automatic Student Recognition + Character Profile + Intro Initialization on mount / authenticated uid change
  useEffect(() => {
    let cancelled = false;
    setRecognitionStatus('recognizing');
    setRecognitionError(null);
    setCharacterLoading(true);
    setSavedCharacter(null);

    const recognizeAndInitialize = async () => {
      let recognized: RecognizedStudentContext;
      try {
        recognized = await recognizeAuthenticatedStudent(student, {
          speakingSessions,
          progressRecords,
          vocabWords,
          writingSubmissions,
          assignments,
        });
      } catch (err) {
        if (cancelled) return;
        setCharacterLoading(false);
        setRecognitionStatus('error');
        setRecognitionError(
          err instanceof Error
            ? err.message
            : 'Unable to verify your authenticated Fluentra student session.'
        );
        return;
      }

      if (cancelled) return;
      setRecognizedStudent(recognized);
      setRecognitionStatus('recognized');
      setAccent(recognized.preferences.accent);
      accentRef.current = recognized.preferences.accent;
      setRoomMood(recognized.preferences.roomMood);
      roomMoodRef.current = recognized.preferences.roomMood;
      setSelectedObjectId(recognized.preferences.recommendedObjectId);

      // Load student's saved Fluentraverse 3D character if created previously
      try {
        const existingChar = await getFluentraverseCharacter(recognized.uid);
        if (!cancelled) {
          setSavedCharacter(existingChar);
          savedCharacterRef.current = existingChar;
          if (existingChar) {
            const voiceProfile = getVoiceProfileById(existingChar.voiceProfileId);
            setAccent(voiceProfile.accent);
            accentRef.current = voiceProfile.accent;
          }
          setCharacterLoading(false);
        }
      } catch {
        if (!cancelled) {
          setCharacterLoading(false);
        }
      }

      if (cancelled) return;

      if (readIntroCompleted(recognized.uid)) {
        introRevealCurrentRef.current = 1;
        introRevealTargetRef.current = 1;
        setIntroPhase('completed');
        return;
      }

      const engine = getAudioEngine();
      const running = await engine.unlockSynchronously();
      if (cancelled) return;
      if (running) {
        void runIntroSequence(isMuted, recognized);
      } else {
        introRevealCurrentRef.current = 0.25;
        introRevealTargetRef.current = 0.25;
        setIntroPhase('autoplay_gate');
      }
    };

    void recognizeAndInitialize();

    return () => {
      cancelled = true;
      introRunIdRef.current += 1;
      introAbortRef.current?.abort();
    };
    // Run automatic student recognition once on mount / authenticated uid change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.uid]);

  // Cleanup audio engine on unmount
  useEffect(() => {
    return () => {
      introRunIdRef.current += 1;
      introAbortRef.current?.abort();
      audioEngineRef.current?.destroy();
      audioEngineRef.current = null;
    };
  }, []);

  // Sync whiteboard, laptop screen, and Hot Pink AI Lab lighting
  useEffect(() => {
    const room = builtRoomRef.current;
    const scene = sceneRef.current;
    const hemi = hemiLightRef.current;
    const key = keyLightRef.current;
    const rim = rimLightRef.current;
    if (!room || !scene || !hemi || !key || !rim) return;

    const isDaylight = roomMood === 'daylight';
    const reveal = introRevealCurrentRef.current;

    scene.background = new THREE.Color(isDaylight ? 0xf3eff8 : 0x0b0a12);
    scene.environmentIntensity =
      (isDaylight ? 0.88 : 0.48) * (0.15 + 0.85 * reveal);

    // Gentle purple/lilac ambient illumination + controlled key/rim lighting
    hemi.intensity = (isDaylight ? 0.72 : 0.42) * (0.12 + 0.88 * reveal);
    hemi.color.setHex(isDaylight ? 0xf5e9ff : 0xd8b4fe);
    hemi.groundColor.setHex(isDaylight ? 0xcbd5e1 : 0x1e162b);

    key.intensity = (isDaylight ? 1.45 : 0.82) * (0.1 + 0.9 * reveal);
    key.color.setHex(isDaylight ? 0xfff5fb : 0xf5d0fe);

    rim.intensity = (isDaylight ? 0.48 : 0.72) * (0.1 + 0.9 * reveal);
    rim.color.setHex(0xec4899);

    room.wallMaterials[0].color.setHex(isDaylight ? 0xefeaf6 : 0x13111c);
    room.wallMaterials[1].color.setHex(isDaylight ? 0xdcd3ea : 0x1e1a2b);
    room.windowGlowMaterial.color.setHex(isDaylight ? 0xf3e8ff : 0x26173d);

    room.lampLight.intensity = lampOn ? (isDaylight ? 1.45 : 2.35) * reveal : 0;
    room.lampBulbMaterial.emissiveIntensity = lampOn ? 1.55 * reveal : 0.05;
    room.setIntroRevealProgress(reveal, isDaylight);

    const entrySpec = selectedObjectId ? ROOM_OBJECTS[selectedObjectId] : ROOM_OBJECTS.desk;
    const lesson = entrySpec.lessons[cefrBand];
    room.updateWhiteboard(lesson, effectiveCefrLevel, entrySpec.title, isDaylight);
    room.updateLaptopScreen(effectiveCefrLevel, effectiveDisplayName, isDaylight, {
      accent,
      focusSkill: effectiveFocusSkill,
    });
  }, [
    accent,
    cefrBand,
    effectiveCefrLevel,
    effectiveDisplayName,
    effectiveFocusSkill,
    introPhase,
    lampOn,
    roomMood,
    selectedObjectId,
    studioOpen,
  ]);

  // Sync speaker LED with active spoken pronunciation
  useEffect(() => {
    const room = builtRoomRef.current;
    if (!room) return;
    if (speechStatus === 'playing') {
      room.speakerLedMaterial.color.setHex(0xf9a8d4);
      room.speakerLedMaterial.emissive.setHex(0xec4899);
      room.speakerLedMaterial.emissiveIntensity = 1.65;
    } else {
      room.speakerLedMaterial.color.setHex(0xc084fc);
      room.speakerLedMaterial.emissive.setHex(0xa855f7);
      room.speakerLedMaterial.emissiveIntensity = 0.85;
    }
  }, [speechStatus, studioOpen]);

  // Sync Airlock Lab Door state with 3D scene
  useEffect(() => {
    builtRoomRef.current?.setDoorOpen(doorOpen);
  }, [doorOpen, studioOpen]);

  // Sync saved Fluentraverse 3D character inside the AI Lab
  useEffect(() => {
    if (studioOpen) return;
    builtRoomRef.current?.setStudentCharacter(savedCharacter);
  }, [savedCharacter, studioOpen]);

  // Mount Three.js WebGL scene when AI Lab view is active
  useEffect(() => {
    if (studioOpen) return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isLow = graphicsQuality === 'low';
    const isBalanced = graphicsQuality === 'balanced';

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isLow,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('3D graphics could not be initialized on this browser.');
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : isLow
          ? 1
          : isBalanced
            ? Math.min(window.devicePixelRatio || 1, 1.5)
            : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSoftwareGl && !isLow;
    if (!isSoftwareGl && !isLow) {
      renderer.shadowMap.type = isBalanced ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    const initialDaylight = roomMoodRef.current === 'daylight';
    scene.background = new THREE.Color(initialDaylight ? 0xf3eff8 : 0x0b0a12);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = initialDaylight ? 0.88 : 0.48;
    envScene.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 40);
    camera.position.set(4.8, 3.3, 5.2);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.05, -0.2);
    controls.minDistance = 1.65;
    controls.maxDistance = 9.6;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.enabled = introPhaseRef.current === 'completed';
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      camTransitionActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Hot Pink & Soft Lilac Laboratory Lighting
    const hemiLight = new THREE.HemisphereLight(
      initialDaylight ? 0xf5e9ff : 0xd8b4fe,
      initialDaylight ? 0xcbd5e1 : 0x1e162b,
      initialDaylight ? 0.72 : 0.42
    );
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const keyLight = new THREE.DirectionalLight(
      initialDaylight ? 0xfff5fb : 0xf5d0fe,
      initialDaylight ? 1.45 : 0.82
    );
    keyLight.position.set(4.6, 6.4, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -5.5;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(
      0xec4899,
      initialDaylight ? 0.48 : 0.72
    );
    rimLight.position.set(-4.2, 3.6, -2.5);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const maxAnisotropy = isSoftwareGl
      ? 1
      : isLow
        ? 1
        : isBalanced
          ? Math.min(4, renderer.capabilities.getMaxAnisotropy())
          : renderer.capabilities.getMaxAnisotropy();
    const initialSpec = ROOM_OBJECTS.desk;
    const builtRoom = buildVirtualRoomScene({
      cefrLevel: student.cefrLevel,
      studentName: student.displayName,
      initialEntry: initialSpec.lessons[getCefrBand(student.cefrLevel)],
      initialObjectTitle: initialSpec.title,
      isDaylight: initialDaylight,
      maxAnisotropy,
    });
    builtRoom.setIntroRevealProgress(introRevealCurrentRef.current, initialDaylight);
    builtRoom.setDoorOpen(doorOpenRef.current);
    builtRoom.setStudentCharacter(savedCharacterRef.current);
    scene.add(builtRoom.root);
    builtRoomRef.current = builtRoom;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const downPos = { x: 0, y: 0, pointerId: -1 };
    let hoveredObjectId: RoomObjectId | null = null;
    const savedEmissives = new Map<THREE.Material, number>();

    const applyHoverHighlight = (nextId: RoomObjectId | null) => {
      if (introPhaseRef.current !== 'completed') nextId = null;
      if (hoveredObjectId === nextId) return;

      for (const [mat, origIntensity] of savedEmissives.entries()) {
        const stdMat = mat as THREE.MeshStandardMaterial;
        if (stdMat && 'emissiveIntensity' in stdMat) {
          stdMat.emissiveIntensity = origIntensity;
          if (origIntensity === 0) {
            stdMat.emissive.setHex(0x000000);
          }
        }
      }
      savedEmissives.clear();
      hoveredObjectId = nextId;

      if (nextId && builtRoom.interactiveGroups[nextId]) {
        builtRoom.interactiveGroups[nextId].traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (
              mat === builtRoom.lampBulbMaterial ||
              mat === builtRoom.speakerLedMaterial ||
              mat === builtRoom.doorLedMaterial
            ) {
              continue;
            }
            const stdMat = mat as THREE.MeshStandardMaterial;
            if (stdMat && stdMat.isMeshStandardMaterial && !savedEmissives.has(stdMat)) {
              savedEmissives.set(stdMat, stdMat.emissiveIntensity);
              if (stdMat.emissiveIntensity === 0) {
                stdMat.emissive.setHex(0xec4899);
              }
              stdMat.emissiveIntensity = Math.max(stdMat.emissiveIntensity, 0.16);
            }
          }
        });
      }
      canvas.style.cursor =
        introPhaseRef.current !== 'completed'
          ? 'default'
          : nextId
            ? 'pointer'
            : 'grab';
    };

    const pickObjectAtClientPoint = (
      clientX: number,
      clientY: number
    ): RoomObjectId | null => {
      if (introPhaseRef.current !== 'completed') return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(builtRoom.interactiveMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.roomObjectId as RoomObjectId) || null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || introPhaseRef.current !== 'completed') return;
      downPos.x = e.clientX;
      downPos.y = e.clientY;
      downPos.pointerId = e.pointerId;
      if (!hoveredObjectId) {
        canvas.style.cursor = 'grabbing';
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const hitId = pickObjectAtClientPoint(e.clientX, e.clientY);
      applyHoverHighlight(hitId);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (
        !e.isPrimary ||
        e.pointerId !== downPos.pointerId ||
        introPhaseRef.current !== 'completed'
      ) {
        return;
      }
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist < 8) {
        const hitId = pickObjectAtClientPoint(e.clientX, e.clientY);
        if (hitId) {
          handleSelectRoomObject(hitId);
        }
      }
      if (!hoveredObjectId) {
        canvas.style.cursor = 'grab';
      }
    };

    const handlePointerLeave = () => {
      applyHoverHighlight(null);
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointerleave', handlePointerLeave);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      const nextW = Math.max(1, mount.clientWidth);
      const nextH = Math.max(1, mount.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(nextW, nextH, false);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mount);

    let rafId: number | null = null;
    let softwareTimerId: number | null = null;
    let disposed = false;
    let prevTime = performance.now();
    let tabHidden = typeof document !== 'undefined' ? document.hidden : false;

    const handleVisibility = () => {
      tabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const stepFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      if (tabHidden) {
        rafId = window.requestAnimationFrame(stepFrame);
        return;
      }

      // Smoothly damp intro illumination reveal
      if (Math.abs(introRevealTargetRef.current - introRevealCurrentRef.current) > 0.002) {
        introRevealCurrentRef.current = THREE.MathUtils.damp(
          introRevealCurrentRef.current,
          introRevealTargetRef.current,
          2.2,
          dt
        );
        const r = introRevealCurrentRef.current;
        const isDay = roomMoodRef.current === 'daylight';
        builtRoom.setIntroRevealProgress(r, isDay);
        scene.environmentIntensity = (isDay ? 0.88 : 0.48) * (0.15 + 0.85 * r);
        hemiLight.intensity = (isDay ? 0.72 : 0.42) * (0.12 + 0.88 * r);
        keyLight.intensity = (isDay ? 1.45 : 0.82) * (0.1 + 0.9 * r);
        rimLight.intensity = (isDay ? 0.48 : 0.72) * (0.1 + 0.9 * r);
      }

      builtRoom.animateScene(now, dt, sweepLightsRef.current);

      // Update character movement and skeletal animations
      const keys = keysDownRef.current;
      const mm = mobileMovingRef.current;
      const isForward = keys.has('KeyW') || keys.has('ArrowUp') || mm.forward;
      const isBackward = keys.has('KeyS') || keys.has('ArrowDown') || mm.backward;
      const isLeft = keys.has('KeyA') || keys.has('ArrowLeft') || mm.left;
      const isRight = keys.has('KeyD') || keys.has('ArrowRight') || mm.right;
      const isRunning = keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileRunningRef.current;

      builtRoom.updateCharacterMovement(
        { forward: isForward, backward: isBackward, left: isLeft, right: isRight, isRunning },
        dt
      );

      if (camTransitionActiveRef.current) {
        const lambda = camDampSpeedRef.current;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamPosRef.current.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamPosRef.current.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamPosRef.current.z,
          lambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          desiredTargetRef.current.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          desiredTargetRef.current.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          desiredTargetRef.current.z,
          lambda,
          dt
        );

        const camDist = camera.position.distanceTo(desiredCamPosRef.current);
        const tgtDist = controls.target.distanceTo(desiredTargetRef.current);
        if (camDist < 0.015 && tgtDist < 0.015) {
          camera.position.copy(desiredCamPosRef.current);
          controls.target.copy(desiredTargetRef.current);
          camTransitionActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        softwareTimerId = window.setTimeout(() => {
          if (!disposed) {
            rafId = window.requestAnimationFrame(stepFrame);
          }
        }, 16);
      } else {
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    rafId = window.requestAnimationFrame(stepFrame);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (softwareTimerId !== null) window.clearTimeout(softwareTimerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      controlsRef.current = null;

      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      applyHoverHighlight(null);
      builtRoom.dispose();
      builtRoomRef.current = null;
      sceneRef.current = null;
      hemiLightRef.current = null;
      keyLightRef.current = null;
      rimLightRef.current = null;

      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) {
        mount.removeChild(canvas);
      }
    };
    // Mount/remount Three.js scene when AI Lab is visible (vs Character Studio)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioOpen]);

  if (recognitionStatus === 'error') {
    return (
      <section className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-11 h-11 mx-auto rounded-xl bg-pink-50 dark:bg-[#191224] border border-pink-200 dark:border-pink-900/50 flex items-center justify-center text-[#DB2777] dark:text-pink-400">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Fluentraverse Session Verification Required
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-300">
            {recognitionError ||
              'Please sign in with your verified Fluentra account to open your personal 3D lab.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenTab('overview')}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#DB2777] text-white rounded-lg hover:bg-[#BE185D] cursor-pointer"
        >
          Return to Overview
        </button>
      </section>
    );
  }

  if (webglError) {
    return (
      <section className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-11 h-11 mx-auto rounded-xl bg-pink-50 dark:bg-[#191224] border border-pink-200 dark:border-pink-900/50 flex items-center justify-center text-[#DB2777] dark:text-pink-400">
          <Compass className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Fluentraverse 3D Unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-300">{webglError}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenTab('overview')}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#DB2777] text-white rounded-lg hover:bg-[#BE185D] cursor-pointer"
        >
          Return to Overview
        </button>
      </section>
    );
  }

  if (studioOpen) {
    return (
      <CharacterCreationStudio
        student={student}
        initialConfig={savedCharacter}
        defaultAccent={accent}
        cefrLevel={effectiveCefrLevel}
        onSaveCharacter={async (config: FluentraverseCharacterConfig) => {
          const saved = await saveFluentraverseCharacter(student, config);
          setSavedCharacter(saved);
          savedCharacterRef.current = saved;
          const voiceProfile = getVoiceProfileById(saved.voiceProfileId);
          setAccent(voiceProfile.accent);
          accentRef.current = voiceProfile.accent;
          saveVirtualRoomPreferences(effectiveUid, { accent: voiceProfile.accent });
        }}
        onBack={() => setStudioOpen(false)}
      />
    );
  }

  const inIntro = introPhase !== 'completed';
  const savedVoiceProfile = savedCharacter
    ? getVoiceProfileById(savedCharacter.voiceProfileId)
    : null;

  return (
    <section
      aria-label="Fluentraverse Hot Pink AI Research Lab"
      className="relative w-full h-[calc(100dvh-10.25rem)] lg:h-[calc(100dvh-7.5rem)] min-h-[500px] rounded-xl overflow-hidden border border-pink-200/70 dark:border-[#2C203E] bg-[#0B0A12] shadow-xs select-none"
    >
      {/* Dedicated Empty WebGL Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full touch-none" />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0A12]/95 p-6 text-center">
          <div className="space-y-2 max-w-sm">
            <p className="text-sm font-semibold text-white">
              Restoring Fluentraverse AI Lab...
            </p>
            <p className="text-xs text-purple-200/80">
              WebGL rendering is resuming cleanly.
            </p>
          </div>
        </div>
      )}

      {/* ============================================================
          CINEMATIC INTRO EXPERIENCE OVERLAYS (SCENES 1 TO 5 + GATE)
         ============================================================ */}
      {inIntro && (
        <div
          className="absolute inset-0 z-20 flex flex-col justify-between p-3.5 sm:p-6 pointer-events-none"
          style={{
            background:
              introPhase === 'autoplay_gate'
                ? 'radial-gradient(circle at 50% 42%, rgba(236,72,153,0.16), rgba(11,10,18,0.88) 72%)'
                : introPhase === 'scene1_boot'
                  ? 'radial-gradient(circle at 50% 45%, rgba(192,132,252,0.10), rgba(11,10,18,0.68) 75%)'
                  : 'linear-gradient(180deg, rgba(11,10,18,0.52) 0%, rgba(11,10,18,0.06) 24%, rgba(11,10,18,0.08) 72%, rgba(11,10,18,0.72) 100%)',
          }}
        >
          {/* Intro Top Controls (Status + Mute + Skip Intro) */}
          <div className="flex items-center justify-between gap-2">
            <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-pink-400/30 bg-[#120F1D]/92 text-pink-100 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-pink-400 shrink-0" />
              <span className="tracking-wider uppercase font-semibold text-[11px]">
                Fluentraverse · AI Lab
              </span>
              {audioLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-purple-200/85 pl-1 border-l border-purple-400/30">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="hidden sm:inline">Initializing Audio</span>
                </span>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute intro audio' : 'Mute intro audio'}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-medium rounded-lg border border-purple-400/30 bg-[#141122]/92 text-purple-100 hover:border-pink-400/60 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                )}
                <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound On'}</span>
              </button>

              <button
                type="button"
                onClick={() => completeIntroToPlayable(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg border border-pink-400/40 bg-[#1B1529]/95 text-pink-100 hover:bg-pink-600/30 hover:border-pink-400 cursor-pointer whitespace-nowrap"
              >
                <span>Skip Intro</span>
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Center Cinematic Content */}
          <div className="my-auto flex flex-col items-center justify-center text-center px-2">
            {/* Autoplay Restricted Gate */}
            {introPhase === 'autoplay_gate' && (
              <div className="pointer-events-auto max-w-md w-full rounded-2xl border border-pink-400/35 bg-[#120F1D]/95 p-6 sm:p-7 shadow-xl space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-pink-400 font-semibold">
                    Research Lab Standby
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-[0.14em] text-white">
                    FLUENTRAVERSE
                  </h1>
                  <p className="text-xs sm:text-sm text-purple-200/85 leading-relaxed">
                    Spatial audio and dual AI voices are ready for your arrival.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      await getAudioEngine().unlockSynchronously();
                      setIsMuted(false);
                      void runIntroSequence(false);
                    })();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-gradient-to-r from-[#DB2777] to-[#9333EA] hover:from-[#EC4899] hover:to-[#A855F7] text-white text-sm font-semibold tracking-wide border border-pink-300/40 shadow-lg cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>Activate Sound &amp; Enter</span>
                </button>

                <div className="flex items-center justify-center gap-4 text-xs text-purple-200/75">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMuted(true);
                      void runIntroSequence(true);
                    }}
                    className="hover:text-pink-300 underline-offset-4 hover:underline py-1 cursor-pointer"
                  >
                    Continue Muted
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => completeIntroToPlayable(false)}
                    className="hover:text-pink-300 underline-offset-4 hover:underline py-1 cursor-pointer"
                  >
                    Skip to Lab
                  </button>
                </div>
              </div>
            )}

            {/* Scene 1: System Activation Telemetry */}
            {introPhase === 'scene1_boot' && (
              <div className="max-w-sm w-full rounded-2xl border border-pink-400/30 bg-[#120F1D]/92 p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-pink-400 font-semibold">
                    System Activation
                  </p>
                  <h2 className="text-base sm:text-lg font-semibold text-white tracking-wide">
                    {recognitionStatus === 'recognizing'
                      ? 'Recognizing Student Identity'
                      : `Welcome, ${effectiveFirstName}`}
                  </h2>
                </div>

                <div className="space-y-2.5 text-left text-xs">
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-purple-400/20 bg-[#191528]">
                    <span className="text-purple-100 truncate">
                      {recognitionStatus === 'recognized'
                        ? `Explorer: ${effectiveDisplayName}`
                        : 'Fluentra Auth Session'}
                    </span>
                    <span
                      className={
                        recognitionStatus === 'recognized' || bootStep >= 1
                          ? 'text-pink-400 font-semibold shrink-0'
                          : 'text-purple-300/50 shrink-0'
                      }
                    >
                      {recognitionStatus === 'recognized' ? 'VERIFIED' : 'SYNCING'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-purple-400/20 bg-[#191528]">
                    <span className="text-purple-100 truncate">
                      Preferences ({accent === 'en-GB' ? 'UK' : 'US'} · {effectiveFocusSkill})
                    </span>
                    <span
                      className={
                        bootStep >= 2
                          ? 'text-pink-400 font-semibold shrink-0'
                          : 'text-purple-300/50 shrink-0'
                      }
                    >
                      {bootStep >= 2 ? 'CALIBRATED' : 'SYNCING'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-purple-400/20 bg-[#191528]">
                    <span className="text-purple-100">
                      CEFR Matrix ({effectiveCefrLevel})
                    </span>
                    <span
                      className={
                        bootStep >= 3
                          ? 'text-purple-300 font-semibold shrink-0'
                          : 'text-purple-300/50 shrink-0'
                      }
                    >
                      {bootStep >= 3 ? 'READY' : 'LOADING'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Scene 5: Title Reveal + ENTER THE EXPERIENCE */}
            {introPhase === 'scene5_ready' && (
              <div className="pointer-events-auto max-w-lg w-full rounded-2xl border border-pink-400/40 bg-[#120F1D]/92 p-6 sm:p-8 shadow-2xl space-y-5">
                <div className="space-y-2.5">
                  <p className="text-[11px] uppercase tracking-[0.26em] text-purple-300 font-semibold">
                    Personalized for {effectiveFirstName} · CEFR {effectiveCefrLevel}
                  </p>
                  <h1 className="text-3xl sm:text-4xl font-semibold tracking-[0.16em] text-white">
                    FLUENTRAVERSE
                  </h1>
                  <p className="text-sm sm:text-base text-pink-300 font-medium">
                    “Don’t just learn English. Live it.”
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => completeIntroToPlayable(true)}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-xl bg-gradient-to-r from-[#DB2777] to-[#9333EA] hover:from-[#EC4899] hover:to-[#A855F7] text-white text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase border border-pink-300/45 shadow-lg cursor-pointer"
                >
                  <span>Enter the Experience</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </div>

          {/* Synchronized Subtitle Bar (Scenes 2 & 3) */}
          <div className="min-h-[68px] flex items-end justify-center pb-1">
            {subtitleText && (
              <div className="max-w-2xl w-full rounded-xl border border-pink-400/35 bg-[#120F1D]/94 px-4 py-3 text-center shadow-lg">
                <p className="text-[10px] uppercase tracking-[0.2em] text-pink-400 font-semibold mb-1">
                  {subtitleSpeaker === 'robot'
                    ? 'Alien AI System Core'
                    : 'Fluentraverse Neural Guide'}
                </p>
                <p
                  className={`leading-relaxed ${
                    subtitleSpeaker === 'robot'
                      ? 'text-base sm:text-lg tracking-[0.06em] font-semibold text-pink-100'
                      : 'text-sm sm:text-base text-purple-50'
                  }`}
                >
                  {subtitleText}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          PLAYABLE 3D VIRTUAL ROOM / FLUENTRAVERSE CONTROLS (AFTER INTRO)
         ============================================================ */}
      {!inIntro && (
        <>
          {/* Top HUD Bar */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2">
            <div className="pointer-events-auto relative max-w-[60%] sm:max-w-xs">
              <button
                type="button"
                onClick={() => setIdentityPanelOpen((prev) => !prev)}
                aria-expanded={identityPanelOpen}
                aria-label="Inspect recognized student profile and preferences"
                className="w-full text-left bg-white/95 dark:bg-[#120F1D]/95 border border-pink-200 dark:border-purple-500/30 rounded-lg px-3 py-2 shadow-sm hover:border-pink-400/60 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#DB2777] dark:text-pink-400 shrink-0" />
                  <h1 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {effectiveFirstName} · CEFR {effectiveCefrLevel}
                  </h1>
                </div>
                <p className="hidden sm:block text-[11px] text-slate-500 dark:text-purple-200/75 mt-0.5 truncate">
                  {accent === 'en-GB' ? 'UK English' : 'US English'} · Focus: {effectiveFocusSkill}
                </p>
              </button>

              {identityPanelOpen && (
                <div className="mt-2 w-72 sm:w-80 rounded-xl border border-pink-200 dark:border-pink-500/35 bg-white/98 dark:bg-[#120F1D]/98 p-3.5 shadow-lg space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-purple-500/25 pb-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                        Automatic Student Recognition
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {effectiveDisplayName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIdentityPanelOpen(false)}
                      aria-label="Close profile panel"
                      className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-purple-200/70 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                    <dt className="text-slate-500 dark:text-purple-200/70">Trusted UID</dt>
                    <dd className="font-mono text-slate-800 dark:text-purple-100 truncate text-right">
                      {effectiveUid}
                    </dd>
                    <dt className="text-slate-500 dark:text-purple-200/70">Auth Session</dt>
                    <dd className="text-slate-800 dark:text-purple-100 text-right truncate">
                      {recognizedStudent
                        ? formatAuthProviderLabel(recognizedStudent.authProviderId)
                        : 'Verified Session'}
                    </dd>
                    <dt className="text-slate-500 dark:text-purple-200/70">CEFR Level</dt>
                    <dd className="font-semibold text-[#DB2777] dark:text-pink-300 text-right">
                      {effectiveCefrLevel}
                    </dd>
                    <dt className="text-slate-500 dark:text-purple-200/70">Voice Accent</dt>
                    <dd className="text-slate-800 dark:text-purple-100 text-right">
                      {accent === 'en-GB' ? 'en-GB (UK)' : 'en-US (US)'}
                    </dd>
                    <dt className="text-slate-500 dark:text-purple-200/70">Learning Focus</dt>
                    <dd className="text-slate-800 dark:text-purple-100 text-right">
                      {effectiveFocusSkill}
                    </dd>
                    {savedVoiceProfile && (
                      <>
                        <dt className="text-slate-500 dark:text-purple-200/70">Character Voice</dt>
                        <dd className="text-slate-800 dark:text-purple-100 text-right">
                          {savedVoiceProfile.name} ({savedVoiceProfile.accent === 'en-GB' ? 'UK' : 'US'})
                        </dd>
                      </>
                    )}
                    {recognizedStudent && recognizedStudent.preferences.dueVocabCount > 0 && (
                      <>
                        <dt className="text-slate-500 dark:text-purple-200/70">Vocab Due</dt>
                        <dd className="text-slate-800 dark:text-purple-100 text-right">
                          {recognizedStudent.preferences.dueVocabCount} words
                        </dd>
                      </>
                    )}
                  </dl>

                  {recognizedStudent && recognizedStudent.preferences.preferredTopics.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-200 dark:border-purple-500/20">
                      <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-purple-200/70 mb-1">
                        Stored Practice Topics
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-purple-100 leading-snug">
                        {recognizedStudent.preferences.preferredTopics.join(' · ')}
                      </p>
                    </div>
                  )}

                  {savedCharacter && (
                    <div className="pt-2 border-t border-slate-200 dark:border-purple-500/20 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIdentityPanelOpen(false);
                          stopSpeaking();
                          setStudioOpen(true);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#DB2777] text-white hover:bg-[#BE185D] cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>Edit Character</span>
                      </button>
                      <button
                        type="button"
                        onClick={speakCharacterGreeting}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-pink-300 dark:border-pink-500/40 bg-pink-50 dark:bg-[#1E142B] text-[#BE185D] dark:text-pink-200 hover:bg-pink-100 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Speak</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute room audio' : 'Mute room audio'}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#1E192E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                {isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
                )}
                <span className="hidden md:inline">{isMuted ? 'Muted' : 'Sound'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = accent === 'en-US' ? 'en-GB' : 'en-US';
                  setAccent(next);
                  saveVirtualRoomPreferences(effectiveUid, { accent: next });
                }}
                aria-label="Toggle pronunciation accent"
                className="px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#1E192E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                {accent === 'en-US' ? 'US' : 'UK'}
              </button>

              <button
                type="button"
                onClick={() => setLampOn((prev) => !prev)}
                aria-pressed={lampOn}
                aria-label={lampOn ? 'Turn off lab lamp' : 'Turn on lab lamp'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border shadow-sm cursor-pointer whitespace-nowrap ${
                  lampOn
                    ? 'border-pink-300 dark:border-pink-500/50 bg-pink-50 dark:bg-[#231530] text-[#BE185D] dark:text-pink-300'
                    : 'border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-slate-700 dark:text-purple-100'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Lamp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMood = roomMood === 'lab' ? 'daylight' : 'lab';
                  setRoomMood(nextMood);
                  saveVirtualRoomPreferences(effectiveUid, { roomMood: nextMood });
                }}
                aria-label={
                  roomMood === 'lab'
                    ? 'Switch to daylight lab lighting'
                    : 'Switch to Hot Pink AI Lab lighting'
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#1E192E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                {roomMood === 'lab' ? (
                  <Sun className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {roomMood === 'lab' ? 'Daylight' : 'AI Lab'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    await getAudioEngine().unlockSynchronously();
                    setIsMuted(false);
                    setSelectedObjectId(null);
                    void runIntroSequence(false);
                  })();
                }}
                aria-label="Replay Fluentraverse cinematic intro"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-pink-300/70 dark:border-pink-500/40 bg-white/95 dark:bg-[#1B1429]/95 text-[#BE185D] dark:text-pink-200 hover:bg-pink-50 dark:hover:bg-[#271B3D] shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Replay Intro</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedObjectId(null);
                  applyCameraPreset('overview');
                }}
                aria-label="Reset room camera"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#1E192E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Reset</span>
              </button>

              <button
                type="button"
                onClick={() => setControlsGuideOpen(true)}
                aria-label="Open keyboard and touch controls guide"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg border border-pink-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 text-[#DB2777] dark:text-pink-300 hover:bg-pink-50 dark:hover:bg-[#1E192E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Controls</span>
              </button>

              <div className="flex items-center rounded-lg border border-slate-200 dark:border-purple-500/30 bg-white/95 dark:bg-[#120F1D]/95 p-0.5">
                {(['low', 'balanced', 'high'] as const).map((q) => {
                  const active = graphicsQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGraphicsQuality(q)}
                      className={`px-2 py-1.5 text-[10px] font-semibold uppercase rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#DB2777] text-white'
                          : 'text-slate-600 dark:text-purple-200 hover:bg-slate-100 dark:hover:bg-[#1F1930]'
                      }`}
                    >
                      {q[0].toUpperCase()}
                    </button>
                  );
                })}
              </div>

              {savedCharacter && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setStudioOpen(true);
                  }}
                  aria-label="Edit Fluentraverse character"
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[34px] text-xs font-semibold rounded-lg bg-gradient-to-r from-[#DB2777] to-[#9333EA] hover:from-[#BE185D] hover:to-[#7E22CE] text-white shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Edit Character</span>
                </button>
              )}
            </div>
          </div>

          {/* Selected Object Study Card */}
          {activeObjectSpec && activeLesson && (
            <div className="pointer-events-none absolute left-3 right-3 sm:right-auto bottom-20 z-20 sm:w-[348px]">
              <div className="pointer-events-auto bg-white/95 dark:bg-[#120F1D]/95 border border-pink-200 dark:border-pink-500/30 rounded-xl p-3.5 sm:p-4 shadow-md space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#DB2777] dark:text-pink-400 truncate">
                      {activeObjectSpec.title}
                    </p>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                        {activeLesson.word}
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-purple-200/75">
                        {activeLesson.phonetic} · {activeLesson.partOfSpeech}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedObjectId(null)}
                    aria-label="Close object study card"
                    className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-purple-200/70 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1E192E] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-700 dark:text-purple-100/90 leading-relaxed">
                  {activeLesson.definition}
                </p>

                <p className="text-xs italic text-slate-600 dark:text-purple-200/80 bg-slate-50 dark:bg-[#1B162A] border border-slate-200 dark:border-purple-500/25 rounded-lg px-2.5 py-2 leading-relaxed">
                  “{activeLesson.example}”
                </p>

                {speechError && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    {speechError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {speechStatus === 'playing' ? (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-purple-500/35 bg-slate-100 dark:bg-[#1E192E] text-slate-900 dark:text-white cursor-pointer whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 shrink-0" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        speakLessonEntry(activeLesson.word, activeLesson.example)
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg border border-pink-200 dark:border-pink-500/35 bg-pink-50/70 dark:bg-[#1E192E] text-slate-800 dark:text-pink-100 hover:bg-pink-100/70 dark:hover:bg-[#2A213F] cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
                      <span>Pronounce</span>
                    </button>
                  )}

                  {selectedObjectId === 'door' && (
                    <button
                      type="button"
                      onClick={toggleDoor}
                      aria-pressed={doorOpen}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg border border-purple-300 dark:border-purple-500/40 bg-purple-50/80 dark:bg-[#1E192E] text-purple-900 dark:text-purple-100 hover:bg-purple-100/80 dark:hover:bg-[#2A213F] cursor-pointer whitespace-nowrap"
                    >
                      {doorOpen ? (
                        <DoorClosed className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
                      ) : (
                        <DoorOpen className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
                      )}
                      <span>{doorOpen ? 'Close Door' : 'Open Door'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenTab(activeObjectSpec.relatedTab)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg bg-[#DB2777] text-white hover:bg-[#BE185D] cursor-pointer whitespace-nowrap"
                  >
                    <span className="truncate">{activeObjectSpec.relatedTabLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Unified Bottom Camera Dock */}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex justify-center">
            <div className="pointer-events-auto max-w-full bg-white/95 dark:bg-[#120F1D]/95 border border-pink-200 dark:border-purple-500/30 rounded-xl p-1.5 shadow-md flex items-center gap-1">
              {!dockCollapsed && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {CAMERA_PRESETS.map((preset) => {
                    const isSelected = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          applyCameraPreset(preset.id);
                          if (preset.id !== 'overview') {
                            setSelectedObjectId(preset.id as RoomObjectId);
                          }
                        }}
                        className={`px-3 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#DB2777] text-white'
                            : 'text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#1E192E]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setDockCollapsed((prev) => !prev)}
                aria-label={
                  dockCollapsed ? 'Expand camera views' : 'Collapse camera views'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-lg text-slate-600 dark:text-purple-200 hover:bg-slate-100 dark:hover:bg-[#1E192E] whitespace-nowrap cursor-pointer shrink-0"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Views</span>
                  </>
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
          {/* Mobile Virtual Controls Overlay (Joystick + Action Buttons) */}
          <div className="pointer-events-none absolute inset-x-3 bottom-16 z-20 flex items-end justify-between sm:hidden">
            {/* Left Virtual D-Pad */}
            <div className="pointer-events-auto grid grid-cols-3 gap-1 bg-[#120F1D]/90 p-1.5 rounded-2xl border border-purple-500/30">
              <div />
              <button
                type="button"
                onTouchStart={() => setMobileMoving((prev) => ({ ...prev, forward: true }))}
                onTouchEnd={() => setMobileMoving((prev) => ({ ...prev, forward: false }))}
                onMouseDown={() => setMobileMoving((prev) => ({ ...prev, forward: true }))}
                onMouseUp={() => setMobileMoving((prev) => ({ ...prev, forward: false }))}
                className="w-10 h-10 rounded-xl bg-purple-900/60 text-white flex items-center justify-center font-bold active:bg-pink-600"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                onTouchStart={() => setMobileMoving((prev) => ({ ...prev, left: true }))}
                onTouchEnd={() => setMobileMoving((prev) => ({ ...prev, left: false }))}
                onMouseDown={() => setMobileMoving((prev) => ({ ...prev, left: true }))}
                onMouseUp={() => setMobileMoving((prev) => ({ ...prev, left: false }))}
                className="w-10 h-10 rounded-xl bg-purple-900/60 text-white flex items-center justify-center font-bold active:bg-pink-600"
              >
                ◀
              </button>
              <div className="w-10 h-10 flex items-center justify-center text-[10px] text-purple-300">
                MOVE
              </div>
              <button
                type="button"
                onTouchStart={() => setMobileMoving((prev) => ({ ...prev, right: true }))}
                onTouchEnd={() => setMobileMoving((prev) => ({ ...prev, right: false }))}
                onMouseDown={() => setMobileMoving((prev) => ({ ...prev, right: true }))}
                onMouseUp={() => setMobileMoving((prev) => ({ ...prev, right: false }))}
                className="w-10 h-10 rounded-xl bg-purple-900/60 text-white flex items-center justify-center font-bold active:bg-pink-600"
              >
                ▶
              </button>
              <div />
              <button
                type="button"
                onTouchStart={() => setMobileMoving((prev) => ({ ...prev, backward: true }))}
                onTouchEnd={() => setMobileMoving((prev) => ({ ...prev, backward: false }))}
                onMouseDown={() => setMobileMoving((prev) => ({ ...prev, backward: true }))}
                onMouseUp={() => setMobileMoving((prev) => ({ ...prev, backward: false }))}
                className="w-10 h-10 rounded-xl bg-purple-900/60 text-white flex items-center justify-center font-bold active:bg-pink-600"
              >
                ▼
              </button>
              <div />
            </div>

            {/* Right Action Buttons */}
            <div className="pointer-events-auto flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMobileRunning((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  mobileRunning
                    ? 'bg-[#DB2777] border-pink-300 text-white'
                    : 'bg-[#120F1D]/90 border-purple-500/30 text-purple-200'
                }`}
              >
                {mobileRunning ? 'RUN: ON' : 'RUN: OFF'}
              </button>
              {selectedObjectId && (
                <button
                  type="button"
                  onClick={() => handleSelectRoomObject(selectedObjectId)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DB2777] to-[#9333EA] text-white text-xs font-semibold shadow-lg cursor-pointer"
                >
                  Interact [E]
                </button>
              )}
            </div>
          </div>

          {/* Controls Guide Modal */}
          {controlsGuideOpen && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
              <div className="max-w-md w-full rounded-2xl border border-pink-400/40 bg-[#120F1D] p-6 shadow-2xl space-y-4 text-white">
                <div className="flex items-center justify-between border-b border-purple-500/30 pb-3">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5 text-pink-400" />
                    <h2 className="text-base font-semibold">Fluentraverse Controls Guide</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setControlsGuideOpen(false)}
                    className="p-1 rounded-lg text-purple-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs text-purple-200 leading-relaxed">
                  <div className="grid grid-cols-2 gap-2 bg-[#191428] p-3 rounded-xl border border-purple-500/20">
                    <div>
                      <strong className="text-white">W / A / S / D</strong> or <strong className="text-white">Arrows</strong>
                    </div>
                    <div className="text-right text-pink-300">Move / Navigate</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-[#191428] p-3 rounded-xl border border-purple-500/20">
                    <div><strong className="text-white">Mouse Drag</strong></div>
                    <div className="text-right text-pink-300">Rotate Camera 360°</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-[#191428] p-3 rounded-xl border border-purple-500/20">
                    <div><strong className="text-white">Shift</strong></div>
                    <div className="text-right text-pink-300">Run / Fast Move</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-[#191428] p-3 rounded-xl border border-purple-500/20">
                    <div><strong className="text-white">E</strong></div>
                    <div className="text-right text-pink-300">Interact with Station</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-[#191428] p-3 rounded-xl border border-purple-500/20">
                    <div><strong className="text-white">ESC</strong></div>
                    <div className="text-right text-pink-300">Close Panels</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setControlsGuideOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          )}

          {/* Centralized Character Creation Entry Button (When character is not yet created) */}
          {!savedCharacter && !characterLoading && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4">
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setStudioOpen(true);
                }}
                className="pointer-events-auto group relative inline-flex items-center justify-center gap-3 w-full max-w-xs sm:w-auto sm:max-w-none px-7 sm:px-9 py-4 min-h-[52px] rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#9333EA] to-[#DB2777] text-white text-sm sm:text-base font-semibold tracking-wide border border-pink-200/45 shadow-[0_14px_38px_-6px_rgba(219,39,119,0.55)] transition-all duration-300 ease-out motion-safe:hover:-translate-y-0.5 hover:border-pink-200/80 hover:shadow-[0_18px_44px_-6px_rgba(236,72,153,0.70)] active:translate-y-0 cursor-pointer touch-manipulation"
              >
                <span>Create Your Fluentraverse</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 transition-transform duration-300 motion-safe:group-hover:translate-x-1" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

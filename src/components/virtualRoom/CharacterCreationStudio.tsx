import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Check,
  Glasses,
  Loader2,
  Mic,
  RotateCcw,
  Save,
  Scissors,
  Shirt,
  Shuffle,
  Smile,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import {
  AccentCode,
  CefrLevel,
  CharacterGender,
  CharacterVoiceProfileId,
  FluentraverseCharacterConfig,
  UserProfile,
} from '../../types';
import {
  BAG_OPTIONS,
  BOTTOM_STYLES,
  CHARACTER_VOICE_PROFILES,
  computeCharacterCreationProgress,
  createDefaultCharacterConfig,
  createRandomizedCharacterConfig,
  EAR_SHAPES,
  EYE_COLORS,
  EYE_SHAPES,
  EYEBROW_STYLES,
  FACE_SHAPES,
  FACIAL_DETAILS,
  FACIAL_HAIR_OPTIONS,
  GARMENT_COLORS,
  getVoiceProfileById,
  GLASSES_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  HAT_OPTIONS,
  JEWELRY_OPTIONS,
  LIP_SHAPES,
  LIP_TINTS,
  NOSE_SHAPES,
  SHOE_STYLES,
  SKIN_TONES,
  TOP_STYLES,
  WATCH_OPTIONS,
} from './characterData';
import {
  buildFluentraverseCharacter,
  BuiltFluentraverseCharacter,
} from './characterSceneBuilder';
import { CharacterVoicePlayer } from './characterVoice';

type StudioTabId = 'face' | 'hair' | 'clothing' | 'accessories' | 'voice';
type AnglePresetId = 'full' | 'face' | 'outfit' | 'shoes' | 'back';

interface CharacterCreationStudioProps {
  student: UserProfile;
  initialConfig: FluentraverseCharacterConfig | null;
  defaultAccent: AccentCode;
  cefrLevel: CefrLevel;
  onSaveCharacter: (config: FluentraverseCharacterConfig) => Promise<void>;
  onBack: () => void;
}

const ANGLE_PRESETS: Array<{
  id: AnglePresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}> = [
  { id: 'full', label: 'Full Body', position: [0.32, 1.16, 2.55], target: [0, 0.9, 0] },
  { id: 'face', label: 'Face & Hair', position: [0.16, 1.62, 0.92], target: [0, 1.54, 0.02] },
  { id: 'outfit', label: 'Outfit', position: [0.38, 1.15, 1.55], target: [0, 1.02, 0] },
  { id: 'shoes', label: 'Footwear', position: [0.42, 0.34, 1.12], target: [0, 0.22, 0.04] },
  { id: 'back', label: 'Back View', position: [-0.24, 1.2, -2.35], target: [0, 0.95, 0] },
];

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render Driver/i.test(name)) {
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

export const CharacterCreationStudio: React.FC<CharacterCreationStudioProps> = ({
  student,
  initialConfig,
  defaultAccent,
  cefrLevel,
  onSaveCharacter,
  onBack,
}) => {
  const baselineConfig = useMemo(
    () => initialConfig || createDefaultCharacterConfig('male', defaultAccent),
    [defaultAccent, initialConfig]
  );

  const [config, setConfig] = useState<FluentraverseCharacterConfig>(baselineConfig);
  const [activeTab, setActiveTab] = useState<StudioTabId>('face');
  const [visitedTabs, setVisitedTabs] = useState<Set<StudioTabId>>(() => new Set(['face']));
  const [activeAngle, setActiveAngle] = useState<AnglePresetId>('full');

  const [hairLengthFilter, setHairLengthFilter] = useState<'All' | 'Short' | 'Medium' | 'Long'>('All');
  const [topCategoryFilter, setTopCategoryFilter] = useState<string>('All');
  const [bottomCategoryFilter, setBottomCategoryFilter] = useState<string>('All');
  const [voiceAccentFilter, setVoiceAccentFilter] = useState<'All' | AccentCode>('All');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [previewingVoiceId, setPreviewingVoiceId] = useState<CharacterVoiceProfileId | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const characterHolderRef = useRef<THREE.Group | null>(null);
  const activeBuiltCharRef = useRef<BuiltFluentraverseCharacter | null>(null);
  const isInitialMountRef = useRef(true);
  const maxAnisotropyRef = useRef(4);
  const controlsRef = useRef<OrbitControls | null>(null);
  const desiredCamPosRef = useRef(new THREE.Vector3(...ANGLE_PRESETS[0].position));
  const desiredTargetRef = useRef(new THREE.Vector3(...ANGLE_PRESETS[0].target));
  const camAnimatingRef = useRef(false);
  const voicePlayerRef = useRef<CharacterVoicePlayer | null>(null);

  const progress = useMemo(
    () => computeCharacterCreationProgress(visitedTabs, config),
    [config, visitedTabs]
  );

  const selectedVoice = useMemo(
    () => getVoiceProfileById(config.voiceProfileId),
    [config.voiceProfileId]
  );

  const updateConfig = useCallback(
    <K extends keyof FluentraverseCharacterConfig>(
      key: K,
      value: FluentraverseCharacterConfig[K]
    ) => {
      setSaveMessage(null);
      setSaveError(null);
      setConfig((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleSelectGender = useCallback(
    (nextGender: CharacterGender) => {
      setSaveMessage(null);
      setSaveError(null);
      setConfig((prev) => {
        if (prev.gender === nextGender) return prev;
        const currentVoice = getVoiceProfileById(prev.voiceProfileId);
        let nextVoiceId = prev.voiceProfileId;
        if (currentVoice.gender !== nextGender) {
          const matched = CHARACTER_VOICE_PROFILES.find(
            (v) => v.gender === nextGender && v.accent === currentVoice.accent
          );
          if (matched) nextVoiceId = matched.id;
        }
        return {
          ...prev,
          gender: nextGender,
          facialHair: nextGender === 'female' ? 'none' : prev.facialHair,
          hairStyle:
            nextGender === 'female' && prev.hairStyle === 'high_fade'
              ? 'long_wavy'
              : nextGender === 'male' && prev.hairStyle === 'long_wavy'
                ? 'high_fade'
                : prev.hairStyle,
          voiceProfileId: nextVoiceId,
        };
      });
    },
    []
  );

  const switchTab = useCallback((tab: StudioTabId) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
    if (tab === 'face' || tab === 'hair') {
      const facePreset = ANGLE_PRESETS.find((p) => p.id === 'face')!;
      desiredCamPosRef.current.set(...facePreset.position);
      desiredTargetRef.current.set(...facePreset.target);
      camAnimatingRef.current = true;
      setActiveAngle('face');
    } else if (tab === 'clothing') {
      const fullPreset = ANGLE_PRESETS.find((p) => p.id === 'full')!;
      desiredCamPosRef.current.set(...fullPreset.position);
      desiredTargetRef.current.set(...fullPreset.target);
      camAnimatingRef.current = true;
      setActiveAngle('full');
    }
  }, []);

  const applyAngle = useCallback((presetId: AnglePresetId) => {
    const preset = ANGLE_PRESETS.find((p) => p.id === presetId) || ANGLE_PRESETS[0];
    desiredCamPosRef.current.set(...preset.position);
    desiredTargetRef.current.set(...preset.target);
    camAnimatingRef.current = true;
    setActiveAngle(preset.id);
  }, []);

  // Initialize CharacterVoicePlayer
  useEffect(() => {
    const player = new CharacterVoicePlayer({
      onStatusChange: (status) => {
        setVoiceStatus(status);
        if (status === 'idle') {
          setPreviewingVoiceId(null);
        }
      },
      onError: (msg) => setVoiceError(msg),
    });
    voicePlayerRef.current = player;
    return () => {
      player.destroy();
      voicePlayerRef.current = null;
    };
  }, []);

  const handlePreviewVoice = useCallback(
    (profileId: CharacterVoiceProfileId) => {
      const player = voicePlayerRef.current;
      if (!player) return;
      if (previewingVoiceId === profileId && voiceStatus !== 'idle') {
        player.stop();
        setPreviewingVoiceId(null);
        return;
      }
      const profile = getVoiceProfileById(profileId);
      setPreviewingVoiceId(profileId);
      setVoiceError(null);
      void player.speakWithProfile(profile.sampleLine, profile, cefrLevel);
    },
    [cefrLevel, previewingVoiceId, voiceStatus]
  );

  const handleRandomize = useCallback(() => {
    setSaveMessage(null);
    setSaveError(null);
    setConfig((prev) => createRandomizedCharacterConfig(prev.gender));
  }, []);

  const handleReset = useCallback(() => {
    setSaveMessage(null);
    setSaveError(null);
    setConfig(createDefaultCharacterConfig(config.gender, defaultAccent));
  }, [config.gender, defaultAccent]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      await onSaveCharacter(config);
      setSaveMessage('Character saved to your Fluentra account.');
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not save character. Please check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  }, [config, onSaveCharacter]);

  // Mount Three.js 3D Preview Stage
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('3D character preview could not initialize WebGL on this device.');
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0b16);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRt = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRt.texture;
    scene.environmentIntensity = 0.72;
    envScene.dispose();

    maxAnisotropyRef.current = isSoftwareGl
      ? 1
      : renderer.capabilities.getMaxAnisotropy();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 25);
    camera.position.set(...ANGLE_PRESETS[0].position);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.target.set(...ANGLE_PRESETS[0].target);
    controls.minDistance = 0.75;
    controls.maxDistance = 3.8;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      camAnimatingRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Studio Lighting (Warm key + soft lilac fill + Hot Pink rim)
    const hemi = new THREE.HemisphereLight(0xf3e8ff, 0x1e162e, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5fb, 1.55);
    keyLight.position.set(2.4, 3.8, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0004;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc4b5fd, 0.65);
    fillLight.position.set(-2.5, 2.2, 1.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xec4899, 0.95);
    rimLight.position.set(-1.6, 2.5, -2.6);
    scene.add(rimLight);

    // Turntable Pedestal
    const pedGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.07, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x181326,
      roughness: 0.35,
      metalness: 0.65,
    });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.set(0, -0.035, 0);
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.TorusGeometry(0.61, 0.011, 10, 52);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.9,
    });
    const pedRing = new THREE.Mesh(ringGeo, ringMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.set(0, 0.002, 0);
    scene.add(pedRing);

    const holder = new THREE.Group();
    scene.add(holder);
    characterHolderRef.current = holder;
    isInitialMountRef.current = true;

    const initialChar = buildFluentraverseCharacter(config, maxAnisotropyRef.current);
    holder.add(initialChar.root);
    activeBuiltCharRef.current = initialChar;

    const handleResize = () => {
      const nw = Math.max(1, mount.clientWidth);
      const nh = Math.max(1, mount.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(nw, nh, false);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mount);

    let disposed = false;
    let rafId: number | null = null;
    let swTimer: number | null = null;
    let prevTime = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const sec = now * 0.001;

      const built = activeBuiltCharRef.current;
      if (built) {
        if (built.update) {
          built.update(dt);
        } else {
          built.root.position.y = Math.sin(sec * 1.9) * 0.006;
          built.headGroup.rotation.y = Math.sin(sec * 0.75) * 0.05;
          built.leftArmPivot.rotation.x = Math.sin(sec * 1.6) * 0.025;
          built.rightArmPivot.rotation.x = -Math.sin(sec * 1.6) * 0.025;
        }
      }

      if (camAnimatingRef.current) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamPosRef.current.x,
          7,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamPosRef.current.y,
          7,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamPosRef.current.z,
          7,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          desiredTargetRef.current.x,
          7,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          desiredTargetRef.current.y,
          7,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          desiredTargetRef.current.z,
          7,
          dt
        );

        if (
          camera.position.distanceTo(desiredCamPosRef.current) < 0.01 &&
          controls.target.distanceTo(desiredTargetRef.current) < 0.01
        ) {
          camera.position.copy(desiredCamPosRef.current);
          controls.target.copy(desiredTargetRef.current);
          camAnimatingRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        swTimer = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(animate);
        }, 16);
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (swTimer !== null) window.clearTimeout(swTimer);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      controlsRef.current = null;

      if (activeBuiltCharRef.current) {
        activeBuiltCharRef.current.dispose();
        activeBuiltCharRef.current = null;
      }
      characterHolderRef.current = null;

      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envRt.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) {
        mount.removeChild(canvas);
      }
    };
    // Mount WebGL character stage once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Immediately rebuild 3D character whenever config changes (skip initial mount already built above)
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    const holder = characterHolderRef.current;
    if (!holder) return;
    const prev = activeBuiltCharRef.current;
    const next = buildFluentraverseCharacter(config, maxAnisotropyRef.current);
    holder.add(next.root);
    activeBuiltCharRef.current = next;
    if (prev) {
      holder.remove(prev.root);
      prev.dispose();
    }
  }, [config]);

  const filteredHairStyles = useMemo(
    () =>
      HAIR_STYLES.filter(
        (h) => hairLengthFilter === 'All' || h.length === hairLengthFilter
      ),
    [hairLengthFilter]
  );

  const filteredTopStyles = useMemo(
    () =>
      TOP_STYLES.filter(
        (t) => topCategoryFilter === 'All' || t.category === topCategoryFilter
      ),
    [topCategoryFilter]
  );

  const filteredBottomStyles = useMemo(
    () =>
      BOTTOM_STYLES.filter(
        (b) => bottomCategoryFilter === 'All' || b.category === bottomCategoryFilter
      ),
    [bottomCategoryFilter]
  );

  const filteredVoices = useMemo(
    () =>
      CHARACTER_VOICE_PROFILES.filter(
        (v) => voiceAccentFilter === 'All' || v.accent === voiceAccentFilter
      ),
    [voiceAccentFilter]
  );

  const tabs: Array<{ id: StudioTabId; label: string; icon: React.ReactNode }> = [
    { id: 'face', label: 'Body & Face', icon: <Smile className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'hair', label: 'Hair', icon: <Scissors className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'clothing', label: 'Clothing', icon: <Shirt className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'accessories', label: 'Accessories', icon: <Glasses className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'voice', label: 'Voice', icon: <Mic className="w-3.5 h-3.5 shrink-0" /> },
  ];

  return (
    <section
      aria-label="Fluentraverse Character Creation Studio"
      className="flex flex-col w-full min-h-[600px] lg:h-[calc(100dvh-7.5rem)] rounded-xl overflow-hidden border border-pink-200/80 dark:border-purple-500/35 bg-white dark:bg-[#0D0B16] shadow-sm"
    >
      {/* Top Studio Header + Actions + Progress */}
      <header className="shrink-0 border-b border-slate-200 dark:border-purple-500/25 bg-slate-50/90 dark:bg-[#131020] px-3 sm:px-5 py-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                voicePlayerRef.current?.stop();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-purple-500/35 bg-white dark:bg-[#1B162B] text-slate-800 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#251E3B] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#DB2777] dark:text-pink-400">
                Character Creation Studio
              </p>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                {student.displayName} · Fluentraverse Identity
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border border-slate-300 dark:border-purple-500/35 bg-white dark:bg-[#1B162B] text-slate-700 dark:text-purple-100 hover:bg-slate-100 dark:hover:bg-[#251E3B] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border border-purple-300 dark:border-purple-500/40 bg-purple-50 dark:bg-[#1E1630] text-purple-900 dark:text-purple-100 hover:bg-purple-100 dark:hover:bg-[#291E42] cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#DB2777] dark:text-pink-400 shrink-0" />
              <span>Randomize</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[38px] text-xs font-semibold rounded-lg bg-gradient-to-r from-[#DB2777] to-[#9333EA] hover:from-[#BE185D] hover:to-[#7E22CE] text-white shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{saving ? 'Saving...' : 'Save Character'}</span>
            </button>
          </div>
        </div>

        {/* Progress Indicator + Status Messages */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-[#221C35] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#9333EA] to-[#DB2777] transition-all duration-300"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <span className="text-[11px] font-medium text-slate-600 dark:text-purple-200/85 whitespace-nowrap">
              {progress.percent}% · {progress.summaryLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-slate-500 dark:text-purple-200/75">
              Voice: <strong className="text-slate-900 dark:text-white">{selectedVoice.name}</strong> ({selectedVoice.accentLabel})
            </span>
          </div>
        </div>

        {saveMessage && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Check className="w-3.5 h-3.5 shrink-0" />
              {saveMessage}
            </span>
            <button
              type="button"
              onClick={onBack}
              className="font-semibold underline underline-offset-2 cursor-pointer"
            >
              View in AI Lab
            </button>
          </div>
        )}

        {saveError && (
          <div className="px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs">
            {saveError}
          </div>
        )}
      </header>

      {/* Main Split Studio Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Live 3D Character Viewport */}
        <div className="relative lg:col-span-5 xl:col-span-6 h-[340px] sm:h-[400px] lg:h-auto bg-[#0D0B16] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-purple-500/25 overflow-hidden">
          {webglError ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-purple-200 text-sm">
              {webglError}
            </div>
          ) : (
            <div ref={canvasMountRef} className="w-full h-full touch-none" />
          )}

          {/* Top-left angle hint */}
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg border border-purple-400/30 bg-[#120F1D]/90 text-[11px] text-purple-100">
            Drag to rotate 360° · Scroll to zoom
          </div>

          {/* Gender Quick Switcher on stage top-right */}
          <div className="absolute top-3 right-3 flex items-center rounded-lg border border-purple-400/35 bg-[#120F1D]/92 p-0.5">
            {(['male', 'female'] as CharacterGender[]).map((g) => {
              const active = config.gender === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectGender(g)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DB2777] text-white'
                      : 'text-purple-100 hover:bg-[#1F1A33]'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>{g === 'male' ? 'Male' : 'Female'}</span>
                </button>
              );
            })}
          </div>

          {/* Camera Inspection Presets */}
          <div className="pointer-events-none absolute bottom-3 left-2 right-2 flex justify-center">
            <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full rounded-xl border border-purple-400/30 bg-[#120F1D]/92 p-1">
              {ANGLE_PRESETS.map((preset) => {
                const active = activeAngle === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyAngle(preset.id)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#DB2777] text-white'
                        : 'text-purple-100 hover:bg-[#221C38]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Categorized Customization Controls */}
        <div className="lg:col-span-7 xl:col-span-6 flex flex-col min-h-0 bg-white dark:bg-[#0D0B16]">
          {/* Category Tabs */}
          <nav
            aria-label="Character customization categories"
            className="shrink-0 flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-purple-500/25 px-3 py-2 bg-slate-50/70 dark:bg-[#120F1D]"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#DB2777] text-white shadow-xs'
                      : 'text-slate-700 dark:text-purple-100 hover:bg-slate-200/70 dark:hover:bg-[#1E1930]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Scrollable Tab Controls */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-6">
            {/* ============================================================
                TAB 1: BODY & FACE
               ============================================================ */}
            {activeTab === 'face' && (
              <>
                <div className="space-y-2.5">
                  <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                    Character Base
                  </h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['male', 'female'] as CharacterGender[]).map((g) => {
                      const active = config.gender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => handleSelectGender(g)}
                          className={`px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100 hover:border-pink-300'
                          }`}
                        >
                          <p className="text-xs font-semibold">
                            {g === 'male' ? 'Male Character' : 'Female Character'}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-purple-200/75 mt-0.5">
                            {g === 'male'
                              ? 'Full facial hair & structured frame'
                              : 'Tailored frame & full wardrobe'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Skin Tone */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Skin Tone
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-purple-200/75">
                      {SKIN_TONES.find((s) => s.id === config.skinTone)?.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {SKIN_TONES.map((tone) => {
                      const active = config.skinTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          title={tone.label}
                          aria-label={`Skin tone ${tone.label}`}
                          onClick={() => updateConfig('skinTone', tone.id)}
                          className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                            active
                              ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                              : 'border-slate-300 dark:border-purple-500/40 hover:scale-105'
                          }`}
                          style={{ backgroundColor: tone.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Face Shape */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Face Shape
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {FACE_SHAPES.map((shape) => {
                      const active = config.faceShape === shape.id;
                      return (
                        <button
                          key={shape.id}
                          type="button"
                          onClick={() => updateConfig('faceShape', shape.id)}
                          className={`px-3 py-2 rounded-lg border text-left cursor-pointer ${
                            active
                              ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          <p className="text-xs font-medium">{shape.label}</p>
                          {shape.subtitle && (
                            <p className="text-[10px] text-slate-500 dark:text-purple-200/70">
                              {shape.subtitle}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Eye Shape & Color */}
                <div className="space-y-3">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Eye Shape
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {EYE_SHAPES.map((eye) => {
                        const active = config.eyeShape === eye.id;
                        return (
                          <button
                            key={eye.id}
                            type="button"
                            onClick={() => updateConfig('eyeShape', eye.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                              active
                                ? 'border-[#DB2777] bg-[#DB2777] text-white'
                                : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                            }`}
                          >
                            {eye.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                        Eye Color
                      </h3>
                      <span className="text-[11px] text-slate-500 dark:text-purple-200/75">
                        {EYE_COLORS.find((e) => e.id === config.eyeColor)?.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {EYE_COLORS.map((ec) => {
                        const active = config.eyeColor === ec.id;
                        return (
                          <button
                            key={ec.id}
                            type="button"
                            title={ec.label}
                            aria-label={`Eye color ${ec.label}`}
                            onClick={() => updateConfig('eyeColor', ec.id)}
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                              active
                                ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                                : 'border-slate-300 dark:border-purple-500/40'
                            }`}
                            style={{ backgroundColor: ec.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Eyebrows & Nose */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Eyebrows
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {EYEBROW_STYLES.map((eb) => (
                        <button
                          key={eb.id}
                          type="button"
                          onClick={() => updateConfig('eyebrowStyle', eb.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            config.eyebrowStyle === eb.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {eb.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Nose Shape
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {NOSE_SHAPES.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => updateConfig('noseShape', n.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            config.noseShape === n.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {n.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Lips & Lip Tint */}
                <div className="space-y-3">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Lip Shape
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {LIP_SHAPES.map((lip) => (
                        <button
                          key={lip.id}
                          type="button"
                          onClick={() => updateConfig('lipShape', lip.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            config.lipShape === lip.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {lip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Lip Tone
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {LIP_TINTS.map((lt) => (
                        <button
                          key={lt.id}
                          type="button"
                          title={lt.label}
                          aria-label={`Lip tone ${lt.label}`}
                          onClick={() => updateConfig('lipTint', lt.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                            config.lipTint === lt.id
                              ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white font-semibold'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: lt.hex }}
                          />
                          <span>{lt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Ears & Facial Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Ears
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {EAR_SHAPES.map((ear) => (
                        <button
                          key={ear.id}
                          type="button"
                          onClick={() => updateConfig('earShape', ear.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            config.earShape === ear.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {ear.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Freckles &amp; Facial Details
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {FACIAL_DETAILS.map((fd) => (
                        <button
                          key={fd.id}
                          type="button"
                          onClick={() => updateConfig('facialDetail', fd.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            config.facialDetail === fd.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {fd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ============================================================
                TAB 2: HAIRSTYLES & FACIAL HAIR
               ============================================================ */}
            {activeTab === 'hair' && (
              <>
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                      Hairstyle ({HAIR_STYLES.length} Styles)
                    </h2>
                    <div className="flex items-center gap-1">
                      {(['All', 'Short', 'Medium', 'Long'] as const).map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => setHairLengthFilter(len)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                            hairLengthFilter === len
                              ? 'bg-[#DB2777] text-white'
                              : 'bg-slate-100 dark:bg-[#181428] text-slate-600 dark:text-purple-200'
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {filteredHairStyles.map((hs) => {
                      const active = config.hairStyle === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          onClick={() => updateConfig('hairStyle', hs.id)}
                          className={`px-3 py-2 rounded-lg border text-left cursor-pointer ${
                            active
                              ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100 hover:border-pink-300'
                          }`}
                        >
                          <p className="text-xs font-medium truncate">{hs.label}</p>
                          <p className="text-[10px] text-slate-500 dark:text-purple-200/70">
                            {hs.length} · {hs.texture}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hair Color */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Hair Color
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-purple-200/75">
                      {HAIR_COLORS.find((c) => c.id === config.hairColor)?.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {HAIR_COLORS.map((hc) => {
                      const active = config.hairColor === hc.id;
                      return (
                        <button
                          key={hc.id}
                          type="button"
                          title={hc.label}
                          aria-label={`Hair color ${hc.label}`}
                          onClick={() => updateConfig('hairColor', hc.id)}
                          className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                            active
                              ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                              : 'border-slate-300 dark:border-purple-500/40 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hc.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Facial Hair (Male) */}
                {config.gender === 'male' ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Facial Hair
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {FACIAL_HAIR_OPTIONS.map((fh) => (
                        <button
                          key={fh.id}
                          type="button"
                          onClick={() => updateConfig('facialHair', fh.id)}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border text-left cursor-pointer ${
                            config.facialHair === fh.id
                              ? 'border-[#DB2777] bg-[#DB2777] text-white'
                              : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                          }`}
                        >
                          {fh.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-purple-200/75">
                    Facial hair options are enabled when Male Character base is selected.
                  </p>
                )}
              </>
            )}

            {/* ============================================================
                TAB 3: COMBINABLE CLOTHING STUDIO
               ============================================================ */}
            {activeTab === 'clothing' && (
              <>
                {/* TOPS */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                      Tops (Mix &amp; Match)
                    </h2>
                    <div className="flex flex-wrap items-center gap-1">
                      {['All', 'T-Shirts', 'Hoodies', 'Shirts', 'Jackets'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setTopCategoryFilter(cat)}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                            topCategoryFilter === cat
                              ? 'bg-[#DB2777] text-white'
                              : 'bg-slate-100 dark:bg-[#181428] text-slate-600 dark:text-purple-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {filteredTopStyles.map((top) => (
                      <button
                        key={top.id}
                        type="button"
                        onClick={() => updateConfig('topStyle', top.id)}
                        className={`px-3 py-2 rounded-lg border text-left cursor-pointer ${
                          config.topStyle === top.id
                            ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                        }`}
                      >
                        <p className="text-xs font-medium truncate">{top.label}</p>
                        <p className="text-[10px] text-slate-500 dark:text-purple-200/70">
                          {top.category}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-purple-200 mr-1">
                      Top Color:
                    </span>
                    {GARMENT_COLORS.map((gc) => (
                      <button
                        key={gc.id}
                        type="button"
                        title={gc.label}
                        aria-label={`Top color ${gc.label}`}
                        onClick={() => updateConfig('topColor', gc.id)}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          config.topColor === gc.id
                            ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                            : 'border-slate-300 dark:border-purple-500/40'
                        }`}
                        style={{ backgroundColor: gc.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* BOTTOMS */}
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-purple-500/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                      Bottoms
                    </h2>
                    <div className="flex flex-wrap items-center gap-1">
                      {['All', 'Jeans', 'Trousers', 'Shorts', 'Skirts'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setBottomCategoryFilter(cat)}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                            bottomCategoryFilter === cat
                              ? 'bg-[#DB2777] text-white'
                              : 'bg-slate-100 dark:bg-[#181428] text-slate-600 dark:text-purple-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {filteredBottomStyles.map((bot) => (
                      <button
                        key={bot.id}
                        type="button"
                        onClick={() => updateConfig('bottomStyle', bot.id)}
                        className={`px-3 py-2 rounded-lg border text-left cursor-pointer ${
                          config.bottomStyle === bot.id
                            ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                        }`}
                      >
                        <p className="text-xs font-medium truncate">{bot.label}</p>
                        <p className="text-[10px] text-slate-500 dark:text-purple-200/70">
                          {bot.category}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-purple-200 mr-1">
                      Bottom Color:
                    </span>
                    {GARMENT_COLORS.map((gc) => (
                      <button
                        key={gc.id}
                        type="button"
                        title={gc.label}
                        aria-label={`Bottom color ${gc.label}`}
                        onClick={() => updateConfig('bottomColor', gc.id)}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          config.bottomColor === gc.id
                            ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                            : 'border-slate-300 dark:border-purple-500/40'
                        }`}
                        style={{ backgroundColor: gc.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* FOOTWEAR */}
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-purple-500/20">
                  <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                    Footwear
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {SHOE_STYLES.map((shoe) => (
                      <button
                        key={shoe.id}
                        type="button"
                        onClick={() => {
                          updateConfig('shoeStyle', shoe.id);
                          applyAngle('shoes');
                        }}
                        className={`px-3 py-2 rounded-lg border text-left cursor-pointer ${
                          config.shoeStyle === shoe.id
                            ? 'border-[#DB2777] bg-pink-50 dark:bg-[#26142F] text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100'
                        }`}
                      >
                        <p className="text-xs font-medium truncate">{shoe.label}</p>
                        <p className="text-[10px] text-slate-500 dark:text-purple-200/70">
                          {shoe.category}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-purple-200 mr-1">
                      Shoe Color:
                    </span>
                    {GARMENT_COLORS.map((gc) => (
                      <button
                        key={gc.id}
                        type="button"
                        title={gc.label}
                        aria-label={`Shoe color ${gc.label}`}
                        onClick={() => updateConfig('shoeColor', gc.id)}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          config.shoeColor === gc.id
                            ? 'border-[#DB2777] scale-110 ring-2 ring-pink-400/50'
                            : 'border-slate-300 dark:border-purple-500/40'
                        }`}
                        style={{ backgroundColor: gc.hex }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ============================================================
                TAB 4: ACCESSORIES
               ============================================================ */}
            {activeTab === 'accessories' && (
              <div className="space-y-5">
                {[
                  {
                    title: 'Glasses & Eyewear',
                    key: 'glasses' as const,
                    options: GLASSES_OPTIONS,
                    angle: 'face' as AnglePresetId,
                  },
                  {
                    title: 'Hats & Headgear',
                    key: 'hat' as const,
                    options: HAT_OPTIONS,
                    angle: 'face' as AnglePresetId,
                  },
                  {
                    title: 'Watches & Wristwear',
                    key: 'watch' as const,
                    options: WATCH_OPTIONS,
                    angle: 'outfit' as AnglePresetId,
                  },
                  {
                    title: 'Jewelry',
                    key: 'jewelry' as const,
                    options: JEWELRY_OPTIONS,
                    angle: 'face' as AnglePresetId,
                  },
                  {
                    title: 'Bags & Carry',
                    key: 'bag' as const,
                    options: BAG_OPTIONS,
                    angle: 'full' as AnglePresetId,
                  },
                ].map((section) => (
                  <div key={section.key} className="space-y-2">
                    <h3 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                      {section.title}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {section.options.map((opt) => {
                        const active = config[section.key] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateConfig(section.key, opt.id as never);
                              if (section.key === 'bag' && (opt.id === 'backpack' || opt.id === 'tech_sling')) {
                                applyAngle('back');
                              } else {
                                applyAngle(section.angle);
                              }
                            }}
                            className={`px-3 py-2 text-xs font-medium rounded-lg border text-left cursor-pointer ${
                              active
                                ? 'border-[#DB2777] bg-[#DB2777] text-white'
                                : 'border-slate-200 dark:border-purple-500/25 bg-slate-50 dark:bg-[#151223] text-slate-700 dark:text-purple-100 hover:border-pink-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ============================================================
                TAB 5: VOICE SELECTION STUDIO
               ============================================================ */}
            {activeTab === 'voice' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                      Character English Voice
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-purple-200/80 mt-0.5">
                      Used consistently whenever your character speaks inside Fluentraverse.
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    {[
                      { id: 'All' as const, label: 'All Accents' },
                      { id: 'en-US' as const, label: 'US English' },
                      { id: 'en-GB' as const, label: 'UK English' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVoiceAccentFilter(f.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          voiceAccentFilter === f.id
                            ? 'bg-[#DB2777] text-white'
                            : 'bg-slate-100 dark:bg-[#181428] text-slate-600 dark:text-purple-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {voiceError && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 rounded-lg px-3 py-2">
                    {voiceError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredVoices.map((vp) => {
                    const isSelected = config.voiceProfileId === vp.id;
                    const isPlayingThis =
                      previewingVoiceId === vp.id && voiceStatus !== 'idle';
                    return (
                      <div
                        key={vp.id}
                        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                          isSelected
                            ? 'border-[#DB2777] bg-pink-50/70 dark:bg-[#23142E]'
                            : 'border-slate-200 dark:border-purple-500/25 bg-slate-50/70 dark:bg-[#151223]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {vp.name}
                              </h3>
                              <span className="text-[11px] font-medium text-[#DB2777] dark:text-pink-300">
                                {vp.gender === 'male' ? 'Male' : 'Female'} ·{' '}
                                {vp.accent === 'en-GB' ? 'UK' : 'US'}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-purple-700 dark:text-purple-300 mt-0.5">
                              {vp.tone}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handlePreviewVoice(vp.id)}
                            aria-label={
                              isPlayingThis
                                ? `Stop preview for ${vp.name}`
                                : `Preview voice ${vp.name}`
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg border cursor-pointer shrink-0 ${
                              isPlayingThis
                                ? 'border-slate-300 dark:border-purple-400/40 bg-white dark:bg-[#1E1930] text-slate-900 dark:text-white'
                                : 'border-pink-300 dark:border-pink-500/40 bg-white dark:bg-[#1E142B] text-[#BE185D] dark:text-pink-200 hover:bg-pink-50 dark:hover:bg-[#2A1B3D]'
                            }`}
                          >
                            {isPlayingThis && voiceStatus === 'loading' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            ) : isPlayingThis ? (
                              <Square className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{isPlayingThis ? 'Stop' : 'Preview'}</span>
                          </button>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-purple-200/80 leading-relaxed">
                          {vp.personality}
                        </p>

                        <button
                          type="button"
                          onClick={() => updateConfig('voiceProfileId', vp.id)}
                          className={`w-full py-2 min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#DB2777] text-white'
                              : 'bg-white dark:bg-[#1D182F] border border-slate-300 dark:border-purple-500/30 text-slate-800 dark:text-purple-100 hover:border-pink-400'
                          }`}
                        >
                          {isSelected ? 'Selected Voice' : `Select ${vp.name}`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Custom Avatar GLB URL (Ready Player Me / Photorealistic Model) */}
                <div className="pt-4 border-t border-slate-200 dark:border-purple-500/25 space-y-2">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#DB2777] dark:text-pink-400">
                    Custom Avatar GLB URL (Ready Player Me / Rigged Model)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-purple-200/80">
                    Paste your Ready Player Me .glb model link or choose a preset below.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      placeholder="https://models.readyplayer.me/..."
                      value={config.avatarUrl || ''}
                      onChange={(e) => updateConfig('avatarUrl', e.target.value)}
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-purple-500/30 bg-slate-50 dark:bg-[#151223] text-slate-900 dark:text-white"
                    />
                    {config.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => updateConfig('avatarUrl', '')}
                        className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-purple-500/30 bg-white dark:bg-[#1E1930] text-slate-700 dark:text-purple-200 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => updateConfig('avatarUrl', '/models/fluentraverse_character_rpm.glb')}
                      className="px-2.5 py-1 text-[11px] rounded bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 hover:bg-purple-200 cursor-pointer"
                    >
                      RPM Photorealistic Human
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig('avatarUrl', '/models/fluentraverse_character_female.glb')}
                      className="px-2.5 py-1 text-[11px] rounded bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300 hover:bg-pink-200 cursor-pointer"
                    >
                      Female Humanoid Model
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig('avatarUrl', '/models/fluentraverse_character_male.glb')}
                      className="px-2.5 py-1 text-[11px] rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200 cursor-pointer"
                    >
                      Male Athletic Model
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

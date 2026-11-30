import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FluentraverseCharacterConfig } from '../../types';
import {
  EYE_COLORS,
  GARMENT_COLORS,
  HAIR_COLORS,
  LIP_TINTS,
  SKIN_TONES,
} from './characterData';

export interface BuiltFluentraverseCharacter {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
  };
  currentAnimation: 'idle' | 'walk' | 'run';
  setAnimationState: (state: 'idle' | 'walk' | 'run') => void;
  update: (dt: number) => void;
  dispose: () => void;
  isLoaded: boolean;
  loadError: string | null;
  modelGroup: THREE.Group;
}

function findHex<T extends string>(
  list: Array<{ id: T; hex: string }>,
  id: T,
  fallback: string
): string {
  return list.find((x) => x.id === id)?.hex || fallback;
}

const gltfLoader = new GLTFLoader();
let cachedSharedClips: THREE.AnimationClip[] | null = null;
let sharedClipsPromise: Promise<THREE.AnimationClip[]> | null = null;

const LOCAL_RPM_MODEL = '/models/fluentraverse_character_rpm.glb';
const LOCAL_FEMALE_MODEL = '/models/fluentraverse_character_female.glb';
const LOCAL_ANIMATIONS_MODEL = '/models/fluentraverse_character_male.glb';

function getSharedClips(): Promise<THREE.AnimationClip[]> {
  if (cachedSharedClips) {
    return Promise.resolve(cachedSharedClips);
  }
  if (sharedClipsPromise) {
    return sharedClipsPromise;
  }
  sharedClipsPromise = new Promise((resolve) => {
    gltfLoader.load(
      LOCAL_ANIMATIONS_MODEL,
      (gltf) => {
        if (gltf.animations && gltf.animations.length > 0) {
          cachedSharedClips = gltf.animations;
          resolve(cachedSharedClips);
        } else {
          resolve([]);
        }
      },
      undefined,
      (err) => {
        console.warn('Shared animations load warning:', err);
        resolve([]);
      }
    );
  });
  return sharedClipsPromise;
}

function retargetClipsForRpm(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  return clips.map((clip) => {
    const cloned = clip.clone();
    cloned.tracks = cloned.tracks.map((track) => {
      const clonedTrack = track.clone();
      clonedTrack.name = clonedTrack.name
        .replace(/^mixamorig:/, '')
        .replace(/^mixamorig/, '');
      return clonedTrack;
    });
    return cloned;
  });
}

/**
 * Builds a realistic 3D human character for Fluentraverse.
 * Guarantees immediate Frame-0 visual rendering with high-detail anatomical sculpting and PBR materials,
 * while asynchronously loading and blending with rigged GLB humanoid models and animation mixers.
 */
export function buildFluentraverseCharacter(
  config: FluentraverseCharacterConfig,
  anisotropy = 4,
  onLoaded?: () => void,
  onError?: (err: Error) => void
): BuiltFluentraverseCharacter {
  const root = new THREE.Group();
  const proceduralGroup = new THREE.Group();
  const glbGroup = new THREE.Group();
  root.add(proceduralGroup);
  root.add(glbGroup);

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    disposableMaterials.push(mat);
    return mat;
  };

  const isFemale = config.gender === 'female';
  const scaleMult = isFemale ? 0.94 : 1.0;

  const skinHex = findHex(SKIN_TONES, config.skinTone, '#E5C4A8');
  const hairHex = findHex(HAIR_COLORS, config.hairColor, '#27272A');
  const irisHex = findHex(EYE_COLORS, config.eyeColor, '#3B2314');
  const lipHex = findHex(LIP_TINTS, config.lipTint, '#C05621');
  const topHex = findHex(GARMENT_COLORS, config.topColor, '#2563EB');
  const bottomHex = findHex(GARMENT_COLORS, config.bottomColor, '#1E293B');
  const shoeHex = findHex(GARMENT_COLORS, config.shoeColor, '#0F172A');

  // Realistic PBR Materials
  const skinMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.52,
      metalness: 0.02,
    })
  );

  const hairMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: hairHex,
      roughness: 0.35,
      metalness: 0.18,
    })
  );

  const lipMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: lipHex,
      roughness: 0.28,
      metalness: 0.06,
    })
  );

  const topMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: topHex,
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const bottomMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: bottomHex,
      roughness: 0.68,
      metalness: 0.04,
    })
  );

  const shoeMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: shoeHex,
      roughness: 0.42,
      metalness: 0.16,
    })
  );

  const soleMaterial = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 })
  );

  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.1 })
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: irisHex, roughness: 0.2 })
  );
  const pupilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x030712, roughness: 0.02 })
  );
  const eyelashMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 })
  );

  // --- IMMEDIATE FRAME-0 ANATOMICAL HUMAN MESH ---
  // Lower body: Thighs, Calves, Sneakers
  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.088 * scaleMult, 0.34, 16, 32)),
      bottomMaterial
    );
    thigh.position.set(s * 0.115, 0.53, 0);
    thigh.rotation.z = s * 0.02;
    thigh.castShadow = true;
    proceduralGroup.add(thigh);

    const calf = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.065 * scaleMult, 0.32, 16, 32)),
      skinMaterial
    );
    calf.position.set(s * 0.115, 0.21, 0);
    calf.castShadow = true;
    proceduralGroup.add(calf);

    const shoe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1 * scaleMult, 0.07, 0.26)),
      shoeMaterial
    );
    shoe.position.set(s * 0.115, 0.035, 0.03);
    shoe.castShadow = true;
    proceduralGroup.add(shoe);

    const sole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.105 * scaleMult, 0.025, 0.27)),
      soleMaterial
    );
    sole.position.set(s * 0.115, 0.012, 0.03);
    proceduralGroup.add(sole);
  }

  // Pelvis / Waist
  const waist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18 * scaleMult, 0.17 * scaleMult, 0.16, 32)),
    bottomMaterial
  );
  waist.position.set(0, 0.77, 0);
  waist.castShadow = true;
  proceduralGroup.add(waist);

  // Torso & Upper Body
  const torso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24 * scaleMult, 0.19 * scaleMult, 0.48, 32)),
    topMaterial
  );
  torso.position.set(0, 1.05, 0);
  torso.castShadow = true;
  proceduralGroup.add(torso);

  const collarbone = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32 * scaleMult, 0.03, 0.12)),
    topMaterial
  );
  collarbone.position.set(0, 1.27, 0);
  proceduralGroup.add(collarbone);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.052, 0.062, 0.14, 24)),
    skinMaterial
  );
  neck.position.set(0, 1.35, 0);
  neck.castShadow = true;
  proceduralGroup.add(neck);

  // Arms with Articulated Pivots
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.28 * scaleMult, 1.26, 0);
  const leftUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.052, 0.22, 16, 24)),
    skinMaterial
  );
  leftUpperArm.position.set(0, -0.11, 0);
  leftUpperArm.castShadow = true;
  leftArmPivot.add(leftUpperArm);
  const leftForearm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.22, 16, 24)),
    skinMaterial
  );
  leftForearm.position.set(0, -0.33, 0);
  leftForearm.castShadow = true;
  leftArmPivot.add(leftForearm);
  const leftHand = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.035, 16, 16)),
    skinMaterial
  );
  leftHand.scale.set(0.7, 1.2, 0.5);
  leftHand.position.set(0, -0.47, 0);
  leftArmPivot.add(leftHand);
  proceduralGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.28 * scaleMult, 1.26, 0);
  const rightUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.052, 0.22, 16, 24)),
    skinMaterial
  );
  rightUpperArm.position.set(0, -0.11, 0);
  rightUpperArm.castShadow = true;
  rightArmPivot.add(rightUpperArm);
  const rightForearm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.22, 16, 24)),
    skinMaterial
  );
  rightForearm.position.set(0, -0.33, 0);
  rightForearm.castShadow = true;
  rightArmPivot.add(rightForearm);
  const rightHand = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.035, 16, 16)),
    skinMaterial
  );
  rightHand.scale.set(0.7, 1.2, 0.5);
  rightHand.position.set(0, -0.47, 0);
  rightArmPivot.add(rightHand);
  proceduralGroup.add(rightArmPivot);

  // Sculpted Anatomical Head & Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.52, 0);
  proceduralGroup.add(headGroup);

  const cranium = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.165, 32, 32)),
    skinMaterial
  );
  cranium.scale.set(0.92, 1.18, 1.05);
  cranium.position.set(0, 0.05, 0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.09, 0.11)),
    skinMaterial
  );
  jaw.position.set(0, -0.075, 0.065);
  headGroup.add(jaw);

  const chin = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.04, 20, 20)),
    skinMaterial
  );
  chin.position.set(0, -0.095, 0.11);
  headGroup.add(chin);

  const browRidge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.13, 0.035, 0.05)),
    skinMaterial
  );
  browRidge.position.set(0, 0.07, 0.12);
  headGroup.add(browRidge);

  const noseBridge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.065, 0.05)),
    skinMaterial
  );
  noseBridge.position.set(0, 0.025, 0.145);
  noseBridge.rotation.x = 0.15;
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.02, 16, 16)),
    skinMaterial
  );
  noseTip.position.set(0, -0.012, 0.165);
  headGroup.add(noseTip);

  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.008, 12, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x3d271d, roughness: 0.7 }))
    );
    nostril.position.set(s * 0.014, -0.022, 0.155);
    headGroup.add(nostril);
  }

  const upperLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.062, 0.014, 0.02)),
    lipMaterial
  );
  upperLip.position.set(0, -0.052, 0.152);
  headGroup.add(upperLip);

  const lowerLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.018, 0.022)),
    lipMaterial
  );
  lowerLip.position.set(0, -0.07, 0.148);
  headGroup.add(lowerLip);

  for (const s of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(s * 0.056, 0.035, 0.126);

    const eyeball = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.021, 24, 24)),
      eyeWhiteMat
    );
    const iris = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.0115, 20)),
      irisMat
    );
    iris.position.set(0, 0, 0.0195);
    const pupil = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.005, 16)),
      pupilMat
    );
    pupil.position.set(0, 0, 0.02);

    eyeGroup.add(eyeball, iris, pupil);
    headGroup.add(eyeGroup);

    const eyelash = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.038, 0.006, 0.012)),
      eyelashMat
    );
    eyelash.position.set(s * 0.056, 0.055, 0.13);
    headGroup.add(eyelash);

    const ear = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.032, 20, 20)),
      skinMaterial
    );
    ear.scale.set(0.55, 1.3, 0.85);
    ear.position.set(s * 0.168, 0.02, -0.012);
    headGroup.add(ear);
  }

  // Realistic Sculpted Hair
  const hairBase = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.174, 32, 32)),
    hairMaterial
  );
  hairBase.scale.set(0.96, 0.94, 1.06);
  hairBase.position.set(0, 0.085, -0.01);
  hairBase.castShadow = true;
  headGroup.add(hairBase);

  const hairCrown = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.22)),
    hairMaterial
  );
  hairCrown.position.set(0, 0.16, 0.02);
  hairCrown.rotation.x = -0.15;
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  for (const s of [-1, 1]) {
    const sideStrand = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.035, 0.12, 16, 16)),
      hairMaterial
    );
    sideStrand.position.set(s * 0.12, 0.1, 0.11);
    sideStrand.rotation.z = s * 0.25;
    headGroup.add(sideStrand);
  }

  // Optional 3D accessories
  if (config.glasses && config.glasses !== 'none') {
    const glasses = createGlassesAccessory(trackGeo, trackMat, config.glasses);
    glasses.position.set(0, 0.035, 0.145);
    headGroup.add(glasses);
  }

  if (config.watch && config.watch !== 'none') {
    const watch = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.045, 0.012, 12, 24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 }))
    );
    watch.position.set(0, -0.38, 0);
    watch.rotation.y = Math.PI / 2;
    leftArmPivot.add(watch);
  }

  // --- ASYNC RIGGED HUMANOID GLB LOADING PIPELINE ---
  let mixer: THREE.AnimationMixer | null = null;
  const actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
  } = {};
  let currentAnimation: 'idle' | 'walk' | 'run' = 'idle';
  let isLoaded = false;
  let loadError: string | null = null;
  let disposed = false;
  let headMeshRef: THREE.SkinnedMesh | null = null;
  let mouthOpenIdx = -1;
  let mouthSmileIdx = -1;

  // Determine valid model path
  const rawUrl = (config.avatarUrl || '').trim();
  const isCustomValid = rawUrl.length > 5 && !rawUrl.includes('readyplayer.me/646962');
  const targetModelPath = isCustomValid
    ? rawUrl
    : isFemale
    ? LOCAL_FEMALE_MODEL
    : LOCAL_RPM_MODEL;

  const setAnimationState = (nextState: 'idle' | 'walk' | 'run') => {
    if (nextState === currentAnimation) return;
    const prevAction = actions[currentAnimation];
    const nextAction = actions[nextState];
    if (prevAction && nextAction) {
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);
      nextAction.crossFadeFrom(prevAction, 0.25, true);
      nextAction.play();
    } else if (nextAction) {
      nextAction.reset();
      nextAction.play();
    }
    currentAnimation = nextState;
  };

  // Launch asynchronous model enhancement
  gltfLoader.load(
    targetModelPath,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      model.scale.set(1.0, 1.0, 1.0);
      model.position.set(0, 0, 0);

      const isRpm = targetModelPath.includes('rpm') || targetModelPath.includes('readyplayer');

      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          if (child.name === 'Wolf3D_Head' && mesh.morphTargetInfluences) {
            headMeshRef = child as THREE.SkinnedMesh;
            if (mesh.morphTargetDictionary) {
              mouthOpenIdx = mesh.morphTargetDictionary['mouthOpen'] ?? -1;
              mouthSmileIdx = mesh.morphTargetDictionary['mouthSmile'] ?? -1;
            }
          }

          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat) {
            if (mat.name === 'Wolf3D_Skin' || mesh.name === 'Wolf3D_Head' || mesh.name === 'Wolf3D_Body') {
              mat.color.set(skinHex);
            } else if (mat.name === 'Wolf3D_Eye' || mesh.name === 'EyeLeft' || mesh.name === 'EyeRight') {
              mat.color.set(irisHex);
            } else if (mat.name === 'Wolf3D_Headwear' || mesh.name === 'Wolf3D_Headwear') {
              mat.color.set(hairHex);
            } else if (mat.name === 'Wolf3D_Outfit_Top') {
              mat.color.set(topHex);
            } else if (mat.name === 'Wolf3D_Outfit_Bottom') {
              mat.color.set(bottomHex);
            } else if (mat.name === 'Wolf3D_Outfit_Footwear') {
              mat.color.set(shoeHex);
            } else if (mesh.name === 'Wolf3D_Beard') {
              mesh.visible = config.facialHair !== 'none';
              if (mesh.visible) mat.color.set(hairHex);
            }
          }
        }
      });

      // Bind animation mixer
      mixer = new THREE.AnimationMixer(model);

      getSharedClips().then((sharedClips) => {
        if (disposed || !mixer) return;
        const clips = isRpm ? retargetClipsForRpm(sharedClips) : sharedClips;
        clips.forEach((clip) => {
          const lower = clip.name.toLowerCase();
          if (lower.includes('idle')) {
            actions.idle = mixer!.clipAction(clip);
            actions.idle.setEffectiveWeight(1);
          } else if (lower.includes('walk')) {
            actions.walk = mixer!.clipAction(clip);
            actions.walk.setEffectiveWeight(0);
          } else if (lower.includes('run')) {
            actions.run = mixer!.clipAction(clip);
            actions.run.setEffectiveWeight(0);
          }
        });

        if (actions.idle) {
          actions.idle.play();
        } else if (gltf.animations && gltf.animations.length > 0) {
          const act = mixer!.clipAction(gltf.animations[0]);
          act.play();
        }
      });

      glbGroup.add(model);
      // Seamlessly transition procedural meshes to GLB
      proceduralGroup.visible = false;
      isLoaded = true;
      loadError = null;
      if (onLoaded) onLoaded();
    },
    undefined,
    (err) => {
      if (disposed) return;
      console.warn('GLB asset loading notice:', err);
      // Keep procedural model visible so preview is never blank
      proceduralGroup.visible = true;
      loadError = err instanceof Error ? err.message : String(err);
      if (onError) onError(err instanceof Error ? err : new Error(String(err)));
    }
  );

  const update = (dt: number) => {
    if (mixer) {
      mixer.update(dt);
    } else {
      const now = performance.now() * 0.001;
      root.position.y = Math.sin(now * 1.9) * 0.006;
      headGroup.rotation.y = Math.sin(now * 0.85) * 0.07;
      leftArmPivot.rotation.x = Math.sin(now * 1.6) * 0.025;
      rightArmPivot.rotation.x = -Math.sin(now * 1.6) * 0.025;
    }

    if (headMeshRef && headMeshRef.morphTargetInfluences) {
      const now = performance.now() * 0.001;
      if (mouthOpenIdx >= 0) {
        headMeshRef.morphTargetInfluences[mouthOpenIdx] =
          (Math.sin(now * 2.2) * 0.5 + 0.5) * 0.07;
      }
      if (mouthSmileIdx >= 0) {
        headMeshRef.morphTargetInfluences[mouthSmileIdx] = 0.16;
      }
    }
  };

  return {
    root,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    mixer,
    actions,
    currentAnimation,
    setAnimationState,
    update,
    dispose: () => {
      disposed = true;
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(root);
      }
      for (const geo of disposableGeometries) geo.dispose();
      for (const mat of disposableMaterials) mat.dispose();
      root.clear();
    },
    get isLoaded() {
      return isLoaded;
    },
    get loadError() {
      return loadError;
    },
    modelGroup: glbGroup,
  };
}

function createGlassesAccessory(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  styleId: string
): THREE.Group {
  const group = new THREE.Group();
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: styleId.includes('gold') ? 0xd4af37 : 0x0f172a,
      metalness: styleId.includes('gold') ? 0.85 : 0.2,
      roughness: 0.3,
    })
  );
  const lensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
    })
  );

  for (const s of [-1, 1]) {
    const frame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.038, 0.005, 8, 24)), frameMat);
    frame.position.set(s * 0.065, 0, 0);
    const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.036, 20)), lensMat);
    lens.position.set(s * 0.065, 0, 0.002);
    group.add(frame, lens);
  }

  const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.006, 0.006)), frameMat);
  bridge.position.set(0, 0.015, 0);
  group.add(bridge);

  return group;
}

import * as THREE from 'three';
import { AccentCode, CefrLevel, FluentraverseCharacterConfig } from '../../types';
import { RoomLessonEntry, RoomObjectId } from './virtualRoomData';
import {
  buildFluentraverseCharacter,
  BuiltFluentraverseCharacter,
} from './characterSceneBuilder';

export interface BuiltVirtualRoom {
  root: THREE.Group;
  interactiveMeshes: THREE.Mesh[];
  interactiveGroups: Record<RoomObjectId, THREE.Group>;
  lampBulbMaterial: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  pinkAccentLight: THREE.PointLight;
  lilacAccentLight: THREE.PointLight;
  speakerLedMaterial: THREE.MeshStandardMaterial;
  doorLedMaterial: THREE.MeshStandardMaterial;
  globeSpinner: THREE.Group;
  plantGroup: THREE.Group;
  wallMaterials: THREE.MeshStandardMaterial[];
  floorMaterial: THREE.MeshStandardMaterial;
  windowGlowMaterial: THREE.MeshBasicMaterial;
  setDoorOpen: (open: boolean) => void;
  setStudentCharacter: (config: FluentraverseCharacterConfig | null) => void;
  updateCharacterMovement: (
    movement: { forward: boolean; backward: boolean; left: boolean; right: boolean; isRunning: boolean },
    dt: number
  ) => void;
  characterAnchor: THREE.Group;
  setIntroRevealProgress: (t: number, isDaylight: boolean) => void;
  animateScene: (nowMs: number, dt: number, sweepLights: boolean) => void;
  updateWhiteboard: (
    entry: RoomLessonEntry,
    cefrLevel: CefrLevel,
    objectTitle: string,
    isDaylight: boolean
  ) => void;
  updateLaptopScreen: (
    cefrLevel: CefrLevel,
    studentName: string,
    isDaylight: boolean,
    prefs?: { accent: AccentCode; focusSkill?: string }
  ) => void;
  dispose: () => void;
}

function createLabFloorTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14121E';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle dark architectural tile grid
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Fine micro-slate grain
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 32; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createWoodAccentTexture(
  baseHex: string,
  grainHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.24;
    for (let i = 0; i < 80; i++) {
      const y = (i / 80) * 512;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        170,
        y + Math.sin(i * 0.7) * 5,
        340,
        y - Math.cos(i * 0.5) * 5,
        512,
        y
      );
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createLabPadTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 320);
    grad.addColorStop(0, '#1D182C');
    grad.addColorStop(1, '#120F1C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Refined woven acoustic texture
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 512; i += 8) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Subtle Hot Pink & Lilac perimeter trace
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.58)';
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, 468, 468);

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(38, 38, 436, 436);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createGlobeTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1B1330');
    grad.addColorStop(0.5, '#2A1942');
    grad.addColorStop(1, '#19122B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = 'rgba(244, 114, 182, 0.24)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Soft rose-lilac stylized continents
    ctx.fillStyle = '#F5D0FE';
    const blobs: Array<[number, number, number, number, number]> = [
      [210, 165, 110, 72, -0.2],
      [285, 320, 58, 92, 0.25],
      [515, 150, 78, 45, 0.1],
      [535, 275, 76, 88, -0.1],
      [710, 175, 155, 85, 0.08],
      [825, 355, 62, 42, -0.15],
    ];
    for (const [cx, cy, rx, ry, rot] of blobs) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createNotebookTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FAF7FC';
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#E2D4EA';
    ctx.fillRect(253, 0, 6, 384);

    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 2;
    for (let y = 44; y < 360; y += 26) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(240, y);
      ctx.moveTo(272, y);
      ctx.lineTo(492, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#1E1B2E';
    ctx.font = '600 18px Arial, sans-serif';
    ctx.fillText('Lab Field Log', 32, 38);
    ctx.fillStyle = '#DB2777';
    ctx.font = '500 15px Arial, sans-serif';
    ctx.fillText('• Phonetic synthesis', 32, 92);
    ctx.fillText('• Contextual fluency', 32, 118);
    ctx.fillText('• Neural dialogue', 284, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createHoloPanelTexture(
  variant: 'diagnostics' | 'spectrum',
  cefrLevel: CefrLevel,
  anisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = variant === 'diagnostics' ? 384 : 640;
  canvas.height = variant === 'diagnostics' ? 768 : 420;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(18, 15, 30, 0.92)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle hairline grid
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Outer holographic frame
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

    if (variant === 'diagnostics') {
      ctx.fillStyle = '#F472B6';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText('LAB TELEMETRY', 28, 52);

      ctx.fillStyle = '#C4B5FD';
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText(`CEFR MATRIX: ${cefrLevel}`, 28, 86);
      ctx.fillText('ACOUSTIC LINK: ACTIVE', 28, 114);
      ctx.fillText('NEURAL CORE: STABLE', 28, 142);

      // Signal bars
      const bars = [0.72, 0.9, 0.56, 0.84, 0.95, 0.68, 0.78, 0.62];
      bars.forEach((v, i) => {
        const y = 200 + i * 54;
        ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
        ctx.fillRect(28, y, canvas.width - 56, 20);
        ctx.fillStyle = i % 2 === 0 ? '#EC4899' : '#C084FC';
        ctx.fillRect(28, y, Math.round((canvas.width - 56) * v), 20);
      });

      ctx.fillStyle = '#F9A8D4';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.fillText('FLUENTRAVERSE v2.4', 28, canvas.height - 36);
    } else {
      ctx.fillStyle = '#F472B6';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('LINGUISTIC RESONANCE SPECTRUM', 28, 48);

      ctx.fillStyle = '#DDD6FE';
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText(`ADAPTIVE PROFILE · LEVEL ${cefrLevel}`, 28, 78);

      // Smooth dual waveform
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 28; x <= canvas.width - 28; x += 6) {
        const t = (x - 28) / (canvas.width - 56);
        const y = 215 + Math.sin(t * Math.PI * 6) * 48 * Math.sin(t * Math.PI);
        if (x === 28) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 28; x <= canvas.width - 28; x += 6) {
        const t = (x - 28) / (canvas.width - 56);
        const y = 215 + Math.cos(t * Math.PI * 5 + 0.7) * 34 * Math.sin(t * Math.PI);
        if (x === 28) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#E9D5FF';
      ctx.font = '15px Arial, sans-serif';
      ctx.fillText('SYNTAX  ·  PRONUNCIATION  ·  CONVERSATION', 28, canvas.height - 34);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(244,114,182,0.75)');
    grad.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  let line = '';
  let y = startY;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(' ');
        ctx.fillText(
          remaining.slice(0, 48) + (remaining.length > 48 ? '…' : ''),
          x,
          y
        );
        return y + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export function buildVirtualRoomScene(options: {
  cefrLevel: CefrLevel;
  studentName: string;
  initialEntry: RoomLessonEntry;
  initialObjectTitle: string;
  isDaylight: boolean;
  maxAnisotropy: number;
}): BuiltVirtualRoom {
  const anisotropy = Math.max(1, Math.min(8, options.maxAnisotropy || 1));
  const root = new THREE.Group();
  const interactiveMeshes: THREE.Mesh[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };

  const tagInteractive = (group: THREE.Group, id: RoomObjectId) => {
    group.userData.roomObjectId = id;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.userData.roomObjectId = id;
        interactiveMeshes.push(mesh);
      }
    });
  };

  // Shared Hot Pink AI Lab PBR Materials
  const floorTex = trackTex(createLabFloorTexture(anisotropy));
  floorTex.repeat.set(3, 3);
  const floorMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.58,
      metalness: 0.18,
    })
  );

  const darkOakTex = trackTex(createWoodAccentTexture('#3A2E3F', '#1F1826', anisotropy));
  const darkDeskWoodMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkOakTex,
      roughness: 0.48,
      metalness: 0.12,
    })
  );

  const darkTitaniumMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1828,
      roughness: 0.36,
      metalness: 0.72,
    })
  );

  const brushedGraphiteMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d283e,
      roughness: 0.32,
      metalness: 0.76,
    })
  );

  const roseGoldMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2a8c2,
      roughness: 0.26,
      metalness: 0.84,
    })
  );

  const hotPinkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.2,
    })
  );

  const lilacTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: new THREE.Color(0xa855f7),
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.2,
    })
  );

  const wallMainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: options.isDaylight ? 0xefeaf6 : 0x13111c,
      roughness: 0.84,
      metalness: 0.08,
    })
  );

  const wallTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: options.isDaylight ? 0xdcd3ea : 0x1e1a2b,
      roughness: 0.56,
      metalness: 0.25,
    })
  );

  // 1. ARCHITECTURAL LABORATORY SHELL
  const roomShell = new THREE.Group();
  const floorMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.08, 5.6)),
    floorMaterial
  );
  floorMesh.position.set(0, -0.04, 0);
  floorMesh.receiveShadow = true;
  roomShell.add(floorMesh);

  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 3.2, 0.14)),
    wallMainMat
  );
  backWall.position.set(0, 1.6, -2.87);
  backWall.receiveShadow = true;
  roomShell.add(backWall);

  // Left wall partitioned cleanly around the Airlock Doorway (z in [1.24, 2.32], y in [0, 2.22])
  const leftWallBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 3.2, 4.04)),
    wallMainMat
  );
  leftWallBack.position.set(-3.47, 1.6, -0.78);
  leftWallBack.receiveShadow = true;
  roomShell.add(leftWallBack);

  const leftWallFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 3.2, 0.48)),
    wallMainMat
  );
  leftWallFront.position.set(-3.47, 1.6, 2.56);
  leftWallFront.receiveShadow = true;
  roomShell.add(leftWallFront);

  const leftWallHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.98, 1.08)),
    wallMainMat
  );
  leftWallHeader.position.set(-3.47, 2.71, 1.78);
  leftWallHeader.receiveShadow = true;
  roomShell.add(leftWallHeader);

  // Architectural wall ribs + subtle hot-pink/lilac channels
  const ribPositionsX = [-2.4, -1.45, 0.92, 2.95];
  for (const rx of ribPositionsX) {
    const rib = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 3.16, 0.05)),
      wallTrimMat
    );
    rib.position.set(rx, 1.58, -2.78);
    roomShell.add(rib);

    const lightChannel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.016, 2.86, 0.015)),
      rx < 0 ? hotPinkTrimMat : lilacTrimMat
    );
    lightChannel.position.set(rx, 1.56, -2.752);
    roomShell.add(lightChannel);
  }

  // Upper cornice trim with subtle pink accent strip
  const backBaseboard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.14, 0.035)),
    wallTrimMat
  );
  backBaseboard.position.set(0, 0.07, -2.785);
  roomShell.add(backBaseboard);

  const backPinkLine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.7, 0.012, 0.015)),
    hotPinkTrimMat
  );
  backPinkLine.position.set(0, 0.145, -2.775);
  roomShell.add(backPinkLine);

  const leftBaseboardBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.035, 0.14, 3.98)),
    wallTrimMat
  );
  leftBaseboardBack.position.set(-3.385, 0.07, -0.81);
  roomShell.add(leftBaseboardBack);

  const leftBaseboardFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.035, 0.14, 0.42)),
    wallTrimMat
  );
  leftBaseboardFront.position.set(-3.385, 0.07, 2.59);
  roomShell.add(leftBaseboardFront);

  const leftLilacLineBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.015, 0.012, 3.92)),
    lilacTrimMat
  );
  leftLilacLineBack.position.set(-3.375, 0.145, -0.82);
  roomShell.add(leftLilacLineBack);

  const leftLilacLineFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.015, 0.012, 0.36)),
    lilacTrimMat
  );
  leftLilacLineFront.position.set(-3.375, 0.145, 2.59);
  roomShell.add(leftLilacLineFront);

  // Acoustic Lab Floor Pad
  const padTex = trackTex(createLabPadTexture(anisotropy));
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: padTex,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const padMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.014, 2.7)), padMat);
  padMesh.position.set(0.1, 0.007, -0.2);
  padMesh.receiveShadow = true;
  roomShell.add(padMesh);

  // Studio Window on Back Wall (Soft lilac-violet atmospheric view)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(2.05, 1.78, -2.79);
  const windowGlowMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: options.isDaylight ? 0xf3e8ff : 0x26173d,
    })
  );
  const windowBackdrop = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.42, 1.48)),
    windowGlowMaterial
  );
  windowBackdrop.position.set(0, 0, 0.005);
  windowGroup.add(windowBackdrop);

  const frameTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 0.07, 0.08)),
    darkTitaniumMaterial
  );
  frameTop.position.set(0, 0.77, 0.03);
  const frameBottom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.64, 0.06, 0.14)),
    darkTitaniumMaterial
  );
  frameBottom.position.set(0, -0.77, 0.05);
  const frameLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.07, 1.48, 0.08)),
    darkTitaniumMaterial
  );
  frameLeft.position.set(-0.745, 0, 0.03);
  const frameRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.07, 1.48, 0.08)),
    darkTitaniumMaterial
  );
  frameRight.position.set(0.745, 0, 0.03);
  const mullionV = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.03, 1.48, 0.05)),
    brushedGraphiteMaterial
  );
  mullionV.position.set(0, 0, 0.03);
  const mullionH = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 0.03, 0.05)),
    brushedGraphiteMaterial
  );
  mullionH.position.set(0, 0.08, 0.03);
  windowGroup.add(frameTop, frameBottom, frameLeft, frameRight, mullionV, mullionH);
  roomShell.add(windowGroup);

  root.add(roomShell);

  // HOLOGRAPHIC NEURAL CORE PYLON (signature alien AI lab focal landmark)
  const aiCorePylon = new THREE.Group();
  aiCorePylon.position.set(-1.86, 0, -2.26);

  const pylonBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 8)),
    darkTitaniumMaterial
  );
  pylonBase.position.set(0, 0.04, 0);
  pylonBase.castShadow = true;
  aiCorePylon.add(pylonBase);

  const pylonColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.21, 0.92, 8)),
    brushedGraphiteMaterial
  );
  pylonColumn.position.set(0, 0.54, 0);
  pylonColumn.castShadow = true;
  aiCorePylon.add(pylonColumn);

  const pylonEmitterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.18, 0.015, 10, 28)),
    hotPinkTrimMat
  );
  pylonEmitterRing.rotation.x = Math.PI / 2;
  pylonEmitterRing.position.set(0, 1.02, 0);
  aiCorePylon.add(pylonEmitterRing);

  const aiCoreCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  const aiCoreCrystal = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.16, 0)),
    aiCoreCrystalMat
  );
  aiCoreCrystal.position.set(0, 1.44, 0);
  aiCorePylon.add(aiCoreCrystal);

  const holoRingMat1 = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.62,
    })
  );
  const holoRing1 = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.27, 0.008, 8, 42)),
    holoRingMat1
  );
  holoRing1.position.set(0, 1.44, 0);
  holoRing1.rotation.x = 0.7;
  aiCorePylon.add(holoRing1);

  const holoRingMat2 = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.58,
    })
  );
  const holoRing2 = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.34, 0.007, 8, 48)),
    holoRingMat2
  );
  holoRing2.position.set(0, 1.44, 0);
  holoRing2.rotation.y = 0.85;
  holoRing2.rotation.x = -0.5;
  aiCorePylon.add(holoRing2);

  root.add(aiCorePylon);

  // HOLOGRAPHIC DIAGNOSTICS & SPECTRUM PANELS
  const diagTex = trackTex(createHoloPanelTexture('diagnostics', options.cefrLevel, anisotropy));
  const diagMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: diagTex,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    })
  );
  const diagPanel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.38, 0.84)), diagMat);
  diagPanel.position.set(1.06, 1.78, -2.56);
  diagPanel.rotation.y = -0.18;
  root.add(diagPanel);

  const specTex = trackTex(createHoloPanelTexture('spectrum', options.cefrLevel, anisotropy));
  const specMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: specTex,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    })
  );
  const specPanel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.12, 0.70)), specMat);
  specPanel.position.set(-3.26, 1.82, 0.28);
  specPanel.rotation.y = Math.PI / 2;
  root.add(specPanel);

  // FLOATING HOLOGRAPHIC MICRO-PARTICLES (lightweight GPU Points)
  const particleCount = 110;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);
  const baseY = new Float32Array(particleCount);
  const colorPink = new THREE.Color(0xf472b6);
  const colorLilac = new THREE.Color(0xc4b5fd);

  for (let i = 0; i < particleCount; i++) {
    const px = -2.9 + ((i * 73) % 580) / 100;
    const py = 0.35 + ((i * 41) % 230) / 100;
    const pz = -2.45 + ((i * 89) % 440) / 100;
    particlePositions[i * 3] = px;
    particlePositions[i * 3 + 1] = py;
    particlePositions[i * 3 + 2] = pz;
    baseY[i] = py;

    const c = i % 2 === 0 ? colorPink : colorLilac;
    particleColors[i * 3] = c.r;
    particleColors[i * 3 + 1] = c.g;
    particleColors[i * 3 + 2] = c.b;
  }

  const particleGeo = trackGeo(new THREE.BufferGeometry());
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

  const particleSprite = trackTex(createSoftParticleTexture());
  const particleMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.055,
      map: particleSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const particlePoints = new THREE.Points(particleGeo, particleMat);
  root.add(particlePoints);

  // Subtle moving laboratory accent PointLights
  const pinkAccentLight = new THREE.PointLight(0xec4899, 1.35, 6.2, 1.6);
  pinkAccentLight.position.set(-1.86, 1.72, -2.05);
  root.add(pinkAccentLight);

  const lilacAccentLight = new THREE.PointLight(0xc084fc, 1.15, 6.5, 1.6);
  lilacAccentLight.position.set(2.05, 2.05, -0.85);
  root.add(lilacAccentLight);

  // 2. STUDY DESK + LAPTOP + NOTEBOOK (Interactive: 'desk')
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.2, 0, -1.08);

  const tabletop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.98, 0.05, 0.88)),
    darkDeskWoodMaterial
  );
  tabletop.position.set(0, 0.735, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  deskGroup.add(tabletop);

  // Subtle front hot-pink recessed edge bar under desk lip
  const deskEdgeGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.88, 0.012, 0.015)),
    hotPinkTrimMat
  );
  deskEdgeGlow.position.set(0, 0.706, 0.435);
  deskGroup.add(deskEdgeGlow);

  const legOffsets: Array<[number, number]> = [
    [-0.88, -0.35],
    [0.88, -0.35],
    [-0.88, 0.35],
    [0.88, 0.35],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.71, 0.05)),
      darkTitaniumMaterial
    );
    leg.position.set(lx, 0.355, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  }
  const backCrossbar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.76, 0.04, 0.04)),
    darkTitaniumMaterial
  );
  backCrossbar.position.set(0, 0.24, -0.35);
  deskGroup.add(backCrossbar);

  const pedestal = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.42, 0.72)),
    brushedGraphiteMaterial
  );
  pedestal.position.set(0.62, 0.5, 0);
  pedestal.castShadow = true;
  deskGroup.add(pedestal);
  const pull1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.018, 0.025)),
    roseGoldMaterial
  );
  pull1.position.set(0.62, 0.59, 0.37);
  const pull2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.018, 0.025)),
    roseGoldMaterial
  );
  pull2.position.set(0.62, 0.41, 0.37);
  deskGroup.add(pull1, pull2);

  const deskMat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.008, 0.48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f0d18,
        roughness: 0.85,
        metalness: 0.05,
      })
    )
  );
  deskMat.position.set(-0.18, 0.764, 0.06);
  deskMat.receiveShadow = true;
  deskGroup.add(deskMat);

  const notebookTex = trackTex(createNotebookTexture(anisotropy));
  const notebookPages = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.016, 0.24)),
    trackMat(new THREE.MeshStandardMaterial({ map: notebookTex, roughness: 0.82 }))
  );
  notebookPages.position.set(-0.52, 0.776, 0.14);
  notebookPages.rotation.y = 0.16;
  deskGroup.add(notebookPages);

  const cup = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdb2777,
        roughness: 0.4,
        metalness: 0.2,
      })
    )
  );
  cup.position.set(-0.78, 0.81, -0.18);
  cup.castShadow = true;
  deskGroup.add(cup);
  const pen1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8)),
    roseGoldMaterial
  );
  pen1.position.set(-0.79, 0.86, -0.17);
  pen1.rotation.z = 0.18;
  deskGroup.add(pen1);

  const laptopBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.016, 0.28)),
    brushedGraphiteMaterial
  );
  laptopBase.position.set(-0.08, 0.776, -0.05);
  laptopBase.castShadow = true;
  deskGroup.add(laptopBase);

  const laptopPivot = new THREE.Group();
  laptopPivot.position.set(-0.08, 0.784, -0.185);
  laptopPivot.rotation.x = -0.24;

  const laptopLid = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.27, 0.014)),
    brushedGraphiteMaterial
  );
  laptopLid.position.set(0, 0.135, 0);
  laptopLid.castShadow = true;
  laptopPivot.add(laptopLid);

  const laptopCanvas = document.createElement('canvas');
  laptopCanvas.width = 512;
  laptopCanvas.height = 320;
  const laptopTex = trackTex(new THREE.CanvasTexture(laptopCanvas));
  laptopTex.colorSpace = THREE.SRGBColorSpace;
  laptopTex.anisotropy = anisotropy;

  const laptopScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: laptopTex }));
  const laptopScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.39, 0.24)),
    laptopScreenMat
  );
  laptopScreen.position.set(0, 0.135, 0.009);
  laptopPivot.add(laptopScreen);
  deskGroup.add(laptopPivot);

  tagInteractive(deskGroup, 'desk');
  root.add(deskGroup);

  // Study Chair
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.22, 0, -0.22);
  chairGroup.rotation.y = 0.18;

  const chairHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 0.34, 16)),
    darkTitaniumMaterial
  );
  chairHub.position.set(0, 0.22, 0);
  chairGroup.add(chairHub);

  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.028, 0.28)),
      darkTitaniumMaterial
    );
    arm.position.set(Math.sin(angle) * 0.13, 0.055, Math.cos(angle) * 0.13);
    arm.rotation.y = angle;
    chairGroup.add(arm);

    const caster = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.022, 12)),
      darkTitaniumMaterial
    );
    caster.rotation.z = Math.PI / 2;
    caster.position.set(Math.sin(angle) * 0.25, 0.025, Math.cos(angle) * 0.25);
    chairGroup.add(caster);
  }

  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x241d35,
      roughness: 0.76,
      metalness: 0.08,
    })
  );
  const seatCushion = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.48, 0.075, 0.46)),
    cushionMat
  );
  seatCushion.position.set(0, 0.43, 0);
  seatCushion.castShadow = true;
  chairGroup.add(seatCushion);

  const spineBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.38, 0.03)),
    darkTitaniumMaterial
  );
  spineBar.position.set(0, 0.62, 0.23);
  chairGroup.add(spineBar);

  const backrest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.34, 0.06)),
    cushionMat
  );
  backrest.position.set(0, 0.78, 0.21);
  backrest.rotation.x = 0.08;
  backrest.castShadow = true;
  chairGroup.add(backrest);

  root.add(chairGroup);

  // 3. ROSE-TITANIUM DESK LAMP (Interactive: 'lamp')
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0.56, 0.76, -1.28);

  const lampBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.03, 24)),
    roseGoldMaterial
  );
  lampBase.position.set(0, 0.015, 0);
  lampBase.castShadow = true;
  lampGroup.add(lampBase);

  const lowerStem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.28, 12)),
    roseGoldMaterial
  );
  lowerStem.position.set(0, 0.16, -0.02);
  lowerStem.rotation.x = -0.18;
  lampGroup.add(lowerStem);

  const joint = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.022, 14, 14)),
    darkTitaniumMaterial
  );
  joint.position.set(0, 0.29, -0.045);
  lampGroup.add(joint);

  const upperStem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.013, 0.24, 12)),
    roseGoldMaterial
  );
  upperStem.position.set(-0.04, 0.38, 0.04);
  upperStem.rotation.x = 0.62;
  upperStem.rotation.z = 0.25;
  lampGroup.add(upperStem);

  const lampShade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.105, 0.14, 24, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1728,
        roughness: 0.42,
        metalness: 0.55,
        side: THREE.DoubleSide,
      })
    )
  );
  lampShade.position.set(-0.09, 0.44, 0.12);
  lampShade.rotation.x = 0.45;
  lampShade.rotation.z = 0.35;
  lampShade.castShadow = true;
  lampGroup.add(lampShade);

  const lampBulbMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfce7f3,
      emissive: new THREE.Color(0xf472b6),
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );
  const bulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.034, 16, 16)),
    lampBulbMaterial
  );
  bulb.position.set(-0.1, 0.41, 0.14);
  lampGroup.add(bulb);

  const lampLight = new THREE.PointLight(0xffcde8, 1.9, 3.8, 1.6);
  lampLight.position.set(-0.1, 0.36, 0.16);
  lampGroup.add(lampLight);

  tagInteractive(lampGroup, 'lamp');
  root.add(lampGroup);

  // 4. HOLOGRAPHIC WALL WHITEBOARD (Interactive: 'whiteboard')
  const whiteboardGroup = new THREE.Group();
  whiteboardGroup.position.set(-0.25, 1.76, -2.76);

  const boardFrameOuter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.14, 1.12, 0.045)),
    brushedGraphiteMaterial
  );
  boardFrameOuter.castShadow = true;
  whiteboardGroup.add(boardFrameOuter);

  const boardGlowRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.16, 0.014, 0.052)),
    hotPinkTrimMat
  );
  boardGlowRim.position.set(0, 0.56, 0);
  whiteboardGroup.add(boardGlowRim);

  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 1024;
  wbCanvas.height = 512;
  const wbTex = trackTex(new THREE.CanvasTexture(wbCanvas));
  wbTex.colorSpace = THREE.SRGBColorSpace;
  wbTex.anisotropy = anisotropy;

  const wbSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wbTex,
      roughness: 0.25,
      metalness: 0.06,
    })
  );
  const wbSurface = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.04, 1.02)),
    wbSurfaceMat
  );
  wbSurface.position.set(0, 0, 0.025);
  whiteboardGroup.add(wbSurface);

  const markerTray = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.1, 0.025, 0.08)),
    brushedGraphiteMaterial
  );
  markerTray.position.set(0, -0.56, 0.055);
  whiteboardGroup.add(markerTray);

  const markerColors = [0xec4899, 0xa855f7, 0x38bdf8];
  markerColors.forEach((hex, idx) => {
    const marker = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35 }))
    );
    marker.rotation.z = Math.PI / 2;
    marker.position.set(-0.28 + idx * 0.16, -0.54, 0.065);
    whiteboardGroup.add(marker);
  });

  const eraser = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.03, 0.045)),
    darkTitaniumMaterial
  );
  eraser.position.set(0.32, -0.535, 0.065);
  whiteboardGroup.add(eraser);

  tagInteractive(whiteboardGroup, 'whiteboard');
  root.add(whiteboardGroup);

  // 5. CEFR RESEARCH LIBRARY BOOKSHELF (Interactive: 'bookshelf')
  const bookshelfGroup = new THREE.Group();
  bookshelfGroup.position.set(-3.08, 0, -1.52);
  bookshelfGroup.rotation.y = Math.PI / 2;

  const sideLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 2.04, 0.36)),
    darkTitaniumMaterial
  );
  sideLeft.position.set(-0.66, 1.02, 0);
  sideLeft.castShadow = true;
  const sideRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 2.04, 0.36)),
    darkTitaniumMaterial
  );
  sideRight.position.set(0.66, 1.02, 0);
  sideRight.castShadow = true;
  const backPanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.32, 2.02, 0.025)),
    brushedGraphiteMaterial
  );
  backPanel.position.set(0, 1.01, -0.165);
  bookshelfGroup.add(sideLeft, sideRight, backPanel);

  const shelfHeights = [0.06, 0.55, 1.04, 1.53, 2.01];
  for (const sy of shelfHeights) {
    const shelf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.36, 0.036, 0.37)),
      darkDeskWoodMaterial
    );
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    bookshelfGroup.add(shelf);
  }

  const bookPalette = [
    0xbe185d,
    0x312e81,
    0x7e22ce,
    0x1e293b,
    0xdb2777,
    0x4c1d95,
    0x334155,
  ];
  const shelfRows = [0.568, 1.058, 1.548];
  shelfRows.forEach((baseY, rowIdx) => {
    let cursorX = -0.56;
    for (let b = 0; b < 8; b++) {
      const thickness = 0.048 + ((b + rowIdx) % 3) * 0.014;
      const height = 0.25 + ((b * 3 + rowIdx) % 4) * 0.035;
      const depth = 0.22 + ((b + rowIdx) % 2) * 0.03;
      const bookMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: bookPalette[(b + rowIdx * 2) % bookPalette.length],
          roughness: 0.56,
          metalness: 0.1,
        })
      );
      const book = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(thickness, height, depth)),
        bookMat
      );
      book.position.set(cursorX + thickness / 2, baseY + height / 2, 0.02);
      book.castShadow = true;
      bookshelfGroup.add(book);

      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(thickness * 0.9, 0.02, 0.008)),
        roseGoldMaterial
      );
      band.position.set(
        cursorX + thickness / 2,
        baseY + height * 0.72,
        0.02 + depth / 2 + 0.002
      );
      bookshelfGroup.add(band);

      cursorX += thickness + 0.016;
      if (rowIdx === 1 && b === 4) cursorX += 0.14;
    }
  });

  const bookend = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.18, 0.18)),
    roseGoldMaterial
  );
  bookend.position.set(0.36, 1.058 + 0.09, 0.02);
  bookshelfGroup.add(bookend);

  tagInteractive(bookshelfGroup, 'bookshelf');
  root.add(bookshelfGroup);

  // 6. SIDE CREDENZA + WORLD GLOBE (Interactive: 'globe')
  const credenzaGroup = new THREE.Group();
  credenzaGroup.position.set(2.05, 0, -1.45);
  const credenzaBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 0.66, 0.5)),
    darkDeskWoodMaterial
  );
  credenzaBody.position.set(0, 0.35, 0);
  credenzaBody.castShadow = true;
  credenzaBody.receiveShadow = true;
  credenzaGroup.add(credenzaBody);
  const credenzaPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.98, 0.04, 0.44)),
    darkTitaniumMaterial
  );
  credenzaPlinth.position.set(0, 0.02, 0);
  credenzaGroup.add(credenzaPlinth);
  const credenzaStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.02, 0.012, 0.014)),
    lilacTrimMat
  );
  credenzaStrip.position.set(0, 0.672, 0.246);
  credenzaGroup.add(credenzaStrip);
  root.add(credenzaGroup);

  const globeGroup = new THREE.Group();
  globeGroup.position.set(2.05, 0.68, -1.45);

  const globePedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.04, 24)),
    darkTitaniumMaterial
  );
  globePedestal.position.set(0, 0.02, 0);
  globeGroup.add(globePedestal);

  const globeNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.026, 0.11, 16)),
    roseGoldMaterial
  );
  globeNeck.position.set(0, 0.095, 0);
  globeGroup.add(globeNeck);

  const meridian = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.245, 0.011, 12, 40, Math.PI * 1.15)),
    roseGoldMaterial
  );
  meridian.position.set(0, 0.36, 0);
  meridian.rotation.z = -Math.PI * 0.56;
  globeGroup.add(meridian);

  const globeTiltGroup = new THREE.Group();
  globeTiltGroup.position.set(0, 0.36, 0);
  globeTiltGroup.rotation.z = THREE.MathUtils.degToRad(23.4);

  const globeSpinner = new THREE.Group();
  const globeTex = trackTex(createGlobeTexture(anisotropy));
  const globeSphere = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.215, 32, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: globeTex,
        roughness: 0.38,
        metalness: 0.12,
      })
    )
  );
  globeSphere.castShadow = true;
  globeSpinner.add(globeSphere);
  globeTiltGroup.add(globeSpinner);
  globeGroup.add(globeTiltGroup);

  tagInteractive(globeGroup, 'globe');
  root.add(globeGroup);

  // 7. AUDIO CORNER STAND + ACOUSTIC SPEAKER (Interactive: 'speaker')
  const audioStand = new THREE.Group();
  audioStand.position.set(2.05, 0, 0.15);
  const standTop = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.035, 28)),
    darkDeskWoodMaterial
  );
  standTop.position.set(0, 0.64, 0);
  standTop.castShadow = true;
  standTop.receiveShadow = true;
  const standStem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 0.62, 16)),
    darkTitaniumMaterial
  );
  standStem.position.set(0, 0.32, 0);
  const standBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 24)),
    darkTitaniumMaterial
  );
  standBase.position.set(0, 0.015, 0);
  audioStand.add(standTop, standStem, standBase);
  root.add(audioStand);

  const speakerGroup = new THREE.Group();
  speakerGroup.position.set(2.05, 0.658, 0.15);

  const speakerBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x252035,
      roughness: 0.78,
      metalness: 0.1,
    })
  );
  const speakerBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.135, 0.14, 0.28, 28)),
    speakerBodyMat
  );
  speakerBody.position.set(0, 0.15, 0);
  speakerBody.castShadow = true;
  speakerGroup.add(speakerBody);

  const speakerCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.132, 0.136, 0.028, 28)),
    brushedGraphiteMaterial
  );
  speakerCap.position.set(0, 0.3, 0);
  speakerGroup.add(speakerCap);

  const speakerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.08, 0.008, 10, 28)),
    hotPinkTrimMat
  );
  speakerRing.rotation.x = Math.PI / 2;
  speakerRing.position.set(0, 0.316, 0);
  speakerGroup.add(speakerRing);

  const speakerLedMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const speakerLed = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.014, 12, 12)),
    speakerLedMaterial
  );
  speakerLed.position.set(0, 0.27, 0.135);
  speakerGroup.add(speakerLed);

  tagInteractive(speakerGroup, 'speaker');
  root.add(speakerGroup);

  // 8. BOTANICAL LAB SPECIMEN PLANT (Interactive: 'plant')
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-2.68, 0, 0.55);

  const potMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a233b,
      roughness: 0.45,
      metalness: 0.22,
    })
  );
  const pot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.17, 0.38, 12)),
    potMat
  );
  pot.position.set(0, 0.19, 0);
  pot.castShadow = true;
  pot.receiveShadow = true;
  plantGroup.add(pot);

  const potRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.24, 0.018, 10, 28)),
    lilacTrimMat
  );
  potRim.rotation.x = Math.PI / 2;
  potRim.position.set(0, 0.38, 0);
  plantGroup.add(potRim);

  const soil = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.02, 20)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1824, roughness: 0.95 }))
  );
  soil.position.set(0, 0.365, 0);
  plantGroup.add(soil);

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d6a6b,
      emissive: new THREE.Color(0x4c1d95),
      emissiveIntensity: 0.14,
      roughness: 0.44,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );
  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e4c4f, roughness: 0.66 })
  );

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8 + (i % 2) * 0.15;
    const stemHeight = 0.28 + (i % 3) * 0.09;
    const tilt = 0.35 + (i % 3) * 0.18;

    const branch = new THREE.Group();
    branch.position.set(0, 0.36, 0);
    branch.rotation.y = angle;

    const stem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.014, stemHeight, 8)),
      stemMat
    );
    stem.position.set(0, stemHeight / 2, 0);
    stem.rotation.x = tilt * 0.5;
    branch.add(stem);

    const leaf = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.11, 14, 10)),
      leafMat
    );
    leaf.scale.set(0.75, 0.14, 1.35);
    leaf.position.set(0, stemHeight * 0.92, stemHeight * 0.38);
    leaf.rotation.x = tilt;
    leaf.castShadow = true;
    branch.add(leaf);

    plantGroup.add(branch);
  }

  tagInteractive(plantGroup, 'plant');
  root.add(plantGroup);

  // 9. FUTURISTIC AI LAB AIRLOCK DOOR + VESTIBULE (Interactive: 'door')
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-3.4, 0, 1.78);
  doorGroup.rotation.y = Math.PI / 2;

  // Illuminated exterior airlock vestibule alcove behind doorway
  const vestibuleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161224,
      roughness: 0.72,
      metalness: 0.25,
    })
  );
  const vestibuleBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 2.28, 0.06)),
    vestibuleMat
  );
  vestibuleBack.position.set(0, 1.14, -0.5);
  doorGroup.add(vestibuleBack);

  const vestibuleLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 2.28, 0.44)),
    vestibuleMat
  );
  vestibuleLeft.position.set(-0.56, 1.14, -0.28);
  const vestibuleRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 2.28, 0.44)),
    vestibuleMat
  );
  vestibuleRight.position.set(0.56, 1.14, -0.28);
  const vestibuleCeiling = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.06, 0.44)),
    vestibuleMat
  );
  vestibuleCeiling.position.set(0, 2.25, -0.28);
  const vestibuleFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.02, 0.44)),
    darkTitaniumMaterial
  );
  vestibuleFloor.position.set(0, 0.01, -0.28);
  doorGroup.add(vestibuleLeft, vestibuleRight, vestibuleCeiling, vestibuleFloor);

  // Subtle vertical light guide strip inside vestibule
  const vestibuleLightStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 1.92, 0.02)),
    lilacTrimMat
  );
  vestibuleLightStrip.position.set(0, 1.12, -0.465);
  doorGroup.add(vestibuleLightStrip);

  const vestibuleLight = new THREE.PointLight(0xc084fc, 0.65, 2.4, 1.6);
  vestibuleLight.position.set(0, 1.88, -0.26);
  doorGroup.add(vestibuleLight);

  // Heavy Titanium Door Frame & Threshold Sill
  const doorSill = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.26, 0.026, 0.22)),
    darkTitaniumMaterial
  );
  doorSill.position.set(0, 0.013, 0.01);
  doorGroup.add(doorSill);

  const doorSillGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 0.008, 0.014)),
    hotPinkTrimMat
  );
  doorSillGlow.position.set(0, 0.028, 0.085);
  doorGroup.add(doorSillGlow);

  const jambLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.085, 2.24, 0.19)),
    darkTitaniumMaterial
  );
  jambLeft.position.set(-0.56, 1.12, 0.01);
  jambLeft.castShadow = true;
  const jambRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.085, 2.24, 0.19)),
    darkTitaniumMaterial
  );
  jambRight.position.set(0.56, 1.12, 0.01);
  jambRight.castShadow = true;
  const doorLintel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.22, 0.11, 0.21)),
    darkTitaniumMaterial
  );
  doorLintel.position.set(0, 2.255, 0.01);
  doorLintel.castShadow = true;
  doorGroup.add(jambLeft, jambRight, doorLintel);

  const jambPinkL = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.014, 2.08, 0.016)),
    hotPinkTrimMat
  );
  jambPinkL.position.set(-0.515, 1.11, 0.095);
  const jambPinkR = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.014, 2.08, 0.016)),
    hotPinkTrimMat
  );
  jambPinkR.position.set(0.515, 1.11, 0.095);
  const lintelStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.04, 0.016, 0.016)),
    lilacTrimMat
  );
  lintelStrip.position.set(0, 2.215, 0.112);
  doorGroup.add(jambPinkL, jambPinkR, lintelStrip);

  // Twin Bi-Parting Sliding Door Leaves
  const doorPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262138,
      roughness: 0.38,
      metalness: 0.68,
    })
  );
  const doorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: new THREE.Color(0x9333ea),
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.48,
    })
  );

  const buildDoorLeaf = (side: -1 | 1): THREE.Group => {
    const leaf = new THREE.Group();
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.52, 2.16, 0.042)),
      doorPanelMat
    );
    body.castShadow = true;
    body.receiveShadow = true;
    leaf.add(body);

    // Translucent frosted-lilac vertical vision slit
    const visionGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 1.48, 0.048)),
      doorGlassMat
    );
    visionGlass.position.set(side * 0.06, 0.1, 0);
    leaf.add(visionGlass);

    // Inner seam light strip
    const seamStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.014, 2.06, 0.048)),
      hotPinkTrimMat
    );
    seamStrip.position.set(-side * 0.246, 0, 0);
    leaf.add(seamStrip);

    // Rose-titanium pull bar
    const handle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 12)),
      roseGoldMaterial
    );
    handle.position.set(-side * 0.17, -0.04, 0.038);
    leaf.add(handle);

    return leaf;
  };

  const leftDoorLeaf = buildDoorLeaf(-1);
  leftDoorLeaf.position.set(-0.262, 1.106, -0.028);
  const rightDoorLeaf = buildDoorLeaf(1);
  rightDoorLeaf.position.set(0.262, 1.106, -0.028);
  doorGroup.add(leftDoorLeaf, rightDoorLeaf);

  // Wall-mounted Access Keypad beside the door
  const keypadHousing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.22, 0.032)),
    darkTitaniumMaterial
  );
  keypadHousing.position.set(0.7, 1.24, 0.035);
  doorGroup.add(keypadHousing);

  const doorLedMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 1.25,
      roughness: 0.25,
    })
  );
  const keypadLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.065, 0.03, 0.01)),
    doorLedMaterial
  );
  keypadLed.position.set(0.7, 1.3, 0.052);
  doorGroup.add(keypadLed);

  tagInteractive(doorGroup, 'door');
  root.add(doorGroup);

  let doorOpenTarget = 0;
  let doorOpenCurrent = 0;

  const setDoorOpen = (open: boolean) => {
    doorOpenTarget = open ? 1 : 0;
    if (open) {
      doorLedMaterial.color.setHex(0x6ee7b7);
      doorLedMaterial.emissive.setHex(0x10b981);
    } else {
      doorLedMaterial.color.setHex(0xf472b6);
      doorLedMaterial.emissive.setHex(0xec4899);
    }
  };

  // Dynamic Canvas Texture Updaters
  const updateWhiteboard = (
    entry: RoomLessonEntry,
    cefrLevel: CefrLevel,
    objectTitle: string,
    isDaylight: boolean
  ) => {
    const ctx = wbCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = isDaylight ? '#FAF7FC' : '#12101D';
    ctx.fillRect(0, 0, wbCanvas.width, wbCanvas.height);

    // Header band with refined Hot Pink -> Lilac gradient
    const headerGrad = ctx.createLinearGradient(0, 0, wbCanvas.width, 0);
    headerGrad.addColorStop(0, '#DB2777');
    headerGrad.addColorStop(1, '#7E22CE');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, wbCanvas.width, 74);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(`FLUENTRAVERSE AI LAB  ·  CEFR ${cefrLevel}`, 38, 46);

    ctx.textAlign = 'right';
    ctx.font = '600 20px Arial, sans-serif';
    ctx.fillStyle = '#FCE7F3';
    ctx.fillText(objectTitle.toUpperCase(), wbCanvas.width - 38, 46);
    ctx.textAlign = 'left';

    ctx.fillStyle = isDaylight ? '#181424' : '#FDF2F8';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText(entry.word, 42, 168);

    ctx.fillStyle = isDaylight ? '#BE185D' : '#F472B6';
    ctx.font = '500 28px Arial, sans-serif';
    ctx.fillText(`${entry.phonetic}  ·  ${entry.partOfSpeech}`, 44, 214);

    ctx.strokeStyle = isDaylight ? '#E9D5FF' : '#2E2644';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, 240);
    ctx.lineTo(wbCanvas.width - 42, 240);
    ctx.stroke();

    ctx.fillStyle = isDaylight ? '#332945' : '#E2D9F3';
    ctx.font = '500 26px Arial, sans-serif';
    const nextY = wrapCanvasText(
      ctx,
      entry.definition,
      42,
      290,
      wbCanvas.width - 84,
      36,
      2
    );

    ctx.fillStyle = isDaylight ? '#9333EA' : '#C084FC';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('Example:', 42, Math.max(nextY + 20, 392));
    ctx.fillStyle = isDaylight ? '#1E1B2E' : '#F3E8FF';
    ctx.font = 'italic 24px Arial, sans-serif';
    wrapCanvasText(
      ctx,
      `"${entry.example}"`,
      160,
      Math.max(nextY + 20, 392),
      wbCanvas.width - 202,
      34,
      2
    );

    wbTex.needsUpdate = true;
  };

  const updateLaptopScreen = (
    cefrLevel: CefrLevel,
    studentName: string,
    isDaylight: boolean,
    prefs?: { accent: AccentCode; focusSkill?: string }
  ) => {
    const ctx = laptopCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = isDaylight ? '#FAF7FC' : '#0E0C17';
    ctx.fillRect(0, 0, laptopCanvas.width, laptopCanvas.height);

    const grad = ctx.createLinearGradient(0, 0, laptopCanvas.width, 0);
    grad.addColorStop(0, '#DB2777');
    grad.addColorStop(1, '#9333EA');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, laptopCanvas.width, 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('FLUENTRAVERSE', 24, 34);

    ctx.fillStyle = isDaylight ? '#181424' : '#FDF2F8';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText(`Explorer: ${studentName.slice(0, 18)}`, 24, 104);

    const accentLabel = prefs?.accent === 'en-GB' ? 'UK English' : 'US English';
    const focusLabel = prefs?.focusSkill || 'Interactive Fluency';

    ctx.fillStyle = isDaylight ? '#584B6E' : '#C4B5FD';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText(`Neural Profile: CEFR ${cefrLevel} · ${accentLabel}`, 24, 140);
    ctx.fillText(`Focus: ${focusLabel}`, 24, 174);
    ctx.fillText('Authenticated session & preferences synced.', 24, 206);

    ctx.fillStyle = '#EC4899';
    ctx.fillRect(24, 240, 210, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('IDENTITY VERIFIED', 40, 266);

    laptopTex.needsUpdate = true;
  };

  updateWhiteboard(
    options.initialEntry,
    options.cefrLevel,
    options.initialObjectTitle,
    options.isDaylight
  );
  updateLaptopScreen(options.cefrLevel, options.studentName, options.isDaylight);

  const setIntroRevealProgress = (t: number, isDaylight: boolean) => {
    const clamped = Math.max(0, Math.min(1, t));
    hotPinkTrimMat.emissiveIntensity = 0.04 + clamped * (isDaylight ? 0.35 : 0.65);
    lilacTrimMat.emissiveIntensity = 0.03 + clamped * (isDaylight ? 0.28 : 0.48);
    aiCoreCrystalMat.emissiveIntensity = 0.05 + clamped * 0.72;
    holoRingMat1.opacity = clamped * 0.62;
    holoRingMat2.opacity = clamped * 0.58;
    diagMat.opacity = clamped * 0.86;
    specMat.opacity = clamped * 0.84;
    particleMat.opacity = clamped * (isDaylight ? 0.32 : 0.68);
    pinkAccentLight.intensity = clamped * (isDaylight ? 0.65 : 1.35);
    lilacAccentLight.intensity = clamped * (isDaylight ? 0.55 : 1.15);
    vestibuleLight.intensity = clamped * (isDaylight ? 0.35 : 0.72);
  };

  const characterAnchor = new THREE.Group();
  characterAnchor.position.set(0.95, 0, 0.72);
  characterAnchor.rotation.y = 0.42;
  root.add(characterAnchor);

  const charRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.32, 0.36, 36)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    )
  );
  charRing.rotation.x = -Math.PI / 2;
  charRing.position.set(0, 0.008, 0);
  characterAnchor.add(charRing);

  let activeStudentChar: BuiltFluentraverseCharacter | null = null;
  const setStudentCharacter = (config: FluentraverseCharacterConfig | null) => {
    if (activeStudentChar) {
      characterAnchor.remove(activeStudentChar.root);
      activeStudentChar.dispose();
      activeStudentChar = null;
    }
    if (!config) {
      (charRing.material as THREE.MeshBasicMaterial).opacity = 0;
      return;
    }
    const built = buildFluentraverseCharacter(config, anisotropy);
    characterAnchor.add(built.root);
    activeStudentChar = built;
    (charRing.material as THREE.MeshBasicMaterial).opacity = 0.55;
  };

  const updateCharacterMovement = (
    movement: { forward: boolean; backward: boolean; left: boolean; right: boolean; isRunning: boolean },
    dt: number
  ) => {
    if (!activeStudentChar) return;
    const { forward, backward, left, right, isRunning } = movement;
    const dirX = (right ? 1 : 0) - (left ? 1 : 0);
    const dirZ = (backward ? 1 : 0) - (forward ? 1 : 0);
    const isMoving = dirX !== 0 || dirZ !== 0;

    if (isMoving) {
      const len = Math.hypot(dirX, dirZ);
      const normX = dirX / len;
      const normZ = dirZ / len;
      const speed = isRunning ? 2.6 : 1.35;

      const targetAngle = Math.atan2(normX, normZ);
      let diff = targetAngle - characterAnchor.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      characterAnchor.rotation.y += diff * Math.min(1, dt * 10);

      characterAnchor.position.x = Math.max(
        -2.4,
        Math.min(2.4, characterAnchor.position.x + normX * speed * dt)
      );
      characterAnchor.position.z = Math.max(
        -2.4,
        Math.min(2.4, characterAnchor.position.z + normZ * speed * dt)
      );

      activeStudentChar.setAnimationState(isRunning ? 'run' : 'walk');
    } else {
      activeStudentChar.setAnimationState('idle');
    }
  };

  const animateScene = (nowMs: number, dt: number, sweepLights: boolean) => {
    const sec = nowMs * 0.001;
    globeSpinner.rotation.y += dt * 0.22;
    plantGroup.rotation.z = Math.sin(sec * 1.1) * 0.012;

    if (activeStudentChar) {
      if (activeStudentChar.update) {
        activeStudentChar.update(dt);
      } else {
        activeStudentChar.root.position.y = Math.sin(sec * 1.9) * 0.008;
        activeStudentChar.headGroup.rotation.y = Math.sin(sec * 0.85) * 0.09;
        activeStudentChar.leftArmPivot.rotation.x = Math.sin(sec * 1.6) * 0.035;
        activeStudentChar.rightArmPivot.rotation.x = -Math.sin(sec * 1.6) * 0.035;
      }
    }

    if (Math.abs(doorOpenTarget - doorOpenCurrent) > 0.001) {
      doorOpenCurrent = THREE.MathUtils.damp(doorOpenCurrent, doorOpenTarget, 7.5, dt);
      leftDoorLeaf.position.x = -0.262 - doorOpenCurrent * 0.42;
      rightDoorLeaf.position.x = 0.262 + doorOpenCurrent * 0.42;
    }

    aiCoreCrystal.rotation.y += dt * 0.55;
    aiCoreCrystal.position.y = 1.44 + Math.sin(sec * 1.6) * 0.035;
    holoRing1.rotation.z += dt * 0.45;
    holoRing2.rotation.z -= dt * 0.34;

    if (sweepLights) {
      pinkAccentLight.position.x = -1.7 + Math.sin(sec * 0.7) * 0.55;
      pinkAccentLight.position.z = -1.9 + Math.cos(sec * 0.55) * 0.4;
      lilacAccentLight.position.x = 1.85 + Math.cos(sec * 0.65) * 0.5;
    } else {
      pinkAccentLight.position.set(-1.86, 1.72, -2.05);
      lilacAccentLight.position.set(2.05, 2.05, -0.85);
    }

    const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      const yOffset = ((sec * 0.14 + i * 0.23) % 1.4) - 0.35;
      posAttr.setY(i, baseY[i] + yOffset * 0.25);
    }
    posAttr.needsUpdate = true;
  };

  return {
    root,
    interactiveMeshes,
    interactiveGroups: {
      desk: deskGroup,
      whiteboard: whiteboardGroup,
      bookshelf: bookshelfGroup,
      globe: globeGroup,
      speaker: speakerGroup,
      lamp: lampGroup,
      plant: plantGroup,
      door: doorGroup,
    },
    lampBulbMaterial,
    lampLight,
    pinkAccentLight,
    lilacAccentLight,
    speakerLedMaterial,
    doorLedMaterial,
    globeSpinner,
    plantGroup,
    wallMaterials: [wallMainMat, wallTrimMat],
    floorMaterial,
    windowGlowMaterial,
    setDoorOpen,
    setStudentCharacter,
    updateCharacterMovement,
    characterAnchor,
    setIntroRevealProgress,
    animateScene,
    updateWhiteboard,
    updateLaptopScreen,
    dispose: () => {
      if (activeStudentChar) {
        activeStudentChar.dispose();
        activeStudentChar = null;
      }
      for (const tex of disposableTextures) tex.dispose();
      for (const geo of disposableGeometries) geo.dispose();
      for (const mat of disposableMaterials) mat.dispose();
    },
  };
}

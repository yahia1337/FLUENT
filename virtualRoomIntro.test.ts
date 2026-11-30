import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INTRO_GUIDE_FULL_TEXT,
  INTRO_GUIDE_PHRASES,
  INTRO_ROBOTIC_LINE,
} from './src/components/virtualRoom/fluentraverseAudio';
import {
  extractStudentFirstName,
  normalizeRecognizedCefr,
  resolveStudentLearningPreferences,
} from './src/components/virtualRoom/studentRecognition';

test('Fluentraverse intro scripts match exact required dialogue and phrase structure', () => {
  assert.equal(INTRO_ROBOTIC_LINE, 'Welcome to Fluentraverse.');
  assert.equal(
    INTRO_GUIDE_FULL_TEXT,
    "Welcome, explorer. You've just entered a new kind of learning environment. Here, you won't simply study English. You'll interact, explore, express yourself, and experience real conversations inside an intelligent virtual world. Your journey begins now."
  );
  assert.equal(INTRO_GUIDE_PHRASES.length, 5);
});

test('Fluentraverse audio engine implements two distinct AI voice DSP chains, soundscape, SFX, and safe cleanup', () => {
  const audioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/fluentraverseAudio.ts'),
    'utf8'
  );

  // Voice 1 robotic DSP (ring modulation + comb delay + formant vocoder fallback)
  assert.ok(audioSrc.includes('playRoboticGreeting'));
  assert.ok(audioSrc.includes('playDecodedRoboticBuffer'));
  assert.ok(audioSrc.includes('playRoboticFormantFallback'));
  assert.ok(audioSrc.includes('ringCarrier') && audioSrc.includes('combDelay'));

  // Voice 2 calm AI guide DSP + synchronized phrase progression
  assert.ok(audioSrc.includes('playAiGuideIntro'));
  assert.ok(audioSrc.includes('playDecodedAiGuideBuffer'));
  assert.ok(audioSrc.includes('onPhraseChange'));

  // Soundscape, SFX, zero-overlap & mute controls
  assert.ok(audioSrc.includes('startAmbience'));
  assert.ok(audioSrc.includes('playSystemActivationSfx'));
  assert.ok(audioSrc.includes('playEnterConfirmationSfx'));
  assert.ok(audioSrc.includes('stopActiveVoice'));
  assert.ok(audioSrc.includes('setMuted'));
});

test('VirtualRoomStudio implements all 5 intro scenes, controls, Hot Pink AI Lab lighting, and Three.js safety invariants', () => {
  const studioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VirtualRoomStudio.tsx'),
    'utf8'
  );
  const sceneSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/roomSceneBuilder.ts'),
    'utf8'
  );

  // Intro scenes & UI strings
  assert.ok(studioSrc.includes('scene1_boot'));
  assert.ok(studioSrc.includes('scene2_robot'));
  assert.ok(studioSrc.includes('scene3_guide'));
  assert.ok(studioSrc.includes('scene5_ready'));
  assert.ok(studioSrc.includes('autoplay_gate'));
  assert.ok(studioSrc.includes('Activate Sound &amp; Enter'));
  assert.ok(studioSrc.includes('Skip Intro'));
  assert.ok(studioSrc.includes('Replay Intro'));
  assert.ok(studioSrc.includes('Enter the Experience'));
  assert.ok(studioSrc.includes('Don’t just learn English. Live it.'));
  assert.ok(studioSrc.includes('sessionStorage'));

  // Hot Pink AI Lab colors & holographic elements
  assert.ok(sceneSrc.includes('0xec4899') || sceneSrc.includes('#EC4899'));
  assert.ok(sceneSrc.includes('0xc084fc'));
  assert.ok(sceneSrc.includes('aiCorePylon'));
  assert.ok(sceneSrc.includes('particlePoints'));
  assert.ok(sceneSrc.includes('setIntroRevealProgress'));

  // Three.js reliability & HUD hygiene
  assert.ok(studioSrc.includes('RoomEnvironment'));
  assert.ok(studioSrc.includes('detectSoftwareWebGL'));
  assert.ok(studioSrc.includes('webglcontextlost'));
  assert.ok(studioSrc.includes('builtRoom.dispose()'));
  assert.equal(studioSrc.includes('backdrop-blur'), false, 'Do not use backdrop-blur over WebGL');
  assert.equal(studioSrc.includes('animate-pulse'), false, 'Do not use pulsating dots');
});

test('Server TTS route validates optional voicePersona without breaking existing TTS clients', () => {
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes("rawPersona === 'robotic_alien' || rawPersona === 'ai_guide'"));
  assert.ok(serverSrc.includes('voicePersona?: IntroVoicePersona'));
});

test('Virtual Room includes interactive 3D Airlock Lab Door with camera preset, SFX, and UI toggle', () => {
  const dataSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/virtualRoomData.ts'),
    'utf8'
  );
  const sceneSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/roomSceneBuilder.ts'),
    'utf8'
  );
  const audioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/fluentraverseAudio.ts'),
    'utf8'
  );
  const studioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VirtualRoomStudio.tsx'),
    'utf8'
  );

  assert.ok(dataSrc.includes("'door'"));
  assert.ok(dataSrc.includes('Airlock Lab Door'));
  assert.ok(sceneSrc.includes('doorGroup'));
  assert.ok(sceneSrc.includes('setDoorOpen'));
  assert.ok(sceneSrc.includes('doorLedMaterial'));
  assert.ok(audioSrc.includes('playDoorToggleSfx'));
  assert.ok(studioSrc.includes('toggleDoor'));
  assert.ok(studioSrc.includes("openDoor ? 'Close Door' : 'Open Door'") || studioSrc.includes("doorOpen ? 'Close Door' : 'Open Door'"));
  assert.ok(studioSrc.includes('builtRoom.doorLedMaterial'));
});

test('Automatic Student Recognition extracts names, normalizes CEFR levels, and resolves stored Fluentra preferences', () => {
  assert.equal(extractStudentFirstName('Sarah Jenkins', 'sarah@example.com'), 'Sarah');
  assert.equal(extractStudentFirstName('', 'nadia.ali@example.com'), 'Nadia');

  assert.equal(normalizeRecognizedCefr('a2'), 'A2');
  assert.equal(normalizeRecognizedCefr('C1'), 'C1');
  assert.equal(normalizeRecognizedCefr('invalid', 'B2'), 'B2');

  const prefs = resolveStudentLearningPreferences({
    profile: { uid: 'stu_1', leaderboardOptIn: true },
    themePreference: 'light',
    virtualRoomPrefs: {},
    coachSnapshot: null,
    savedTopics: ['Job Interviews', 'Academic Vocabulary'],
    speakingSessions: [
      {
        id: 'spk_1',
        sessionId: 'spk_1',
        studentId: 'stu_1',
        studentUid: 'stu_1',
        studentName: 'Sarah Jenkins',
        teacherId: '',
        scenarioId: 'sc_1',
        scenarioTitle: 'Job Interview Practice',
        scenarioType: 'job_interview',
        cefrLevel: 'B2',
        accent: 'en-GB',
        turnsCount: 4,
        duration: 180,
        grammarScore: 84,
        vocabularyScore: 82,
        pronunciationScore: 80,
        fluencyScore: 85,
        overallScore: 83,
        summaryFeedback: 'Great pace.',
        feedback: 'Keep practicing.',
        transcript: 'Hello',
        status: 'completed',
        requestId: 'req_1',
        xpEarned: 35,
      },
    ],
    progressRecords: [],
    vocabWords: [
      {
        id: 'voc_1',
        studentId: 'stu_1',
        term: 'resilient',
        partOfSpeech: 'adjective',
        definition: 'Able to recover quickly.',
        example: 'She stayed resilient.',
        cefrLevel: 'B2',
        masteryLevel: 1,
        nextReviewDate: '2025-01-01',
      },
    ],
    writingSubmissions: [],
    assignments: [],
  });

  assert.equal(prefs.accent, 'en-GB');
  assert.equal(prefs.accentSource, 'speaking_session');
  assert.equal(prefs.roomMood, 'daylight');
  assert.equal(prefs.roomMoodSource, 'fluentra_theme');
  assert.equal(prefs.focusSkill, 'Vocabulary');
  assert.equal(prefs.recommendedObjectId, 'bookshelf');
  assert.equal(prefs.dueVocabCount, 1);
  assert.equal(prefs.leaderboardOptIn, true);
  assert.ok(prefs.preferredTopics.includes('Job Interviews'));

  const recognitionSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/studentRecognition.ts'),
    'utf8'
  );
  const studioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VirtualRoomStudio.tsx'),
    'utf8'
  );
  assert.ok(recognitionSrc.includes('auth.currentUser'));
  assert.ok(recognitionSrc.includes("doc(db, 'users', trustedUid)"));
  assert.ok(recognitionSrc.includes('handleFirestoreError'));
  assert.ok(studioSrc.includes('recognizeAuthenticatedStudent'));
  assert.ok(studioSrc.includes('Automatic Student Recognition'));
});

test('VirtualRoomStudio transforms Create Your Fluentraverse into Character Creation Studio entry without modifying landing page', () => {
  const landingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/LandingView.tsx'),
    'utf8'
  );
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const studioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VirtualRoomStudio.tsx'),
    'utf8'
  );

  assert.ok(!landingSrc.includes('Create Your Fluentraverse'));
  assert.ok(!landingSrc.includes('onEnterFluentraverse'));
  assert.ok(!landingSrc.includes("'/dashboard/virtual-room'"));
  assert.ok(!appSrc.includes('onEnterFluentraverse'));

  const afterIntroIdx = studioSrc.indexOf('{!inIntro && (');
  const btnIdx = studioSrc.lastIndexOf('Create Your Fluentraverse');
  const labEndIdx = studioSrc.lastIndexOf('</section>');
  assert.ok(afterIntroIdx !== -1 && btnIdx !== -1 && labEndIdx !== -1);
  assert.ok(afterIntroIdx < btnIdx && btnIdx < labEndIdx);

  assert.ok(studioSrc.includes('<CharacterCreationStudio'));
  assert.ok(studioSrc.includes('setStudioOpen(true)'));
  assert.ok(studioSrc.includes('Edit Character'));
  assert.ok(studioSrc.includes('getFluentraverseCharacter'));
  assert.ok(studioSrc.includes('saveFluentraverseCharacter'));
  assert.ok(studioSrc.includes('setStudentCharacter'));
  assert.equal(studioSrc.includes('backdrop-blur'), false, 'Do not use backdrop-blur over WebGL');
  assert.equal(studioSrc.includes('animate-pulse'), false, 'Do not use pulsating dots');
});

test('Character Creation Studio provides full Male/Female customization catalogs, mix-and-match wardrobe, 3D builder, and US/UK voices', async () => {
  const dataMod = await import('./src/components/virtualRoom/characterData.ts');
  const voiceMod = await import('./src/components/virtualRoom/characterVoice.ts');

  assert.ok(dataMod.SKIN_TONES.length >= 8);
  assert.ok(dataMod.FACE_SHAPES.length >= 6);
  assert.ok(dataMod.EYE_SHAPES.length >= 5);
  assert.ok(dataMod.EYE_COLORS.length >= 8);
  assert.ok(dataMod.EYEBROW_STYLES.length >= 5);
  assert.ok(dataMod.NOSE_SHAPES.length >= 5);
  assert.ok(dataMod.LIP_SHAPES.length >= 5);
  assert.ok(dataMod.EAR_SHAPES.length >= 4);
  assert.ok(dataMod.FACIAL_DETAILS.length >= 6);

  assert.ok(dataMod.HAIR_STYLES.length >= 16);
  assert.ok(dataMod.HAIR_COLORS.length >= 10);
  assert.ok(dataMod.FACIAL_HAIR_OPTIONS.length >= 6);

  // Mix-and-match wardrobe categories
  const topCats = new Set(dataMod.TOP_STYLES.map((t) => t.category));
  assert.deepEqual(
    ['T-Shirts', 'Hoodies', 'Shirts', 'Jackets'].every((c) => topCats.has(c)),
    true
  );
  const botCats = new Set(dataMod.BOTTOM_STYLES.map((b) => b.category));
  assert.deepEqual(
    ['Jeans', 'Trousers', 'Shorts', 'Skirts'].every((c) => botCats.has(c)),
    true
  );
  const shoeCats = new Set(dataMod.SHOE_STYLES.map((s) => s.category));
  assert.deepEqual(
    ['Sneakers', 'Formal', 'Boots'].every((c) => shoeCats.has(c)),
    true
  );
  assert.ok(dataMod.GLASSES_OPTIONS.length >= 6);
  assert.ok(dataMod.WATCH_OPTIONS.length >= 5);
  assert.ok(dataMod.HAT_OPTIONS.length >= 6);
  assert.ok(dataMod.JEWELRY_OPTIONS.length >= 6);
  assert.ok(dataMod.BAG_OPTIONS.length >= 5);

  // Voice profiles across Male/Female and US/UK accents
  const usMale = dataMod.CHARACTER_VOICE_PROFILES.some(
    (v) => v.gender === 'male' && v.accent === 'en-US'
  );
  const ukMale = dataMod.CHARACTER_VOICE_PROFILES.some(
    (v) => v.gender === 'male' && v.accent === 'en-GB'
  );
  const usFemale = dataMod.CHARACTER_VOICE_PROFILES.some(
    (v) => v.gender === 'female' && v.accent === 'en-US'
  );
  const ukFemale = dataMod.CHARACTER_VOICE_PROFILES.some(
    (v) => v.gender === 'female' && v.accent === 'en-GB'
  );
  assert.ok(usMale && ukMale && usFemale && ukFemale);

  // Browser voice matcher picks matching accent & gender cleanly
  const mockVoices = [
    { name: 'Microsoft Guy Online (Natural) - English (United States)', lang: 'en-US' },
    { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Google UK English Female', lang: 'en-GB' },
    { name: 'Samantha', lang: 'en-US' },
  ];
  const ukFemaleProfile = dataMod.CHARACTER_VOICE_PROFILES.find(
    (v) => v.gender === 'female' && v.accent === 'en-GB'
  )!;
  const picked = voiceMod.pickBrowserVoiceForProfile(mockVoices, ukFemaleProfile);
  assert.equal(picked?.name, 'Google UK English Female');

  // Randomize & progress indicator
  const randFemale = dataMod.createRandomizedCharacterConfig('female');
  assert.equal(randFemale.gender, 'female');
  assert.equal(randFemale.facialHair, 'none');
  const prog = dataMod.computeCharacterCreationProgress(
    new Set(['face', 'hair', 'clothing', 'accessories', 'voice']),
    randFemale
  );
  assert.equal(prog.percent, 100);

  // UI, 3D scene builder & backend voice allowlist verification
  const charStudioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/CharacterCreationStudio.tsx'),
    'utf8'
  );
  const charBuilderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/characterSceneBuilder.ts'),
    'utf8'
  );
  const roomBuilderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/virtualRoom/roomSceneBuilder.ts'),
    'utf8'
  );
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');

  assert.ok(charStudioSrc.includes('OrbitControls'));
  assert.ok(charStudioSrc.includes('Save Character'));
  assert.ok(charStudioSrc.includes('Randomize'));
  assert.ok(charStudioSrc.includes('Reset'));
  assert.ok(charStudioSrc.includes('Preview'));
  assert.equal(charStudioSrc.includes('backdrop-blur'), false);
  assert.equal(charStudioSrc.includes('animate-pulse'), false);

  assert.ok(charBuilderSrc.includes('buildFluentraverseCharacter'));
  assert.ok(charBuilderSrc.includes('skinMaterial'));
  assert.ok(roomBuilderSrc.includes('setStudentCharacter'));
  assert.ok(serverSrc.includes('ALLOWED_CHARACTER_VOICE_NAMES'));
  assert.ok(serverSrc.includes('characterVoiceName'));
});





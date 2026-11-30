import {
  AccentCode,
  CefrLevel,
  FillInGapExercise,
  MaterialCategory,
  QuizQuestion,
  SpeakingScenarioType,
  SpeakingSessionStatus,
  TrueFalseQuestion,
  VocabPartOfSpeech,
  VocabularyNote,
  WritingType,
} from '../types';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules schema boundaries
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const OPTIONAL_ID_PATTERN = /^[a-zA-Z0-9_-]*$/;
export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const VALID_CEFR_LEVELS: ReadonlySet<CefrLevel> = new Set([
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
]);

export const VALID_ACCENTS: ReadonlySet<AccentCode> = new Set([
  'en-US',
  'en-GB',
]);

export const VALID_MATERIAL_CATEGORIES: ReadonlySet<MaterialCategory> = new Set([
  'listening',
  'reading',
  'writing',
  'grammar',
  'vocabulary',
  'assessment',
]);

export const VALID_WRITING_TYPES: ReadonlySet<WritingType> = new Set([
  'daily_challenge',
  'paragraph',
  'essay',
  'email',
  'story',
  'general',
]);

export const VALID_SPEAKING_TYPES: ReadonlySet<SpeakingScenarioType> = new Set([
  'everyday',
  'real_life',
  'job_interview',
  'challenge',
  'pronunciation',
]);

export const VALID_VOCAB_POS: ReadonlySet<VocabPartOfSpeech> = new Set([
  'noun',
  'verb',
  'adjective',
  'adverb',
  'idiom',
  'phrasal_verb',
]);

export const VALID_SPEAKING_STATUSES: ReadonlySet<SpeakingSessionStatus> =
  new Set(['completed', 'failed', 'interrupted']);

export const VALID_GAME_MODES: ReadonlySet<'classic' | 'timed' | 'mastery'> =
  new Set(['classic', 'timed', 'mastery']);

export const LIMITS = {
  ID_MAX: 128,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  TITLE_MIN: 2,
  TITLE_MAX: 120,
  SUMMARY_MIN: 5,
  SUMMARY_MAX: 500,
  LESSON_BODY_MIN: 10,
  LESSON_BODY_MAX: 8000,
  AUDIO_SCRIPT_MAX: 8000,
  AUDIO_URL_MAX: 500,
  WRITING_PROMPT_MAX: 2000,
  RESPONSE_TEXT_MIN: 10,
  RESPONSE_TEXT_MAX: 10000,
  DUE_DATE_MIN: 4,
  DUE_DATE_MAX: 40,
  TEACHER_NOTE_MAX: 600,
  TEACHER_FEEDBACK_MAX: 1000,
  WRITING_FEEDBACK_MAX: 2000,
  SPEAKING_SUMMARY_MAX: 1500,
  SPEAKING_FEEDBACK_MAX: 2000,
  SPEAKING_TRANSCRIPT_MAX: 8000,
  SPEAKING_DURATION_MAX: 14400,
  TOPIC_MAX: 60,
  EXAMPLES_MAX: 20,
  QUIZ_MAX: 20,
  GAPS_MAX: 15,
  VOCAB_NOTES_MAX: 20,
  TF_MAX: 15,
  LAST_ACTIVE_DATE_MAX: 16,
  CLAIMED_CHALLENGES_MAX: 100,
  VOCAB_TERM_MAX: 80,
  VOCAB_TEXT_MIN: 2,
  VOCAB_TEXT_MAX: 500,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, LIMITS.ID_MAX);
  return cleaned || `id_${Date.now()}`;
}

export function createIdempotencyKey(prefix = 'req'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'req';
  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return `${safePrefix}_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function clampString(value: string, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

export function isValidIdString(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= LIMITS.ID_MAX &&
    ID_PATTERN.test(id)
  );
}

export function requireValidId(raw: unknown, fieldName: string): string {
  if (typeof raw !== 'string') {
    throw new Error(`Invalid ${fieldName}: expected a valid ID string.`);
  }
  const trimmed = raw.trim();
  if (!isValidIdString(trimmed)) {
    throw new Error(
      `Invalid ${fieldName}: must be 1-${LIMITS.ID_MAX} alphanumeric, underscore, or hyphen characters.`
    );
  }
  return trimmed;
}

export function requireOptionalId(raw: unknown, fieldName: string): string {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string') {
    throw new Error(`Invalid ${fieldName}: expected string.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length > LIMITS.ID_MAX || !OPTIONAL_ID_PATTERN.test(trimmed)) {
    throw new Error(`Invalid ${fieldName}: contains disallowed characters or exceeds ${LIMITS.ID_MAX} chars.`);
  }
  return trimmed;
}

export function requireValidCefr(level: unknown, fieldName = 'CEFR level'): CefrLevel {
  if (typeof level !== 'string' || !VALID_CEFR_LEVELS.has(level as CefrLevel)) {
    throw new Error(
      `Invalid ${fieldName}: must be one of A1, A2, B1, B2, C1, or C2.`
    );
  }
  return level as CefrLevel;
}

export function requireValidAccent(accent: unknown): AccentCode {
  if (typeof accent !== 'string' || !VALID_ACCENTS.has(accent as AccentCode)) {
    throw new Error('Invalid accent: must be en-US or en-GB.');
  }
  return accent as AccentCode;
}

export function requireValidCategory(category: unknown): MaterialCategory {
  if (
    typeof category !== 'string' ||
    !VALID_MATERIAL_CATEGORIES.has(category as MaterialCategory)
  ) {
    throw new Error('Invalid material category.');
  }
  return category as MaterialCategory;
}

export function requireValidWritingType(writingType: unknown): WritingType {
  if (
    typeof writingType !== 'string' ||
    !VALID_WRITING_TYPES.has(writingType as WritingType)
  ) {
    throw new Error('Invalid writing type.');
  }
  return writingType as WritingType;
}

export function requireValidSpeakingType(
  scenarioType: unknown
): SpeakingScenarioType {
  if (
    typeof scenarioType !== 'string' ||
    !VALID_SPEAKING_TYPES.has(scenarioType as SpeakingScenarioType)
  ) {
    throw new Error('Invalid speaking session type.');
  }
  return scenarioType as SpeakingScenarioType;
}

export function requireValidSpeakingStatus(
  status: unknown
): SpeakingSessionStatus {
  if (
    typeof status !== 'string' ||
    !VALID_SPEAKING_STATUSES.has(status as SpeakingSessionStatus)
  ) {
    throw new Error(
      'Invalid speaking session status: must be completed, failed, or interrupted.'
    );
  }
  return status as SpeakingSessionStatus;
}

export function isNetworkOrOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  if (
    code.includes('unavailable') ||
    code.includes('network-request-failed') ||
    code.includes('deadline-exceeded')
  ) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('timed out') ||
    msg.includes('unavailable') ||
    msg.includes('could not reach cloud firestore')
  );
}

export function requireValidVocabPos(pos: unknown): VocabPartOfSpeech {
  if (typeof pos !== 'string' || !VALID_VOCAB_POS.has(pos as VocabPartOfSpeech)) {
    throw new Error('Invalid part of speech.');
  }
  return pos as VocabPartOfSpeech;
}

export function requireValidGameMode(
  mode: unknown
): 'classic' | 'timed' | 'mastery' {
  if (
    typeof mode !== 'string' ||
    !VALID_GAME_MODES.has(mode as 'classic' | 'timed' | 'mastery')
  ) {
    throw new Error('Invalid game mode: must be classic, timed, or mastery.');
  }
  return mode as 'classic' | 'timed' | 'mastery';
}

export function requireStringInBounds(
  raw: unknown,
  fieldName: string,
  minLen: number,
  maxLen: number
): string {
  if (typeof raw !== 'string') {
    throw new Error(`Invalid ${fieldName}: expected text.`);
  }
  const cleaned = raw.trim().slice(0, maxLen);
  if (cleaned.length < minLen) {
    throw new Error(
      `${fieldName} must be at least ${minLen} character${minLen === 1 ? '' : 's'}.`
    );
  }
  return cleaned;
}

export function requireValidEmail(raw: unknown, fieldName = 'email'): string {
  const email = requireStringInBounds(
    raw,
    fieldName,
    LIMITS.EMAIL_MIN,
    LIMITS.EMAIL_MAX
  );
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error(`Invalid ${fieldName} format.`);
  }
  return email;
}

export function requireSafeAudioUrl(raw: unknown): string {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string') {
    throw new Error('Invalid audioUrl: expected URL string.');
  }
  const cleaned = raw.trim();
  if (cleaned.length > LIMITS.AUDIO_URL_MAX) {
    throw new Error(`Invalid audioUrl: exceeds ${LIMITS.AUDIO_URL_MAX} characters.`);
  }
  if (/^(data|blob):/i.test(cleaned)) {
    throw new Error('Audio files must be stored in Firebase Storage, not embedded directly inside Firestore documents.');
  }
  return cleaned;
}

export function requireFiniteIntInRange(
  val: unknown,
  fieldName: string,
  min: number,
  max: number
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new Error(`Invalid ${fieldName}: must be a finite number.`);
  }
  const rounded = Math.round(val);
  if (rounded < min || rounded > max) {
    throw new Error(
      `Invalid ${fieldName}: must be between ${min} and ${max}.`
    );
  }
  return rounded;
}

export function requireDateKey(raw: unknown, fieldName = 'date'): string {
  if (typeof raw !== 'string' || !DATE_KEY_PATTERN.test(raw.trim())) {
    throw new Error(`Invalid ${fieldName}: expected YYYY-MM-DD format.`);
  }
  return raw.trim();
}

export function validateQuizQuestions(items: unknown): QuizQuestion[] {
  if (!Array.isArray(items)) {
    throw new Error('Invalid quizQuestions: expected an array.');
  }
  return items.slice(0, LIMITS.QUIZ_MAX).map((q, idx) => {
    if (!q || typeof q !== 'object') {
      throw new Error(`Malformed quiz question at index ${idx}.`);
    }
    const rec = q as Record<string, unknown>;
    const prompt = requireStringInBounds(
      rec.prompt,
      `quiz question ${idx + 1} prompt`,
      2,
      500
    );
    if (!Array.isArray(rec.options) || rec.options.length < 2) {
      throw new Error(
        `Quiz question ${idx + 1} must include at least 2 answer options.`
      );
    }
    const options = rec.options
      .map((opt) => clampString(String(opt ?? ''), 300))
      .filter(Boolean)
      .slice(0, 6);
    if (options.length < 2) {
      throw new Error(
        `Quiz question ${idx + 1} must include at least 2 non-empty options.`
      );
    }
    const correctIndex = requireFiniteIntInRange(
      rec.correctIndex,
      `quiz question ${idx + 1} correctIndex`,
      0,
      options.length - 1
    );
    return {
      id: isValidIdString(String(rec.id || '')) ? String(rec.id) : `q-${idx + 1}`,
      prompt,
      options,
      correctIndex,
      explanation: clampString(String(rec.explanation ?? ''), 500),
      ...(typeof rec.audioClip === 'string' && rec.audioClip.trim()
        ? { audioClip: clampString(rec.audioClip, 300) }
        : {}),
    };
  });
}

export function validateFillInGaps(items: unknown): FillInGapExercise[] {
  if (!Array.isArray(items)) {
    throw new Error('Invalid fillInGaps: expected an array.');
  }
  return items.slice(0, LIMITS.GAPS_MAX).map((g, idx) => {
    if (!g || typeof g !== 'object') {
      throw new Error(`Malformed fill-in-the-gap item at index ${idx}.`);
    }
    const rec = g as Record<string, unknown>;
    const answer = requireStringInBounds(
      rec.answer,
      `gap exercise ${idx + 1} answer`,
      1,
      120
    );
    return {
      id: isValidIdString(String(rec.id || '')) ? String(rec.id) : `gap-${idx + 1}`,
      sentenceBefore: clampString(String(rec.sentenceBefore ?? ''), 400),
      sentenceAfter: clampString(String(rec.sentenceAfter ?? ''), 400),
      answer,
      hint: clampString(String(rec.hint ?? ''), 300),
      audioPrompt: clampString(String(rec.audioPrompt ?? ''), 600),
    };
  });
}

export function validateVocabularyNotes(items: unknown): VocabularyNote[] {
  if (!Array.isArray(items)) {
    throw new Error('Invalid vocabularyNotes: expected an array.');
  }
  return items.slice(0, LIMITS.VOCAB_NOTES_MAX).map((v, idx) => {
    if (!v || typeof v !== 'object') {
      throw new Error(`Malformed vocabulary note at index ${idx}.`);
    }
    const rec = v as Record<string, unknown>;
    return {
      term: requireStringInBounds(rec.term, `vocabulary term ${idx + 1}`, 1, 80),
      partOfSpeech: clampString(String(rec.partOfSpeech ?? 'noun'), 40) || 'noun',
      definition: requireStringInBounds(
        rec.definition,
        `vocabulary definition ${idx + 1}`,
        2,
        400
      ),
      example: clampString(String(rec.example ?? ''), 400),
    };
  });
}

export function validateTrueFalseQuestions(items: unknown): TrueFalseQuestion[] {
  if (!Array.isArray(items)) {
    throw new Error('Invalid trueFalseQuestions: expected an array.');
  }
  return items.slice(0, LIMITS.TF_MAX).map((tf, idx) => {
    if (!tf || typeof tf !== 'object') {
      throw new Error(`Malformed true/false question at index ${idx}.`);
    }
    const rec = tf as Record<string, unknown>;
    if (typeof rec.isTrue !== 'boolean') {
      throw new Error(`True/false question ${idx + 1} requires boolean isTrue.`);
    }
    return {
      id: isValidIdString(String(rec.id || '')) ? String(rec.id) : `tf-${idx + 1}`,
      statement: requireStringInBounds(
        rec.statement,
        `true/false statement ${idx + 1}`,
        3,
        400
      ),
      isTrue: rec.isTrue,
      explanation: clampString(String(rec.explanation ?? ''), 400),
    };
  });
}

export const BOOTSTRAP_TEACHER_EMAIL = 'guys26166@gmail.com';

export const VALID_CHARACTER_GENDERS = new Set(['male', 'female']);
export const VALID_CHARACTER_SKIN_TONES = new Set([
  'porcelain', 'ivory', 'peach', 'olive', 'caramel', 'chestnut', 'espresso', 'obsidian',
]);
export const VALID_CHARACTER_FACE_SHAPES = new Set([
  'oval', 'square', 'round', 'heart', 'diamond', 'chiseled',
]);
export const VALID_CHARACTER_EYE_SHAPES = new Set([
  'almond', 'round', 'hooded', 'upturned', 'wide',
]);
export const VALID_CHARACTER_EYE_COLORS = new Set([
  'dark_brown', 'amber', 'hazel', 'emerald', 'ocean_blue', 'steel_gray', 'violet', 'ice_blue',
]);
export const VALID_CHARACTER_EYEBROWS = new Set([
  'natural', 'arched', 'straight', 'thick', 'sharp',
]);
export const VALID_CHARACTER_NOSE_SHAPES = new Set([
  'classic', 'button', 'aquiline', 'broad', 'refined',
]);
export const VALID_CHARACTER_LIP_SHAPES = new Set([
  'balanced', 'full', 'thin', 'cupid', 'wide',
]);
export const VALID_CHARACTER_LIP_TINTS = new Set([
  'natural', 'rose', 'berry', 'coral', 'mocha',
]);
export const VALID_CHARACTER_EAR_SHAPES = new Set([
  'standard', 'small', 'pointed', 'gauged',
]);
export const VALID_CHARACTER_FACIAL_DETAILS = new Set([
  'none', 'freckles', 'beauty_mark', 'freckles_blush', 'scar', 'cyber_mark',
]);
export const VALID_CHARACTER_HAIR_STYLES = new Set([
  'buzz_cut', 'high_fade', 'taper_crop', 'spiky_textured', 'pixie_cut', 'side_part',
  'curly_afro', 'wavy_bob', 'messy_curls', 'curtain_bangs', 'textured_pompadour',
  'long_straight', 'long_wavy', 'high_ponytail', 'twin_braids', 'dreadlocks_tied',
]);
export const VALID_CHARACTER_HAIR_COLORS = new Set([
  'jet_black', 'espresso_brown', 'chestnut', 'honey_blonde', 'platinum',
  'auburn_copper', 'burgundy', 'neon_pink', 'electric_lilac', 'cyber_teal',
]);
export const VALID_CHARACTER_FACIAL_HAIR = new Set([
  'none', 'stubble', 'goatee', 'trimmed_beard', 'full_beard', 'mustache',
]);
export const VALID_CHARACTER_TOP_STYLES = new Set([
  'tshirt_crew', 'tshirt_graphic', 'hoodie_pullover', 'hoodie_zip',
  'shirt_oxford', 'shirt_polo', 'jacket_bomber', 'jacket_blazer', 'jacket_leather',
]);
export const VALID_CHARACTER_BOTTOM_STYLES = new Set([
  'jeans_slim', 'jeans_relaxed', 'trousers_tailored', 'trousers_cargo',
  'shorts_chino', 'shorts_athletic', 'skirt_pleated', 'skirt_pencil',
]);
export const VALID_CHARACTER_SHOE_STYLES = new Set([
  'sneakers_runner', 'sneakers_hightop', 'formal_oxford', 'formal_loafer',
  'boots_chelsea', 'boots_combat',
]);
export const VALID_CHARACTER_GARMENT_COLORS = new Set([
  'obsidian', 'slate_navy', 'cloud_white', 'royal_blue', 'hot_pink',
  'soft_lilac', 'emerald_teal', 'crimson', 'warm_sand', 'olive_drab',
]);
export const VALID_CHARACTER_GLASSES = new Set([
  'none', 'round_wire', 'wayfarer', 'aviator', 'visor_holo', 'cat_eye',
]);
export const VALID_CHARACTER_WATCHES = new Set([
  'none', 'classic_leather', 'smart_chrono', 'gold_link', 'neon_band',
]);
export const VALID_CHARACTER_HATS = new Set([
  'none', 'baseball_cap', 'beanie', 'fedora', 'beret', 'headset_lab',
]);
export const VALID_CHARACTER_JEWELRY = new Set([
  'none', 'silver_chain', 'gold_pendant', 'pearl_studs', 'hoop_earrings', 'layered_rings',
]);
export const VALID_CHARACTER_BAGS = new Set([
  'none', 'backpack', 'crossbody', 'tote', 'tech_sling',
]);
export const VALID_CHARACTER_VOICES = new Set([
  'us_male_warm', 'us_male_crisp', 'us_female_bright', 'us_female_calm',
  'uk_male_scholar', 'uk_male_upbeat', 'uk_female_poised', 'uk_female_lively',
]);

function requireEnumField<T extends string>(
  val: unknown,
  allowed: ReadonlySet<string>,
  fieldName: string
): T {
  if (typeof val !== 'string' || !allowed.has(val)) {
    throw new Error(`Invalid character ${fieldName}.`);
  }
  return val as T;
}

export function validateFluentraverseCharacterConfig(
  raw: Record<string, unknown>
): import('../types').FluentraverseCharacterConfig {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid character configuration.');
  }
  const gender = requireEnumField<import('../types').CharacterGender>(
    raw.gender,
    VALID_CHARACTER_GENDERS,
    'gender'
  );
  const facialHairRaw =
    gender === 'female'
      ? 'none'
      : requireEnumField<import('../types').CharacterFacialHairId>(
          raw.facialHair,
          VALID_CHARACTER_FACIAL_HAIR,
          'facialHair'
        );

  return {
    gender,
    skinTone: requireEnumField(raw.skinTone, VALID_CHARACTER_SKIN_TONES, 'skinTone'),
    faceShape: requireEnumField(raw.faceShape, VALID_CHARACTER_FACE_SHAPES, 'faceShape'),
    eyeShape: requireEnumField(raw.eyeShape, VALID_CHARACTER_EYE_SHAPES, 'eyeShape'),
    eyeColor: requireEnumField(raw.eyeColor, VALID_CHARACTER_EYE_COLORS, 'eyeColor'),
    eyebrowStyle: requireEnumField(raw.eyebrowStyle, VALID_CHARACTER_EYEBROWS, 'eyebrowStyle'),
    noseShape: requireEnumField(raw.noseShape, VALID_CHARACTER_NOSE_SHAPES, 'noseShape'),
    lipShape: requireEnumField(raw.lipShape, VALID_CHARACTER_LIP_SHAPES, 'lipShape'),
    lipTint: requireEnumField(raw.lipTint, VALID_CHARACTER_LIP_TINTS, 'lipTint'),
    earShape: requireEnumField(raw.earShape, VALID_CHARACTER_EAR_SHAPES, 'earShape'),
    facialDetail: requireEnumField(raw.facialDetail, VALID_CHARACTER_FACIAL_DETAILS, 'facialDetail'),
    hairStyle: requireEnumField(raw.hairStyle, VALID_CHARACTER_HAIR_STYLES, 'hairStyle'),
    hairColor: requireEnumField(raw.hairColor, VALID_CHARACTER_HAIR_COLORS, 'hairColor'),
    facialHair: facialHairRaw,
    topStyle: requireEnumField(raw.topStyle, VALID_CHARACTER_TOP_STYLES, 'topStyle'),
    topColor: requireEnumField(raw.topColor, VALID_CHARACTER_GARMENT_COLORS, 'topColor'),
    bottomStyle: requireEnumField(raw.bottomStyle, VALID_CHARACTER_BOTTOM_STYLES, 'bottomStyle'),
    bottomColor: requireEnumField(raw.bottomColor, VALID_CHARACTER_GARMENT_COLORS, 'bottomColor'),
    shoeStyle: requireEnumField(raw.shoeStyle, VALID_CHARACTER_SHOE_STYLES, 'shoeStyle'),
    shoeColor: requireEnumField(raw.shoeColor, VALID_CHARACTER_GARMENT_COLORS, 'shoeColor'),
    glasses: requireEnumField(raw.glasses, VALID_CHARACTER_GLASSES, 'glasses'),
    watch: requireEnumField(raw.watch, VALID_CHARACTER_WATCHES, 'watch'),
    hat: requireEnumField(raw.hat, VALID_CHARACTER_HATS, 'hat'),
    jewelry: requireEnumField(raw.jewelry, VALID_CHARACTER_JEWELRY, 'jewelry'),
    bag: requireEnumField(raw.bag, VALID_CHARACTER_BAGS, 'bag'),
    voiceProfileId: requireEnumField(raw.voiceProfileId, VALID_CHARACTER_VOICES, 'voiceProfileId'),
  };
}


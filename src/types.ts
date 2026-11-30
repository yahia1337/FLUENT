export type UserRole = 'student' | 'teacher';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type AccentCode = 'en-US' | 'en-GB';

export type MaterialCategory =
  | 'listening'
  | 'reading'
  | 'writing'
  | 'grammar'
  | 'vocabulary'
  | 'assessment';

export type ReadingTopic =
  | 'Technology'
  | 'Science'
  | 'Education'
  | 'Psychology'
  | 'Society'
  | 'Environment'
  | 'Everyday Life';

export type WritingType =
  | 'daily_challenge'
  | 'paragraph'
  | 'essay'
  | 'email'
  | 'story'
  | 'general';

export type EssayStyle = 'opinion' | 'discussion' | 'argumentative';

export type SpeakingScenarioType =
  | 'everyday'
  | 'real_life'
  | 'job_interview'
  | 'challenge'
  | 'pronunciation';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  audioClip?: string;
}

export interface FillInGapExercise {
  id: string;
  sentenceBefore: string;
  sentenceAfter: string;
  answer: string;
  hint: string;
  audioPrompt: string;
}

export interface VocabularyNote {
  term: string;
  partOfSpeech: string;
  definition: string;
  example: string;
}

export interface TrueFalseQuestion {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  longestStreak?: number;
  lastActiveDate?: string;
  lessonsCompleted: number;
  claimedChallengeIds?: string[];
  leaderboardOptIn?: boolean;
  assignedTeacherId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  longestStreak: number;
  lessonsCompleted: number;
  optedIn: boolean;
  updatedAt?: unknown;
}

export interface XpRankInfo {
  level: number;
  title: string;
  nextTitle: string | null;
  currentXp: number;
  levelMinXp: number;
  nextLevelXp: number | null;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
}

export interface BadgeStatus {
  id: string;
  title: string;
  description: string;
  category: 'streak' | 'listening' | 'speaking' | 'writing' | 'reading' | 'mastery';
  current: number;
  target: number;
  progressPct: number;
  unlocked: boolean;
  metricLabel: string;
}

export interface WeeklyChallengeStatus {
  id: string;
  title: string;
  description: string;
  category: 'listening' | 'speaking' | 'writing' | 'reading' | 'vocabulary' | 'xp';
  current: number;
  target: number;
  progressPct: number;
  bonusXp: number;
  isCompleted: boolean;
  isClaimed: boolean;
}

export type VocabPartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'idiom'
  | 'phrasal_verb';

export interface VocabWord {
  id: string;
  studentId: string;
  term: string;
  partOfSpeech: VocabPartOfSpeech;
  definition: string;
  example: string;
  cefrLevel: CefrLevel;
  masteryLevel: number; // 0 to 5
  nextReviewDate: string; // YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningMaterial {
  id: string;
  title: string;
  category: MaterialCategory;
  cefrLevel: CefrLevel;
  durationMinutes: number;
  summary: string;
  lessonBody: string;
  audioScript: string;
  defaultAccent: AccentCode;
  audioUrl: string;
  writingPrompt: string;
  keyExamples: string[];
  quizQuestions: QuizQuestion[];
  fillInGaps: FillInGapExercise[];
  topic?: string;
  writingType?: WritingType;
  essayStyle?: EssayStyle;
  targetWordRange?: { min: number; max: number };
  vocabularyNotes?: VocabularyNote[];
  trueFalseQuestions?: TrueFalseQuestion[];
  isPublished: boolean;
  teacherId: string;
  teacherName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Assignment {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  materialId: string;
  materialTitle: string;
  dueDate: string;
  status: 'assigned' | 'in_progress' | 'completed';
  score: number;
  maxScore: number;
  teacherNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProgressRecord {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  materialId: string;
  materialTitle: string;
  category: MaterialCategory;
  cefrLevel: CefrLevel;
  status: 'in_progress' | 'completed';
  score: number;
  maxScore: number;
  xpEarned: number;
  answers: number[];
  gapAnswers: string[];
  teacherFeedback: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WritingSubmission {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  materialId: string;
  materialTitle: string;
  cefrLevel: CefrLevel;
  responseText: string;
  wordCount: number;
  status: 'submitted' | 'reviewed';
  score: number;
  teacherFeedback: string;
  writingType?: WritingType;
  aiScore?: number;
  aiFeedbackSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameSession {
  id: string;
  studentId: string;
  mode: 'classic' | 'timed' | 'mastery';
  score: number;
  roundReached: number;
  wordsSolved: number;
  accuracy: number;
  xpEarned: number;
  createdAt?: unknown;
}

export type SpeakingSessionStatus = 'completed' | 'failed' | 'interrupted';

export interface SpeakingSession {
  id: string;
  sessionId: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  teacherId: string;
  scenarioId: string;
  scenarioTitle: string;
  scenarioType: SpeakingScenarioType;
  cefrLevel: CefrLevel;
  accent: AccentCode;
  turnsCount: number;
  duration: number;
  grammarScore: number;
  vocabularyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  overallScore: number;
  summaryFeedback: string;
  feedback: string;
  transcript: string;
  status: SpeakingSessionStatus;
  requestId: string;
  xpEarned: number;
  startedAt?: unknown;
  endedAt?: unknown;
  createdAt?: unknown;
}

export interface SpeakingTurnFeedback {
  assistantReply: string;
  followUpQuestion: string;
  grammarFeedback: string;
  correctedSentence: string;
  vocabularyUpgrade: string;
  pronunciationTip: string;
  grammarScore: number;
  vocabularyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  overallScore: number;
  topicLabel?: string;
}

export interface WebSource {
  title: string;
  url: string;
}

export interface WritingGrammarIssue {
  original: string;
  correction: string;
  reason: string;
  category?: 'grammar' | 'syntax' | 'punctuation' | 'spelling';
}

export interface WritingVocabSuggestion {
  word: string;
  alternatives: string[];
  collocations?: string[];
  formalExpression?: string;
  example: string;
}

export interface WritingRubricScores {
  taskAchievement: number;
  cohesionCoherence: number;
  vocabulary: number;
  grammarAccuracy: number;
}

export interface WritingCohesionFeedback {
  score: number;
  summary: string;
  paragraphFlow: string;
  suggestedTransitions: string[];
}

export interface WritingSentenceImprovement {
  originalSentence: string;
  improvedAcademicSentence: string;
  focusArea: string;
  explanation: string;
}

export interface WritingFormalExpression {
  expression: string;
  usage: string;
  collocation: string;
}

export interface WritingAiAnalysis {
  overallScore: number;
  estimatedCefr: CefrLevel;
  essayStyle?: EssayStyle;
  cefrAdaptationNote?: string;
  rubricScores: WritingRubricScores;
  summaryFeedback: string;
  strengths: string[];
  cohesionFeedback: WritingCohesionFeedback;
  grammarIssues: WritingGrammarIssue[];
  vocabularySuggestions: WritingVocabSuggestion[];
  formalExpressions?: WritingFormalExpression[];
  sentenceImprovements: WritingSentenceImprovement[];
  improvedExcerpt: string;
}

export interface ReadingSynonymItem {
  word: string;
  partOfSpeech: string;
  synonyms: string[];
  advancedAlternatives: string[];
  contextualExample: string;
}

export interface ReadingIdiomItem {
  expression: string;
  kind: 'idiom' | 'phrasal_expression';
  meaning: string;
  relatedExpressions: string[];
  practicalExample: string;
}

export interface ReadingFillerItem {
  expression: string;
  category: 'filler' | 'linker';
  whenToUse: string;
  alternatives: string[];
  levelNote: string;
}

export interface ReadingPassagePrepResponse {
  synonyms: ReadingSynonymItem[];
  idioms: ReadingIdiomItem[];
  smartFillers: ReadingFillerItem[];
  source: 'gemini' | 'passage_lexicon';
}

export type ReadingWordStatus = 'pending' | 'current' | 'correct' | 'difficulty' | 'error';

export interface ReadingWordEval {
  targetWord: string;
  spokenAs: string;
  status: 'correct' | 'difficulty' | 'error';
  note?: string;
}

export interface ReadingGrammarFinding {
  id: string;
  segmentIndex: number;
  kind: 'grammar_mistake' | 'reading_mistake';
  whatLearnerSaid: string;
  correctedVersion: string;
  ruleExplanation: string;
}

export interface ReadingPronunciationFinding {
  id: string;
  segmentIndex: number;
  word: string;
  ipa: string;
  feedback: string;
  severity: 'difficulty' | 'error';
}

export interface ReadingLiveAnalyzeResponse {
  speechDetected: boolean;
  heardTranscript: string;
  pronunciationAccuracy: number | null;
  wordEvaluations: ReadingWordEval[];
  grammarFindings: Omit<ReadingGrammarFinding, 'id' | 'segmentIndex'>[];
  pronunciationFindings: Omit<ReadingPronunciationFinding, 'id' | 'segmentIndex'>[];
  fillerSuggestionUpdate?: {
    triggerReason: string;
    expression: string;
    whenToUse: string;
    alternatives: string[];
  } | null;
}

export type CharacterGender = 'male' | 'female';

export type CharacterSkinToneId =
  | 'porcelain'
  | 'ivory'
  | 'peach'
  | 'olive'
  | 'caramel'
  | 'chestnut'
  | 'espresso'
  | 'obsidian';

export type CharacterFaceShapeId =
  | 'oval'
  | 'square'
  | 'round'
  | 'heart'
  | 'diamond'
  | 'chiseled';

export type CharacterEyeShapeId =
  | 'almond'
  | 'round'
  | 'hooded'
  | 'upturned'
  | 'wide';

export type CharacterEyeColorId =
  | 'dark_brown'
  | 'amber'
  | 'hazel'
  | 'emerald'
  | 'ocean_blue'
  | 'steel_gray'
  | 'violet'
  | 'ice_blue';

export type CharacterEyebrowStyleId =
  | 'natural'
  | 'arched'
  | 'straight'
  | 'thick'
  | 'sharp';

export type CharacterNoseShapeId =
  | 'classic'
  | 'button'
  | 'aquiline'
  | 'broad'
  | 'refined';

export type CharacterLipShapeId =
  | 'balanced'
  | 'full'
  | 'thin'
  | 'cupid'
  | 'wide';

export type CharacterLipTintId =
  | 'natural'
  | 'rose'
  | 'berry'
  | 'coral'
  | 'mocha';

export type CharacterEarShapeId =
  | 'standard'
  | 'small'
  | 'pointed'
  | 'gauged';

export type CharacterFacialDetailId =
  | 'none'
  | 'freckles'
  | 'beauty_mark'
  | 'freckles_blush'
  | 'scar'
  | 'cyber_mark';

export type CharacterHairStyleId =
  | 'buzz_cut'
  | 'high_fade'
  | 'taper_crop'
  | 'spiky_textured'
  | 'pixie_cut'
  | 'side_part'
  | 'curly_afro'
  | 'wavy_bob'
  | 'messy_curls'
  | 'curtain_bangs'
  | 'textured_pompadour'
  | 'long_straight'
  | 'long_wavy'
  | 'high_ponytail'
  | 'twin_braids'
  | 'dreadlocks_tied';

export type CharacterHairColorId =
  | 'jet_black'
  | 'espresso_brown'
  | 'chestnut'
  | 'honey_blonde'
  | 'platinum'
  | 'auburn_copper'
  | 'burgundy'
  | 'neon_pink'
  | 'electric_lilac'
  | 'cyber_teal';

export type CharacterFacialHairId =
  | 'none'
  | 'stubble'
  | 'goatee'
  | 'trimmed_beard'
  | 'full_beard'
  | 'mustache';

export type CharacterTopStyleId =
  | 'tshirt_crew'
  | 'tshirt_graphic'
  | 'hoodie_pullover'
  | 'hoodie_zip'
  | 'shirt_oxford'
  | 'shirt_polo'
  | 'jacket_bomber'
  | 'jacket_blazer'
  | 'jacket_leather';

export type CharacterBottomStyleId =
  | 'jeans_slim'
  | 'jeans_relaxed'
  | 'trousers_tailored'
  | 'trousers_cargo'
  | 'shorts_chino'
  | 'shorts_athletic'
  | 'skirt_pleated'
  | 'skirt_pencil';

export type CharacterShoeStyleId =
  | 'sneakers_runner'
  | 'sneakers_hightop'
  | 'formal_oxford'
  | 'formal_loafer'
  | 'boots_chelsea'
  | 'boots_combat';

export type CharacterGarmentColorId =
  | 'obsidian'
  | 'slate_navy'
  | 'cloud_white'
  | 'royal_blue'
  | 'hot_pink'
  | 'soft_lilac'
  | 'emerald_teal'
  | 'crimson'
  | 'warm_sand'
  | 'olive_drab';

export type CharacterGlassesId =
  | 'none'
  | 'round_wire'
  | 'wayfarer'
  | 'aviator'
  | 'visor_holo'
  | 'cat_eye';

export type CharacterWatchId =
  | 'none'
  | 'classic_leather'
  | 'smart_chrono'
  | 'gold_link'
  | 'neon_band';

export type CharacterHatId =
  | 'none'
  | 'baseball_cap'
  | 'beanie'
  | 'fedora'
  | 'beret'
  | 'headset_lab';

export type CharacterJewelryId =
  | 'none'
  | 'silver_chain'
  | 'gold_pendant'
  | 'pearl_studs'
  | 'hoop_earrings'
  | 'layered_rings';

export type CharacterBagId =
  | 'none'
  | 'backpack'
  | 'crossbody'
  | 'tote'
  | 'tech_sling';

export type CharacterVoiceProfileId =
  | 'us_male_warm'
  | 'us_male_crisp'
  | 'us_female_bright'
  | 'us_female_calm'
  | 'uk_male_scholar'
  | 'uk_male_upbeat'
  | 'uk_female_poised'
  | 'uk_female_lively';

export interface FluentraverseCharacterConfig {
  gender: CharacterGender;
  skinTone: CharacterSkinToneId;
  faceShape: CharacterFaceShapeId;
  eyeShape: CharacterEyeShapeId;
  eyeColor: CharacterEyeColorId;
  eyebrowStyle: CharacterEyebrowStyleId;
  noseShape: CharacterNoseShapeId;
  lipShape: CharacterLipShapeId;
  lipTint: CharacterLipTintId;
  earShape: CharacterEarShapeId;
  facialDetail: CharacterFacialDetailId;
  hairStyle: CharacterHairStyleId;
  hairColor: CharacterHairColorId;
  facialHair: CharacterFacialHairId;
  topStyle: CharacterTopStyleId;
  topColor: CharacterGarmentColorId;
  bottomStyle: CharacterBottomStyleId;
  bottomColor: CharacterGarmentColorId;
  shoeStyle: CharacterShoeStyleId;
  shoeColor: CharacterGarmentColorId;
  glasses: CharacterGlassesId;
  watch: CharacterWatchId;
  hat: CharacterHatId;
  jewelry: CharacterJewelryId;
  bag: CharacterBagId;
  voiceProfileId: CharacterVoiceProfileId;
  avatarUrl?: string;
}

export interface FluentraverseCharacter extends FluentraverseCharacterConfig {
  uid: string;
  displayName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}


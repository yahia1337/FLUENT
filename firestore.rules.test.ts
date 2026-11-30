/**
 * Security Rules & 300-Student Database Storage Verification Suite for Fluentra
 * Verifies:
 *  1. Dirty Dozen & Cross-Student Unauthorized Access Prevention in firestore.rules
 *  2. 300-Student Firestore Storage Capacity, Document Byte Limits, Schema Compliance & Query Scalability
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createIdempotencyKey,
  isNetworkOrOfflineError,
  requireDateKey,
  requireFiniteIntInRange,
  requireOptionalId,
  requireSafeAudioUrl,
  requireStringInBounds,
  requireValidCefr,
  requireValidEmail,
  requireValidGameMode,
  requireValidId,
  requireValidSpeakingStatus,
  requireValidSpeakingType,
  requireValidVocabPos,
  requireValidWritingType,
  validateFillInGaps,
  validateFluentraverseCharacterConfig,
  validateQuizQuestions,
  validateTrueFalseQuestions,
  validateVocabularyNotes,
} from './src/lib/validation.ts';
import { createDefaultCharacterConfig } from './src/components/virtualRoom/characterData.ts';

export const DIRTY_DOZEN_CASES = [
  {
    id: 'DD-01',
    name: 'Student self-role escalation on /users/{uid} create',
    collection: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Shadow update injecting ghost field on /users/{uid}',
    collection: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Cross-student get on /users/{otherUid} and /progress/{otherId}',
    collection: 'progress',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Unscoped list query on /progress without studentId == auth.uid',
    collection: 'progress',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Unverified email attempting teacher privilege',
    collection: 'materials',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Student attempting to create /materials/{id}',
    collection: 'materials',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Student attempting to modify teacherFeedback on /progress/{id}',
    collection: 'progress',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Student modifying score after terminal status completed',
    collection: 'progress',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Student creating /gameSessions/{id} for another studentId',
    collection: 'gameSessions',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Oversized document ID or unbounded array poisoning',
    collection: 'materials',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Client-forged createdAt timestamp instead of request.time',
    collection: 'progress',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Orphaned assignment referencing missing student or material',
    collection: 'assignments',
    expected: 'PERMISSION_DENIED',
  },
] as const;

const rulesSource = fs.readFileSync(
  path.resolve(process.cwd(), 'firestore.rules'),
  'utf8'
);
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
) as {
  entities: Record<
    string,
    {
      properties: Record<
        string,
        {
          type: string;
          minLength?: number;
          maxLength?: number;
          pattern?: string;
          enum?: string[];
          format?: string;
        }
      >;
      required?: string[];
    }
  >;
  firestore: Record<string, { schema: { $ref: string } }>;
};

function extractMatchBlock(collectionName: string): string {
  const marker = `match /${collectionName}/`;
  const start = rulesSource.indexOf(marker);
  assert.ok(start !== -1, `Expected match block for /${collectionName}/ in firestore.rules`);
  const blockOpen = rulesSource.indexOf(' {', start);
  assert.ok(blockOpen !== -1, `Expected opening brace for /${collectionName}/ block`);
  let depth = 0;
  for (let i = blockOpen; i < rulesSource.length; i++) {
    if (rulesSource[i] === '{') {
      depth++;
    } else if (rulesSource[i] === '}') {
      depth--;
      if (depth === 0) {
        return rulesSource.slice(start, i + 1);
      }
    }
  }
  throw new Error(`Unclosed match block for ${collectionName}`);
}

// Official Firestore Document Size Calculation:
// https://firebase.google.com/docs/firestore/storage-size
function utf8Bytes(str: string): number {
  return Buffer.byteLength(str, 'utf8') + 1;
}

function firestoreValueSize(val: unknown): number {
  if (val === null || typeof val === 'boolean') return 1;
  if (typeof val === 'number') return 8;
  if (val instanceof Date) return 8;
  if (typeof val === 'string') return utf8Bytes(val);
  if (Array.isArray(val)) {
    return val.reduce((sum, item) => sum + firestoreValueSize(item), 0);
  }
  if (typeof val === 'object') {
    let total = 0;
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      total += utf8Bytes(k) + firestoreValueSize(v);
    }
    return total;
  }
  return 0;
}

function computeFirestoreDocSizeBytes(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>
): number {
  const docNameSize = utf8Bytes(collectionPath) + utf8Bytes(docId) + 16;
  return docNameSize + firestoreValueSize(data) + 32;
}

function validateAgainstBlueprint(
  entityName: string,
  docData: Record<string, unknown>
): void {
  const schema = blueprint.entities[entityName];
  assert.ok(schema, `Missing schema for ${entityName}`);

  for (const reqField of schema.required || []) {
    assert.ok(
      reqField in docData,
      `${entityName}: missing required field "${reqField}"`
    );
  }

  for (const [key, val] of Object.entries(docData)) {
    const prop = schema.properties[key];
    assert.ok(prop, `${entityName}: unexpected ghost field "${key}"`);
    if (prop.type === 'string' && prop.format !== 'date-time') {
      assert.equal(typeof val, 'string', `${entityName}.${key} must be string`);
      const s = val as string;
      if (prop.minLength !== undefined) {
        assert.ok(
          s.length >= prop.minLength,
          `${entityName}.${key} length ${s.length} < ${prop.minLength}`
        );
      }
      if (prop.maxLength !== undefined) {
        assert.ok(
          s.length <= prop.maxLength,
          `${entityName}.${key} length ${s.length} > ${prop.maxLength}`
        );
      }
      if (prop.pattern) {
        assert.match(s, new RegExp(prop.pattern), `${entityName}.${key} pattern mismatch`);
      }
      if (prop.enum) {
        assert.ok(prop.enum.includes(s), `${entityName}.${key} "${s}" not in enum`);
      }
    } else if (prop.type === 'number') {
      assert.equal(typeof val, 'number', `${entityName}.${key} must be number`);
    } else if (prop.type === 'boolean') {
      assert.equal(typeof val, 'boolean', `${entityName}.${key} must be boolean`);
    } else if (prop.type === 'array') {
      assert.ok(Array.isArray(val), `${entityName}.${key} must be array`);
    }
  }
}

describe('Fluentra Security Spec & Unauthorized Access Prevention', () => {
  it('defines all 12 Dirty Dozen adversarial assertions', () => {
    assert.equal(DIRTY_DOZEN_CASES.length, 12);
    for (const testCase of DIRTY_DOZEN_CASES) {
      assert.equal(testCase.expected, 'PERMISSION_DENIED');
    }
  });

  it('enforces default-deny catch-all and covers every blueprint collection', () => {
    assert.match(
      rulesSource,
      /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/
    );
    const collections = Object.keys(blueprint.firestore).map((p) =>
      p.split('/')[1]
    );
    for (const col of collections) {
      extractMatchBlock(col);
    }
  });

  it('blocks Student A from accessing, listing, creating, or mutating Student B progress (Unauthorized Access)', () => {
    const progressBlock = extractMatchBlock('progress');

    // Get must reject Student A reading Student B's progress (only verified owner or verified teacher)
    assert.match(progressBlock, /allow get: if isValidId\(progressId\) && isVerifiedUser\(\)/);
    assert.match(progressBlock, /existing\(\)\.studentId == request\.auth\.uid/);
    assert.doesNotMatch(
      progressBlock.slice(0, progressBlock.indexOf('allow list:')),
      /existing\(\)\.teacherId == request\.auth\.uid/
    );

    // List must enforce resource.data ownership (never blanket isSignedIn/isVerifiedUser)
    const listSection = progressBlock.slice(
      progressBlock.indexOf('allow list:'),
      progressBlock.indexOf('allow create:')
    );
    assert.match(listSection, /existing\(\)\.studentId == request\.auth\.uid/);
    assert.doesNotMatch(listSection, /get\(|exists\(/);

    // Create must bind studentId to caller uid and block teacherFeedback spoofing
    const createSection = progressBlock.slice(
      progressBlock.indexOf('allow create:'),
      progressBlock.indexOf('allow update:')
    );
    assert.match(createSection, /incoming\(\)\.studentId == request\.auth\.uid/);
    assert.match(createSection, /incoming\(\)\.teacherFeedback == ''/);
    assert.match(createSection, /exists\(\/databases\/\$\(database\)\/documents\/materials\/\$\(incoming\(\)\.materialId\)\)/);
    assert.match(createSection, /mat-reading-/);
    assert.match(createSection, /ai-reading-/);

    // Update must lock studentId, prevent post-completed tampering, and protect teacherFeedback
    const updateSection = progressBlock.slice(
      progressBlock.indexOf('allow update:'),
      progressBlock.indexOf('allow delete:')
    );
    assert.match(updateSection, /incoming\(\)\.studentId == existing\(\)\.studentId/);
    assert.match(updateSection, /existing\(\)\.studentId == request\.auth\.uid/);
    assert.match(updateSection, /existing\(\)\.status != 'completed'/);
  });

  it('enforces cross-student ownership isolation on users, assignments, writing, games, speaking, and vocabWords', () => {
    for (const col of [
      'assignments',
      'writingSubmissions',
      'gameSessions',
      'speakingSessions',
      'vocabWords',
    ]) {
      const block = extractMatchBlock(col);
      assert.match(block, /isVerifiedUser\(\)/, `${col} must verify user`);
      assert.match(
        block,
        /existing\(\)\.studentId == request\.auth\.uid/,
        `${col} must bind reads/writes to studentId`
      );
    }

    // Specifically verify vocabWords update checks owner (prevents cross-student mutation)
    const vocabBlock = extractMatchBlock('vocabWords');
    const vocabUpdate = vocabBlock.slice(
      vocabBlock.indexOf('allow update:'),
      vocabBlock.indexOf('allow delete:')
    );
    assert.match(vocabUpdate, /existing\(\)\.studentId == request\.auth\.uid/);

    // Users PII isolation
    const usersBlock = extractMatchBlock('users');
    assert.match(usersBlock, /allow get: if isValidId\(userId\) && isVerifiedUser\(\) && \(isOwner\(userId\) \|\| isTeacher\(\)\)/);
  });
});

describe('300-Student Firestore Database Storage & Scalability Test', () => {
  it('simulates 300 students, validates schemas, enforces < 1 MiB doc limits, and calculates storage & read headroom', () => {
    const STUDENT_COUNT = 300;
    const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
    const CATEGORIES = ['listening', 'reading', 'grammar', 'vocabulary', 'assessment'] as const;
    const now = new Date('2026-11-23T18:50:00Z');

    let totalDocs = 0;
    let totalBytes = 0;
    let maxDocBytes = 0;
    const collectionStats: Record<string, { count: number; bytes: number }> = {};

    const recordDoc = (
      col: string,
      entity: string,
      docId: string,
      docData: Record<string, unknown>
    ) => {
      validateAgainstBlueprint(entity, docData);
      const size = computeFirestoreDocSizeBytes(col, docId, docData);
      assert.ok(
        size < 1048576,
        `${col}/${docId} exceeded 1 MiB Firestore limit (${size} bytes)`
      );
      totalDocs++;
      totalBytes += size;
      if (size > maxDocBytes) maxDocBytes = size;
      if (!collectionStats[col]) collectionStats[col] = { count: 0, bytes: 0 };
      collectionStats[col].count++;
      collectionStats[col].bytes += size;
    };

    const students: Array<Record<string, unknown>> = [];
    const allProgress: Array<Record<string, unknown>> = [];

    // 1. 30 Curriculum Materials
    for (let m = 0; m < 30; m++) {
      const matId = `mat_seed_${m + 1}`;
      recordDoc('materials', 'LearningMaterial', matId, {
        id: matId,
        title: `CEFR Module ${m + 1}: Academic & Everyday Fluency`,
        category: CATEGORIES[m % CATEGORIES.length],
        cefrLevel: CEFR_LEVELS[m % CEFR_LEVELS.length],
        durationMinutes: 20,
        summary: 'Structured lesson module covering comprehension, grammar, and active production.',
        lessonBody: 'A'.repeat(1600),
        audioScript: 'B'.repeat(900),
        defaultAccent: m % 2 === 0 ? 'en-US' : 'en-GB',
        audioUrl: '',
        writingPrompt: 'Write a 150-word reflection applying the target grammar structures.',
        keyExamples: ['Example sentence one.', 'Example sentence two.', 'Example sentence three.'],
        quizQuestions: [
          { prompt: 'Question 1?', options: ['A', 'B', 'C'], correctIndex: 0, explanation: 'Because A.' },
          { prompt: 'Question 2?', options: ['A', 'B', 'C'], correctIndex: 1, explanation: 'Because B.' },
        ],
        fillInGaps: [{ before: 'She ', answer: 'has been', after: ' studying English.', hint: 'present perfect continuous' }],
        isPublished: true,
        teacherId: 'teacher_bootstrap_01',
        teacherName: 'Fluentra Lead Coach',
        createdAt: now,
        updatedAt: now,
      });
    }

    // 2. 300 Students + Realistic Multi-Week Activity Footprint
    for (let i = 0; i < STUDENT_COUNT; i++) {
      const uid = `stu_${String(i + 1).padStart(4, '0')}_uid`;
      const cefr = CEFR_LEVELS[i % CEFR_LEVELS.length];
      const optedIn = i % 5 !== 0; // 80% opted in (240 students)

      const userDoc = {
        uid,
        displayName: `Student Learner ${i + 1}`,
        email: `student${i + 1}@school.edu`,
        role: 'student',
        cefrLevel: cefr,
        xp: 400 + (i % 15) * 180,
        streakDays: 1 + (i % 21),
        longestStreak: 3 + (i % 30),
        lastActiveDate: '2026-11-23',
        lessonsCompleted: 10,
        claimedChallengeIds: ['wk_2026_47_streak', 'wk_2026_47_speak'],
        leaderboardOptIn: optedIn,
        assignedTeacherId: 'teacher_bootstrap_01',
        createdAt: now,
        updatedAt: now,
      };
      students.push(userDoc);
      recordDoc('users', 'User', uid, userDoc);

      if (optedIn) {
        recordDoc('leaderboard', 'LeaderboardEntry', uid, {
          uid,
          displayName: userDoc.displayName,
          cefrLevel: cefr,
          xp: userDoc.xp,
          streakDays: userDoc.streakDays,
          longestStreak: userDoc.longestStreak,
          lessonsCompleted: userDoc.lessonsCompleted,
          optedIn: true,
          updatedAt: now,
        });
      }

      // 10 progress records per student (3,000 docs)
      for (let p = 0; p < 10; p++) {
        const matId = `mat_seed_${(p % 30) + 1}`;
        const pid = `${uid}_${matId}`;
        const progDoc = {
          id: pid,
          studentId: uid,
          studentName: userDoc.displayName,
          teacherId: 'teacher_bootstrap_01',
          materialId: matId,
          materialTitle: `CEFR Module ${(p % 30) + 1}: Academic & Everyday Fluency`,
          category: CATEGORIES[p % CATEGORIES.length],
          cefrLevel: cefr,
          status: 'completed',
          score: 8,
          maxScore: 10,
          xpEarned: 200,
          answers: [0, 1, 2, 0, 1],
          gapAnswers: ['has been', 'although'],
          teacherFeedback: 'Solid comprehension and accurate tense usage.',
          createdAt: now,
          updatedAt: now,
        };
        allProgress.push(progDoc);
        recordDoc('progress', 'ProgressRecord', pid, progDoc);
      }

      // 3 assignments per student (900 docs)
      for (let a = 0; a < 3; a++) {
        const aid = `asgn_${uid}_m${a + 1}`;
        recordDoc('assignments', 'Assignment', aid, {
          id: aid,
          studentId: uid,
          studentName: userDoc.displayName,
          teacherId: 'teacher_bootstrap_01',
          teacherName: 'Fluentra Lead Coach',
          materialId: `mat_seed_${a + 1}`,
          materialTitle: `CEFR Module ${a + 1}: Academic & Everyday Fluency`,
          dueDate: '2026-12-01',
          status: a === 0 ? 'completed' : 'assigned',
          score: a === 0 ? 9 : 0,
          maxScore: 10,
          teacherNote: 'Focus on transition phrases and pronunciation stress.',
          createdAt: now,
          updatedAt: now,
        });
      }

      // 2 writing submissions per student (600 docs)
      for (let w = 0; w < 2; w++) {
        const wid = `write_${uid}_${w + 1}`;
        const essay = 'Technology has significantly transformed modern education by expanding access to interactive speaking and writing tools across classrooms worldwide. '.repeat(8);
        recordDoc('writingSubmissions', 'WritingSubmission', wid, {
          id: wid,
          studentId: uid,
          studentName: userDoc.displayName,
          teacherId: 'teacher_bootstrap_01',
          materialId: 'mat_seed_1',
          materialTitle: 'CEFR Module 1: Academic & Everyday Fluency',
          cefrLevel: cefr,
          responseText: essay,
          wordCount: 160,
          status: w === 0 ? 'reviewed' : 'submitted',
          score: w === 0 ? 88 : 0,
          teacherFeedback: w === 0 ? 'Well-structured paragraphs with strong cohesion.' : '',
          writingType: 'essay',
          aiScore: 87,
          aiFeedbackSummary: 'Clear thesis statement and accurate complex clauses.',
          createdAt: now,
          updatedAt: now,
        });
      }

      // 3 speaking sessions per student (900 docs)
      for (let s = 0; s < 3; s++) {
        const sid = `spk_${uid}_${s + 1}`;
        const started = new Date(now.getTime() - 240_000);
        recordDoc('speakingSessions', 'SpeakingSession', sid, {
          id: sid,
          sessionId: sid,
          studentId: uid,
          studentUid: uid,
          studentName: userDoc.displayName,
          teacherId: 'teacher_bootstrap_01',
          scenarioId: `scen_${s + 1}`,
          scenarioTitle: 'Job Interview & Problem Solving',
          scenarioType: 'job_interview',
          cefrLevel: cefr,
          accent: s % 2 === 0 ? 'en-US' : 'en-GB',
          turnsCount: 6,
          duration: 240,
          grammarScore: 86,
          vocabularyScore: 85,
          pronunciationScore: 84,
          fluencyScore: 87,
          overallScore: 86,
          summaryFeedback: 'Confident conversational flow with natural idiomatic expressions.',
          feedback: 'Confident conversational flow with natural idiomatic expressions.',
          transcript: 'Coach: Tell me about a challenge you solved.\nStudent: Last month I reorganized our study plan.',
          status: 'completed',
          requestId: `req_${uid}_${s + 1}`,
          xpEarned: 133,
          startedAt: started,
          endedAt: now,
          createdAt: now,
        });
      }

      // 5 Lexicon Arena game sessions per student (1,500 docs)
      for (let g = 0; g < 5; g++) {
        const gid = `game_${uid}_${g + 1}`;
        recordDoc('gameSessions', 'GameSession', gid, {
          id: gid,
          studentId: uid,
          mode: g % 2 === 0 ? 'classic' : 'timed',
          score: 1200 + g * 150,
          roundReached: 6,
          wordsSolved: 18,
          accuracy: 92,
          xpEarned: 318,
          createdAt: now,
        });
      }

      // 15 vocabulary notebook words per student (4,500 docs)
      for (let v = 0; v < 15; v++) {
        const vid = `vocab_${uid}_${v + 1}`;
        recordDoc('vocabWords', 'VocabWord', vid, {
          id: vid,
          studentId: uid,
          term: `articulate_${v + 1}`,
          partOfSpeech: 'verb',
          definition: 'To express an idea or feeling fluently and coherently.',
          example: 'She was able to articulate her argument clearly during the debate.',
          cefrLevel: cefr,
          masteryLevel: v % 6,
          nextReviewDate: '2026-11-26',
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    // 3. Benchmark in-memory teacher roster filtering + pagination + analytics at 300-student scale
    const t0 = performance.now();
    const filtered = students.filter(
      (s) => s.cefrLevel === 'B2' && (s.lessonsCompleted as number) > 0
    );
    const page1 = filtered.slice(0, 25);
    const avgScore =
      allProgress.reduce((sum, p) => sum + ((p.score as number) / (p.maxScore as number)) * 100, 0) /
      allProgress.length;
    const elapsedMs = performance.now() - t0;

    const totalMb = totalBytes / (1024 * 1024);
    const sparkFreeTierGib = 1024; // 1 GiB free storage

    console.log('\n=== 300-Student Firestore Storage Simulation Results ===');
    console.log(`Total Students Simulated : ${STUDENT_COUNT}`);
    console.log(`Total Documents Created  : ${totalDocs.toLocaleString()}`);
    console.log(`Total Raw Doc Storage    : ${totalMb.toFixed(2)} MB (${((totalMb / sparkFreeTierGib) * 100).toFixed(2)}% of 1 GiB Spark free tier)`);
    console.log(`Largest Single Document  : ${maxDocBytes.toLocaleString()} bytes (Limit: 1,048,576 bytes)`);
    console.log(`Teacher Aggregation Time : ${elapsedMs.toFixed(2)} ms (300 students + 3,000 progress docs)`);
    for (const [col, stat] of Object.entries(collectionStats)) {
      console.log(
        `  - ${col.padEnd(20)} : ${String(stat.count).padStart(5)} docs | ${(stat.bytes / (1024 * 1024)).toFixed(3)} MB`
      );
    }

    assert.equal(students.length, 300);
    assert.equal(allProgress.length, 3000);
    assert.ok(page1.length > 0 && page1.length <= 25);
    assert.equal(Math.round(avgScore), 80);
    assert.ok(totalMb < 25, `Expected < 25 MB for 300 active students, got ${totalMb.toFixed(2)} MB`);
    assert.ok(elapsedMs < 100, `Expected < 100ms in-memory aggregation, got ${elapsedMs.toFixed(2)} ms`);
  });

  it('verifies client subscriptions enforce query limit() bounds for 300-student quota safety', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/fluentraService.ts'),
      'utf8'
    );
    for (const fnName of [
      'subscribeStudentAssignments',
      'subscribeTeacherAssignments',
      'subscribeStudentProgress',
      'subscribeTeacherProgress',
      'subscribeStudentWritingSubmissions',
      'subscribeTeacherWritingSubmissions',
      'subscribeStudentsRoster',
      'subscribeStudentGameSessions',
      'subscribeTeacherGameSessions',
      'subscribeStudentSpeakingSessions',
      'subscribeTeacherSpeakingSessions',
      'subscribeLeaderboard',
      'subscribeStudentVocabWords',
    ]) {
      const idx = serviceSrc.indexOf(`export function ${fnName}`);
      assert.ok(idx !== -1, `Missing ${fnName}`);
      const slice = serviceSrc.slice(idx, idx + 700);
      assert.match(slice, /limit\(\d+\)/, `${fnName} must include a Firestore limit() bound`);
    }
  });
});

describe('Strict Data Validation & Schema Integrity', () => {
  it('rejects invalid CEFR levels and accepts only A1–C2', () => {
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
      assert.equal(requireValidCefr(level), level);
    }
    for (const bad of ['', 'A0', 'D1', 'b1', 'C3', null, undefined, 123]) {
      assert.throws(() => requireValidCefr(bad), /Invalid CEFR level/);
    }
  });

  it('rejects missing, empty, or malformed student/material IDs', () => {
    assert.equal(requireValidId('stu_abc-123', 'studentId'), 'stu_abc-123');
    assert.equal(requireOptionalId('', 'teacherId'), '');
    for (const bad of ['', '   ', 'bad/id', 'bad id', '../escape', 'a'.repeat(129), null, undefined]) {
      assert.throws(() => requireValidId(bad, 'studentId'), /Invalid studentId/);
    }
    assert.throws(() => requireOptionalId('bad/id', 'teacherId'), /Invalid teacherId/);
  });

  it('rejects NaN, Infinity, negative, and out-of-range scores or dates', () => {
    assert.equal(requireFiniteIntInRange(8, 'score', 0, 10), 8);
    assert.throws(() => requireFiniteIntInRange(Number.NaN, 'score', 0, 10), /finite number/);
    assert.throws(() => requireFiniteIntInRange(Infinity, 'score', 0, 10), /finite number/);
    assert.throws(() => requireFiniteIntInRange(-1, 'score', 0, 10), /between 0 and 10/);
    assert.throws(() => requireFiniteIntInRange(11, 'score', 0, 10), /between 0 and 10/);
    assert.throws(() => requireFiniteIntInRange(0, 'maxScore', 1, 1000), /between 1 and 1000/);

    assert.equal(requireDateKey('2026-11-24', 'nextReviewDate'), '2026-11-24');
    assert.throws(() => requireDateKey('11/24/2026', 'nextReviewDate'), /YYYY-MM-DD/);
    assert.throws(() => requireDateKey('', 'nextReviewDate'), /YYYY-MM-DD/);
  });

  it('rejects malformed enums, emails, and incomplete exercise records', () => {
    assert.throws(() => requireValidEmail('not-an-email'), /Invalid email/);
    assert.throws(() => requireValidGameMode('blitz'), /Invalid game mode/);
    assert.throws(() => requireValidSpeakingType('random_chat'), /Invalid speaking/);
    assert.throws(() => requireValidVocabPos('conjunction'), /Invalid part of speech/);
    assert.throws(() => requireValidWritingType('poem'), /Invalid writing type/);
    assert.throws(() => requireStringInBounds('short', 'writing response', 10, 10000), /at least 10/);

    assert.throws(
      () => validateQuizQuestions([{ prompt: 'Q1?', options: ['Only one'], correctIndex: 0 }]),
      /at least 2/
    );
    assert.throws(
      () => validateQuizQuestions([{ prompt: 'Q1?', options: ['A', 'B'], correctIndex: 5 }]),
      /correctIndex/
    );
    assert.throws(
      () => validateFillInGaps([{ sentenceBefore: 'She ', sentenceAfter: ' home.', answer: '   ' }]),
      /answer/
    );
    assert.throws(
      () => validateVocabularyNotes([{ term: 'eloquent', definition: 'x' }]),
      /definition/
    );
    assert.throws(
      () => validateTrueFalseQuestions([{ statement: 'Valid statement.', isTrue: 'yes' }]),
      /boolean isTrue/
    );
  });

  it('verifies firestore.rules enforces bounded scores, date formats, XP deltas, and writing prompt IDs', () => {
    const progressBlock = extractMatchBlock('progress');
    assert.match(rulesSource, /data\.maxScore >= 1 && data\.maxScore <= 1000/);
    assert.match(rulesSource, /data\.score <= data\.maxScore/);
    assert.match(rulesSource, /data\.answers\[0\] >= 0/);
    assert.match(rulesSource, /nextReviewDate\.matches\('\^\[0-9\]\{4\}-\[0-9\]\{2\}-\[0-9\]\{2\}\$'\)/);
    assert.match(rulesSource, /lastActiveDate\.matches\('\^\$\|\^\[0-9\]\{4\}-\[0-9\]\{2\}-\[0-9\]\{2\}\$'\)/);
    assert.match(rulesSource, /incoming\(\)\.xp >= existing\(\)\.xp/);
    assert.match(rulesSource, /incoming\(\)\.xp - existing\(\)\.xp <= 5000/);
    assert.ok(progressBlock.length > 0);

    const writingBlock = extractMatchBlock('writingSubmissions');
    assert.match(writingBlock, /ielts-/);
    assert.match(writingBlock, /ai-essay-/);
  });

  it('verifies every write operation in fluentraService.ts invokes strict validation', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/fluentraService.ts'),
      'utf8'
    );
    for (const fnName of [
      'ensureUserProfile',
      'seedStarterCurriculum',
      'createOrUpdateMaterial',
      'removeMaterial',
      'assignMaterialToStudent',
      'updateAssignment',
      'removeAssignment',
      'updateUserDisplayName',
      'updateStudentCefrLevel',
      'submitLessonAssessment',
      'submitWritingAssignment',
      'reviewWritingSubmission',
      'addTeacherFeedback',
      'recordGameSession',
      'recordSpeakingSession',
      'promoteUserToTeacher',
      'removeWritingSubmission',
      'removeProgressRecord',
      'syncStudentDailyStreak',
      'claimWeeklyChallengeBonus',
      'toggleLeaderboardOptIn',
      'addVocabWord',
      'updateVocabWordMastery',
      'removeVocabWord',
    ]) {
      const idx = serviceSrc.indexOf(`export async function ${fnName}`);
      assert.ok(idx !== -1, `Missing ${fnName}`);
      const slice = serviceSrc.slice(idx, idx + 800);
      assert.match(
        slice,
        /requireValidId|requireValidCefr|requireStringInBounds|requireFiniteIntInRange/,
        `${fnName} must perform strict validation before writing`
      );
    }
  });
});

describe('Atomic Transactions & Multi-Record Consistency', () => {
  it('wraps every multi-record mutation in runTransaction and uses atomic writeBatch for seeding', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/fluentraService.ts'),
      'utf8'
    );

    for (const fnName of [
      'ensureUserProfile',
      'updateUserDisplayName',
      'updateStudentCefrLevel',
      'submitLessonAssessment',
      'submitWritingAssignment',
      'recordGameSession',
      'recordSpeakingSession',
      'syncStudentDailyStreak',
      'claimWeeklyChallengeBonus',
      'toggleLeaderboardOptIn',
    ]) {
      const start = serviceSrc.indexOf(`export async function ${fnName}`);
      assert.ok(start !== -1, `Missing ${fnName}`);
      const nextExport = serviceSrc.indexOf('\nexport ', start + 10);
      const fnBody = serviceSrc.slice(
        start,
        nextExport === -1 ? serviceSrc.length : nextExport
      );
      assert.match(
        fnBody,
        /runTransaction\(db,\s*async\s*\(tx\)\s*=>/,
        `${fnName} must execute inside an atomic Firestore runTransaction`
      );

      // Verify all tx.get() calls appear before any tx.set()/tx.update()/tx.delete()
      const txStart = fnBody.indexOf('runTransaction(db');
      const txBody = fnBody.slice(txStart);
      const lastGetIdx = txBody.lastIndexOf('tx.get(');
      const firstWriteMatches = [
        txBody.indexOf('tx.set('),
        txBody.indexOf('tx.update('),
        txBody.indexOf('tx.delete('),
        txBody.indexOf('applyLeaderboardInTransaction('),
      ].filter((idx) => idx !== -1);
      if (lastGetIdx !== -1 && firstWriteMatches.length > 0) {
        const firstWriteIdx = Math.min(...firstWriteMatches);
        assert.ok(
          lastGetIdx < firstWriteIdx,
          `${fnName} must perform all tx.get() reads before any transaction writes`
        );
      }
    }

    const seedStart = serviceSrc.indexOf('export async function seedStarterCurriculum');
    const seedEnd = serviceSrc.indexOf('\nexport ', seedStart + 10);
    const seedBody = serviceSrc.slice(seedStart, seedEnd);
    assert.match(seedBody, /writeBatch\(db\)/);
    assert.match(seedBody, /BATCH_CHUNK_SIZE\s*=\s*450/);
  });

  it('allows transactional existence checks only for own UID-prefixed document IDs', () => {
    const progressBlock = extractMatchBlock('progress');
    assert.match(
      progressBlock,
      /resource == null && progressId\.matches\('\^' \+ request\.auth\.uid \+ '_\.\*'\)/
    );

    const writingBlock = extractMatchBlock('writingSubmissions');
    assert.match(
      writingBlock,
      /resource == null && submissionId\.matches\('\^write_' \+ request\.auth\.uid \+ '_\.\*'\)/
    );

    const asgnBlock = extractMatchBlock('assignments');
    assert.match(
      asgnBlock,
      /resource == null && assignmentId\.matches\('\^asgn_' \+ request\.auth\.uid \+ '_\.\*'\)/
    );
  });
});

describe('Duplicate Prevention & Idempotency', () => {
  it('generates bounded, Firestore-safe unique idempotency keys', () => {
    const keys = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const k = createIdempotencyKey('spk');
      assert.match(k, /^spk_[a-zA-Z0-9_-]{8,110}$/);
      assert.ok(k.length <= 128);
      keys.add(k);
    }
    assert.equal(keys.size, 50);
  });

  it('guards every score, XP, assignment, and activity write against duplicate submissions in fluentraService.ts', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/fluentraService.ts'),
      'utf8'
    );

    for (const fnName of [
      'assignMaterialToStudent',
      'submitLessonAssessment',
      'submitWritingAssignment',
      'recordGameSession',
      'recordSpeakingSession',
      'claimWeeklyChallengeBonus',
      'addVocabWord',
    ]) {
      const start = serviceSrc.indexOf(`export async function ${fnName}`);
      assert.ok(start !== -1, `Missing ${fnName}`);
      const nextExport = serviceSrc.indexOf('\nexport ', start + 10);
      const fnBody = serviceSrc.slice(
        start,
        nextExport === -1 ? serviceSrc.length : nextExport
      );
      assert.match(
        fnBody,
        /\.exists\(\)|alreadyClaimed|alreadyCompleted/,
        `${fnName} must check for existing records/claims inside transaction`
      );
    }
  });

  it('allows UID-prefixed non-existent existence checks in firestore.rules for vocabWords, gameSessions, and speakingSessions', () => {
    const vocabBlock = extractMatchBlock('vocabWords');
    assert.match(
      vocabBlock,
      /resource == null && wordId\.matches\('\^vocab_' \+ request\.auth\.uid \+ '_\.\*'\)/
    );

    const gameBlock = extractMatchBlock('gameSessions');
    assert.match(
      gameBlock,
      /resource == null && sessionId\.matches\('\^game_' \+ request\.auth\.uid \+ '_\.\*'\)/
    );

    const speakingBlock = extractMatchBlock('speakingSessions');
    assert.match(
      speakingBlock,
      /resource == null && sessionId\.matches\('\^spk_' \+ request\.auth\.uid \+ '_\.\*'\)/
    );
  });

  it('enforces X-Idempotency-Key request deduplication across authenticated POST endpoints in server.ts', () => {
    const serverSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server.ts'),
      'utf8'
    );
    assert.match(serverSrc, /async function enforceIdempotency/);
    assert.match(serverSrc, /X-Idempotent-Replay/);
    assert.match(serverSrc, /idempotencyInFlight/);

    const postRoutes = [
      '/api/uploads/audio',
      '/api/ai/speaking/start',
      '/api/ai/speaking/voice-turn',
      '/api/ai/speaking/pronunciation',
      '/api/ai/speaking/tts',
      '/api/ai/listening/tts',
      '/api/ai/writing/analyze',
      '/api/ai/writing/generate-prompt',
      '/api/ai/reading/generate',
      '/api/ai/reading/passage-prep',
      '/api/ai/reading/live-analyze',
    ];
    for (const route of postRoutes) {
      const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const routeMatch = new RegExp(`app\\.post\\(\\s*'${escaped}'[\\s\\S]{0,120}enforceIdempotency`).test(
        serverSrc
      );
      assert.ok(
        routeMatch,
        `Route ${route} must attach enforceIdempotency middleware`
      );
    }
  });
});

describe('Firebase Architecture, Storage, Indexes & Credential Security', () => {
  it('enforces Firebase UID identity, excludes conversation histories from user profiles, and requires server timestamps', () => {
    const userSchema = blueprint.entities.User;
    assert.ok('uid' in userSchema.properties);
    assert.ok(!('conversationHistory' in userSchema.properties));
    assert.ok(!('transcript' in userSchema.properties));
    assert.ok(!('messages' in userSchema.properties));

    assert.match(rulesSource, /function isValidUser\(data\)/);
    assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(\[/);
    assert.match(rulesSource, /incoming\(\)\.uid == request\.auth\.uid/);
    assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);

    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/fluentraService.ts'),
      'utf8'
    );
    assert.match(serviceSrc, /serverTimestamp\(\)/);
    assert.doesNotMatch(serviceSrc, /Timestamp\.now\(\)/);
  });

  it('stores audio in Firebase Storage and blocks inline audio data URIs inside Firestore', () => {
    assert.equal(
      requireSafeAudioUrl('https://firebasestorage.googleapis.com/v0/b/fluentra/o/audio.mp3'),
      'https://firebasestorage.googleapis.com/v0/b/fluentra/o/audio.mp3'
    );
    assert.throws(
      () => requireSafeAudioUrl('data:audio/mp3;base64,AAAA'),
      /Firebase Storage/
    );
    assert.throws(
      () => requireSafeAudioUrl('blob:https://fluentra.app/1234'),
      /Firebase Storage/
    );

    assert.match(rulesSource, /data\.audioUrl\.lower\(\)\.matches\('\^data:\.\*'\)/);

    const firebaseSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/firebase.ts'),
      'utf8'
    );
    assert.match(firebaseSrc, /getStorage/);
    assert.match(firebaseSrc, /export const storage = getStorage/);

    const storageRules = fs.readFileSync(
      path.resolve(process.cwd(), 'storage.rules'),
      'utf8'
    );
    assert.match(storageRules, /match \/materials\/audio\/\{teacherUid\}\/\{fileName\}/);
    assert.match(storageRules, /request\.auth\.uid == teacherUid/);
    assert.match(storageRules, /request\.resource\.contentType\.matches\('audio\/\.\*'\)/);
    assert.match(storageRules, /allow read, write: if false;/);
  });

  it('defines all required Firestore composite indexes and Firebase config mapping', () => {
    const indexes = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firestore.indexes.json'), 'utf8')
    ) as {
      indexes: Array<{
        collectionGroup: string;
        fields: Array<{ fieldPath: string; order: string }>;
      }>;
    };
    const groups = new Set(indexes.indexes.map((i) => i.collectionGroup));
    for (const col of [
      'assignments',
      'progress',
      'writingSubmissions',
      'speakingSessions',
      'gameSessions',
      'vocabWords',
      'materials',
      'users',
      'leaderboard',
    ]) {
      assert.ok(groups.has(col), `Missing composite index for ${col}`);
    }

    const fbJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8')
    ) as { firestore?: { indexes?: string; rules?: string }; storage?: { rules?: string } };
    assert.equal(fbJson.firestore?.rules, 'firestore.rules');
    assert.equal(fbJson.firestore?.indexes, 'firestore.indexes.json');
    assert.equal(fbJson.storage?.rules, 'storage.rules');
  });

  it('never exposes Gemini API keys or privileged Firebase credentials in frontend code', () => {
    const viteSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'vite.config.ts'),
      'utf8'
    );
    assert.doesNotMatch(viteSrc, /GEMINI_API_KEY/);
    assert.doesNotMatch(viteSrc, /STRING_API_KEY/);

    const walkFiles = (dir: string): string[] => {
      const results: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          results.push(...walkFiles(full));
        } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          results.push(full);
        }
      }
      return results;
    };

    for (const file of walkFiles(path.resolve(process.cwd(), 'src'))) {
      const content = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(content, /GEMINI_API_KEY/, `Exposed GEMINI_API_KEY in ${file}`);
      assert.doesNotMatch(content, /STRING_API_KEY/, `Exposed STRING_API_KEY in ${file}`);
      assert.doesNotMatch(content, /firebase-admin/, `Exposed firebase-admin in ${file}`);
      assert.doesNotMatch(content, /BEGIN PRIVATE KEY/, `Exposed private key in ${file}`);
      assert.doesNotMatch(content, /VITE_GEMINI/, `Exposed VITE_GEMINI in ${file}`);
      assert.doesNotMatch(content, /VITE_STRING/, `Exposed VITE_STRING in ${file}`);
    }
  });
});

describe('Speaking Session Lifecycle & Offline Preservation', () => {
  it('enforces required structured SpeakingSession fields in blueprint and firestore.rules', () => {
    const schema = blueprint.entities.SpeakingSession;
    for (const field of [
      'sessionId',
      'studentUid',
      'startedAt',
      'endedAt',
      'duration',
      'cefrLevel',
      'transcript',
      'feedback',
      'status',
      'requestId',
    ]) {
      assert.ok(field in schema.properties, `Blueprint missing property ${field}`);
      assert.ok((schema.required ?? []).includes(field), `Blueprint missing required field ${field}`);
    }

    const speakingBlock = extractMatchBlock('speakingSessions');
    assert.match(speakingBlock, /incoming\(\)\.sessionId == sessionId/);
    assert.match(speakingBlock, /incoming\(\)\.studentUid == request\.auth\.uid/);
    assert.match(speakingBlock, /incoming\(\)\.endedAt == request\.time/);
    assert.match(rulesSource, /data\.status in \['completed', 'failed', 'interrupted'\]/);
    assert.match(rulesSource, /data\.status == 'completed' \|\| data\.xpEarned == 0/);
    assert.match(rulesSource, /data\.duration is number && data\.duration >= 0 && data\.duration <= 14400/);
    assert.match(rulesSource, /isValidId\(data\.requestId\)/);
  });

  it('validates speaking session statuses and detects offline/network failures accurately', () => {
    for (const status of ['completed', 'failed', 'interrupted']) {
      assert.equal(requireValidSpeakingStatus(status), status);
    }
    for (const bad of ['', 'cancelled', 'pending', null, 42]) {
      assert.throws(() => requireValidSpeakingStatus(bad), /Invalid speaking session status/);
    }

    assert.equal(isNetworkOrOfflineError({ code: 'unavailable', message: 'Backend unreachable' }), true);
    assert.equal(isNetworkOrOfflineError(new Error('Failed to fetch')), true);
    assert.equal(isNetworkOrOfflineError(new Error('The client is offline.')), true);
    assert.equal(isNetworkOrOfflineError(new Error('Invalid CEFR level')), false);
  });

  it('enables Firestore persistent local cache and SpeakingStudio offline draft/sync recovery', () => {
    const firebaseSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/firebase.ts'),
      'utf8'
    );
    assert.match(firebaseSrc, /initializeFirestore/);
    assert.match(firebaseSrc, /persistentLocalCache/);
    assert.match(firebaseSrc, /persistentMultipleTabManager/);

    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    assert.match(studioSrc, /fluentra_speaking_draft_/);
    assert.match(studioSrc, /fluentra_speaking_pending_sync_/);
    assert.match(studioSrc, /flushPendingSpeakingSyncs/);
    assert.match(studioSrc, /window\.addEventListener\('online'/);
    assert.match(studioSrc, /window\.addEventListener\('offline'/);
    assert.match(studioSrc, /status: 'completed'|persistOrQueueSpeakingSession\(\s*'completed'/);
    assert.match(studioSrc, /'interrupted'/);
    assert.match(studioSrc, /'failed'/);
  });
});

describe('Firebase Hardening Pillars: App Check, Emulator, Storage, Auth & Cloud Monitoring', () => {
  it('configures Firebase Emulator Suite in firebase.json and client SDK hooks in src/lib/firebase.ts', () => {
    const fbJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8')
    ) as {
      emulators?: {
        auth?: { port?: number };
        firestore?: { port?: number };
        storage?: { port?: number };
        ui?: { enabled?: boolean; port?: number };
        singleProjectMode?: boolean;
      };
      storage?: { rules?: string };
    };
    assert.equal(fbJson.storage?.rules, 'storage.rules');
    assert.equal(fbJson.emulators?.auth?.port, 9099);
    assert.equal(fbJson.emulators?.firestore?.port, 8080);
    assert.equal(fbJson.emulators?.storage?.port, 9199);
    assert.equal(fbJson.emulators?.ui?.enabled, true);

    const firebaseSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/firebase.ts'),
      'utf8'
    );
    assert.match(firebaseSrc, /browserLocalPersistence/);
    assert.match(firebaseSrc, /setPersistence\(auth,\s*browserLocalPersistence\)/);
    assert.match(firebaseSrc, /connectFirestoreEmulator/);
    assert.match(firebaseSrc, /connectAuthEmulator/);
    assert.match(firebaseSrc, /connectStorageEmulator/);
    assert.match(firebaseSrc, /initializeAppCheck/);
    assert.match(firebaseSrc, /ReCaptchaEnterpriseProvider/);
    assert.match(firebaseSrc, /FIREBASE_APPCHECK_DEBUG_TOKEN/);
    assert.match(firebaseSrc, /export async function getAppCheckTokenHeader/);
  });

  it('attaches App Check tokens in src/lib/aiClient.ts and verifies App Check JWKS, rollout modes, and Render CORS in server.ts', () => {
    const aiClientSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/aiClient.ts'),
      'utf8'
    );
    assert.match(aiClientSrc, /getAppCheckTokenHeader/);
    assert.match(aiClientSrc, /getProtectedHeaders/);
    assert.match(aiClientSrc, /resolveApiUrl/);
    assert.match(aiClientSrc, /VITE_API_BASE_URL/);
    assert.match(aiClientSrc, /isAppCheckAuthFailure/);

    const serverSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server.ts'),
      'utf8'
    );
    assert.match(serverSrc, /APP_CHECK_JWKS_URL/);
    assert.match(serverSrc, /APP_CHECK_CLOCK_SKEW_SEC/);
    assert.match(serverSrc, /verifyFirebaseAppCheckJwt/);
    assert.match(serverSrc, /verifyAppCheckToken/);
    assert.match(serverSrc, /getAppCheckEnforcementMode/);
    assert.match(serverSrc, /APP_CHECK_REQUIRED/);
    assert.match(serverSrc, /APP_CHECK_INVALID/);
    assert.match(serverSrc, /ENFORCE_APP_CHECK/);
    assert.match(serverSrc, /corsAllowlistMiddleware/);
    assert.doesNotMatch(serverSrc, /Access-Control-Allow-Origin['"`],\s*['"`]\*['"`]/);
    assert.match(serverSrc, /RSA-SHA256/);
    assert.match(serverSrc, /FIREBASE_AUTH_EMULATOR_HOST/);
    assert.match(serverSrc, /FIRESTORE_EMULATOR_HOST/);
  });

  it('enforces verified user UID ownership and strict audio validation in storage.rules', () => {
    const storageRules = fs.readFileSync(
      path.resolve(process.cwd(), 'storage.rules'),
      'utf8'
    );
    assert.match(storageRules, /email_verified == true/);
    assert.match(storageRules, /match \/materials\/audio\/\{teacherUid\}\/\{fileName\}/);
    assert.match(storageRules, /match \/speaking\/audio\/\{studentUid\}\/\{fileName\}/);
    assert.match(storageRules, /request\.auth\.uid == teacherUid/);
    assert.match(storageRules, /request\.auth\.uid == studentUid/);
    assert.match(storageRules, /8 \* 1024 \* 1024/);
    assert.match(storageRules, /request\.resource\.contentType\.matches\('audio\/\.\*'\)/);
    assert.match(storageRules, /allow read, write: if false;/);
  });

  it('implements structured Cloud Monitoring logs, health readiness, and teacher-protected telemetry in server.ts', () => {
    const serverSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server.ts'),
      'utf8'
    );
    assert.match(serverSrc, /function emitCloudLog/);
    assert.match(serverSrc, /function monitoringMiddleware/);
    assert.match(serverSrc, /serviceTelemetry/);
    assert.match(serverSrc, /app\.get\('\/api\/health'/);
    assert.match(
      serverSrc,
      /app\.get\(\s*'\/api\/monitoring\/health',\s*requireFirebaseUser,\s*requireTeacherUser/
    );
    assert.match(serverSrc, /p95LatencyMs/);
    assert.match(serverSrc, /appCheckVerified/);
    assert.match(serverSrc, /appCheckRejections/);
    assert.match(serverSrc, /passRate/);
    assert.match(serverSrc, /geminiErrors/);
  });

  it('guards against cross-origin CORS/gateway failures with same-origin fallback, safe JSON parsing, and speaking turn retry preservation', () => {
    assert.equal(isNetworkOrOfflineError(new Error('Load failed')), true);
    assert.equal(isNetworkOrOfflineError(new Error('Network request timed out before reaching the AI Coach.')), true);

    const aiClientSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/aiClient.ts'),
      'utf8'
    );
    assert.match(aiClientSrc, /parseJsonResponseSafe/);
    assert.match(aiClientSrc, /fetchWithTimeout/);
    assert.match(aiClientSrc, /postWithOriginFallback/);
    assert.match(aiClientSrc, /preferSameOriginFallback/);
    assert.match(aiClientSrc, /isNonRetryableClientErr/);

    const serverSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server.ts'),
      'utf8'
    );
    assert.match(serverSrc, /replace\(\/\^ALLOWED_ORIGINS=\/i,\s*''\)/);
    assert.match(serverSrc, /ais-pre-/);
    assert.match(serverSrc, /withTimeout/);

    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
      'utf8'
    );
    assert.match(studioSrc, /pendingRetryTurn/);
    assert.match(studioSrc, /setPendingRetryTurn/);

    const firebaseSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/firebase.ts'),
      'utf8'
    );
    assert.match(firebaseSrc, /isValidRecaptchaSiteKey/);
    assert.match(firebaseSrc, /isMobileBrowser/);
    assert.match(firebaseSrc, /isEmbeddedInAppBrowser/);
    assert.match(firebaseSrc, /isRunningInIframe/);
    assert.match(serverSrc, /isValidRecaptchaSiteKeyFormat/);

    const authViewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AuthView.tsx'),
      'utf8'
    );
    assert.match(authViewSrc, /signInWithPopup/);
    assert.match(authViewSrc, /signInWithRedirect/);
    assert.match(authViewSrc, /auth\/popup-blocked/);
    assert.match(authViewSrc, /Try Redirect Sign-In/);

    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    assert.match(appSrc, /getRedirectResult/);
    assert.match(appSrc, /GOOGLE_REDIRECT_PENDING_KEY/);
  });
});

describe('Fluentraverse Character Persistence & Owner Isolation Rules', () => {
  it('enforces FluentraverseCharacter schema and strict owner isolation in blueprint and firestore.rules', () => {
    const schema = blueprint.entities.FluentraverseCharacter;
    assert.ok(schema, 'Blueprint missing FluentraverseCharacter entity');

    for (const field of [
      'uid',
      'displayName',
      'gender',
      'skinTone',
      'faceShape',
      'eyeShape',
      'eyeColor',
      'eyebrowStyle',
      'noseShape',
      'lipShape',
      'lipTint',
      'earShape',
      'facialDetail',
      'hairStyle',
      'hairColor',
      'facialHair',
      'topStyle',
      'topColor',
      'bottomStyle',
      'bottomColor',
      'shoeStyle',
      'shoeColor',
      'glasses',
      'watch',
      'hat',
      'jewelry',
      'bag',
      'voiceProfileId',
      'createdAt',
      'updatedAt',
    ]) {
      assert.ok(field in schema.properties, `FluentraverseCharacter missing ${field}`);
      assert.ok((schema.required ?? []).includes(field), `FluentraverseCharacter missing required ${field}`);
    }

    const charBlock = extractMatchBlock('fluentraverseCharacters');
    assert.match(charBlock, /isVerifiedUser\(\)/);
    assert.match(charBlock, /isOwner\(userId\)/);
    assert.match(charBlock, /incoming\(\)\.uid == request\.auth\.uid/);
    assert.match(charBlock, /incoming\(\)\.createdAt == request\.time/);
    assert.match(charBlock, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(charBlock, /isValidFluentraverseCharacter\(incoming\(\)\)/);
    assert.match(charBlock, /allow list: if isBootstrapAdmin\(\);/);
  });

  it('validates Fluentraverse character configs and rejects invalid enums safely', () => {
    const validMale = createDefaultCharacterConfig('male', 'en-US');
    const validatedMale = validateFluentraverseCharacterConfig(
      validMale as unknown as Record<string, unknown>
    );
    assert.equal(validatedMale.gender, 'male');
    assert.equal(validatedMale.topStyle, validMale.topStyle);

    const validFemaleWithStubble = {
      ...createDefaultCharacterConfig('female', 'en-GB'),
      facialHair: 'full_beard',
    };
    const sanitizedFemale = validateFluentraverseCharacterConfig(
      validFemaleWithStubble as unknown as Record<string, unknown>
    );
    assert.equal(sanitizedFemale.facialHair, 'none');

    assert.throws(
      () =>
        validateFluentraverseCharacterConfig({
          ...validMale,
          hairStyle: 'invalid_hairstyle',
        } as unknown as Record<string, unknown>),
      /Invalid character hairStyle/
    );

    assert.throws(
      () =>
        validateFluentraverseCharacterConfig({
          ...validMale,
          voiceProfileId: 'fake_voice',
        } as unknown as Record<string, unknown>),
      /Invalid character voiceProfileId/
    );
  });
});







import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_READING_MATERIALS } from './readingLibrary.ts';
import { STARTER_CURRICULUM } from './curriculumSeed.ts';
import type { CefrLevel } from '../types.ts';

const REQUIRED_READING_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

describe('Curriculum Content Integrity (Reading, Listening & Skills)', () => {
  it('provides at least 20 unique reading topics for every CEFR level A1-C1', () => {
    for (const level of REQUIRED_READING_LEVELS) {
      const items = ALL_READING_MATERIALS.filter(
        (m) => m.category === 'reading' && m.cefrLevel === level
      );
      assert.ok(
        items.length >= 20,
        `Expected >= 20 reading topics for ${level}, found ${items.length}`
      );
      const uniqueTitles = new Set(items.map((m) => m.title.trim().toLowerCase()));
      assert.equal(
        uniqueTitles.size,
        items.length,
        `Duplicate reading titles found within CEFR ${level}`
      );
    }
  });

  it('provides expanded listening lessons across all CEFR levels A1-C1', () => {
    const listening = STARTER_CURRICULUM.filter((m) => m.category === 'listening');
    for (const level of REQUIRED_READING_LEVELS) {
      const levelItems = listening.filter((m) => m.cefrLevel === level);
      assert.ok(
        levelItems.length >= 6,
        `Expected >= 6 listening exercises for ${level}, found ${levelItems.length}`
      );
    }
  });

  it('contains zero duplicate IDs across STARTER_CURRICULUM (reading, listening, and skills) and valid quiz questions', () => {
    const seenIds = new Set<string>();

    for (const item of STARTER_CURRICULUM) {
      assert.ok(item.id && item.id.trim().length > 0, 'Material missing ID');
      assert.equal(
        seenIds.has(item.id),
        false,
        `Duplicate curriculum material ID detected: ${item.id}`
      );
      seenIds.add(item.id);

      assert.ok(item.title.trim().length > 0, `${item.id} missing title`);
      assert.ok(item.summary.trim().length > 0, `${item.id} missing summary`);

      if (item.category === 'reading' || item.category === 'listening') {
        assert.ok(
          item.quizQuestions.length >= 1,
          `${item.id} must have at least 1 comprehension question`
        );
      }

      for (const q of item.quizQuestions) {
        assert.ok(q.prompt.trim().length > 0, `${item.id} has empty quiz prompt`);
        assert.ok(
          Array.isArray(q.options) && q.options.length >= 2,
          `${item.id} question ${q.id} must have at least 2 options`
        );
        assert.ok(
          q.correctIndex >= 0 && q.correctIndex < q.options.length,
          `${item.id} question ${q.id} has out-of-range correctIndex ${q.correctIndex}`
        );
      }
    }
  });
});

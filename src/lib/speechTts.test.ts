import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  pickBestEnglishVoice,
  splitTextIntoSafeChunks,
  type VoiceCandidateLike,
} from './speechTts.ts';

describe('speechTts mobile chunking & voice selection', () => {
  it('splits long paragraphs into <=145 character chunks without dropping words', () => {
    const paragraph =
      'At seven thirty every morning, Sara steps onto the crowded commuter platform with a warm thermos of tea, listening carefully to the station announcements while reviewing her notes for the morning client presentation, and although the express train occasionally arrives two minutes behind schedule, she still reaches the downtown office with plenty of time to prepare.';

    const chunks = splitTextIntoSafeChunks(paragraph, 145);
    assert.ok(chunks.length >= 3, 'Expected paragraph to split into multiple mobile-safe chunks');
    for (const chunk of chunks) {
      assert.ok(
        chunk.length <= 145,
        `Chunk exceeded 145 chars (${chunk.length}): "${chunk}"`
      );
    }

    assert.equal(chunks.join(' '), paragraph);
  });

  it('handles empty text and ultra-long single tokens safely', () => {
    assert.deepEqual(splitTextIntoSafeChunks('   \n\t  '), []);
    const giantToken = 'a'.repeat(300);
    const chunks = splitTextIntoSafeChunks(giantToken, 145);
    assert.equal(chunks.length, 3);
    assert.equal(chunks.join(''), giantToken);
  });

  it('prefers natural accent-matched English voices and avoids robotic engines', () => {
    const voices: VoiceCandidateLike[] = [
      { name: 'eSpeak en-GB', lang: 'en-GB', localService: true },
      { name: 'eSpeak en-US', lang: 'en-US', localService: true },
      { name: 'Google UK English Female', lang: 'en-GB', localService: false },
      { name: 'English United States', lang: 'en-US', localService: true },
      { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', localService: false },
      { name: 'French Default', lang: 'fr-FR', localService: true },
    ];

    const usBest = pickBestEnglishVoice(voices, 'en-US');
    assert.ok(usBest);
    assert.equal(usBest.name, 'Microsoft Aria Online (Natural)');

    const ukBest = pickBestEnglishVoice(voices, 'en-GB');
    assert.ok(ukBest);
    assert.equal(ukBest.name, 'Google UK English Female');

    const nonEnglishOnly: VoiceCandidateLike[] = [
      { name: 'Spanish', lang: 'es-ES' },
    ];
    assert.equal(pickBestEnglishVoice(nonEnglishOnly, 'en-US'), null);
  });
});

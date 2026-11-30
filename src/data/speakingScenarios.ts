import { CefrLevel } from '../types';

export interface PronunciationDrill {
  id: string;
  title: string;
  cefrLevel: CefrLevel;
  focusSound: string;
  targetPhrase: string;
  tip: string;
}

export const PRONUNCIATION_DRILLS: PronunciationDrill[] = [
  {
    id: 'pron-a1-vowels',
    title: 'Short /ɪ/ vs. Long /iː/ Vowel Contrast',
    cefrLevel: 'A1',
    focusSound: '/ɪ/ (sit, ship, hit) vs /iː/ (seat, sheep, heat)',
    targetPhrase: 'Please sit in this seat and drink a sip of green tea.',
    tip: 'Smile gently and lengthen your vocal tract for /iː/ as in "seat", but keep your jaw relaxed and vowel short for /ɪ/ as in "sit".',
  },
  {
    id: 'pron-a2-th-sound',
    title: 'Voiceless & Voiced "TH" Clarity',
    cefrLevel: 'A2',
    focusSound: '/θ/ (think, Thursday) vs /ð/ (this, weather)',
    targetPhrase: 'I think Thursday weather will be warmer than this afternoon.',
    tip: 'Place the tip of your tongue lightly between your front teeth rather than pressing against them like /t/ or /s/.',
  },
  {
    id: 'pron-b1-word-stress',
    title: 'Noun vs. Verb Word Stress Pairs',
    cefrLevel: 'B1',
    focusSound: 'Syllable stress shift (PRE-sent vs pre-SENT, RE-cord vs re-CORD)',
    targetPhrase: 'We will present the final record after we record the team project.',
    tip: 'Make stressed syllables slightly louder, longer, and higher in pitch while keeping unstressed vowels light.',
  },
  {
    id: 'pron-b2-consonant-clusters',
    title: 'Crisp Final Consonant Clusters',
    cefrLevel: 'B2',
    focusSound: '-sts, -sks, and -ed endings in connected speech',
    targetPhrase: 'She asked three specialists about the toughest texts on the syllabus.',
    tip: 'Do not drop the final /t/ or /s/ sounds when transitioning smoothly into the next word.',
  },
  {
    id: 'pron-c1-intonation-contrast',
    title: 'Diplomatic Pitch & Hedged Intonation',
    cefrLevel: 'C1',
    focusSound: 'Fall-rise polite reservation tone in complex sentences',
    targetPhrase: 'Although the timeline seems ambitious, the underlying architecture looks remarkably sound.',
    tip: 'Use a gentle rise on "ambitious" to signal contrast, then fall smoothly on "remarkably sound" for confidence.',
  },
  {
    id: 'pron-c2-connected-cadence',
    title: 'Connected Speech Elision & Rhetorical Cadence',
    cefrLevel: 'C2',
    focusSound: 'Glottal stop moderation, linking /r/, and rhythmic cadence',
    targetPhrase: 'What do you want to do with the data once it has been thoroughly analyzed?',
    tip: 'Link "want to" into natural connected flow, avoid over-aspirating plosives, and sustain melodic cadence across multi-clause sentences.',
  },
];

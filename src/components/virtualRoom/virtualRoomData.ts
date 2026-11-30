import { CefrLevel } from '../../types';
import { StudentTab } from '../../lib/navigation';

export type RoomObjectId =
  | 'desk'
  | 'whiteboard'
  | 'bookshelf'
  | 'globe'
  | 'speaker'
  | 'lamp'
  | 'plant'
  | 'door';

export type CameraPresetId =
  | 'overview'
  | 'desk'
  | 'whiteboard'
  | 'bookshelf'
  | 'globe'
  | 'speaker'
  | 'door';

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface RoomLessonEntry {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example: string;
}

export interface RoomObjectSpec {
  id: RoomObjectId;
  title: string;
  subtitle: string;
  presetId: CameraPresetId;
  relatedTab: StudentTab;
  relatedTabLabel: string;
  lessons: Record<'foundation' | 'intermediate' | 'advanced', RoomLessonEntry>;
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  {
    id: 'overview',
    label: 'Room View',
    position: [4.8, 3.3, 5.2],
    target: [0, 1.05, -0.2],
  },
  {
    id: 'desk',
    label: 'Study Desk',
    position: [1.55, 2.05, 2.25],
    target: [-0.2, 0.92, -0.85],
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    position: [0.25, 1.95, 1.85],
    target: [-0.25, 1.75, -2.35],
  },
  {
    id: 'bookshelf',
    label: 'Bookshelf',
    position: [0.95, 1.85, 1.55],
    target: [-2.25, 1.35, -1.65],
  },
  {
    id: 'globe',
    label: 'Globe',
    position: [2.95, 1.9, 1.15],
    target: [2.05, 1.15, -1.45],
  },
  {
    id: 'speaker',
    label: 'Audio Corner',
    position: [2.75, 1.85, 2.25],
    target: [1.95, 1.02, 0.15],
  },
  {
    id: 'door',
    label: 'Lab Door',
    position: [-0.35, 1.65, 2.35],
    target: [-3.35, 1.18, 1.78],
  },
];

export function getCefrBand(level: CefrLevel): 'foundation' | 'intermediate' | 'advanced' {
  if (level === 'A1' || level === 'A2') return 'foundation';
  if (level === 'B1' || level === 'B2') return 'intermediate';
  return 'advanced';
}

export const ROOM_OBJECTS: Record<RoomObjectId, RoomObjectSpec> = {
  desk: {
    id: 'desk',
    title: 'Oak Study Desk & Laptop',
    subtitle: 'Focused writing & daily study workspace',
    presetId: 'desk',
    relatedTab: 'writing',
    relatedTabLabel: 'Open Writing Practice',
    lessons: {
      foundation: {
        word: 'notebook',
        phonetic: '/ˈnoʊt.bʊk/',
        partOfSpeech: 'noun',
        definition: 'A book of blank or lined pages where you write study notes.',
        example: 'I open my notebook every evening to practice new sentences.',
      },
      intermediate: {
        word: 'draft',
        phonetic: '/dræft/',
        partOfSpeech: 'noun / verb',
        definition: 'An early version of a piece of writing that you refine later.',
        example: 'Writing a quick first draft helps organize your ideas before editing.',
      },
      advanced: {
        word: 'articulate',
        phonetic: '/ɑːrˈtɪk.jə.lət/',
        partOfSpeech: 'verb / adjective',
        definition: 'To express complex thoughts clearly and effectively in speech or writing.',
        example: 'She was able to articulate a persuasive argument in her essay.',
      },
    },
  },
  whiteboard: {
    id: 'whiteboard',
    title: 'Wall Whiteboard',
    subtitle: 'Active vocabulary & sentence structure board',
    presetId: 'whiteboard',
    relatedTab: 'vocabulary',
    relatedTabLabel: 'Open Vocabulary Builder',
    lessons: {
      foundation: {
        word: 'practice',
        phonetic: '/ˈpræk.tɪs/',
        partOfSpeech: 'verb / noun',
        definition: 'Doing an activity regularly so that you become better at it.',
        example: 'Ten minutes of daily practice makes English feel natural.',
      },
      intermediate: {
        word: 'clarify',
        phonetic: '/ˈklær.ə.faɪ/',
        partOfSpeech: 'verb',
        definition: 'To make a statement or concept easier to understand.',
        example: 'The diagram on the board helped clarify the grammar rule.',
      },
      advanced: {
        word: 'synthesize',
        phonetic: '/ˈsɪn.θə.saɪz/',
        partOfSpeech: 'verb',
        definition: 'To combine separate ideas into a coherent whole.',
        example: 'Good summaries synthesize key findings without repeating every detail.',
      },
    },
  },
  bookshelf: {
    id: 'bookshelf',
    title: 'CEFR Reading Library',
    subtitle: 'Graded articles, stories & comprehension guides',
    presetId: 'bookshelf',
    relatedTab: 'reading',
    relatedTabLabel: 'Open Reading Practice',
    lessons: {
      foundation: {
        word: 'chapter',
        phonetic: '/ˈtʃæp.tər/',
        partOfSpeech: 'noun',
        definition: 'One of the main sections into which a book is divided.',
        example: 'Let us read the first chapter together and underline new words.',
      },
      intermediate: {
        word: 'context',
        phonetic: '/ˈkɒn.tekst/',
        partOfSpeech: 'noun',
        definition: 'The surrounding words and situation that explain what a phrase means.',
        example: 'You can often guess an unfamiliar word from its context.',
      },
      advanced: {
        word: 'nuance',
        phonetic: '/ˈnjuː.ɑːns/',
        partOfSpeech: 'noun',
        definition: 'A subtle difference in meaning, tone, or expression.',
        example: 'Wide reading sharpens your sensitivity to tonal nuance.',
      },
    },
  },
  globe: {
    id: 'globe',
    title: 'World Study Globe',
    subtitle: 'Global conversation & live speaking scenarios',
    presetId: 'globe',
    relatedTab: 'speaking',
    relatedTabLabel: 'Open Speaking Coach',
    lessons: {
      foundation: {
        word: 'travel',
        phonetic: '/ˈtræv.əl/',
        partOfSpeech: 'verb / noun',
        definition: 'To go from one place or country to another.',
        example: 'Speaking English makes international travel much easier.',
      },
      intermediate: {
        word: 'fluent',
        phonetic: '/ˈfluː.ənt/',
        partOfSpeech: 'adjective',
        definition: 'Able to speak or write a language smoothly and accurately.',
        example: 'Regular conversation practice builds fluent responses.',
      },
      advanced: {
        word: 'idiomatic',
        phonetic: '/ˌɪd.i.əˈmæt.ɪk/',
        partOfSpeech: 'adjective',
        definition: 'Using expressions that sound completely natural to native speakers.',
        example: 'Her idiomatic phrasing made the presentation effortless to follow.',
      },
    },
  },
  speaker: {
    id: 'speaker',
    title: 'Acoustic Study Speaker',
    subtitle: 'Clear US & UK listening comprehension',
    presetId: 'speaker',
    relatedTab: 'listening',
    relatedTabLabel: 'Open Listening Practice',
    lessons: {
      foundation: {
        word: 'listen',
        phonetic: '/ˈlɪs.ən/',
        partOfSpeech: 'verb',
        definition: 'To pay attention to sounds or someone speaking.',
        example: 'Listen carefully to the vowel sound at the end of the word.',
      },
      intermediate: {
        word: 'intonation',
        phonetic: '/ˌɪn.təˈneɪ.ʃən/',
        partOfSpeech: 'noun',
        definition: 'The rise and fall of the voice when speaking.',
        example: 'Rising intonation often signals a question in English.',
      },
      advanced: {
        word: 'enunciation',
        phonetic: '/ɪˌnʌn.siˈeɪ.ʃən/',
        partOfSpeech: 'noun',
        definition: 'The act of pronouncing words clearly and distinctly.',
        example: 'Crisp enunciation ensures listeners follow every technical term.',
      },
    },
  },
  lamp: {
    id: 'lamp',
    title: 'Brass Desk Lamp',
    subtitle: 'Tap to toggle warm study lighting',
    presetId: 'desk',
    relatedTab: 'skills',
    relatedTabLabel: 'Open Grammar & Vocab',
    lessons: {
      foundation: {
        word: 'bright',
        phonetic: '/braɪt/',
        partOfSpeech: 'adjective',
        definition: 'Giving out a lot of light, or quick to learn.',
        example: 'Turn on the bright desk lamp before you start reading.',
      },
      intermediate: {
        word: 'focus',
        phonetic: '/ˈfoʊ.kəs/',
        partOfSpeech: 'noun / verb',
        definition: 'Concentrated attention directed toward one task.',
        example: 'A quiet room helps me keep my focus during grammar drills.',
      },
      advanced: {
        word: 'illuminate',
        phonetic: '/ɪˈluː.mɪ.neɪt/',
        partOfSpeech: 'verb',
        definition: 'To light up a space or make a difficult idea clearer.',
        example: 'Well-chosen examples illuminate subtle grammar distinctions.',
      },
    },
  },
  plant: {
    id: 'plant',
    title: 'Botanical Study Plant',
    subtitle: 'Calm habit building & daily study streaks',
    presetId: 'overview',
    relatedTab: 'gamification',
    relatedTabLabel: 'Open Streaks & Rewards',
    lessons: {
      foundation: {
        word: 'grow',
        phonetic: '/ɡroʊ/',
        partOfSpeech: 'verb',
        definition: 'To increase in size, strength, or ability over time.',
        example: 'Your vocabulary will grow steadily if you review five words a day.',
      },
      intermediate: {
        word: 'consistent',
        phonetic: '/kənˈsɪs.tənt/',
        partOfSpeech: 'adjective',
        definition: 'Acting or progressing in the same steady way over time.',
        example: 'Consistent study habits outperform occasional cramming.',
      },
      advanced: {
        word: 'cultivate',
        phonetic: '/ˈkʌl.tɪ.veɪt/',
        partOfSpeech: 'verb',
        definition: 'To patiently develop a skill, habit, or quality.',
        example: 'She worked to cultivate an authentic conversational rhythm.',
      },
    },
  },
  door: {
    id: 'door',
    title: 'Airlock Lab Door',
    subtitle: 'Tap the portal to slide open or close',
    presetId: 'door',
    relatedTab: 'overview',
    relatedTabLabel: 'Exit Lab to Overview',
    lessons: {
      foundation: {
        word: 'entrance',
        phonetic: '/ˈen.trəns/',
        partOfSpeech: 'noun',
        definition: 'A door, gate, or passage through which you enter a room or building.',
        example: 'Please close the entrance door quietly when the lesson starts.',
      },
      intermediate: {
        word: 'threshold',
        phonetic: '/ˈθreʃ.hoʊld/',
        partOfSpeech: 'noun',
        definition: 'A doorway or the point where a new experience or stage begins.',
        example: 'Stepping across the threshold felt like entering another world.',
      },
      advanced: {
        word: 'portal',
        phonetic: '/ˈpɔːr.təl/',
        partOfSpeech: 'noun',
        definition: 'An impressive doorway or gateway leading into an unfamiliar space.',
        example: 'The illuminated portal slid open with a soft pneumatic hum.',
      },
    },
  },
};

import { LearningMaterial } from '../types';
import { ALL_READING_MATERIALS } from './readingLibrary';
import { EXPANDED_LISTENING_MATERIALS } from './listeningLibrary';
import { EXPANDED_SKILLS_MATERIALS } from './skillsLibrary';

export type SeedMaterialInput = Omit<
  LearningMaterial,
  'teacherId' | 'teacherName' | 'createdAt' | 'updatedAt'
>;

export const STARTER_CURRICULUM: SeedMaterialInput[] = [
  // ==========================================================
  // A. LISTENING PRACTICE ACROSS ALL CEFR LEVELS (A1 - C2)
  // ==========================================================
  {
    id: 'mat-listening-a1-cafe',
    title: 'Everyday Greetings & Ordering at a Cafe',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 10,
    summary:
      'Listen to a clear morning coffee-shop conversation in American or British English and practice everyday polite requests.',
    lessonBody:
      'Focus on polite expressions used when ordering food and drinks: "Could I have...", "Would you like...", and numbers for prices.\n\nNotice how native speakers link words softly ("a cup of tea", "here you go"). Try listening once with the transcript hidden before checking your answers.',
    audioScript:
      'Barista: Good morning! Welcome to Harbor Coffee. What can I get for you today?\nCustomer: Hi! Could I have a medium oat latte and a blueberry muffin, please?\nBarista: Of course. Would you like that hot or iced?\nCustomer: Hot, please. How much is that altogether?\nBarista: That comes to six dollars and fifty cents. Your order will be ready at the counter in two minutes.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Could I have a medium oat latte, please?',
      'Would you like that hot or iced?',
      'That comes to six dollars and fifty cents.',
    ],
    fillInGaps: [
      {
        id: 'gap-a1-1',
        sentenceBefore: 'Customer: Could I have a ',
        sentenceAfter: ' oat latte and a blueberry muffin, please?',
        answer: 'medium',
        hint: 'Size between small and large',
        audioPrompt:
          'Could I have a medium oat latte and a blueberry muffin, please?',
      },
      {
        id: 'gap-a1-2',
        sentenceBefore: 'Barista: Your order will be ready at the ',
        sentenceAfter: ' in two minutes.',
        answer: 'counter',
        hint: 'Where you pick up your drink',
        audioPrompt: 'Your order will be ready at the counter in two minutes.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What drink does the customer order?',
        options: [
          'A hot medium oat latte',
          'An iced green tea',
          'A large black espresso',
          'A cold orange juice',
        ],
        correctIndex: 0,
        explanation:
          'The customer asks for a medium oat latte and chooses "Hot, please."',
        audioClip:
          'Hi! Could I have a medium oat latte and a blueberry muffin, please?',
      },
      {
        id: 'q2',
        prompt: 'How long will the customer wait for the order?',
        options: ['Two minutes', 'Ten minutes', 'Five minutes', 'Fifteen minutes'],
        correctIndex: 0,
        explanation:
          'The barista says the order will be ready at the counter in two minutes.',
        audioClip: 'Your order will be ready at the counter in two minutes.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listening-a2-travel',
    title: 'British Rail Announcements & Platform Updates',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 12,
    summary:
      'Practice catching platform numbers, departure times, and station stops in a British English rail announcement.',
    lessonBody:
      'Public transport announcements pack essential facts into short bursts: platform numbers, destination cities, and boarding instructions.\n\nSwitch the Accent Selector between British English (en-GB) and American English (en-US) to hear how vowel pronunciation and rhythm shift on numbers and station names.',
    audioScript:
      'Attention please. The ten fifteen express service to Oxford will now depart from platform four instead of platform two. Calling at Reading and Didcot Parkway. Passengers with bicycles are kindly asked to board carriage C at the rear of the train. Please mind the gap between the train and the platform edge.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'The ten fifteen express service to Oxford will now depart from platform four.',
      'Passengers with bicycles are kindly asked to board carriage C.',
      'Please mind the gap between the train and the platform edge.',
    ],
    fillInGaps: [
      {
        id: 'gap-a2-1',
        sentenceBefore: 'The express service to Oxford will now depart from ',
        sentenceAfter: ' four.',
        answer: 'platform',
        hint: 'Where passengers stand to board a train',
        audioPrompt:
          'The ten fifteen express service to Oxford will now depart from platform four.',
      },
      {
        id: 'gap-a2-2',
        sentenceBefore: 'Passengers with bicycles should board ',
        sentenceAfter: ' C at the rear of the train.',
        answer: 'carriage',
        hint: 'A section or coach of a British train',
        audioPrompt:
          'Passengers with bicycles are kindly asked to board carriage C at the rear of the train.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Which platform should passengers go to now?',
        options: ['Platform 4', 'Platform 2', 'Platform 10', 'Platform 15'],
        correctIndex: 0,
        explanation:
          'The train was moved from platform two to platform four.',
        audioClip:
          'The ten fifteen express service to Oxford will now depart from platform four instead of platform two.',
      },
      {
        id: 'q2',
        prompt: 'Where should passengers with bicycles board?',
        options: [
          'Carriage C at the rear',
          'Carriage A at the front',
          'Any carriage in the middle',
          'Platform two waiting room',
        ],
        correctIndex: 0,
        explanation:
          'The announcement asks cyclists to board carriage C at the rear of the train.',
        audioClip:
          'Passengers with bicycles are kindly asked to board carriage C at the rear of the train.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listening-b1-intonation',
    title: 'Spoken Stress, Rhythm & Contrastive Intonation',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 14,
    summary:
      'Hear how shifting word stress changes sentence meaning in natural American and British speech.',
    lessonBody:
      'English is a stress-timed language. Speakers compress unstressed function words and lengthen content words—especially the word carrying contrast or correction.\n\nListen carefully to the stress shift between nouns (a REcord, a PREsent) and verbs (to reCORD, to preSENT).',
    audioScript:
      'Host: Welcome back to Fluency Lab. Today we examine contrastive stress. Listen to this pair: "I thought the seminar started at nine, not ten." Notice how the speaker raises pitch on "nine". Now compare noun versus verb stress: "Could you record the lecture? Yes, I brought a clean digital record." Even when spelling stays identical, stressed syllables guide the listener instantly.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'I thought the seminar started at NINE, not ten.',
      'Could you record the lecture? Yes, I brought a clean digital record.',
      'Although the train was delayed, everyone arrived calm and prepared.',
    ],
    fillInGaps: [
      {
        id: 'gap-b1-1',
        sentenceBefore: 'Notice how the speaker raises ',
        sentenceAfter: ' on the corrected time.',
        answer: 'pitch',
        hint: 'How high or low a spoken sound is',
        audioPrompt: 'Notice how the speaker raises pitch on nine.',
      },
      {
        id: 'gap-b1-2',
        sentenceBefore: 'Even when spelling stays identical, stressed ',
        sentenceAfter: ' guide the listener instantly.',
        answer: 'syllables',
        hint: 'Units of pronunciation inside a word',
        audioPrompt:
          'Even when spelling stays identical, stressed syllables guide the listener instantly.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'In the pair "a REcord" vs. "to reCORD", which syllable is stressed when used as a verb?',
        options: [
          'The second syllable (re-CORD)',
          'The first syllable (RE-cord)',
          'Both syllables equally',
          'Neither syllable is stressed',
        ],
        correctIndex: 0,
        explanation:
          'Two-syllable noun/verb pairs stress the first syllable for nouns and the second for verbs.',
        audioClip:
          'Could you record the lecture? Yes, I brought a clean digital record.',
      },
      {
        id: 'q2',
        prompt:
          'Why do fluent speakers reduce small words like "to" and "and"?',
        options: [
          'To keep steady rhythm across stressed content words',
          'Because function words are optional in grammar',
          'Only in formal academic lectures',
          'To pause between every word',
        ],
        correctIndex: 0,
        explanation:
          'Reducing function words preserves English stress-timed cadence.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listening-b2-podcast',
    title: 'Walkable Cities & Urban Acoustic Design',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 16,
    summary:
      'Analyze an interview segment on how tree-lined streets and slower traffic improve urban conversation and public life.',
    lessonBody:
      'At B2 level, focus on capturing cause-and-effect arguments and speaker attitude while listening at normal conversational speed.\n\nTry toggling between 0.9x and 1.0x speed, and complete both the fill-in-the-gap transcript checks and comprehension questions.',
    audioScript:
      'Interviewer: Doctor Patel, why do urban planners talk so much about soundscapes today?\nDr. Patel: Because noise shapes how people use public space. When wide avenues prioritize fast cars, pedestrians rush through without stopping to talk. By contrast, when neighborhoods narrow lanes, plant dense street trees, and widen sidewalks, ambient traffic noise drops by nearly half. Suddenly outdoor cafes become viable, neighbors recognize each other, and local retail thrives.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Noise shapes how people use public space.',
      'Ambient traffic noise drops by nearly half when lanes are narrowed.',
      'Outdoor cafes become viable and local retail thrives.',
    ],
    fillInGaps: [
      {
        id: 'gap-b2-1',
        sentenceBefore: 'When wide avenues prioritize fast cars, ',
        sentenceAfter: ' rush through without stopping to talk.',
        answer: 'pedestrians',
        hint: 'People walking along a street',
        audioPrompt:
          'When wide avenues prioritize fast cars, pedestrians rush through without stopping to talk.',
      },
      {
        id: 'gap-b2-2',
        sentenceBefore: 'Planting dense street trees causes ',
        sentenceAfter: ' traffic noise to drop by nearly half.',
        answer: 'ambient',
        hint: 'Surrounding or background noise',
        audioPrompt: 'Ambient traffic noise drops by nearly half.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'According to Dr. Patel, what happens when streets are noisy and car-focused?',
        options: [
          'People hurry past instead of lingering or conversing',
          'Outdoor cafes expand rapidly',
          'Local retail stores stay open later',
          'Tree canopies grow faster',
        ],
        correctIndex: 0,
        explanation:
          'Dr. Patel notes that high traffic noise pushes pedestrians to rush through without talking.',
        audioClip:
          'When wide avenues prioritize fast cars, pedestrians rush through without stopping to talk.',
      },
      {
        id: 'q2',
        prompt: 'Which three interventions help reduce street noise?',
        options: [
          'Narrower lanes, dense street trees, and wider sidewalks',
          'Underground billboards, taller fences, and express buses',
          'Brighter streetlights, concrete plazas, and toll booths',
          'Faster speed limits and extra parking lanes',
        ],
        correctIndex: 0,
        explanation:
          'She specifically cites narrowing lanes, planting dense street trees, and widening sidewalks.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listening-c1-lecture',
    title: 'University Lecture: Bilingual Memory & Retrieval',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 18,
    summary:
      'Follow a fast-paced cognitive psychology lecture explaining how bilingual speakers manage competing vocabulary.',
    lessonBody:
      'Academic lectures at C1 require tracking nuanced hedging language ("rather than", "appears to", "contrary to early assumptions") and abstract terminology.\n\nListen to the full excerpt first without opening the transcript, then verify key academic nouns in the gap exercise.',
    audioScript:
      'Lecturer: Contrary to mid-twentieth-century assumptions, managing two languages does not divide a finite mental reservoir. Rather, neuroimaging reveals that both lexical systems remain simultaneously active, even during monolingual conversation. When a bilingual speaker selects "table" in English, executive control networks quietly inhibit the corresponding word in their second language. Over decades, this continuous practice of selective inhibition appears to strengthen attentional flexibility during complex problem solving.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Both lexical systems remain simultaneously active during conversation.',
      'Executive control networks quietly inhibit the competing word.',
      'Continuous selective inhibition strengthens attentional flexibility.',
    ],
    fillInGaps: [
      {
        id: 'gap-c1-1',
        sentenceBefore: 'Neuroimaging reveals that both ',
        sentenceAfter: ' systems remain simultaneously active.',
        answer: 'lexical',
        hint: 'Relating to words or vocabulary of a language',
        audioPrompt:
          'Neuroimaging reveals that both lexical systems remain simultaneously active.',
      },
      {
        id: 'gap-c1-2',
        sentenceBefore: 'Executive control networks quietly ',
        sentenceAfter: ' the corresponding word in the second language.',
        answer: 'inhibit',
        hint: 'To hold back or suppress',
        audioPrompt:
          'Executive control networks quietly inhibit the corresponding word in their second language.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'What misconception from the mid-twentieth century does the lecturer reject?',
        options: [
          'That learning two languages crowds out space in a limited mental reservoir',
          'That neuroimaging can observe brain activity during speech',
          'That adults can acquire a second vocabulary',
          'That monolingual speakers use executive control',
        ],
        correctIndex: 0,
        explanation:
          'The lecturer explicitly states that managing two languages does not divide a finite mental reservoir.',
      },
      {
        id: 'q2',
        prompt:
          'What cognitive benefit is linked to long-term bilingual word selection?',
        options: [
          'Stronger attentional flexibility during complex problem solving',
          'Total elimination of memory decay',
          'Faster silent reading of mathematical symbols',
          'Deactivation of the second language permanently',
        ],
        correctIndex: 0,
        explanation:
          'Repeated selective inhibition appears to strengthen attentional flexibility.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listening-c2-panel',
    title: 'Diplomatic Rhetoric, Irony & Understatement',
    category: 'listening',
    cefrLevel: 'C2',
    durationMinutes: 20,
    summary:
      'Decode subtle British understatement, hedged disagreement, and rhetorical framing in a high-level policy roundtable.',
    lessonBody:
      'At C2 mastery, literal word comprehension is not enough—listeners must detect understated disagreement ("an ambitious timetable", "not entirely without merit") and unspoken implications.\n\nListen closely to the British speaker\'s tone and word choice before answering.',
    audioScript:
      'Chair: Ambassador Reed, how did the delegation receive the revised maritime proposal?\nAmbassador Reed: Well, one might describe the reception as thoughtfully reserved. While several clauses were acknowledged as technically ingenious, the consensus was that the implementation schedule remains somewhat aspirational. In short, nobody walked away from the table, yet we would be premature to order celebratory ink just yet.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'One might describe the reception as thoughtfully reserved.',
      'The implementation schedule remains somewhat aspirational.',
      'We would be premature to order celebratory ink just yet.',
    ],
    fillInGaps: [
      {
        id: 'gap-c2-1',
        sentenceBefore:
          'The consensus was that the implementation schedule remains somewhat ',
        sentenceAfter: '.',
        answer: 'aspirational',
        hint: 'Ambitious or hopeful rather than realistic right now',
        audioPrompt:
          'The consensus was that the implementation schedule remains somewhat aspirational.',
      },
      {
        id: 'gap-c2-2',
        sentenceBefore: 'We would be ',
        sentenceAfter: ' to order celebratory ink just yet.',
        answer: 'premature',
        hint: 'Too early or ahead of proper timing',
        audioPrompt:
          'We would be premature to order celebratory ink just yet.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'What does Ambassador Reed actually mean by calling the schedule "somewhat aspirational"?',
        options: [
          'The timeline is unrealistically fast and unlikely to be met as written',
          'The delegation unanimously signed the schedule on the spot',
          'Every delegate admired the speed of the rollout',
          'The proposal contained no dates at all',
        ],
        correctIndex: 0,
        explanation:
          'In diplomatic British English, calling a plan "somewhat aspirational" politely signals that it is unrealistic.',
      },
      {
        id: 'q2',
        prompt: 'What is the overall status of the negotiations?',
        options: [
          'Talks are still open, though an agreement has not yet been reached',
          'Negotiations have collapsed permanently',
          'The treaty has already been signed and celebrated',
          'The committee refused to read the maritime clauses',
        ],
        correctIndex: 0,
        explanation:
          '"Nobody walked away from the table, yet we would be premature..." indicates ongoing dialogue without final agreement.',
      },
    ],
    isPublished: true,
  },

  // Expanded Listening Collection (5 additional lessons per level A1-C1)
  ...EXPANDED_LISTENING_MATERIALS,

  // ==========================================================
  // D. READING PRACTICE ACROSS ALL CEFR LEVELS (A1 - C2, 30 PER LEVEL)
  // ==========================================================
  ...ALL_READING_MATERIALS,

  // ==========================================================
  // C. WRITING PRACTICE ACROSS ALL MODES
  // ==========================================================
  {
    id: 'mat-writing-daily',
    title: 'Daily Writing Challenge: One Small Habit That Changed Your Week',
    category: 'writing',
    writingType: 'daily_challenge',
    cefrLevel: 'B1',
    durationMinutes: 15,
    summary:
      'Practice crisp daily reflection in 100–160 words focusing on cause-and-effect transitions and vivid verbs.',
    lessonBody:
      'Daily challenges build writing stamina without perfectionism. Aim for 3 clear parts: (1) What small habit you tried, (2) What surprised you, and (3) Whether you will keep doing it.',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt:
      'Daily Challenge: Describe one small 10-minute habit (reading, walking without your phone, journaling, or listening to English audio) that improved your focus or mood recently. Write 100–160 words.',
    keyExamples: [
      'At first, leaving my phone in another room felt inconvenient; however, my concentration doubled within three days.',
    ],
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
  },
  {
    id: 'mat-writing-paragraph',
    title: 'Paragraph Writing: Topic Sentence & Supporting Evidence',
    category: 'writing',
    writingType: 'paragraph',
    cefrLevel: 'B1',
    durationMinutes: 15,
    summary:
      'Master single-paragraph unity with a crisp topic sentence, two concrete details, and a concluding takeaway.',
    lessonBody:
      'A strong academic or professional paragraph makes ONE clear point. Open with a specific topic sentence, support it with two concrete examples, and close by connecting back to your main idea.',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt:
      'Paragraph Prompt: Write one cohesive 90–140 word paragraph explaining why learning a second language changes the way someone listens or reads. Include a clear topic sentence and at least two linking words ("Furthermore", "For instance", "Therefore").',
    keyExamples: [
      'Learning a second language sharpens attention to subtle cultural context in everyday conversation.',
    ],
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
  },
  {
    id: 'mat-writing-argument',
    title: 'Essay Writing: Persuasive Opinion & Peer Seminars',
    category: 'writing',
    writingType: 'essay',
    cefrLevel: 'B2',
    durationMinutes: 25,
    summary:
      'Draft a structured 140–220 word essay using clear topic sentences, concessive transitions, and concrete evidence.',
    lessonBody:
      'Strong persuasive writing balances a clear thesis with fair acknowledgment of the opposing perspective.\n\nRecommended Blueprint:\n1. Opening Claim: State your position directly.\n2. Supporting Evidence: Give one concrete example.\n3. Concession & Rebuttal: Use "Admittedly..." or "While it is true that..." followed by "Nevertheless...".',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt:
      'Essay Prompt: Should secondary schools replace at least one hour of passive lecture time each week with guided peer-discussion seminars? Write 140–220 words defending your view with at least one concessive transition ("Although", "Nevertheless", or "Despite").',
    keyExamples: [
      'Admittedly, unstructured discussions can drift off-topic; nevertheless, guided seminars build rapid oral fluency.',
    ],
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
  },
  {
    id: 'mat-writing-email',
    title: 'Email Writing: Rescheduling & Polite Professional Follow-Up',
    category: 'writing',
    writingType: 'email',
    cefrLevel: 'B2',
    durationMinutes: 15,
    summary:
      'Write a polite, concise workplace or academic email requesting a meeting change and proposing clear alternatives.',
    lessonBody:
      'Effective English emails respect the reader’s time: include a concise greeting, state your purpose in sentence one, propose two concrete alternative times, and close warmly.',
    audioScript: '',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt:
      'Email Prompt: Write a polite professional email (90–150 words) to a project mentor, Ms. Elena Vance, asking to move Thursday’s 2:00 PM feedback meeting to Friday morning due to a scheduling conflict, and summarizing one question you want to discuss.',
    keyExamples: [
      'Would it be possible to reschedule our Thursday check-in to Friday at 10:00 AM?',
      'Thank you very much for your flexibility and guidance.',
    ],
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
  },
  {
    id: 'mat-writing-story',
    title: 'Story Writing: The Missed Train & Unexpected Detour',
    category: 'writing',
    writingType: 'story',
    cefrLevel: 'B2',
    durationMinutes: 20,
    summary:
      'Craft a vivid narrative micro-story using sensory details, past continuous pacing, and a meaningful ending.',
    lessonBody:
      'Great short stories anchor the reader in a specific moment using sound, light, and dialogue. Alternate between Past Simple for key plot actions and Past Continuous for atmosphere.',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt:
      'Story Prompt: Write a short story (120–200 words) beginning with: "As the rain tapped against the station glass, I realized my train had left two minutes ago—and then I noticed the handwritten note on the bench beside me."',
    keyExamples: [
      'While commuters hurried past under dark umbrellas, an unfamiliar envelope rested quietly beside my suitcase.',
    ],
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
  },

  // ==========================================================
  // GRAMMAR, VOCABULARY & DIAGNOSTICS
  // ==========================================================
  {
    id: 'mat-grammar-conditionals',
    title: 'Mixed Conditionals & Subtle Hypotheticals',
    category: 'grammar',
    cefrLevel: 'B2',
    durationMinutes: 18,
    summary:
      'Master how past decisions reshape present outcomes and how enduring traits alter past events using Type 2/3 mixed conditionals.',
    lessonBody:
      'Mixed conditionals bridge past causes with present realities—or permanent traits with past outcomes.\n\n1. Past Condition -> Present Result:\nUse "If + Past Perfect, would + base verb" when an unfulfilled past action explains your current situation.\n\n2. Present Condition -> Past Result:\nUse "If + Past Simple, would have + past participle" when an ongoing trait explains why something happened in the past.',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'If I had studied linguistics in college, I would speak three languages fluently today.',
      'If she were more patient, she would not have interrupted the keynote speaker yesterday.',
      'Had the committee reviewed the draft thoroughly, the policy would be active right now.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'Choose the correct mixed conditional: "If Lucas ______ the early train, he would be sitting in the seminar right now."',
        options: ['had caught', 'caught', 'would catch', 'has caught'],
        correctIndex: 0,
        explanation:
          'A past unreal condition ("had caught") produces a present unreal result ("would be sitting right now").',
      },
      {
        id: 'q2',
        prompt:
          'Select the formal inverted equivalent of "If they had checked the rubric, they would know the grading criteria now."',
        options: [
          'Had they checked the rubric, they would know the grading criteria now.',
          'Did they check the rubric, they would know the grading criteria now.',
          'Have they checked the rubric, they would know the grading criteria now.',
          'Were they checked the rubric, they would know the grading criteria now.',
        ],
        correctIndex: 0,
        explanation:
          'Third-conditional inversion replaces "If they had..." with "Had they...".',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-vocab-precision',
    title: 'Academic Verbs & Precision Collocations',
    category: 'vocabulary',
    cefrLevel: 'B2',
    durationMinutes: 15,
    summary:
      'Replace vague everyday verbs like "make", "get", and "show" with high-precision academic verbs and natural collocations.',
    lessonBody:
      'Fluency at B2 and C1 levels depends on collocation—knowing which verbs naturally pair with specific nouns.\n\n- Mitigate (reduce severity of a risk or problem)\n- Corroborate (confirm evidence with independent support)\n- Exacerbate (make an existing issue worse)\n- Formulate (develop a clear hypothesis or plan)',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'The longitudinal study corroborated our initial findings on spaced repetition.',
      'Clear visual scaffolding can mitigate cognitive overload during complex grammar drills.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'Which verb collocates naturally: "The witness testimony helped ______ the researcher\'s timeline."',
        options: ['corroborate', 'enlarge', 'say', 'deliver'],
        correctIndex: 0,
        explanation:
          '"Corroborate" means to confirm or support a statement with independent evidence.',
      },
      {
        id: 'q2',
        prompt: 'Choose the exact opposite of "alleviate":',
        options: ['exacerbate', 'articulate', 'formulate', 'synthesize'],
        correctIndex: 0,
        explanation:
          '"Exacerbate" means to make an existing problem worse.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-assessment-cefr',
    title: 'Comprehensive CEFR B1–B2 Diagnostic Assessment',
    category: 'assessment',
    cefrLevel: 'B2',
    durationMinutes: 25,
    summary:
      'Evaluate grammar accuracy, idiomatic vocabulary, cohesive linking, and reading inference across graded challenges.',
    lessonBody:
      'This diagnostic assessment measures practical mastery across verb aspect, formal connectors, lexical precision, and reading inference. Review the rules briefly before locking in your answers.',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Despite facing tight deadlines, the editorial team delivered an error-free issue.',
      'The advisor insisted that every candidate submit an original portfolio.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt:
          'Choose the grammatically accurate connector: "______ the heavy rain, the outdoor debate proceeded on schedule."',
        options: ['Despite', 'Although', 'Even though', 'However'],
        correctIndex: 0,
        explanation:
          '"Despite" is a preposition followed by a noun phrase ("the heavy rain").',
      },
      {
        id: 'q2',
        prompt:
          'Select the formal mandative subjunctive: "The dean recommended that the student ______ the introductory seminar."',
        options: ['attend', 'attends', 'attended', 'to attend'],
        correctIndex: 0,
        explanation:
          'After "recommend that...", formal English uses the bare base verb ("attend").',
      },
      {
        id: 'q3',
        prompt:
          'Choose the correct inversion: "Not only ______ the essay early, but he also peer-reviewed two drafts."',
        options: [
          'did he complete',
          'he completed',
          'completed he',
          'was he complete',
        ],
        correctIndex: 0,
        explanation:
          'Negative adverbials like "Not only" at the start trigger auxiliary-subject inversion.',
      },
    ],
    isPublished: true,
  },
  ...EXPANDED_SKILLS_MATERIALS,
];

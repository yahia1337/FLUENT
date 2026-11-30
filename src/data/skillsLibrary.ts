import { LearningMaterial } from '../types';

export type SeedSkillInput = Omit<
  LearningMaterial,
  'teacherId' | 'teacherName' | 'createdAt' | 'updatedAt'
>;

export const EXPANDED_SKILLS_MATERIALS: SeedSkillInput[] = [
  {
    id: 'mat-vocab-phrasal-everyday',
    title: 'Phrasal Verbs in Real Conversation (Separable vs. Inseparable)',
    category: 'vocabulary',
    cefrLevel: 'B1',
    durationMinutes: 15,
    topic: 'Phrasal Verbs',
    summary:
      'Master high-frequency conversational phrasal verbs like "figure out", "bring up", "run into", and "put off" with natural pronoun placement.',
    lessonBody:
      'Native speakers rely on phrasal verbs far more than formal Latinate verbs in everyday speech.\n\n1. Separable Phrasal Verbs (pronouns MUST go in the middle):\n"We put off the meeting" or "We put it off." (Never "put off it".)\n\n2. Inseparable Phrasal Verbs (keep the verb + particle together):\n"I ran into an old classmate" or "I ran into her."',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Let’s figure it out before Friday afternoon.',
      'Please don’t put off booking your train ticket.',
      'I unexpectedly ran into my former supervisor downtown.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Choose the grammatically natural sentence using a pronoun:',
        options: [
          'Let’s put it off until Monday morning.',
          'Let’s put off it until Monday morning.',
          'Let’s put until Monday off it.',
          'Let’s off put it until Monday.',
        ],
        correctIndex: 0,
        explanation: 'With separable phrasal verbs like "put off", object pronouns ("it") go between the verb and particle.',
      },
      {
        id: 'q2',
        prompt: 'What does "bring up" mean in: "I didn’t want to bring up the budget during lunch"?',
        options: [
          'Mention a topic in conversation',
          'Carry paperwork upstairs',
          'Cancel a meeting abruptly',
          'Increase total spending',
        ],
        correctIndex: 0,
        explanation: '"Bring up" means to introduce or mention a subject.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-vocab-phrasal-workplace',
    title: 'Workplace Phrasal Verbs & Idiomatic Expressions',
    category: 'vocabulary',
    cefrLevel: 'B2',
    durationMinutes: 16,
    topic: 'Phrasal Verbs',
    summary:
      'Use crisp business-ready phrasal verbs—"follow up", "narrow down", "iron out", and "wrap up"—during meetings and interviews.',
    lessonBody:
      'Replacing stiff phrasing with accurate workplace phrasal verbs makes you sound confident and natural.\n\n- Follow up: check progress after an earlier message\n- Narrow down: reduce a long list to top choices\n- Iron out: resolve small remaining details\n- Wrap up: bring a discussion or task cleanly to an end',
    audioScript: '',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'We narrowed down twenty applicants to three finalists.',
      'Let’s iron out the remaining scheduling details tomorrow.',
      'I will follow up with a concise recap email this afternoon.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Complete the meeting phrase: "We still need to ______ two minor bugs before Friday’s release."',
        options: ['iron out', 'break down', 'call off', 'run over'],
        correctIndex: 0,
        explanation: '"Iron out" means to smooth over or resolve minor remaining difficulties.',
      },
      {
        id: 'q2',
        prompt: 'Which expression means "finish a meeting cleanly"?',
        options: ['wrap up', 'put across', 'back out', 'turn down'],
        correctIndex: 0,
        explanation: '"Wrap up" means to conclude a meeting or task.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-grammar-fillers-linkers',
    title: 'Natural Discourse Fillers, Hesitation Linkers & Softening',
    category: 'grammar',
    cefrLevel: 'B1',
    durationMinutes: 14,
    topic: 'Fillers & Fluency',
    summary:
      'Replace awkward silence or "um" with natural native fillers ("To be honest", "That reminds me", "Come to think of it") that buy thinking time gracefully.',
    lessonBody:
      'Fluent speakers pause all the time—they just fill thinking pauses with natural discourse markers instead of dead silence.\n\n1. Buying Thinking Time: "That is a great question—let me think for a second..." / "Come to think of it..."\n2. Softening Disagreement: "I see your point, though...", "To be fair..."\n3. Recapping Clearly: "In a nutshell...", "What I mean is..."',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Come to think of it, we actually tried that approach last spring.',
      'To be fair, the timeline was tighter than usual.',
      'In a nutshell, shorter practice sessions beat weekend cramming.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Which discourse marker works best when politely expressing an unexpected realization while speaking?',
        options: [
          'Come to think of it,',
          'Notwithstanding the clause,',
          'In conclusion therefore,',
          'Hereby I recall,',
        ],
        correctIndex: 0,
        explanation: '"Come to think of it" naturally introduces a thought that just occurred to you.',
      },
      {
        id: 'q2',
        prompt: 'Which phrase politely softens disagreement in a discussion?',
        options: [
          'I see where you are coming from, though I think...',
          'You are completely wrong about...',
          'Stop talking so I can explain...',
          'Nobody believes that anymore...',
        ],
        correctIndex: 0,
        explanation: 'Acknowledging the listener’s angle first keeps discussions collaborative.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-vocab-roleplay-interviews',
    title: 'Job Interviews & Everyday Roleplay Blueprints',
    category: 'vocabulary',
    cefrLevel: 'B2',
    durationMinutes: 18,
    topic: 'Interviews & Roleplays',
    summary:
      'Internalize high-impact opening, clarifying, and STAR storytelling frames for English job interviews and real-world roleplay scenarios.',
    lessonBody:
      'Strong interview and roleplay responses combine clear structure with authentic tone:\n\n- Opening Hook: "To give you the quick background..."\n- Clarifying Ambiguity: "Just to make sure I am answering the right angle..."\n- Quantifying Impact: "As a result, onboarding time dropped by thirty percent."\n- Polite Roleplay Negotiation: "Would it be possible to adjust..."',
    audioScript: '',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'To give you the quick background, I led a three-person pilot project.',
      'Would it be possible to explore an alternative timeline?',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'In the STAR interview framework, what should you emphasize in the "Result" step?',
        options: [
          'A concrete measurable outcome or lesson learned',
          'A general complaint about former coworkers',
          'Unrelated hobbies from school',
          'Repeating the interviewer’s question word-for-word',
        ],
        correctIndex: 0,
        explanation: 'Quantified impact or a clear takeaway proves your actions made a difference.',
      },
      {
        id: 'q2',
        prompt: 'Which phrase buys thinking time professionally during a tough interview question?',
        options: [
          'That is a thoughtful question—let me choose the clearest example.',
          'Wait, I wasn’t listening.',
          'Hold on, I forgot everything.',
          'Next question, please.',
        ],
        correctIndex: 0,
        explanation: 'Framing your pause deliberately conveys poise and clarity.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-assessment-c1-exam',
    title: 'C1 Advanced & IELTS Academic Practice Test',
    category: 'assessment',
    cefrLevel: 'C1',
    durationMinutes: 25,
    topic: 'Exams',
    summary:
      'Challenge advanced C1 grammar inversion, academic register, concession clauses, and precise lexical distinctions.',
    lessonBody:
      'High-band IELTS and Cambridge C1 assessments reward natural structural range: participle clauses, cleft sentences, formal hedging, and collocation accuracy.',
    audioScript: '',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Seldom have urban planners faced such rapid demographic shifts.',
      'Had the pilot cohort been larger, the variance might have narrowed.',
    ],
    fillInGaps: [],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Choose the accurate C1 inversion: "Seldom ______ such a balanced synthesis of quantitative and qualitative data."',
        options: [
          'have researchers produced',
          'researchers have produced',
          'did researchers produced',
          'were researchers produce',
        ],
        correctIndex: 0,
        explanation: 'Fronted negative/restrictive adverbs like "Seldom" trigger auxiliary-subject inversion.',
      },
      {
        id: 'q2',
        prompt: 'Select the precise academic hedge: "The preliminary trial ______ a modest link between sleep regularity and vocal clarity."',
        options: ['points to', 'forces out', 'proves beyond doubt', 'blows up'],
        correctIndex: 0,
        explanation: '"Points to" expresses cautious, evidence-based academic support.',
      },
      {
        id: 'q3',
        prompt: 'Complete the participle clause: "______ thoroughly over six months, the prototype passed final inspection easily."',
        options: ['Having been tested', 'Testing itself', 'To have testing', 'Being test'],
        correctIndex: 0,
        explanation: 'Passive perfect participle ("Having been tested") shows a completed prior action on the subject.',
      },
    ],
    isPublished: true,
  },
];

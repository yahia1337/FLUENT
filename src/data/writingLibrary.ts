import { CefrLevel, EssayStyle, LearningMaterial } from '../types';

export interface WritingToolkit {
  wordTarget: { min: number; max: number };
  recommendedMinutes: number;
  structureOutline: string[];
  formalExpressions: Array<{ expression: string; purpose: string }>;
  collocations: string[];
  academicSynonyms: Array<{ basic: string; academic: string }>;
  cohesionTransitions: Array<{ group: string; phrases: string[] }>;
}

export const CEFR_WORD_TARGETS: Record<CefrLevel, { min: number; max: number }> = {
  A1: { min: 60, max: 90 },
  A2: { min: 100, max: 140 },
  B1: { min: 150, max: 200 },
  B2: { min: 210, max: 260 },
  C1: { min: 260, max: 320 },
  C2: { min: 290, max: 360 },
};

const ESSAY_STYLE_OUTLINES: Record<EssayStyle, string[]> = {
  opinion: [
    'Introduction: Paraphrase the topic and state your clear opinion (agree, disagree, or balanced extent).',
    'Body Paragraph 1: Present your strongest reason with a concrete example or explanation.',
    'Body Paragraph 2: Develop a second supporting reason or address a minor counterargument.',
    'Conclusion: Restate your thesis in fresh wording and summarize your core reasoning.',
  ],
  discussion: [
    'Introduction: Introduce the debate objectively and mention that both perspectives carry merit before stating your view.',
    'Body Paragraph 1: Explain the first viewpoint fairly with clear supporting reasoning.',
    'Body Paragraph 2: Examine the opposing viewpoint and explain why your own stance is stronger.',
    'Conclusion: Synthesize both positions and close with a reasoned final judgment.',
  ],
  argumentative: [
    'Introduction: Frame the issue in context and state a clear analytical thesis on causes/solutions or pros/cons.',
    'Body Paragraph 1: Analyze the primary argument, cause, or advantage in depth with evidence.',
    'Body Paragraph 2: Examine a key counterargument, disadvantage, or practical solution.',
    'Conclusion: Tie both body arguments together and emphasize the long-term implication.',
  ],
};

export function getWritingToolkitForTask(
  cefrLevel: CefrLevel,
  essayStyle: EssayStyle = 'opinion'
): WritingToolkit {
  const wordTarget = CEFR_WORD_TARGETS[cefrLevel];
  const recommendedMinutes =
    cefrLevel === 'A1' || cefrLevel === 'A2'
      ? 20
      : cefrLevel === 'B1'
        ? 25
        : cefrLevel === 'B2'
          ? 35
          : 40;

  const isLower = cefrLevel === 'A1' || cefrLevel === 'A2';
  const isMid = cefrLevel === 'B1' || cefrLevel === 'B2';

  const formalExpressions = isLower
    ? [
        { expression: 'In my opinion, ...', purpose: 'State a clear personal viewpoint' },
        { expression: 'One important reason is that...', purpose: 'Introduce your main support' },
        { expression: 'On the other hand, ...', purpose: 'Contrast another idea' },
        { expression: 'In conclusion, I believe that...', purpose: 'Close your essay clearly' },
      ]
    : isMid
      ? [
          { expression: 'From my perspective, it is evident that...', purpose: 'Present a clear academic stance' },
          { expression: 'Proponents of this view argue that...', purpose: 'Introduce View A neutrally' },
          { expression: 'While it is true that..., nevertheless...', purpose: 'Build a balanced concession' },
          { expression: 'Taking these factors into account, ...', purpose: 'Signal your conclusion' },
        ]
      : [
          { expression: 'There is compelling evidence to suggest that...', purpose: 'Open a nuanced analytical claim' },
          { expression: 'Advocates contend that..., whereas critics maintain...', purpose: 'Frame competing positions cleanly' },
          { expression: 'Notwithstanding these drawbacks, ...', purpose: 'Introduce a sophisticated rebuttal' },
          { expression: 'Ultimately, a sustainable balance requires...', purpose: 'Deliver a decisive academic conclusion' },
        ];

  const collocations = isLower
    ? ['daily routine', 'save time', 'public transport', 'healthy lifestyle', 'learn skills']
    : isMid
      ? [
          'play a crucial role',
          'raise public awareness',
          'pose a challenge',
          'long-term benefits',
          'bridge the gap',
        ]
      : [
          'mitigate adverse effects',
          'exacerbate existing inequalities',
          'foster critical inquiry',
          'allocate finite resources',
          'empirical evidence indicates',
        ];

  const academicSynonyms = isLower
    ? [
        { basic: 'good', academic: 'helpful / beneficial' },
        { basic: 'bad', academic: 'harmful / unhelpful' },
        { basic: 'big', academic: 'important / major' },
        { basic: 'think', academic: 'believe / consider' },
      ]
    : isMid
      ? [
          { basic: 'important', academic: 'essential / significant' },
          { basic: 'show', academic: 'demonstrate / illustrate' },
          { basic: 'problem', academic: 'issue / challenge' },
          { basic: 'a lot of', academic: 'numerous / considerable' },
        ]
      : [
          { basic: 'big impact', academic: 'profound influence / substantive effect' },
          { basic: 'solve a problem', academic: 'address / ameliorate an issue' },
          { basic: 'more and more', academic: 'increasingly / progressively' },
          { basic: 'important', academic: 'pivotal / paramount / indispensable' },
        ];

  const cohesionTransitions = isLower
    ? [
        { group: 'Adding', phrases: ['First', 'Also', 'In addition'] },
        { group: 'Contrast', phrases: ['But', 'However', 'On the other hand'] },
        { group: 'Result', phrases: ['Because', 'So', 'Therefore'] },
      ]
    : isMid
      ? [
          { group: 'Adding', phrases: ['Furthermore', 'Moreover', 'In addition to this'] },
          { group: 'Contrast', phrases: ['However', 'Nevertheless', 'Although', 'In contrast'] },
          { group: 'Examples & Result', phrases: ['For instance', 'Consequently', 'As a result'] },
        ]
      : [
          { group: 'Adding & Framing', phrases: ['Moreover', 'Equally important', 'By the same token'] },
          { group: 'Concession & Contrast', phrases: ['Notwithstanding', 'Conversely', 'Albeit', 'Yet'] },
          { group: 'Synthesis & Result', phrases: ['Consequently', 'In this respect', 'Ultimately'] },
        ];

  return {
    wordTarget,
    recommendedMinutes,
    structureOutline: ESSAY_STYLE_OUTLINES[essayStyle],
    formalExpressions,
    collocations,
    academicSynonyms,
    cohesionTransitions,
  };
}

function makeEssayMaterial(params: {
  id: string;
  cefrLevel: CefrLevel;
  essayStyle: EssayStyle;
  topic: string;
  title: string;
  summary: string;
  prompt: string;
  keyExamples: string[];
}): LearningMaterial {
  const toolkit = getWritingToolkitForTask(params.cefrLevel, params.essayStyle);
  const styleLabel =
    params.essayStyle === 'opinion'
      ? 'Opinion Essay'
      : params.essayStyle === 'discussion'
        ? 'Discussion Essay'
        : 'Argumentative Essay';

  return {
    id: params.id,
    title: params.title,
    category: 'writing',
    writingType: 'essay',
    essayStyle: params.essayStyle,
    topic: params.topic,
    cefrLevel: params.cefrLevel,
    durationMinutes: toolkit.recommendedMinutes,
    targetWordRange: toolkit.wordTarget,
    summary: params.summary,
    lessonBody: `${styleLabel} Blueprint (CEFR ${params.cefrLevel} · ${toolkit.wordTarget.min}–${toolkit.wordTarget.max} words):\n${toolkit.structureOutline
      .map((step, i) => `${i + 1}. ${step}`)
      .join('\n')}`,
    audioScript: '',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: params.prompt,
    keyExamples: params.keyExamples,
    fillInGaps: [],
    quizQuestions: [],
    isPublished: true,
    teacherId: 'system-curriculum',
    teacherName: 'Fluentra Academic Writing',
  };
}

export const IELTS_ESSAY_LIBRARY: LearningMaterial[] = [
  // ================= A1 =================
  makeEssayMaterial({
    id: 'ielts-a1-opinion',
    cefrLevel: 'A1',
    essayStyle: 'opinion',
    topic: 'Education',
    title: 'Opinion Essay: Daily Reading at School',
    summary: 'Express a clear yes/no opinion with two simple reasons and everyday examples.',
    prompt:
      'Many schools ask students to read for 15 minutes every morning. Do you think this is a good idea? Give reasons and one simple example from daily life.',
    keyExamples: [
      'In my opinion, reading for 15 minutes every morning is very helpful for students.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-a1-discussion',
    cefrLevel: 'A1',
    essayStyle: 'discussion',
    topic: 'Everyday Life',
    title: 'Discussion Essay: Studying Alone vs. Studying with Friends',
    summary: 'Compare two familiar study habits and share which one you prefer.',
    prompt:
      'Some students prefer to study alone at home, while others like studying with friends at the library. Discuss both ways and say which you prefer.',
    keyExamples: [
      'Studying alone is quiet, while studying with friends lets you ask easy questions.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-a1-argumentative',
    cefrLevel: 'A1',
    essayStyle: 'argumentative',
    topic: 'Environment',
    title: 'Argumentative Essay: Walking & Cycling to Work or School',
    summary: 'Explain benefits and simple challenges of active daily travel.',
    prompt:
      'More people today walk or ride a bicycle instead of using a car for short trips. What are the good points and problems of this choice?',
    keyExamples: [
      'Walking saves money and helps our health, although bad weather can make trips slower.',
    ],
  }),

  // ================= A2 =================
  makeEssayMaterial({
    id: 'ielts-a2-opinion',
    cefrLevel: 'A2',
    essayStyle: 'opinion',
    topic: 'Technology',
    title: 'Opinion Essay: Smartphones in Secondary Classrooms',
    summary: 'Practice giving a clear opinion with cause-and-effect connectors.',
    prompt:
      'Some teachers think students should keep phones in their bags during every class. Do you agree or disagree? Support your opinion with clear examples.',
    keyExamples: [
      'I mostly agree that keeping phones away helps students concentrate better during lessons.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-a2-discussion',
    cefrLevel: 'A2',
    essayStyle: 'discussion',
    topic: 'Everyday Life',
    title: 'Discussion Essay: City Living vs. Small Town Life',
    summary: 'Present both sides fairly using linking phrases and finish with your preference.',
    prompt:
      'Some people prefer living in big cities, whereas others choose quiet small towns. Discuss both views and give your own opinion.',
    keyExamples: [
      'On the one hand, cities offer many jobs; on the other hand, small towns feel calmer and friendlier.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-a2-argumentative',
    cefrLevel: 'A2',
    essayStyle: 'argumentative',
    topic: 'Environment',
    title: 'Argumentative Essay: Reducing Plastic Waste in Local Shops',
    summary: 'Identify why plastic waste happens and suggest practical everyday solutions.',
    prompt:
      'Shops still use a lot of single-use plastic bags and packaging. Why does this happen, and what simple steps can shops and customers take?',
    keyExamples: [
      'Bringing reusable cloth bags is an easy habit that cuts plastic waste every week.',
    ],
  }),

  // ================= B1 =================
  makeEssayMaterial({
    id: 'ielts-b1-opinion',
    cefrLevel: 'B1',
    essayStyle: 'opinion',
    topic: 'Education',
    title: 'Opinion Essay: Practical Life Skills vs. Exam Subjects',
    summary: 'Build a structured 4-paragraph IELTS opinion essay with clear topic sentences.',
    prompt:
      'Some educators argue that high schools should spend more time teaching practical skills like budgeting and communication, even if it reduces exam preparation. To what extent do you agree or disagree?',
    keyExamples: [
      'While academic exams remain important, practical communication and financial skills prepare teenagers more effectively for adulthood.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-b1-discussion',
    cefrLevel: 'B1',
    essayStyle: 'discussion',
    topic: 'Technology',
    title: 'Discussion Essay: Online Learning vs. In-Person Courses',
    summary: 'Balance advantages of flexible remote study against classroom interaction.',
    prompt:
      'Many learners now take university and language courses online rather than attending physical classrooms. Discuss both views and give your own opinion.',
    keyExamples: [
      'Although online courses offer remarkable flexibility, face-to-face seminars foster spontaneous discussion and accountability.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-b1-argumentative',
    cefrLevel: 'B1',
    essayStyle: 'argumentative',
    topic: 'Society',
    title: 'Argumentative Essay: Encouraging Youth Volunteering',
    summary: 'Analyze benefits and drawbacks of making community service part of school.',
    prompt:
      'In several countries, secondary students are encouraged or required to complete unpaid community volunteering before graduation. Do the advantages of this policy outweigh the disadvantages?',
    keyExamples: [
      'Community service cultivates empathy and teamwork, provided schools keep weekly hours manageable.',
    ],
  }),

  // ================= B2 =================
  makeEssayMaterial({
    id: 'ielts-b2-opinion',
    cefrLevel: 'B2',
    essayStyle: 'opinion',
    topic: 'Technology',
    title: 'Opinion Essay: AI Writing Assistants & Critical Thinking',
    summary: 'Write an IELTS Band 7-style essay evaluating reliance on automated tools.',
    prompt:
      'As automated writing and translation tools become widespread, some commentators warn that students rely less on independent thinking. To what extent do you agree or disagree?',
    keyExamples: [
      'Automated feedback can accelerate revision; however, genuine intellectual growth still depends on learners structuring arguments independently.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-b2-discussion',
    cefrLevel: 'B2',
    essayStyle: 'discussion',
    topic: 'Society',
    title: 'Discussion Essay: Public Funding for Arts vs. Healthcare',
    summary: 'Examine competing civic priorities with formal academic register and cohesion.',
    prompt:
      'Some people believe governments should direct almost all public funding toward healthcare and science, while others argue that cultural institutions and the arts deserve sustained investment. Discuss both views and state your opinion.',
    keyExamples: [
      'While essential healthcare rightfully commands priority, public arts funding preserves shared cultural identity and civic vitality.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-b2-argumentative',
    cefrLevel: 'B2',
    essayStyle: 'argumentative',
    topic: 'Environment',
    title: 'Argumentative Essay: Urban Congestion & Car-Free City Centers',
    summary: 'Evaluate causes, economic trade-offs, and realistic urban transit reforms.',
    prompt:
      'Traffic congestion and air pollution remain severe in many major cities. Should municipal authorities ban private cars from historic city centers, or focus instead on expanding affordable public transit?',
    keyExamples: [
      'Restricting private vehicles yields cleaner air only when paired with reliable, frequent public transit alternatives.',
    ],
  }),

  // ================= C1 =================
  makeEssayMaterial({
    id: 'ielts-c1-opinion',
    cefrLevel: 'C1',
    essayStyle: 'opinion',
    topic: 'Science',
    title: 'Opinion Essay: Open-Access Research & Innovation Incentives',
    summary: 'Synthesize complex institutional trade-offs using precise academic collocations.',
    prompt:
      'Publicly funded scientific research should always be published free of charge to the general public, regardless of commercial publishing interests. To what extent do you agree or disagree?',
    keyExamples: [
      'Mandating open access accelerates cross-disciplinary discovery, though sustainable editorial peer-review funding must accompany such reform.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-c1-discussion',
    cefrLevel: 'C1',
    essayStyle: 'discussion',
    topic: 'Psychology',
    title: 'Discussion Essay: Measurable Productivity vs. Deep Creative Work',
    summary: 'Construct nuanced concessions and high-level cohesion across contrasting paradigms.',
    prompt:
      'Modern organizations increasingly evaluate employees through real-time productivity metrics, whereas many researchers argue that meaningful innovation requires unmonitored creative autonomy. Discuss both perspectives and give your own view.',
    keyExamples: [
      'Excessive reliance on quantitative output indicators risks optimizing short-term routine efficiency at the expense of original problem-solving.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-c1-argumentative',
    cefrLevel: 'C1',
    essayStyle: 'argumentative',
    topic: 'Education',
    title: 'Argumentative Essay: Standardized Testing in University Admissions',
    summary: 'Present an authoritative critique balancing meritocracy, equity, and holistic review.',
    prompt:
      'Many selective universities are reconsidering standardized entrance examinations in favor of holistic portfolio assessments. Do the long-term benefits of reducing standardized testing outweigh the risks to objective fairness?',
    keyExamples: [
      'Although standardized examinations imperfectly capture creative potential, eliminating them without transparent criteria may inadvertently amplify socioeconomic privilege.',
    ],
  }),

  // ================= C2 =================
  makeEssayMaterial({
    id: 'ielts-c2-opinion',
    cefrLevel: 'C2',
    essayStyle: 'opinion',
    topic: 'Society',
    title: 'Opinion Essay: Algorithmic Curation & Epistemic Diversity',
    summary: 'Demonstrate C2 lexical precision, subtle concession, and sophisticated syntactic variety.',
    prompt:
      'Recommendation algorithms optimize user engagement by confirming existing preferences, potentially narrowing civic discourse. To what degree should democratic societies regulate algorithmic personalization in public information platforms?',
    keyExamples: [
      'While heavy-handed content mandates threaten free expression, transparency around engagement-driven amplification represents a proportionate civic safeguard.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-c2-discussion',
    cefrLevel: 'C2',
    essayStyle: 'discussion',
    topic: 'Environment',
    title: 'Discussion Essay: Technological Geo-Solutions vs. Behavioral Restraint',
    summary: 'Weigh competing philosophical and policy frameworks with seamless academic coherence.',
    prompt:
      'Some policymakers contend that technological breakthroughs alone will resolve climate instability without major lifestyle changes, whereas critics insist that structural consumption restraint is indispensable. Discuss both views and articulate your stance.',
    keyExamples: [
      'Clean engineering innovations lower emissions intensity; yet without demand-side moderation, rebound effects routinely erode technical efficiency gains.',
    ],
  }),
  makeEssayMaterial({
    id: 'ielts-c2-argumentative',
    cefrLevel: 'C2',
    essayStyle: 'argumentative',
    topic: 'Education',
    title: 'Argumentative Essay: Specialization vs. Interdisciplinary Literacy',
    summary: 'Craft an authoritative Band 8.5–9 essay on higher-education curriculum design.',
    prompt:
      'Rapid technological specialization increasingly pressures universities to narrow undergraduate curricula toward immediate vocational utility. Does prioritizing early specialization ultimately undermine both intellectual adaptability and civic resilience?',
    keyExamples: [
      'Premature vocational narrowing equips graduates for transient tools while leaving them ill-prepared for conceptual shifts across evolving industries.',
    ],
  }),
];

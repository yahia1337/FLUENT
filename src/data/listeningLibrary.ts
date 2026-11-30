import { LearningMaterial } from '../types';

export type SeedListeningInput = Omit<
  LearningMaterial,
  'teacherId' | 'teacherName' | 'createdAt' | 'updatedAt'
>;

export const EXPANDED_LISTENING_MATERIALS: SeedListeningInput[] = [
  // ==========================================================
  // CEFR A1 — 5 Additional Listening Exercises
  // ==========================================================
  {
    id: 'mat-listen-a1-02',
    title: 'Checking Into a City Hotel',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 5,
    topic: 'Everyday Life',
    summary:
      'Practice catching room numbers, breakfast hours, and polite front-desk questions during hotel check-in.',
    lessonBody:
      'When arriving at a hotel, listen for dates, room numbers, floor locations, and meal times.\n\nHelpful phrases: "Do you have a reservation?", "Breakfast is served from...", and "The lift is on your left."',
    audioScript:
      'Receptionist: Good evening! Welcome to Parkview Hotel. Do you have a reservation?\nGuest: Yes, my name is Daniel Silva. I booked one single room for three nights.\nReceptionist: Let me check. Yes, Daniel Silva. Your room is 304 on the third floor.\nGuest: Thank you. What time is breakfast tomorrow morning?\nReceptionist: Breakfast is served in the garden dining room from seven to ten. The elevator is straight ahead on your left.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'I booked one single room for three nights.',
      'Your room is 304 on the third floor.',
      'Breakfast is served from seven to ten.',
    ],
    vocabularyNotes: [
      {
        term: 'reservation',
        partOfSpeech: 'noun',
        definition: 'An arrangement made in advance to keep a hotel room or table.',
        example: 'I have a reservation under the name Silva.',
      },
      {
        term: 'elevator',
        partOfSpeech: 'noun',
        definition: 'A machine that carries people between floors (called "lift" in British English).',
        example: 'Take the elevator to the third floor.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a1-02-1',
        sentenceBefore: 'Guest: I booked one single room for three ',
        sentenceAfter: '.',
        answer: 'nights',
        hint: 'Plural of night',
        audioPrompt: 'Yes, my name is Daniel Silva. I booked one single room for three nights.',
      },
      {
        id: 'gap-a1-02-2',
        sentenceBefore: 'Receptionist: Breakfast is served from seven to ',
        sentenceAfter: '.',
        answer: 'ten',
        hint: 'Morning closing hour',
        audioPrompt: 'Breakfast is served in the garden dining room from seven to ten.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-a1-02-1',
        statement: 'The guest is staying on the third floor.',
        isTrue: true,
        explanation: 'The receptionist says room 304 is on the third floor.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Which room number does the receptionist give Daniel?',
        options: ['Room 304', 'Room 403', 'Room 204', 'Room 310'],
        correctIndex: 0,
        explanation: 'The receptionist confirms room 304 on the third floor.',
      },
      {
        id: 'q2',
        prompt: 'Where is the hotel elevator located?',
        options: [
          'Straight ahead on the left',
          'Behind the dining garden',
          'Next to room 304',
          'On the right side of the stairs',
        ],
        correctIndex: 0,
        explanation: 'The receptionist directs Daniel straight ahead on his left.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a1-03',
    title: 'Asking for Directions to the Central Library',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 4,
    topic: 'Conversation',
    summary:
      'Follow clear street-level walking directions using landmarks, traffic lights, and turn instructions.',
    lessonBody:
      'Listening for prepositions of place ("across from", "next to", "at the corner") helps you follow directions without seeing a map.',
    audioScript:
      'Visitor: Excuse me, is the Central Library near here?\nLocal: Yes, it is only a five-minute walk. Go straight down Oak Street for two blocks.\nVisitor: Two blocks straight ahead. Then what?\nLocal: Turn right at the second traffic light, just past the small bakery.\nVisitor: Okay, turn right at the bakery.\nLocal: Exactly. The library is a brick building on your left, across from the city park.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Go straight down Oak Street for two blocks.',
      'Turn right at the second traffic light.',
      'It is across from the city park.',
    ],
    vocabularyNotes: [
      {
        term: 'across from',
        partOfSpeech: 'preposition',
        definition: 'On the opposite side of a street or open area.',
        example: 'The cafe sits across from the train station.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a1-03-1',
        sentenceBefore: 'Go straight down Oak Street for two ',
        sentenceAfter: '.',
        answer: 'blocks',
        hint: 'City street sections between corners',
        audioPrompt: 'Go straight down Oak Street for two blocks.',
      },
      {
        id: 'gap-a1-03-2',
        sentenceBefore: 'The library is on your left, across from the city ',
        sentenceAfter: '.',
        answer: 'park',
        hint: 'Green outdoor area with trees and benches',
        audioPrompt: 'The library is a brick building on your left, across from the city park.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-a1-03-1',
        statement: 'The visitor needs to take a bus to reach the library.',
        isTrue: false,
        explanation: 'The local says it is only a five-minute walk.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Where should the visitor turn right?',
        options: [
          'At the second traffic light past the bakery',
          'At the first corner before the bank',
          'Inside the city park gate',
          'After walking six blocks north',
        ],
        correctIndex: 0,
        explanation: 'The local instructs turning right at the second traffic light past the small bakery.',
      },
      {
        id: 'q2',
        prompt: 'What does the library building look like?',
        options: [
          'A brick building on the left',
          'A tall glass tower next to the bakery',
          'A white wooden house on Oak Street',
          'A blue office building',
        ],
        correctIndex: 0,
        explanation: 'The local describes it as a brick building on your left.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a1-04',
    title: 'Shopping at a Neighborhood Farmers Market',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 5,
    topic: 'Everyday Life',
    summary:
      'Hear friendly questions about fresh fruit prices, weights, and paying by card or cash.',
    lessonBody:
      'Focus on quantity words ("a kilo", "half a dozen", "a small bag") and polite market phrases.',
    audioScript:
      'Vendor: Hello there! Fresh strawberries and sweet apples today.\nShopper: Hi! How much are the strawberries per box?\nVendor: Four pounds a box, or two boxes for seven pounds.\nShopper: Great, I will take two boxes and four green apples, please. Can I pay by card?\nVendor: Yes, contactless card is fine. Let me put everything in a paper bag for you.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'How much are the strawberries per box?',
      'I will take two boxes and four green apples.',
      'Can I pay by card?',
    ],
    vocabularyNotes: [
      {
        term: 'contactless',
        partOfSpeech: 'adjective',
        definition: 'Allowing payment by tapping a card or phone without inserting a PIN.',
        example: 'Most small stalls now accept contactless payment.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a1-04-1',
        sentenceBefore: 'Shopper: I will take two boxes and four green ',
        sentenceAfter: ', please.',
        answer: 'apples',
        hint: 'Crunchy fruit mentioned by the vendor',
        audioPrompt: 'Great, I will take two boxes and four green apples, please.',
      },
      {
        id: 'gap-a1-04-2',
        sentenceBefore: 'Vendor: Let me put everything in a ',
        sentenceAfter: ' bag for you.',
        answer: 'paper',
        hint: 'Material of the bag',
        audioPrompt: 'Let me put everything in a paper bag for you.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What discount does the vendor offer on strawberries?',
        options: [
          'Two boxes for seven pounds instead of eight',
          'Free apples with every strawberry box',
          'Half price after twelve o’clock',
          'Three boxes for five pounds',
        ],
        correctIndex: 0,
        explanation: 'One box is four pounds, while two boxes cost seven pounds.',
      },
      {
        id: 'q2',
        prompt: 'How does the shopper ask to pay?',
        options: [
          'By card',
          'With small coins only',
          'Through a bank check',
          'With a gift voucher',
        ],
        correctIndex: 0,
        explanation: 'The shopper asks "Can I pay by card?" and the vendor accepts contactless.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a1-05',
    title: 'Weekend Plans with a New Neighbor',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 4,
    topic: 'Conversation',
    summary:
      'Listen to two neighbors chatting casually about weekend hobbies, weather, and inviting a friend to lunch.',
    lessonBody:
      'Casual chats use simple future forms like "going to" and friendly invitation phrases such as "Would you like to join us?"',
    audioScript:
      'Maya: Hi Sam! Do you have any plans for this Saturday?\nSam: Hi Maya! In the morning I am going to ride my bike along the river. Why do you ask?\nMaya: My brother and I are cooking lunch in the yard if the weather stays sunny.\nSam: That sounds lovely! What time should I come over?\nMaya: Around one o’clock. Just bring yourself—and maybe some cold lemonade!',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Do you have any plans for this Saturday?',
      'In the morning I am going to ride my bike along the river.',
      'What time should I come over?',
    ],
    vocabularyNotes: [
      {
        term: 'come over',
        partOfSpeech: 'phrasal verb',
        definition: 'To visit someone at their home.',
        example: 'Feel free to come over after four o’clock.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a1-05-1',
        sentenceBefore: 'Sam: In the morning I am going to ride my ',
        sentenceAfter: ' along the river.',
        answer: 'bike',
        hint: 'Two-wheeled bicycle',
        audioPrompt: 'In the morning I am going to ride my bike along the river.',
      },
      {
        id: 'gap-a1-05-2',
        sentenceBefore: 'Maya: Just bring yourself—and maybe some cold ',
        sentenceAfter: '!',
        answer: 'lemonade',
        hint: 'Sweet yellow citrus drink',
        audioPrompt: 'Just bring yourself and maybe some cold lemonade!',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What is Maya doing on Saturday?',
        options: [
          'Cooking lunch in the yard with her brother',
          'Riding a bike along the river',
          'Visiting another city by train',
          'Studying at the neighborhood library',
        ],
        correctIndex: 0,
        explanation: 'Maya invites Sam because she and her brother are cooking lunch in the yard.',
      },
      {
        id: 'q2',
        prompt: 'When should Sam arrive at Maya’s place?',
        options: ['Around 1:00 PM', 'At 9:00 AM', 'Around 6:00 PM', 'On Sunday afternoon'],
        correctIndex: 0,
        explanation: 'Maya says "Around one o’clock."',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a1-06',
    title: 'My First Pet: A Short Morning Story',
    category: 'listening',
    cefrLevel: 'A1',
    durationMinutes: 5,
    topic: 'Storytelling',
    summary:
      'Follow a short, heartwarming past-simple story about adopting a small orange cat named Sunny.',
    lessonBody:
      'Stories at A1 level introduce regular and common irregular past verbs ("found", "walked", "slept", "gave").',
    audioScript:
      'Narrator: Last April, Hannah visited an animal shelter near her apartment. She wanted a quiet pet because she lived in a small flat. In the corner, a tiny orange cat sat inside a yellow basket and looked up at her. Hannah smiled and opened the door. The cat walked straight into her hands and fell asleep. She named him Sunny, and now he waits by the front window every afternoon when she comes home from work.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Last April, Hannah visited an animal shelter near her apartment.',
      'The cat walked straight into her hands and fell asleep.',
    ],
    vocabularyNotes: [
      {
        term: 'animal shelter',
        partOfSpeech: 'noun',
        definition: 'A safe place that cares for lost or homeless pets until they find homes.',
        example: 'Many families adopt dogs and cats from a local animal shelter.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a1-06-1',
        sentenceBefore: 'She wanted a quiet pet because she lived in a small ',
        sentenceAfter: '.',
        answer: 'flat',
        hint: 'Apartment',
        audioPrompt: 'She wanted a quiet pet because she lived in a small flat.',
      },
      {
        id: 'gap-a1-06-2',
        sentenceBefore: 'Now he waits by the front ',
        sentenceAfter: ' every afternoon.',
        answer: 'window',
        hint: 'Glass opening in a wall',
        audioPrompt: 'Now he waits by the front window every afternoon when she comes home from work.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Why did Hannah want a quiet pet?',
        options: [
          'She lived in a small flat',
          'She worked at a hospital all night',
          'She already owned two loud dogs',
          'Her neighbors asked for a cat',
        ],
        correctIndex: 0,
        explanation: 'The story mentions she lived in a small flat.',
      },
      {
        id: 'q2',
        prompt: 'What did the orange cat do when Hannah opened the basket?',
        options: [
          'Walked into her hands and fell asleep',
          'Ran quickly across the shelter room',
          'Hid behind the front window',
          'Jumped onto a high shelf',
        ],
        correctIndex: 0,
        explanation: 'The cat walked straight into her hands and fell asleep.',
      },
    ],
    isPublished: true,
  },

  // ==========================================================
  // CEFR A2 — 5 Additional Listening Exercises
  // ==========================================================
  {
    id: 'mat-listen-a2-02',
    title: 'At the Doctor’s Clinic: Describing Symptoms',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 6,
    topic: 'Everyday Life',
    summary:
      'Practice health vocabulary, duration phrases ("for three days"), and clear advice from a family doctor.',
    lessonBody:
      'Medical consultations often ask how long symptoms have lasted ("How long have you felt this way?") and give dosage instructions ("twice a day after meals").',
    audioScript:
      'Doctor: Come in, Claire. How are you feeling today?\nClaire: Not great, Doctor. I have had a sore throat and a dry cough since Tuesday morning.\nDoctor: Let me check your temperature. Hmm, you have a mild fever, nothing too serious. Have you been drinking plenty of water?\nClaire: A little, but it hurts when I swallow.\nDoctor: That is very common with a seasonal virus. Take these lozenges twice a day, drink warm herbal tea, and rest at home for two days. Come back if the fever rises.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'I have had a sore throat and a dry cough since Tuesday morning.',
      'Take these lozenges twice a day.',
      'Come back if the fever rises.',
    ],
    vocabularyNotes: [
      {
        term: 'sore throat',
        partOfSpeech: 'noun phrase',
        definition: 'Pain or scratchiness in the throat, especially when swallowing.',
        example: 'Warm honey lemon tea often soothes a sore throat.',
      },
      {
        term: 'mild fever',
        partOfSpeech: 'noun phrase',
        definition: 'A body temperature slightly higher than normal.',
        example: 'Rest and fluids usually help a mild fever pass.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a2-02-1',
        sentenceBefore: 'Claire: I have had a sore throat and a dry ',
        sentenceAfter: ' since Tuesday morning.',
        answer: 'cough',
        hint: 'Action of pushing air out of the throat loudly',
        audioPrompt: 'I have had a sore throat and a dry cough since Tuesday morning.',
      },
      {
        id: 'gap-a2-02-2',
        sentenceBefore: 'Doctor: Rest at home for ',
        sentenceAfter: ' days.',
        answer: 'two',
        hint: 'Number of rest days recommended',
        audioPrompt: 'Rest at home for two days.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-a2-02-1',
        statement: 'The doctor prescribes strong antibiotics immediately.',
        isTrue: false,
        explanation: 'The doctor recommends lozenges, warm herbal tea, and two days of rest.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'When did Claire’s symptoms start?',
        options: [
          'Tuesday morning',
          'Sunday evening',
          'Last Friday afternoon',
          'One month ago',
        ],
        correctIndex: 0,
        explanation: 'Claire states her sore throat and dry cough started on Tuesday morning.',
      },
      {
        id: 'q2',
        prompt: 'When should Claire return to the clinic?',
        options: [
          'If her fever rises',
          'Every single morning this week',
          'Before drinking herbal tea',
          'After two weeks even if she feels fine',
        ],
        correctIndex: 0,
        explanation: 'The doctor says "Come back if the fever rises."',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a2-03',
    title: 'Part-Time Bookstore Job Interview',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 6,
    topic: 'Interview',
    summary:
      'Hear an approachable weekend job interview covering customer service experience, availability, and favorite books.',
    lessonBody:
      'Notice how the candidate keeps answers positive and clear using past experience ("Last summer I worked...") and availability phrases ("I am free on Saturdays and Sundays").',
    audioScript:
      'Manager: Thanks for coming in, Omar. Why would you like to work at City Page Books?\nOmar: I love reading mystery novels, and I enjoy helping people find good gifts.\nManager: Have you worked in a shop before?\nOmar: Yes, last summer I helped at my uncle’s stationery store. I organized shelves and handled the cash register.\nManager: That is helpful experience. Are you available on weekends and Friday evenings?\nOmar: Yes, my university classes finish on Thursday afternoon, so weekends work best for me.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Last summer I helped at my uncle’s stationery store.',
      'I organized shelves and handled the cash register.',
      'Weekends work best for me.',
    ],
    vocabularyNotes: [
      {
        term: 'cash register',
        partOfSpeech: 'noun',
        definition: 'The machine used in stores to calculate payments and hold money.',
        example: 'She learned how to operate the cash register on her first shift.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a2-03-1',
        sentenceBefore: 'Omar: I love reading ',
        sentenceAfter: ' novels.',
        answer: 'mystery',
        hint: 'Stories about solving secrets or puzzles',
        audioPrompt: 'I love reading mystery novels, and I enjoy helping people find good gifts.',
      },
      {
        id: 'gap-a2-03-2',
        sentenceBefore: 'Omar: My university classes finish on ',
        sentenceAfter: ' afternoon.',
        answer: 'Thursday',
        hint: 'Day before Friday',
        audioPrompt: 'Yes, my university classes finish on Thursday afternoon, so weekends work best for me.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Where did Omar gain earlier retail experience?',
        options: [
          'At his uncle’s stationery store',
          'At a neighborhood coffee bar',
          'Inside the city public library',
          'At a clothing warehouse',
        ],
        correctIndex: 0,
        explanation: 'Omar worked at his uncle’s stationery store last summer.',
      },
      {
        id: 'q2',
        prompt: 'Why can Omar work Friday evenings and weekends?',
        options: [
          'His university classes end on Thursday afternoon',
          'He graduated two years ago',
          'He studies online at midnight',
          'He does not take classes on Mondays',
        ],
        correctIndex: 0,
        explanation: 'Omar explains his classes finish on Thursday afternoon.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a2-04',
    title: 'Ordering Team Lunch on the Phone',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 5,
    topic: 'Workplace',
    summary:
      'Listen to a quick office phone order involving dietary preferences, delivery address details, and pickup timing.',
    lessonBody:
      'Phone orders move briskly and require confirming details aloud so nothing is misunderstood ("No nuts, please", "Suite 4B").',
    audioScript:
      'Deli Staff: Green Bowl Kitchen, how can I help?\nCaller: Hi! I would like to place a lunch delivery order for our office.\nDeli Staff: Sure thing. What can I start for you?\nCaller: Three grilled chicken wraps and one vegetarian quinoa bowl without cheese, please.\nDeli Staff: Got it—three chicken wraps and one dairy-free quinoa bowl. Where should we deliver?\nCaller: 45 River Road, Suite 4B. Please call the reception desk when the driver arrives.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'I would like to place a lunch delivery order.',
      'One vegetarian quinoa bowl without cheese, please.',
      'Please call the reception desk when the driver arrives.',
    ],
    vocabularyNotes: [
      {
        term: 'dairy-free',
        partOfSpeech: 'adjective',
        definition: 'Containing no milk, cheese, butter, or cream.',
        example: 'Do you offer a dairy-free dressing on this salad?',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a2-04-1',
        sentenceBefore: 'Three grilled chicken wraps and one vegetarian quinoa bowl without ',
        sentenceAfter: '.',
        answer: 'cheese',
        hint: 'Dairy topping left off the bowl',
        audioPrompt: 'Three grilled chicken wraps and one vegetarian quinoa bowl without cheese, please.',
      },
      {
        id: 'gap-a2-04-2',
        sentenceBefore: 'Please call the ',
        sentenceAfter: ' desk when the driver arrives.',
        answer: 'reception',
        hint: 'Front entrance desk of an office',
        audioPrompt: 'Please call the reception desk when the driver arrives.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'How many chicken wraps does the caller order?',
        options: ['Three', 'One', 'Four', 'Two'],
        correctIndex: 0,
        explanation: 'The caller asks for three grilled chicken wraps.',
      },
      {
        id: 'q2',
        prompt: 'What special request applies to the quinoa bowl?',
        options: [
          'Without cheese',
          'Extra spicy sauce',
          'Served with hot soup',
          'Packed separately for tomorrow',
        ],
        correctIndex: 0,
        explanation: 'The caller specifically asks for it without cheese.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a2-05',
    title: 'Podcast: Why Morning Walks Boost Focus',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 6,
    topic: 'Everyday Life',
    summary:
      'Hear a friendly health-podcast host explain three simple habits that turn a 15-minute walk into a focus boost.',
    lessonBody:
      'Podcasts use sequencing cues ("First", "Second", "Finally") to organize practical tips for listeners.',
    audioScript:
      'Host: Good morning listeners! Today we are talking about a simple fifteen-minute morning habit: walking outside before checking social media. First, natural daylight tells your brain it is time to wake up. Second, walking slowly stretches stiff muscles after sleeping. Finally, leaving your headphones in your pocket for ten minutes lets your mind notice birds, trees, and fresh air. Try it three mornings this week and see how calm your workday feels.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Natural daylight tells your brain it is time to wake up.',
      'Leaving your headphones in your pocket lets your mind notice fresh air.',
    ],
    vocabularyNotes: [
      {
        term: 'stiff',
        partOfSpeech: 'adjective',
        definition: 'Tight or difficult to move smoothly, often after sitting or sleeping.',
        example: 'A gentle walk helps loosen stiff legs.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a2-05-1',
        sentenceBefore: 'First, natural ',
        sentenceAfter: ' tells your brain it is time to wake up.',
        answer: 'daylight',
        hint: 'Light from the morning sky',
        audioPrompt: 'First, natural daylight tells your brain it is time to wake up.',
      },
      {
        id: 'gap-a2-05-2',
        sentenceBefore: 'Leaving your ',
        sentenceAfter: ' in your pocket lets your mind notice birds and trees.',
        answer: 'headphones',
        hint: 'Audio earpieces kept out of the ears',
        audioPrompt: 'Finally, leaving your headphones in your pocket for ten minutes lets your mind notice birds, trees, and fresh air.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What should listeners avoid doing before their morning walk?',
        options: [
          'Checking social media',
          'Drinking water',
          'Opening the curtains',
          'Wearing walking shoes',
        ],
        correctIndex: 0,
        explanation: 'The host suggests walking outside before checking social media.',
      },
      {
        id: 'q2',
        prompt: 'How many mornings a week does the host suggest testing this habit?',
        options: ['Three mornings', 'Every single night', 'One Saturday a month', 'Seven mornings'],
        correctIndex: 0,
        explanation: 'The host says "Try it three mornings this week."',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-a2-06',
    title: 'Story: The Rainy-Day Picnic Surprise',
    category: 'listening',
    cefrLevel: 'A2',
    durationMinutes: 6,
    topic: 'Storytelling',
    summary:
      'Listen to a lively story about how a sudden rainstorm changed two friends’ park picnic into a fun indoor adventure.',
    lessonBody:
      'Notice contrast linkers ("unfortunately", "instead", "in the end") that signal plot turns in spoken stories.',
    audioScript:
      'Narrator: Last Sunday, Leo and Priya packed sandwiches, strawberries, and board games for a sunny picnic in Botanical Park. Unfortunately, twenty minutes after they spread their blanket on the grass, dark clouds rolled in and heavy rain started falling. They ran quickly under the glass roof of the park conservatory. Instead of going home disappointed, they played chess beside tall tropical palms while rain drummed overhead. In the end, Priya said it was the best picnic they had ever planned.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Twenty minutes after they spread their blanket, heavy rain started falling.',
      'Instead of going home disappointed, they played chess beside tropical palms.',
    ],
    vocabularyNotes: [
      {
        term: 'conservatory',
        partOfSpeech: 'noun',
        definition: 'A large glass building in a park or garden where warm-climate plants grow.',
        example: 'Visitors walked inside the conservatory to escape the rain.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-a2-06-1',
        sentenceBefore: 'They ran quickly under the ',
        sentenceAfter: ' roof of the park conservatory.',
        answer: 'glass',
        hint: 'Clear window material',
        audioPrompt: 'They ran quickly under the glass roof of the park conservatory.',
      },
      {
        id: 'gap-a2-06-2',
        sentenceBefore: 'They played ',
        sentenceAfter: ' beside tall tropical palms.',
        answer: 'chess',
        hint: 'Classic strategy board game',
        audioPrompt: 'Instead of going home disappointed, they played chess beside tall tropical palms.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Why did Leo and Priya leave the grass?',
        options: [
          'Dark clouds arrived and heavy rain began falling',
          'The park closed early for repairs',
          'They forgot their sandwiches at home',
          'Too many cyclists rode past their blanket',
        ],
        correctIndex: 0,
        explanation: 'A sudden rainstorm forced them to run for shelter.',
      },
      {
        id: 'q2',
        prompt: 'How did they feel about the unexpected change in plans?',
        options: [
          'Priya called it their best picnic ever',
          'They felt angry all afternoon',
          'They lost their board games in the mud',
          'They left the park immediately',
        ],
        correctIndex: 0,
        explanation: 'Priya said it turned into the best picnic they had ever planned.',
      },
    ],
    isPublished: true,
  },

  // ==========================================================
  // CEFR B1 — 5 Additional Listening Exercises
  // ==========================================================
  {
    id: 'mat-listen-b1-02',
    title: 'Team Stand-Up: Solving a Delayed Software Release',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 7,
    topic: 'Workplace',
    summary:
      'Follow a realistic morning project check-in where colleagues negotiate deadlines, clarify blockers, and agree on next steps.',
    lessonBody:
      'In workplace meetings, speakers use polite softening phrases ("Looks like we hit a snag", "Could we push that back by a day?", "Let’s prioritize...") to keep teamwork constructive.',
    audioScript:
      'Nadia: Morning, everyone. Let’s do a quick check on Thursday’s mobile app update. Sam, how is the login screen looking?\nSam: Pretty solid overall, though we ran into a small bug on older Android tablets yesterday afternoon. I need about four more hours to test the patch.\nNadia: Thanks for flagging that early. If we wait until Friday morning to publish, does that affect the support team’s schedule, Ben?\nBen: Actually, Friday works even better for us. We have extra staff on shift to monitor user feedback.\nNadia: Perfect. Let’s target nine a.m. Friday and share a final test summary by four today.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'We ran into a small bug on older Android tablets.',
      'Thanks for flagging that early.',
      'Let’s target nine a.m. Friday and share a final summary.',
    ],
    vocabularyNotes: [
      {
        term: 'run into a snag',
        partOfSpeech: 'idiom',
        definition: 'To encounter an unexpected small problem or delay.',
        example: 'We ran into a snag while uploading the presentation slides.',
      },
      {
        term: 'flag early',
        partOfSpeech: 'verb phrase',
        definition: 'To report a potential issue quickly so a team can adjust.',
        example: 'Please flag any schedule conflicts early in the week.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b1-02-1',
        sentenceBefore: 'Sam: We ran into a small ',
        sentenceAfter: ' on older Android tablets yesterday afternoon.',
        answer: 'bug',
        hint: 'Software error',
        audioPrompt: 'We ran into a small bug on older Android tablets yesterday afternoon.',
      },
      {
        id: 'gap-b1-02-2',
        sentenceBefore: 'Ben: We have extra staff on shift to ',
        sentenceAfter: ' user feedback.',
        answer: 'monitor',
        hint: 'Watch and check carefully',
        audioPrompt: 'We have extra staff on shift to monitor user feedback.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-b1-02-1',
        statement: 'The support team opposes moving the release to Friday morning.',
        isTrue: false,
        explanation: 'Ben says Friday works even better because extra staff are on shift.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'How much additional time does Sam need to verify the tablet fix?',
        options: [
          'About four hours',
          'Three full days',
          'Thirty minutes',
          'Until next Monday',
        ],
        correctIndex: 0,
        explanation: 'Sam estimates he needs roughly four more hours to test the patch.',
      },
      {
        id: 'q2',
        prompt: 'What does Nadia ask the team to deliver by 4:00 PM today?',
        options: [
          'A final test summary',
          'A marketing brochure',
          'New tablet hardware',
          'Next month’s budget',
        ],
        correctIndex: 0,
        explanation: 'Nadia concludes: "share a final test summary by four today."',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b1-03',
    title: 'Radio Interview: Inside a Zero-Waste Neighborhood Bakery',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 7,
    topic: 'Interview',
    summary:
      'Listen to an interview with a baker who transformed leftover bread and seasonal produce into a profitable community business.',
    lessonBody:
      'Interviews test your ability to connect cause and effect—why the speaker made a decision and what measurable impact followed.',
    audioScript:
      'Interviewer: Claire, three years ago you redesigned your bakery to cut food waste nearly to zero. What sparked that change?\nClaire: Honestly, throwing away unsold loaves every evening broke my heart—and cost us money. So we started baking smaller batches in the afternoon and turning day-old sourdough into toasted breadcrumbs and crunchy croutons.\nInterviewer: How did customers respond?\nClaire: They loved it! We also introduced a happy-hour discount during our final hour open, so families pick up fresh pastries at half price instead of anything going into a bin.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Throwing away unsold loaves every evening cost us money.',
      'We started baking smaller batches in the afternoon.',
      'Customers pick up fresh pastries at half price.',
    ],
    vocabularyNotes: [
      {
        term: 'batch',
        partOfSpeech: 'noun',
        definition: 'A group of baked goods or items prepared at one time.',
        example: 'A fresh batch of croissants comes out of the oven at ten.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b1-03-1',
        sentenceBefore: 'So we started baking smaller ',
        sentenceAfter: ' in the afternoon.',
        answer: 'batches',
        hint: 'Quantities baked at one time',
        audioPrompt: 'So we started baking smaller batches in the afternoon.',
      },
      {
        id: 'gap-b1-03-2',
        sentenceBefore: 'Families pick up fresh pastries at ',
        sentenceAfter: ' price during the final hour.',
        answer: 'half',
        hint: '50 percent off',
        audioPrompt: 'Families pick up fresh pastries at half price instead of anything going into a bin.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What happens to day-old sourdough loaves at Claire’s bakery?',
        options: [
          'They become toasted breadcrumbs and croutons',
          'They are donated to an art museum',
          'They are frozen for three months',
          'They are discarded before closing',
        ],
        correctIndex: 0,
        explanation: 'Claire explains they turn day-old sourdough into breadcrumbs and croutons.',
      },
      {
        id: 'q2',
        prompt: 'When does the bakery offer its happy-hour discount?',
        options: [
          'During its final hour open',
          'At six in the morning',
          'Only on rainy Tuesdays',
          'Before baking the first loaves',
        ],
        correctIndex: 0,
        explanation: 'The discount runs during the bakery’s final open hour.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b1-04',
    title: 'Renting an Apartment: Clarifying Lease & Utility Terms',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 6,
    topic: 'Everyday Life',
    summary:
      'Practice asking practical housing questions about deposits, heating bills, maintenance repairs, and notice periods.',
    lessonBody:
      'Pay close attention to which expenses are included ("covered by the landlord") versus paid separately by the tenant.',
    audioScript:
      'Agent: Here is the bright living room, and the kitchen appliances were replaced last year.\nTenant: It looks very clean. Which utilities are included in the monthly rent?\nAgent: Water and trash collection are included. Electricity and high-speed internet are set up under the tenant’s name.\nTenant: Understood. And how does the security deposit work if we move out?\nAgent: It is equal to one month’s rent and gets refunded in full within fourteen days of inspection, provided there is only normal wear and tear.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Which utilities are included in the monthly rent?',
      'It gets refunded within fourteen days of inspection.',
      'Provided there is only normal wear and tear.',
    ],
    vocabularyNotes: [
      {
        term: 'wear and tear',
        partOfSpeech: 'noun phrase',
        definition: 'Natural minor aging or light marks expected from everyday living.',
        example: 'Small scuffs on a hallway wall usually count as normal wear and tear.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b1-04-1',
        sentenceBefore: 'Water and ',
        sentenceAfter: ' collection are included in the rent.',
        answer: 'trash',
        hint: 'Rubbish / garbage',
        audioPrompt: 'Water and trash collection are included.',
      },
      {
        id: 'gap-b1-04-2',
        sentenceBefore: 'The deposit is refunded within fourteen days of ',
        sentenceAfter: '.',
        answer: 'inspection',
        hint: 'Careful final check of the apartment',
        audioPrompt: 'It is equal to one month’s rent and gets refunded in full within fourteen days of inspection.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Which bills must the tenant arrange separately?',
        options: [
          'Electricity and high-speed internet',
          'Water and trash collection',
          'Kitchen appliance insurance',
          'Building roof repairs',
        ],
        correctIndex: 0,
        explanation: 'Electricity and internet are set up under the tenant’s name.',
      },
      {
        id: 'q2',
        prompt: 'How large is the security deposit?',
        options: [
          'Equal to one month’s rent',
          'Three months of rent',
          'Half a week’s rent',
          'Two hundred dollars flat',
        ],
        correctIndex: 0,
        explanation: 'The agent states the deposit equals one month’s rent.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b1-05',
    title: 'Storytelling: Losing My Passport Before an Early Flight',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 7,
    topic: 'Storytelling',
    summary:
      'Hear an expressive personal story with natural fillers ("believe it or not", "on top of that") and emotional pacing.',
    lessonBody:
      'Personal anecdotes use filler expressions to build suspense and buy time while speaking naturally.',
    audioScript:
      'Speaker: Have you ever had a travel morning go completely sideways? Two summers ago, I booked a six a.m. flight from Manchester to Lisbon. I packed the night before, set two alarms, and felt super organized. Believe it or not, when I reached the airport security line, my passport wasn’t in my backpack! My heart sank. I called my roommate in a panic, and guess what? He found it sitting under a stack of magazines on the kitchen counter. Somehow he caught a taxi, sprinted to departures, and handed it to me with seven minutes left before boarding closed.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Have you ever had a travel morning go completely sideways?',
      'My heart sank.',
      'He handed it to me with seven minutes left before boarding closed.',
    ],
    vocabularyNotes: [
      {
        term: 'go sideways',
        partOfSpeech: 'idiom',
        definition: 'To go unexpectedly wrong or not according to plan.',
        example: 'Our outdoor wedding plans went sideways when thunder started.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b1-05-1',
        sentenceBefore: 'Believe it or not, my passport wasn’t in my ',
        sentenceAfter: '!',
        answer: 'backpack',
        hint: 'Bag worn on the shoulders',
        audioPrompt: 'Believe it or not, when I reached the airport security line, my passport wasn’t in my backpack!',
      },
      {
        id: 'gap-b1-05-2',
        sentenceBefore: 'He found it sitting under a stack of ',
        sentenceAfter: ' on the kitchen counter.',
        answer: 'magazines',
        hint: 'Printed weekly or monthly publications',
        audioPrompt: 'He found it sitting under a stack of magazines on the kitchen counter.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Who rescued the speaker at the airport?',
        options: [
          'The speaker’s roommate',
          'A friendly flight attendant',
          'An airport security officer',
          'A stranger in the taxi queue',
        ],
        correctIndex: 0,
        explanation: 'The speaker’s roommate found the passport and took a taxi to the airport.',
      },
      {
        id: 'q2',
        prompt: 'How many minutes remained before boarding closed?',
        options: ['Seven minutes', 'Twenty-five minutes', 'Two minutes', 'One hour'],
        correctIndex: 0,
        explanation: 'He handed over the passport with seven minutes left before boarding closed.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b1-06',
    title: 'Debating Urban Bike Lanes with Neighbors',
    category: 'listening',
    cefrLevel: 'B1',
    durationMinutes: 6,
    topic: 'Conversation',
    summary:
      'Hear two community members respectfully compare concerns about traffic, safety, and local business access.',
    lessonBody:
      'Notice how speakers acknowledge the other point of view ("I see where you’re coming from, yet...") before adding their own argument.',
    audioScript:
      'Elena: Honestly, David, I’m really glad the city added protected bike lanes along Elm Avenue. Parents can finally cycle with their kids without dodging buses.\nDavid: I see where you’re coming from, Elena, and safety matters. My only worry is that removing twelve parking spaces outside the hardware store has made loading heavy supplies harder for contractors.\nElena: That is a fair point. Apparently the council plans to reserve two short-term loading bays right around the corner next month.\nDavid: Oh, if they add dedicated loading bays, that actually solves my biggest concern.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'I see where you’re coming from, and safety matters.',
      'That is a fair point.',
      'That actually solves my biggest concern.',
    ],
    vocabularyNotes: [
      {
        term: 'protected bike lane',
        partOfSpeech: 'noun phrase',
        definition: 'A bicycle path physically separated from cars by curbs, posts, or parked vehicles.',
        example: 'Protected bike lanes encourage more commuters to ride safely.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b1-06-1',
        sentenceBefore: 'Parents can finally cycle without ',
        sentenceAfter: ' buses.',
        answer: 'dodging',
        hint: 'Moving quickly out of the way of something',
        audioPrompt: 'Parents can finally cycle with their kids without dodging buses.',
      },
      {
        id: 'gap-b1-06-2',
        sentenceBefore: 'The council plans to reserve two short-term ',
        sentenceAfter: ' bays around the corner.',
        answer: 'loading',
        hint: 'Spaces for moving heavy goods into vehicles',
        audioPrompt: 'Apparently the council plans to reserve two short-term loading bays right around the corner next month.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What initial concern does David raise about Elm Avenue?',
        options: [
          'Contractors struggle to load heavy supplies without nearby parking',
          'Cyclists ride too fast on sidewalks',
          'Bus tickets became too expensive',
          'The hardware store moved to another neighborhood',
        ],
        correctIndex: 0,
        explanation: 'David worries that removing twelve parking spaces hurts contractors loading heavy supplies.',
      },
      {
        id: 'q2',
        prompt: 'Why does David become supportive by the end?',
        options: [
          'The city will add two short-term loading bays nearby',
          'All bike lanes will be painted blue',
          'Cars will be banned on weekends',
          'Free bicycles will be distributed',
        ],
        correctIndex: 0,
        explanation: 'Dedicated loading bays directly address his concern.',
      },
    ],
    isPublished: true,
  },

  // ==========================================================
  // CEFR B2 — 5 Additional Listening Exercises
  // ==========================================================
  {
    id: 'mat-listen-b2-02',
    title: 'Behavioral Job Interview: Handling Conflicting Priorities',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 8,
    topic: 'Interview',
    summary:
      'Analyze a structured STAR-method job interview answer about managing two urgent client deliverables under pressure.',
    lessonBody:
      'Strong B2/C1 interview answers move cleanly through Situation, Task, Action, and Result without sounding rehearsed.',
    audioScript:
      'Interviewer: Tell me about a time you had two competing deadlines from different stakeholders and couldn’t deliver both simultaneously.\nCandidate: Certainly. Last quarter, I managed our quarterly analytics report while also leading a website accessibility audit. When a regulatory deadline moved the audit forward by four days, both projects collided. Rather than quietly rushing both and risking errors, I pulled up our impact matrix and met briefly with each director. We agreed to deliver the core compliance audit on Tuesday while shipping the executive summary first for analytics, followed by the full appendix Thursday morning. Both teams hit their essential milestones, and we kept our zero-error streak intact.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Rather than quietly rushing both and risking errors, I met briefly with each director.',
      'Both teams hit their essential milestones.',
    ],
    vocabularyNotes: [
      {
        term: 'stakeholder',
        partOfSpeech: 'noun',
        definition: 'A person or group with an interest in the outcome of a project or decision.',
        example: 'Early alignment with key stakeholders prevents last-minute rework.',
      },
      {
        term: 'collide',
        partOfSpeech: 'verb',
        definition: 'To clash or overlap awkwardly in timing or goals.',
        example: 'Two product launches collided in late October.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b2-02-1',
        sentenceBefore: 'Rather than quietly rushing both and risking ',
        sentenceAfter: ', I met with each director.',
        answer: 'errors',
        hint: 'Mistakes',
        audioPrompt: 'Rather than quietly rushing both and risking errors, I pulled up our impact matrix and met briefly with each director.',
      },
      {
        id: 'gap-b2-02-2',
        sentenceBefore: 'Both teams hit their essential ',
        sentenceAfter: ', and we kept our zero-error streak intact.',
        answer: 'milestones',
        hint: 'Key project checkpoints',
        audioPrompt: 'Both teams hit their essential milestones, and we kept our zero-error streak intact.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-b2-02-1',
        statement: 'The candidate hid the deadline conflict until the day before delivery.',
        isTrue: false,
        explanation: 'The candidate proactively met with both directors to agree on staggered deliverables.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What triggered the conflict between the two projects?',
        options: [
          'A regulatory deadline moved the accessibility audit four days earlier',
          'A colleague went on unexpected vacation',
          'The company changed its reporting software mid-week',
          'A client canceled the quarterly report',
        ],
        correctIndex: 0,
        explanation: 'The audit deadline shifted forward by four days.',
      },
      {
        id: 'q2',
        prompt: 'How was the analytics deliverable adjusted?',
        options: [
          'The executive summary shipped first, with the full appendix following Thursday morning',
          'It was canceled completely for that quarter',
          'It was delegated to external contractors',
          'It was delivered two weeks late without explanation',
        ],
        correctIndex: 0,
        explanation: 'Splitting summary and appendix satisfied executive timing without sacrificing audit quality.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b2-03',
    title: 'Design Critique: Simplifying a Cluttered Dashboard',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 7,
    topic: 'Workplace',
    summary:
      'Listen to two UX designers weigh user research evidence, cognitive load, and progressive disclosure.',
    lessonBody:
      'Collaborative design feedback balances appreciation with constructive critique ("What if we surfaced...", "The data suggests...").',
    audioScript:
      'Priya: Thanks for testing the prototype with twelve customers, Tom. What surprised you most in the sessions?\nTom: Well, ten out of twelve users missed the export button entirely because seven metric cards competed for attention above the fold.\nPriya: Interesting—so it isn’t a labeling problem, it is visual noise.\nTom: Exactly. When we tucked secondary filters behind an "Advanced" drawer and kept just three primary KPIs visible initially, task completion jumped from fifty-eight percent to ninety-two percent.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Seven metric cards competed for attention above the fold.',
      'So it isn’t a labeling problem, it is visual noise.',
      'Task completion jumped to ninety-two percent.',
    ],
    vocabularyNotes: [
      {
        term: 'above the fold',
        partOfSpeech: 'idiom',
        definition: 'Visible on screen immediately before the user has to scroll.',
        example: 'Primary actions belong clearly above the fold.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b2-03-1',
        sentenceBefore: 'So it isn’t a labeling problem, it is visual ',
        sentenceAfter: '.',
        answer: 'noise',
        hint: 'Unnecessary visual clutter that distracts users',
        audioPrompt: 'So it isn’t a labeling problem, it is visual noise.',
      },
      {
        id: 'gap-b2-03-2',
        sentenceBefore: 'We kept just three primary KPIs ',
        sentenceAfter: ' initially.',
        answer: 'visible',
        hint: 'Able to be seen right away',
        audioPrompt: 'When we tucked secondary filters behind an Advanced drawer and kept just three primary KPIs visible initially.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Why did most test participants miss the export button initially?',
        options: [
          'Too many metric cards competed for their attention above the fold',
          'The button text was written in a foreign language',
          'The export button was disabled on mobile phones',
          'Users did not need to export any files',
        ],
        correctIndex: 0,
        explanation: 'Seven competing metric cards created visual clutter above the fold.',
      },
      {
        id: 'q2',
        prompt: 'What happened to task completion after simplifying the layout?',
        options: [
          'It rose from 58% to 92%',
          'It dropped slightly below 50%',
          'It stayed completely unchanged',
          'Only two participants finished',
        ],
        correctIndex: 0,
        explanation: 'Task completion improved from 58% to 92%.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b2-04',
    title: 'Science Briefing: How Urban Tree Canopies Cool Streets',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 8,
    topic: 'Science',
    summary:
      'Hear an environmental researcher explain urban heat islands, evapotranspiration, and smart street planning.',
    lessonBody:
      'Academic and popular science talks frequently pair technical terms with quick plain-English definitions ("which simply means...").',
    audioScript:
      'Researcher: Dark asphalt absorbs up to ninety percent of incoming solar radiation, turning dense downtown blocks into heat islands well after sunset. Street trees tackle this problem through two mechanisms at once. First, their leaves cast direct shade, keeping pavement temperatures as much as fifteen degrees Celsius cooler at midday. Second, trees release water vapor through microscopic pores in a process called evapotranspiration—essentially acting like natural evaporative coolers. Cities that combine pale road coatings with continuous tree canopies can shave peak summer afternoon temperatures noticeably without spending extra grid electricity.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Dark asphalt absorbs up to ninety percent of incoming solar radiation.',
      'Street trees tackle this problem through two mechanisms at once.',
    ],
    vocabularyNotes: [
      {
        term: 'heat island',
        partOfSpeech: 'noun phrase',
        definition: 'An urban area that stays significantly warmer than nearby rural surroundings.',
        example: 'Parks help break up severe urban heat islands.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b2-04-1',
        sentenceBefore: 'Shade keeps pavement temperatures up to fifteen degrees Celsius ',
        sentenceAfter: ' at midday.',
        answer: 'cooler',
        hint: 'Lower in temperature',
        audioPrompt: 'Keeping pavement temperatures as much as fifteen degrees Celsius cooler at midday.',
      },
      {
        id: 'gap-b2-04-2',
        sentenceBefore: 'Cities can shave peak afternoon temperatures without spending extra ',
        sentenceAfter: ' electricity.',
        answer: 'grid',
        hint: 'Public power network',
        audioPrompt: 'Without spending extra grid electricity.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What are the two cooling mechanisms provided by street trees?',
        options: [
          'Direct shade and water vapor release (evapotranspiration)',
          'Wind diversion and underground root insulation',
          'Reflecting moonlight and trapping rain indoors',
          'Stopping traffic flow and absorbing exhaust sound',
        ],
        correctIndex: 0,
        explanation: 'The researcher highlights direct leaf shade and evapotranspiration.',
      },
      {
        id: 'q2',
        prompt: 'What pairs well with continuous tree canopies to lower summer heat?',
        options: [
          'Pale road coatings',
          'Thicker black asphalt',
          'Taller glass skyscrapers',
          'Outdoor space heaters',
        ],
        correctIndex: 0,
        explanation: 'Pale road coatings absorb less solar radiation than dark asphalt.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b2-05',
    title: 'Customer Escalation: Resolving a Billing Error Diplomatically',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 7,
    topic: 'Conversation',
    summary:
      'Hear how an empathetic service specialist de-escalates frustration, takes ownership, and prevents repeat errors.',
    lessonBody:
      'Notice calming diplomatic language: "I completely understand why that was frustrating", "You shouldn’t have had to follow up twice", and concrete timelines.',
    audioScript:
      'Customer: Hello, I was charged twice for my annual studio membership yesterday, and the automated chat couldn’t resolve it.\nSpecialist: I am truly sorry for that double charge—and for the extra runaround with the bot. You should not have had to call in twice. Let me pull up your billing ledger right now.\nCustomer: Thanks, it is order 4490.\nSpecialist: Got it. I can clearly see the duplicate pending authorization from Tuesday afternoon. I have just reversed the second charge and applied a one-month credit to your account for the inconvenience. You will see an email receipt immediately, and the bank refund clears within two business days.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'You should not have had to call in twice.',
      'I have just reversed the second charge and applied a one-month credit.',
    ],
    vocabularyNotes: [
      {
        term: 'runaround',
        partOfSpeech: 'noun',
        definition: 'Repeated delays or unhelpful transfers when trying to get an answer.',
        example: 'Clear policies save customers from getting the runaround.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b2-05-1',
        sentenceBefore: 'I am truly sorry for the extra ',
        sentenceAfter: ' with the automated bot.',
        answer: 'runaround',
        hint: 'Frustrating back-and-forth',
        audioPrompt: 'I am truly sorry for that double charge and for the extra runaround with the bot.',
      },
      {
        id: 'gap-b2-05-2',
        sentenceBefore: 'The bank refund clears within two ',
        sentenceAfter: ' days.',
        answer: 'business',
        hint: 'Working weekdays',
        audioPrompt: 'The bank refund clears within two business days.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What extra goodwill gesture does the specialist offer beyond reversing the duplicate charge?',
        options: [
          'A one-month membership credit',
          'A free annual upgrade forever',
          'Cash sent by postal mail',
          'A ticket to an exhibition',
        ],
        correctIndex: 0,
        explanation: 'The specialist reverses the charge and applies a one-month account credit.',
      },
      {
        id: 'q2',
        prompt: 'How soon will the bank refund finish clearing?',
        options: [
          'Within two business days',
          'Within thirty calendar days',
          'Only at the end of the year',
          'After another phone call next week',
        ],
        correctIndex: 0,
        explanation: 'The specialist confirms the refund clears within two business days.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-b2-06',
    title: 'Narrative Feature: The Night the Harbor Lighthouse Went Automated',
    category: 'listening',
    cefrLevel: 'B2',
    durationMinutes: 8,
    topic: 'Storytelling',
    summary:
      'Listen to a reflective storytelling piece blending maritime tradition, sensory imagery, and technological change.',
    lessonBody:
      'Reflective storytelling uses nuanced mood words ("bittersweet", "steadfast", "humming") to convey mixed emotions about progress.',
    audioScript:
      'Narrator: For eighty-four winters, a human keeper climbed seventy-two spiral steps every evening to trim the brass lamp above Cormorant Point. When the maritime service finally installed an automated LED beacon in late November, half the village gathered along the stone pier to watch the switch. On one hand, nobody missed hauling heavy fuel drums up icy stairs in gale-force wind. Yet as the old keeper locked the iron door for the last time, the silence felt undeniably bittersweet—a reminder that progress often trades quiet craftsmanship for effortless reliability.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Nobody missed hauling heavy fuel drums up icy stairs.',
      'Progress often trades quiet craftsmanship for effortless reliability.',
    ],
    vocabularyNotes: [
      {
        term: 'bittersweet',
        partOfSpeech: 'adjective',
        definition: 'Containing a mixture of happiness and gentle sadness at the same time.',
        example: 'Saying goodbye to college friends felt bittersweet.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-b2-06-1',
        sentenceBefore: 'Nobody missed hauling heavy fuel drums in gale-force ',
        sentenceAfter: '.',
        answer: 'wind',
        hint: 'Strong moving coastal air',
        audioPrompt: 'Nobody missed hauling heavy fuel drums up icy stairs in gale-force wind.',
      },
      {
        id: 'gap-b2-06-2',
        sentenceBefore: 'The silence felt undeniably ',
        sentenceAfter: '.',
        answer: 'bittersweet',
        hint: 'Mixed with pride and sadness',
        audioPrompt: 'The silence felt undeniably bittersweet.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Why did villagers view the automation with mixed emotions?',
        options: [
          'It spared keepers dangerous winter labor, yet ended an admired local tradition',
          'The new LED beacon failed to shine past the stone pier',
          'It raised ferry ticket prices immediately',
          'Nobody attended the November ceremony',
        ],
        correctIndex: 0,
        explanation: 'The narrator contrasts easier safety against the loss of quiet craftsmanship.',
      },
      {
        id: 'q2',
        prompt: 'How many winters had human keepers maintained the brass lamp?',
        options: ['84 winters', '12 winters', '50 winters', '100 winters'],
        correctIndex: 0,
        explanation: 'The opening sentence states: "For eighty-four winters..."',
      },
    ],
    isPublished: true,
  },

  // ==========================================================
  // CEFR C1 — 5 Additional Listening Exercises
  // ==========================================================
  {
    id: 'mat-listen-c1-02',
    title: 'Executive Panel: AI Productivity vs. Skill Erosion',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 9,
    topic: 'Interview',
    summary:
      'Dissect a fast-paced panel discussion evaluating when automation accelerates junior talent versus hollowing out foundational judgment.',
    lessonBody:
      'At C1, track subtle hedging and concessions ("Far be it from me to dismiss...", "The paradox is that..."). Speakers rarely take simplistic all-or-nothing stances.',
    audioScript:
      'Moderator: Dr. Alvarez, many engineering leaders celebrate twenty-percent faster code delivery with AI assistants, yet worry junior hires bypass foundational debugging. Where do you land?\nDr. Alvarez: That paradox sits at the heart of modern mentorship. Far be it from me to romanticize tedious boilerplate—automating routine scaffolding genuinely frees cognitive bandwidth. However, expertise isn’t merely speed; it is pattern recognition forged by diagnosing broken assumptions yourself. If entry-level analysts accept plausible-looking summaries without interrogating edge cases, teams accumulate silent fragility. The smart intervention isn’t banning tools; it is requiring deliberate "tool-off" review drills every week so judgment stays sharp.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Far be it from me to romanticize tedious boilerplate.',
      'Teams accumulate silent fragility when edge cases go unexamined.',
    ],
    vocabularyNotes: [
      {
        term: 'cognitive bandwidth',
        partOfSpeech: 'noun phrase',
        definition: 'Mental capacity available to focus, reason, and solve complex problems.',
        example: 'Good templates preserve cognitive bandwidth for strategic analysis.',
      },
      {
        term: 'interrogate',
        partOfSpeech: 'verb',
        definition: 'To examine data, claims, or assumptions closely and critically.',
        example: 'Analysts should interrogate outliers rather than deleting them automatically.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-c1-02-1',
        sentenceBefore: 'Automating routine scaffolding genuinely frees ',
        sentenceAfter: ' bandwidth.',
        answer: 'cognitive',
        hint: 'Related to thinking and mental effort',
        audioPrompt: 'Automating routine scaffolding genuinely frees cognitive bandwidth.',
      },
      {
        id: 'gap-c1-02-2',
        sentenceBefore: 'Teams accumulate silent ',
        sentenceAfter: ' when edge cases go unexamined.',
        answer: 'fragility',
        hint: 'Hidden weakness or vulnerability',
        audioPrompt: 'Teams accumulate silent fragility.',
      },
    ],
    trueFalseQuestions: [
      {
        id: 'tf-c1-02-1',
        statement: 'Dr. Alvarez advocates banning AI assistants outright for junior employees.',
        isTrue: false,
        explanation: 'She favors periodic "tool-off" review drills rather than outright bans.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What core risk does Dr. Alvarez warn about regarding junior staff?',
        options: [
          'Missing foundational debugging judgment by trusting plausible outputs uncritically',
          'Spending too much time writing repetitive boilerplate code manually',
          'Refusing to collaborate with senior engineering leads',
          'Slowing down software delivery by twenty percent',
        ],
        correctIndex: 0,
        explanation: 'She warns that bypassing hands-on diagnosis weakens pattern recognition and breeds hidden fragility.',
      },
      {
        id: 'q2',
        prompt: 'Which practical remedy does Dr. Alvarez recommend?',
        options: [
          'Scheduled weekly "tool-off" review exercises',
          'Eliminating code reviews altogether',
          'Hiring exclusively senior engineers',
          'Doubling sprint deadlines',
        ],
        correctIndex: 0,
        explanation: 'She recommends deliberate tool-off drills to preserve independent judgment.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-c1-03',
    title: 'University Lecture: Memory Consolidation & Desirable Difficulty',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 10,
    topic: 'Science',
    summary:
      'Follow an academic mini-lecture distinguishing effortless fluency illusions from spaced retrieval that builds durable recall.',
    lessonBody:
      'Lectures introduce counterintuitive claims ("fluency illusion") and immediately back them with experimental contrasts.',
    audioScript:
      'Lecturer: When students reread highlighted notes three times before an exam, text glides smoothly across working memory. Psychologists call the resulting confidence a "fluency illusion"—ease of processing today gets mistaken for durable recall next month. By contrast, spacing practice sessions across several days and testing yourself before peeking at answers introduces what Robert Bjork termed "desirable difficulty." Retrieval feels clumsier in the moment precisely because reconstructing an answer strengthens neural pathways far more robustly than passive recognition ever could.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Ease of processing today gets mistaken for durable recall next month.',
      'Reconstructing an answer strengthens pathways more robustly than passive recognition.',
    ],
    vocabularyNotes: [
      {
        term: 'fluency illusion',
        partOfSpeech: 'noun phrase',
        definition: 'Overestimating how well you know material simply because reading it feels easy.',
        example: 'Self-quizzing quickly exposes the fluency illusion.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-c1-03-1',
        sentenceBefore: 'Ease of processing today gets mistaken for ',
        sentenceAfter: ' recall next month.',
        answer: 'durable',
        hint: 'Long-lasting',
        audioPrompt: 'Ease of processing today gets mistaken for durable recall next month.',
      },
      {
        id: 'gap-c1-03-2',
        sentenceBefore: 'Reconstructing an answer outperforms passive ',
        sentenceAfter: '.',
        answer: 'recognition',
        hint: 'Simply noticing familiar text when rereading',
        audioPrompt: 'Strengthens neural pathways far more robustly than passive recognition ever could.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'Why does rereading highlighted notes often mislead students?',
        options: [
          'Familiar text feels easy in working memory, creating false confidence about long-term retention',
          'Highlighting permanently damages visual concentration',
          'Spaced practice takes fewer total hours than rereading',
          'Working memory cannot process printed sentences',
        ],
        correctIndex: 0,
        explanation: 'Smooth reading creates a fluency illusion rather than true retrieval strength.',
      },
      {
        id: 'q2',
        prompt: 'Why does spaced self-testing feel clumsier during study?',
        options: [
          'Actively reconstructing answers requires harder cognitive effort that cements memory',
          'Students usually forget to bring their notes',
          'Spaced intervals erase working memory completely',
          'Active retrieval skips key vocabulary definitions',
        ],
        correctIndex: 0,
        explanation: 'The effort of active reconstruction—desirable difficulty—strengthens retention.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-c1-04',
    title: 'Boardroom Negotiation: Navigating Scope Creep Without Friction',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 8,
    topic: 'Workplace',
    summary:
      'Listen to a calm senior consultant handle mid-contract scope additions by reframing trade-offs transparently.',
    lessonBody:
      'High-level diplomatic negotiation avoids flatly saying "no"; instead it frames options around shared priorities ("We can certainly fold that in if we trade...").',
    audioScript:
      'Client VP: Maya, our regional sales leads loved Tuesday’s prototype and asked whether we could include live currency conversion across twelve countries before next Friday’s launch.\nMaya: I’m thrilled they responded so enthusiastically to the prototype. Adding real-time multi-currency feeds introduces third-party rate validation and QA regression across checkout, which adds roughly six engineering days. We have two clean paths forward: we can ship the core single-currency launch right on schedule next Friday and layer multi-currency into Phase Two the following sprint, or shift the launch date by a week so everything debuts together cleanly. Which trade-off better protects your Q3 revenue goal?',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'We have two clean paths forward.',
      'Which trade-off better protects your Q3 revenue goal?',
    ],
    vocabularyNotes: [
      {
        term: 'scope creep',
        partOfSpeech: 'noun phrase',
        definition: 'Gradual expansion of project requirements beyond the originally agreed plan.',
        example: 'Clear change-request options keep scope creep transparent.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-c1-04-1',
        sentenceBefore: 'Real-time feeds introduce third-party rate validation and QA ',
        sentenceAfter: ' across checkout.',
        answer: 'regression',
        hint: 'Re-testing existing features for unintended breaks',
        audioPrompt: 'Adding real-time multi-currency feeds introduces third-party rate validation and QA regression across checkout.',
      },
      {
        id: 'gap-c1-04-2',
        sentenceBefore: 'Which ',
        sentenceAfter: ' better protects your Q3 revenue goal?',
        answer: 'trade-off',
        hint: 'Balanced choice between two competing priorities',
        audioPrompt: 'Which trade-off better protects your Q3 revenue goal?',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'How does Maya avoid sounding defensive while refusing free extra work?',
        options: [
          'She validates the request enthusiastically, quantifies the engineering effort, and lets the client choose between two options',
          'She blames the regional sales leads for missing the kickoff meeting',
          'She promises to finish six days of work overnight',
          'She asks the legal department to cancel the contract',
        ],
        correctIndex: 0,
        explanation: 'Maya frames timing and scope transparently as a strategic client decision.',
      },
      {
        id: 'q2',
        prompt: 'How many engineering days does Maya estimate multi-currency validation requires?',
        options: ['Roughly six days', 'Two hours', 'Three months', 'One afternoon'],
        correctIndex: 0,
        explanation: 'She cites six engineering days for validation and regression QA.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-c1-05',
    title: 'Cultural Essay: The Quiet Craft of Urban Wayfinding',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 9,
    topic: 'Conversation',
    summary:
      'Appreciate nuanced commentary on how typography, sightlines, and intuitive transit signage reduce travel anxiety.',
    lessonBody:
      'Cultural essays weave descriptive precision ("visual clutter", "cognitive relief") into clear arguments about everyday public design.',
    audioScript:
      'Essayist: Step out of an unfamiliar subway station at dusk and watch what calms a tired traveler fastest. Rarely is it a flashy digital kiosk; far more often, it is a single high-contrast street sign pointing calmly toward a recognizable square. Great urban wayfinding acts like an unhurried local host. When transit agencies strip away redundant slogans and keep directional arrows consistent across platforms, corridors, and exits, visitors navigate on intuition rather than tension—proving that clarity is one of civic design’s most underrated forms of hospitality.',
    defaultAccent: 'en-GB',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Great urban wayfinding acts like an unhurried local host.',
      'Clarity is one of civic design’s most underrated forms of hospitality.',
    ],
    vocabularyNotes: [
      {
        term: 'wayfinding',
        partOfSpeech: 'noun',
        definition: 'Spatial design and signage systems that help people orient themselves and navigate spaces.',
        example: 'Thoughtful airport wayfinding reduces missed connections.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-c1-05-1',
        sentenceBefore: 'Visitors navigate on ',
        sentenceAfter: ' rather than tension.',
        answer: 'intuition',
        hint: 'Natural immediate understanding',
        audioPrompt: 'Visitors navigate on intuition rather than tension.',
      },
      {
        id: 'gap-c1-05-2',
        sentenceBefore: 'Clarity is one of civic design’s most underrated forms of ',
        sentenceAfter: '.',
        answer: 'hospitality',
        hint: 'Warm welcoming treatment of guests',
        audioPrompt: 'Proving that clarity is one of civic design’s most underrated forms of hospitality.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What does the essayist compare great urban wayfinding to?',
        options: [
          'An unhurried local host',
          'A loud stadium announcer',
          'A complex street maze',
          'A luxury hotel lobby',
        ],
        correctIndex: 0,
        explanation: 'The essayist compares clear wayfinding to an unhurried local host.',
      },
      {
        id: 'q2',
        prompt: 'According to the speaker, what weakens intuitive navigation?',
        options: [
          'Redundant slogans and inconsistent directional styling',
          'High-contrast street signs at dusk',
          'Recognizable neighborhood squares',
          'Consistent arrows along corridors',
        ],
        correctIndex: 0,
        explanation: 'Stripping away redundant slogans and standardizing arrows enables effortless orientation.',
      },
    ],
    isPublished: true,
  },
  {
    id: 'mat-listen-c1-06',
    title: 'Investigative Story: Restoring a Forgotten Riverbed Park',
    category: 'listening',
    cefrLevel: 'C1',
    durationMinutes: 9,
    topic: 'Storytelling',
    summary:
      'Trace an inspiring multi-year civic story showing how biologists and residents reversed concrete flood-channel decay.',
    lessonBody:
      'Long-form documentary storytelling links small grassroots actions ("citizen volunteers") with measurable ecological turnaround.',
    audioScript:
      'Reporter: Thirty years ago, Millbrook Creek ran buried inside concrete walls behind three shuttered warehouses—less a river than an open storm drain. Few residents expected wildflowers or herons to return within a single generation. Yet when a coalition of hydrologists and neighborhood teachers campaigned to replace rigid slabs with terraced wetlands, something remarkable happened. Within four summers, native reeds filtered urban runoff naturally, absorbing heavy spring storms that once flooded nearby basements. Last Saturday, children sketched dragonflies on the very footbridge where rusting shopping carts used to collect.',
    defaultAccent: 'en-US',
    audioUrl: '',
    writingPrompt: '',
    keyExamples: [
      'Few residents expected wildflowers or herons to return within a single generation.',
      'Native reeds filtered urban runoff naturally.',
    ],
    vocabularyNotes: [
      {
        term: 'terraced wetland',
        partOfSpeech: 'noun phrase',
        definition: 'Stepped marshy ground engineered to slow floodwater and naturally filter pollutants.',
        example: 'Terraced wetlands protected downstream streets during spring storms.',
      },
    ],
    fillInGaps: [
      {
        id: 'gap-c1-06-1',
        sentenceBefore: 'A coalition campaigned to replace rigid slabs with terraced ',
        sentenceAfter: '.',
        answer: 'wetlands',
        hint: 'Marsh habitats that absorb storm water',
        audioPrompt: 'Campaigned to replace rigid slabs with terraced wetlands.',
      },
      {
        id: 'gap-c1-06-2',
        sentenceBefore: 'Native reeds filtered urban ',
        sentenceAfter: ' naturally.',
        answer: 'runoff',
        hint: 'Rainwater draining off city streets',
        audioPrompt: 'Within four summers, native reeds filtered urban runoff naturally.',
      },
    ],
    quizQuestions: [
      {
        id: 'q1',
        prompt: 'What practical flood benefit did the terraced wetlands provide?',
        options: [
          'They absorbed heavy spring storms that previously flooded nearby basements',
          'They diverted water into deeper concrete drains',
          'They raised warehouse property taxes immediately',
          'They dried up the creek during summer months',
        ],
        correctIndex: 0,
        explanation: 'The reeds and wetlands slowed runoff and prevented basement flooding.',
      },
      {
        id: 'q2',
        prompt: 'How does the final image symbolize the transformation?',
        options: [
          'Children sketching dragonflies where rusting carts once gathered',
          'New warehouses opening along concrete walls',
          'Fishermen blocking the footbridge',
          'Tourists paving new parking lots',
        ],
        correctIndex: 0,
        explanation: 'Children drawing dragonflies contrasts sharply with the former polluted concrete channel.',
      },
    ],
    isPublished: true,
  },
];

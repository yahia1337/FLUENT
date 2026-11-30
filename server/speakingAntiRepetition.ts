export interface SpeakingFallbackVariant {
  assistantReply: string;
  followUpQuestion: string;
  grammarFeedback: string;
  vocabularyUpgrade: string;
  pronunciationTip: string;
}

const GENERAL_FALLBACK_POOL: SpeakingFallbackVariant[] = [
  {
    assistantReply:
      'Honestly, same here—sometimes keeping things low-key ends up feeling way better than overplanning everything.',
    followUpQuestion: '',
    grammarFeedback: 'Your sentence structure is clear and natural.',
    vocabularyUpgrade:
      'Try using conversational expressions like "to be fair" or "at the end of the day".',
    pronunciationTip: 'Keep your word linking smooth across phrase boundaries.',
  },
  {
    assistantReply:
      'Wait, really? Funny how one random moment can completely flip how you look at something.',
    followUpQuestion: 'What made that stick in your head?',
    grammarFeedback: 'Good flow and natural pacing in your delivery.',
    vocabularyUpgrade:
      'Consider substituting common verbs with sharper alternatives like "spark" or "reshape".',
    pronunciationTip: 'Keep your word linking smooth across phrase boundaries.',
  },
  {
    assistantReply:
      'Haha, fair enough! Though I kind of feel like the inconvenient stuff usually makes the best stories later.',
    followUpQuestion: '',
    grammarFeedback: 'Clear syntax and appropriate sentence length.',
    vocabularyUpgrade:
      'Try idioms like "pay off in the long run" or "take it with a grain of salt".',
    pronunciationTip: 'Pay attention to ending consonants for crisp articulation.',
  },
  {
    assistantReply:
      'I get where you are coming from, though I wonder if things look different once you step back from it for a week.',
    followUpQuestion: 'Has your view on that changed over time?',
    grammarFeedback: 'Solid conversational flow and clear phrasing.',
    vocabularyUpgrade:
      'Try phrases like "in hindsight" or "step back" to reflect on shifting opinions.',
    pronunciationTip: 'Pause briefly after introductory phrases like "though" or "honestly".',
  },
  {
    assistantReply:
      'That actually makes a lot of sense when you put it like that—most people skip straight past the subtle details.',
    followUpQuestion: '',
    grammarFeedback: 'Clear idea progression and natural word order.',
    vocabularyUpgrade:
      'Useful collocations here: "gloss over" or "zero in on" when talking about details.',
    pronunciationTip: 'Keep main stress on content words rather than helper verbs.',
  },
  {
    assistantReply:
      'See, I go back and forth on that one—part of me agrees, and part of me thinks the opposite holds true too.',
    followUpQuestion: 'Which side feels stronger to you right now?',
    grammarFeedback: 'Clear phrasing and balanced sentence rhythm.',
    vocabularyUpgrade:
      'Try "go back and forth on" or "be on the fence" to express mixed feelings naturally.',
    pronunciationTip: 'Maintain steady pitch across longer contrasting clauses.',
  },
];

const CEFR_SELF_HEALING_POOLS: Record<
  string,
  { reply: string; followUp: string; vocab: string; tip: string }[]
> = {
  A1: [
    {
      reply: 'Keeping things simple can work nicely, though some days really do need a bit more effort.',
      followUp: 'Do you prefer sticking to a fixed routine, or mixing things up?',
      vocab: 'Try using "usually" or "sometimes" to talk about habits.',
      tip: 'Keep short vowel sounds clear, like in "sit" and "get".',
    },
    {
      reply: 'That is one way to look at it, though simple choices do not always solve every problem.',
      followUp: 'What would you do if a simple plan stops working?',
      vocab: 'You can say "for me, it is..." to share your own opinion naturally.',
      tip: 'Slow down slightly on the last word of your sentence so it stays clear.',
    },
    {
      reply: 'I hear you—some days feel easy, and other days take a lot more patience.',
      followUp: 'What usually helps you get through a busy day?',
      vocab: 'Try everyday phrases like "take a break" or "get through the day".',
      tip: 'Give clear stress to the main verb in short sentences.',
    },
    {
      reply: 'True, and trying something small first is often much easier than doing everything at once.',
      followUp: 'When did you last try something new?',
      vocab: 'Use "at first" and "after a while" to describe changes simply.',
      tip: 'Keep final "t" and "d" sounds audible so past and present stay distinct.',
    },
  ],
  A2: [
    {
      reply: 'Small moments definitely matter, though big milestones can still change where we head next.',
      followUp: 'Why do you think the smaller things stand out more to you?',
      vocab: 'Try phrases like "in my opinion" or "on the other hand" to connect ideas.',
      tip: 'Link small words smoothly together, like "kind of" or "out of".',
    },
    {
      reply: 'Habits definitely shape our mood, though breaking routine can occasionally be just as helpful.',
      followUp: 'Do you find routines comforting, or do they ever start to feel repetitive?',
      vocab: 'Using "actually" or "to be honest" adds natural conversational rhythm.',
      tip: 'Notice rising vs. falling pitch at the end of statements.',
    },
    {
      reply: 'That makes sense—once you get used to doing something one way, changing feels surprisingly strange.',
      followUp: 'What habit would be hardest for you to give up?',
      vocab: 'Try "get used to" + -ing to talk about adjusting to new routines.',
      tip: 'Blend "used to" naturally without over-pronouncing the "d".',
    },
    {
      reply: 'Fair enough, though I have noticed that people often surprise themselves when plans change at the last minute.',
      followUp: 'Do you usually improvise, or do you like a backup plan?',
      vocab: 'Expressions like "at the last minute" and "backup plan" sound very natural.',
      tip: 'Pause slightly at commas to keep your pacing relaxed.',
    },
  ],
  B1: [
    {
      reply:
        'I see what you mean, though I always wonder if there is another side to it too—sometimes what slows us down also helps us notice what matters.',
      followUp: '',
      vocab: 'Try phrases like "on the flip side" or "come to think of it" for natural flow.',
      tip: 'Stress key nouns and verbs while keeping linking words light.',
    },
    {
      reply:
        'That caught my attention—most people rush straight to the obvious answer, whereas your take feels a lot more practical.',
      followUp: 'Have you seen that play out with friends or colleagues too?',
      vocab: 'Consider expressions like "stand out" or "in the long run".',
      tip: 'Pause briefly between clauses rather than rushing through commas.',
    },
    {
      reply:
        'To be fair, it is easy to overlook that until you actually run into the problem yourself.',
      followUp: 'What made you start paying closer attention to it?',
      vocab: 'Phrasal verbs like "run into" and "figure out" keep spoken English natural.',
      tip: 'Reduce unstressed prepositions lightly so the rhythm flows.',
    },
    {
      reply:
        'You might be onto something there—half the time what sounds good on paper feels totally different in real life.',
      followUp: '',
      vocab: 'Try "on paper" vs. "in practice" to contrast expectations and reality.',
      tip: 'Emphasize contrast words like "totally" or "actually" lightly.',
    },
  ],
  B2: [
    {
      reply:
        'You put your finger on something subtle there. Funny enough, once you notice that pattern, you start spotting it in completely unrelated areas of life too.',
      followUp: '',
      vocab: 'Collocations like "strike a balance" or "shift perspective" fit smoothly here.',
      tip: 'Use slight emphasis on contrast words like "whereas" or "though".',
    },
    {
      reply:
        'I get where you are coming from, though I might push back gently on one detail—convenience often hides what we quietly give up in exchange.',
      followUp: 'Where would you draw the line if you had to choose?',
      vocab: 'Try "trade-off", "double-edged sword", or "take for granted".',
      tip: 'Keep final consonant clusters crisp in connected speech.',
    },
    {
      reply:
        'That is a sharper observation than it sounds—when incentives stay invisible, people mistake habit for genuine preference.',
      followUp: '',
      vocab: 'Try "slip into a habit" or "unintended consequence" in analytical chats.',
      tip: 'Anchor stress on key contrasts so nuanced clauses stay easy to follow.',
    },
    {
      reply:
        'Part of me buys that argument, yet whenever things get genuinely stressful, people tend to fall back on instinct anyway.',
      followUp: 'Have you noticed that tension in how people make decisions around you?',
      vocab: 'Phrases like "fall back on" and "buy that argument" sound idiomatic and sharp.',
      tip: 'Let your pitch dip naturally at the end of a declarative point.',
    },
  ],
  C1: [
    {
      reply:
        'That distinction is sharper than it looks at first glance. What fascinates me is how cultural incentives quietly reward short-term optics even when everyone privately prefers depth.',
      followUp: '',
      vocab: 'Refined phrases: "underneath the surface", "perverse incentive", or "trade depth for speed".',
      tip: 'Use fall-rise intonation to signal nuance and hedged agreement.',
    },
    {
      reply:
        'I suspect we underestimate how quickly norms adapt once a new tool becomes effortless. Look how fast phone etiquette shifted in barely a decade.',
      followUp: 'Do you think our habits steer technology more, or does technology quietly steer us?',
      vocab: 'Try "cultural drift", "tacit norm", or "cut both ways".',
      tip: 'Maintain measured pacing across longer subordinate clauses.',
    },
    {
      reply:
        'There is a curious irony in that—the harder we optimize an experience for predictability, the less memorable it ends up feeling afterwards.',
      followUp: '',
      vocab: 'Expressions like "iron out the friction" or "diminishing returns" fit seamlessly.',
      tip: 'Use subtle vocal pausing before your main punchline clause.',
    },
    {
      reply:
        'I would qualify that slightly: the shift rarely comes from a single dramatic turning point, and far more often from a dozen tiny compromises nobody objected to.',
      followUp: 'Where do you think that tipping point usually shows up first?',
      vocab: 'Try "qualify a claim" or "creeping baseline" for nuanced discussion.',
      tip: 'Keep parenthetical remarks slightly lighter in pitch and volume.',
    },
  ],
  C2: [
    {
      reply:
        'That lands squarely on the paradox. The moment a principle scales into a slogan, it usually sheds the very nuance that made it true in the first place.',
      followUp: '',
      vocab: 'Nuanced phrasing: "ossify into dogma", "epistemic humility", or "hidden externality".',
      tip: 'Sustain relaxed rhythmic cadence and natural elision across complex clauses.',
    },
    {
      reply:
        'I would actually argue the opposite case for a moment: friction is not merely an inefficiency to engineer away—it is often the exact mechanism that makes judgment meaningful.',
      followUp: 'Does removing all friction leave us freer, or oddly less invested?',
      vocab: 'Consider "productive friction", "downstream consequence", or "counterintuitive".',
      tip: 'Anchor rhetorical pauses right before your main contrast word.',
    },
    {
      reply:
        'What strikes me there is how easily fluency of explanation gets mistaken for clarity of thought—sounding decisive can conceal unresolved ambiguity.',
      followUp: '',
      vocab: 'Try "seductive clarity" or "paper over ambiguity" when critiquing ideas.',
      tip: 'Use natural rhythm shifts to separate balanced clauses without sounding rehearsed.',
    },
    {
      reply:
        'Even then, context flips the verdict: what reads as stubbornness in calm times can look suspiciously like foresight the moment conditions shift.',
      followUp: 'How do you tell principle apart from plain inertia?',
      vocab: 'Collocations like "flip the verdict" and "plain inertia" add crisp rhetorical punch.',
      tip: 'Maintain clean consonant release at clause boundaries even at native tempo.',
    },
  ],
};

export function normalizeSpokenSentence(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractRecentAssistantReplies(rawHistory: unknown[]): string[] {
  if (!Array.isArray(rawHistory)) return [];
  const replies: string[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (rec.role !== 'assistant') continue;
    if (typeof rec.text !== 'string') continue;
    const trimmed = rec.text.trim();
    if (trimmed) {
      replies.push(trimmed);
    }
  }
  return replies.slice(-10);
}

/**
 * Removes duplicated adjacent or repeated sentences inside a single assistant reply
 * (e.g. if the model stutters the exact same sentence twice in one turn).
 */
export function dedupeRepeatedSentences(text: string): string {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const parts = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!parts || parts.length <= 1) return cleaned;

  const seen = new Set<string>();
  const kept: string[] = [];
  for (const rawPart of parts) {
    const trimmed = rawPart.trim();
    if (!trimmed) continue;
    const norm = normalizeSpokenSentence(trimmed);
    if (!norm) continue;
    if (seen.has(norm)) {
      continue;
    }
    seen.add(norm);
    kept.push(trimmed);
  }
  return kept.join(' ').trim() || cleaned;
}

function getTokenSet(normalized: string): Set<string> {
  return new Set(normalized.split(' ').filter((w) => w.length > 0));
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = getTokenSet(a);
  const setB = getTokenSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function extractFirstSentenceNormalized(text: string): string {
  const firstMatch = String(text || '').trim().match(/^[^.!?]+(?:[.!?]+|$)/);
  return normalizeSpokenSentence(firstMatch ? firstMatch[0] : text);
}

export function isRepetitiveAssistantReply(
  candidateText: string,
  recentAssistantReplies: string[]
): boolean {
  const normCandidate = normalizeSpokenSentence(candidateText);
  if (!normCandidate || recentAssistantReplies.length === 0) return false;

  const candidateWords = normCandidate.split(' ').filter(Boolean);
  const candidateFirstSentence = extractFirstSentenceNormalized(candidateText);
  const candidateFirstWords = candidateFirstSentence.split(' ').filter(Boolean);

  const recentSlice = recentAssistantReplies.slice(-8);
  for (let i = 0; i < recentSlice.length; i++) {
    const prev = recentSlice[i];
    const normPrev = normalizeSpokenSentence(prev);
    if (!normPrev) continue;

    if (normCandidate === normPrev) {
      return true;
    }

    // Check high overlap with recent replies (especially the immediately preceding turn)
    const isMostRecent = i === recentSlice.length - 1;
    if (candidateWords.length >= 4 && jaccardSimilarity(normCandidate, normPrev) >= (isMostRecent ? 0.78 : 0.88)) {
      return true;
    }

    const prevFirstSentence = extractFirstSentenceNormalized(prev);
    if (
      isMostRecent &&
      candidateFirstWords.length >= 5 &&
      candidateFirstSentence === prevFirstSentence
    ) {
      return true;
    }
  }

  return false;
}

function combineReplyAndFollowUp(reply: string, followUp: string): string {
  const r = reply.trim();
  const f = followUp.trim();
  if (!f) return r;
  const normRep = r.replace(/[.?!]+$/, '').trim().toLowerCase();
  const normFq = f.replace(/[.?!]+$/, '').trim().toLowerCase();
  if (normRep === normFq || normRep.includes(normFq)) {
    return r;
  }
  return `${r} ${f}`.trim();
}

export function pickNonRepeatingSpeakingFallback(params: {
  userText?: string;
  currentTopic?: string;
  recentAssistantReplies?: string[];
  turnCount?: number;
}) {
  const recent = params.recentAssistantReplies || [];
  const unused = GENERAL_FALLBACK_POOL.filter((item) => {
    const combined = combineReplyAndFollowUp(item.assistantReply, item.followUpQuestion);
    return !isRepetitiveAssistantReply(combined, recent);
  });
  const pool = unused.length > 0 ? unused : GENERAL_FALLBACK_POOL;
  const seed = Math.abs((params.turnCount || 0) + recent.length) + Math.floor(Math.random() * pool.length);
  const picked = pool[seed % pool.length];
  const transcriptText = (params.userText || '').trim();

  return {
    studentTranscript: transcriptText || 'Spoken response',
    assistantReply: picked.assistantReply,
    followUpQuestion: picked.followUpQuestion,
    grammarFeedback: picked.grammarFeedback,
    correctedSentence: '',
    vocabularyUpgrade: picked.vocabularyUpgrade,
    pronunciationTip: picked.pronunciationTip,
    grammarScore: 88,
    vocabularyScore: 86,
    pronunciationScore: 87,
    fluencyScore: 89,
    overallScore: 88,
    topicLabel: params.currentTopic || 'Live Conversation',
  };
}

export function pickNonRepeatingSelfHealingTurn(params: {
  cefrLevel: string;
  userText: string;
  currentTopic?: string;
  recentAssistantReplies?: string[];
  turnCount?: number;
}) {
  const cefr = CEFR_SELF_HEALING_POOLS[params.cefrLevel] ? params.cefrLevel : 'B1';
  const pool = CEFR_SELF_HEALING_POOLS[cefr];
  const recent = params.recentAssistantReplies || [];

  const unused = pool.filter((item) => {
    const combined = combineReplyAndFollowUp(item.reply, item.followUp);
    return !isRepetitiveAssistantReply(combined, recent);
  });
  const candidates = unused.length > 0 ? unused : pool;
  const seed = Math.abs((params.turnCount || 0) + recent.length) + Math.floor(Math.random() * candidates.length);
  const selected = candidates[seed % candidates.length];
  const cleanTranscript = params.userText.trim() || 'Spoken turn response';

  return {
    transcript: cleanTranscript,
    feedback: {
      assistantReply: selected.reply,
      followUpQuestion: selected.followUp,
      grammarFeedback: 'Natural conversational phrasing and clear sentence control.',
      correctedSentence: '',
      vocabularyUpgrade: selected.vocab,
      pronunciationTip: selected.tip,
      grammarScore: 86,
      vocabularyScore: 85,
      pronunciationScore: 86,
      fluencyScore: 88,
      overallScore: 86,
      topicLabel: params.currentTopic || 'Live Conversation',
    },
    audioWavBase64: null,
  };
}

export function resolveNonRepeatingReply(params: {
  assistantReply: string;
  followUpQuestion: string;
  recentAssistantReplies: string[];
  cefrLevel: string;
  userText: string;
  currentTopic?: string;
  turnCount?: number;
}): { assistantReply: string; followUpQuestion: string; replacedBecauseRepetitive: boolean } {
  let reply = dedupeRepeatedSentences(params.assistantReply);
  let followUp = dedupeRepeatedSentences(params.followUpQuestion);

  if (followUp) {
    const normRep = reply.replace(/[.?!]+$/, '').trim().toLowerCase();
    const normFq = followUp.replace(/[.?!]+$/, '').trim().toLowerCase();
    if (normRep === normFq || normRep.includes(normFq)) {
      followUp = '';
    }
  }

  const combined = combineReplyAndFollowUp(reply, followUp);
  if (reply && !isRepetitiveAssistantReply(combined, params.recentAssistantReplies)) {
    return {
      assistantReply: reply,
      followUpQuestion: followUp,
      replacedBecauseRepetitive: false,
    };
  }

  // Try picking a non-repeating CEFR-calibrated self-healing continuation first
  const cefrFallback = pickNonRepeatingSelfHealingTurn({
    cefrLevel: params.cefrLevel,
    userText: params.userText,
    currentTopic: params.currentTopic,
    recentAssistantReplies: params.recentAssistantReplies,
    turnCount: params.turnCount,
  });
  const cefrCombined = combineReplyAndFollowUp(
    cefrFallback.feedback.assistantReply,
    cefrFallback.feedback.followUpQuestion
  );

  if (!isRepetitiveAssistantReply(cefrCombined, params.recentAssistantReplies)) {
    return {
      assistantReply: cefrFallback.feedback.assistantReply,
      followUpQuestion: cefrFallback.feedback.followUpQuestion,
      replacedBecauseRepetitive: true,
    };
  }

  const generalFallback = pickNonRepeatingSpeakingFallback({
    userText: params.userText,
    currentTopic: params.currentTopic,
    recentAssistantReplies: params.recentAssistantReplies,
    turnCount: params.turnCount,
  });

  return {
    assistantReply: generalFallback.assistantReply,
    followUpQuestion: generalFallback.followUpQuestion,
    replacedBecauseRepetitive: true,
  };
}

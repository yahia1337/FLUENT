import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Layers,
  PenTool,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  analyzeWritingWithAi,
  generateWritingPromptWithAi,
} from '../lib/aiClient';
import {
  CEFR_WORD_TARGETS,
  getWritingToolkitForTask,
  IELTS_ESSAY_LIBRARY,
} from '../data/writingLibrary';
import { submitWritingAssignment } from '../lib/fluentraService';
import { createIdempotencyKey } from '../lib/validation';
import {
  Assignment,
  CefrLevel,
  EssayStyle,
  LearningMaterial,
  UserProfile,
  WritingAiAnalysis,
  WritingSubmission,
  WritingType,
} from '../types';

interface WritingStudioProps {
  student: UserProfile;
  writingMaterials: LearningMaterial[];
  writingSubmissions: WritingSubmission[];
  assignmentByMaterial: Map<string, Assignment>;
}

type ModeFilter =
  | 'all'
  | EssayStyle
  | 'paragraph'
  | 'email'
  | 'story'
  | 'daily_challenge';

type CoachTab =
  | 'evaluation'
  | 'sentences'
  | 'grammar'
  | 'cohesion'
  | 'vocabulary'
  | 'toolkit';

const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const ESSAY_TOPICS = [
  'Education',
  'Technology',
  'Environment',
  'Society',
  'Science',
  'Psychology',
  'Everyday Life',
];

const MODE_FILTERS: { id: ModeFilter; label: string }[] = [
  { id: 'all', label: 'All Tasks' },
  { id: 'opinion', label: 'Opinion Essay' },
  { id: 'discussion', label: 'Discussion Essay' },
  { id: 'argumentative', label: 'Argumentative Essay' },
  { id: 'paragraph', label: 'Paragraph' },
  { id: 'email', label: 'Email' },
  { id: 'story', label: 'Story' },
  { id: 'daily_challenge', label: 'Daily Challenge' },
];

const ESSAY_STYLE_LABELS: Record<EssayStyle, string> = {
  opinion: 'Opinion Essay',
  discussion: 'Discussion Essay',
  argumentative: 'Argumentative Essay',
};

function getScoreBarColor(score: number): string {
  if (score >= 80) return 'bg-emerald-600 dark:bg-emerald-500';
  if (score >= 65) return 'bg-[#1D4ED8] dark:bg-sky-500';
  return 'bg-amber-600 dark:bg-amber-500';
}

function getSafeFirestoreWritingType(mat: LearningMaterial): WritingType {
  const allowed: WritingType[] = [
    'daily_challenge',
    'paragraph',
    'essay',
    'email',
    'story',
    'general',
  ];
  if (mat.writingType && allowed.includes(mat.writingType)) {
    return mat.writingType;
  }
  return 'essay';
}

export const WritingStudio: React.FC<WritingStudioProps> = ({
  student,
  writingMaterials,
  writingSubmissions,
  assignmentByMaterial,
}) => {
  const [selectedCefr, setSelectedCefr] = useState<CefrLevel>(
    student.cefrLevel || 'B2'
  );
  const [matchCefrOnly, setMatchCefrOnly] = useState<boolean>(true);
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [generatedPrompts, setGeneratedPrompts] = useState<LearningMaterial[]>([]);

  const [generatorStyle, setGeneratorStyle] = useState<EssayStyle>('opinion');
  const [generatorTopic, setGeneratorTopic] = useState<string>('Technology');
  const [generatingPrompt, setGeneratingPrompt] = useState(false);

  const allMaterials = useMemo(() => {
    const merged = [...generatedPrompts, ...IELTS_ESSAY_LIBRARY, ...writingMaterials];
    const seen = new Set<string>();
    return merged.filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [generatedPrompts, writingMaterials]);

  const filteredMaterials = useMemo(() => {
    return allMaterials.filter((mat) => {
      if (matchCefrOnly && mat.cefrLevel !== selectedCefr) {
        return false;
      }
      if (modeFilter === 'all') return true;
      if (
        modeFilter === 'opinion' ||
        modeFilter === 'discussion' ||
        modeFilter === 'argumentative'
      ) {
        return mat.essayStyle === modeFilter;
      }
      return (mat.writingType || 'general') === modeFilter;
    });
  }, [allMaterials, matchCefrOnly, selectedCefr, modeFilter]);

  const [selectedPromptId, setSelectedPromptId] = useState<string>(
    () =>
      IELTS_ESSAY_LIBRARY.find((m) => m.cefrLevel === (student.cefrLevel || 'B2'))
        ?.id ||
      IELTS_ESSAY_LIBRARY[0]?.id ||
      writingMaterials[0]?.id ||
      ''
  );

  const activeMaterial = useMemo(() => {
    return (
      filteredMaterials.find((m) => m.id === selectedPromptId) ||
      filteredMaterials[0] ||
      allMaterials.find((m) => m.cefrLevel === selectedCefr) ||
      allMaterials[0] ||
      null
    );
  }, [filteredMaterials, selectedPromptId, allMaterials, selectedCefr]);

  const [showTaskDrawer, setShowTaskDrawer] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [activeCoachTab, setActiveCoachTab] = useState<CoachTab>('toolkit');

  const [draftText, setDraftText] = useState('');
  const [checkingAi, setCheckingAi] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<WritingAiAnalysis | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const checkingAiRef = useRef(false);
  const draftKeyRef = useRef<string>(createIdempotencyKey('write'));

  const effectiveCefr = activeMaterial?.cefrLevel || selectedCefr;
  const activeEssayStyle: EssayStyle = activeMaterial?.essayStyle || 'opinion';
  const toolkit = useMemo(
    () => getWritingToolkitForTask(effectiveCefr, activeEssayStyle),
    [effectiveCefr, activeEssayStyle]
  );

  const wordTarget = activeMaterial?.targetWordRange || CEFR_WORD_TARGETS[effectiveCefr];

  const wordCount = useMemo(() => {
    const trimmed = draftText.trim();
    return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  }, [draftText]);

  const wordStatusLabel = useMemo(() => {
    if (wordCount === 0) return `Target ${wordTarget.min}–${wordTarget.max} words`;
    if (wordCount < wordTarget.min)
      return `${wordTarget.min - wordCount} words below CEFR ${effectiveCefr} target`;
    if (wordCount > wordTarget.max)
      return `${wordCount - wordTarget.max} words above recommended range`;
    return `On target (${wordTarget.min}–${wordTarget.max} words)`;
  }, [wordCount, wordTarget, effectiveCefr]);

  const historyStats = useMemo(() => {
    const reviewed = writingSubmissions.filter((w) => w.status === 'reviewed');
    const avgTeacher =
      reviewed.length > 0
        ? Math.round(
            reviewed.reduce((acc, w) => acc + w.score, 0) / reviewed.length
          )
        : null;
    const withAi = writingSubmissions.filter(
      (w) => typeof w.aiScore === 'number'
    );
    const avgAi =
      withAi.length > 0
        ? Math.round(
            withAi.reduce((acc, w) => acc + (w.aiScore || 0), 0) / withAi.length
          )
        : null;
    const totalWords = writingSubmissions.reduce(
      (acc, w) => acc + w.wordCount,
      0
    );
    return {
      totalSubmissions: writingSubmissions.length,
      avgTeacher,
      avgAi,
      totalWords,
    };
  }, [writingSubmissions]);

  const handleSelectMaterial = (mat: LearningMaterial) => {
    setSelectedPromptId(mat.id);
    setAiAnalysis(null);
    setActiveCoachTab('toolkit');
    setErrorMsg(null);
    setSuccessMsg(null);
    draftKeyRef.current = createIdempotencyKey('write');
  };

  const handleGeneratePrompt = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setGeneratingPrompt(true);
    try {
      const { material } = await generateWritingPromptWithAi({
        cefrLevel: selectedCefr,
        essayStyle: generatorStyle,
        topic: generatorTopic,
      });
      setGeneratedPrompts((prev) => [material, ...prev]);
      setModeFilter(generatorStyle);
      setMatchCefrOnly(true);
      setSelectedPromptId(material.id);
      setAiAnalysis(null);
      setActiveCoachTab('toolkit');
      draftKeyRef.current = createIdempotencyKey('write');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to generate a new essay task right now.'
      );
    } finally {
      setGeneratingPrompt(false);
    }
  };

  const handleRunAiCheck = async () => {
    if (!activeMaterial || checkingAiRef.current) return;
    if (draftText.trim().length < 25) {
      setErrorMsg(
        'Write at least 25 characters so the AI examiner can score task achievement, cohesion, grammar, and vocabulary.'
      );
      return;
    }
    checkingAiRef.current = true;
    setErrorMsg(null);
    setCheckingAi(true);
    try {
      const result = await analyzeWritingWithAi({
        text: draftText.trim(),
        writingType: getSafeFirestoreWritingType(activeMaterial),
        essayStyle: activeMaterial.essayStyle,
        promptTitle: activeMaterial.writingPrompt || activeMaterial.title,
        cefrLevel: effectiveCefr,
      });
      setAiAnalysis(result);
      setActiveCoachTab('evaluation');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to analyze writing draft.'
      );
    } finally {
      checkingAiRef.current = false;
      setCheckingAi(false);
    }
  };

  const handleSubmitToTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMaterial || submittingRef.current) return;
    const cleaned = draftText.trim();
    if (cleaned.length < 20) {
      setErrorMsg('Please write at least 20 characters before submitting.');
      return;
    }
    submittingRef.current = true;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await submitWritingAssignment({
        student,
        material: activeMaterial,
        responseText: cleaned,
        matchingAssignment: assignmentByMaterial.get(activeMaterial.id),
        writingType: getSafeFirestoreWritingType(activeMaterial),
        aiScore: aiAnalysis?.overallScore,
        aiFeedbackSummary: aiAnalysis?.summaryFeedback,
        idempotencyKey: draftKeyRef.current,
      });
      draftKeyRef.current = createIdempotencyKey('write');
      setDraftText('');
      setAiAnalysis(null);
      setActiveCoachTab('toolkit');
      setSuccessMsg(
        'Writing submitted to your teacher for review and added to your improvement history (+50 XP).'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit writing assignment.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const coachTabs: { id: CoachTab; label: string; count?: number; disabled?: boolean }[] =
    aiAnalysis
      ? [
          { id: 'evaluation', label: 'Rubric' },
          {
            id: 'sentences',
            label: 'Sentences',
            count: aiAnalysis.sentenceImprovements.length,
          },
          {
            id: 'grammar',
            label: 'Grammar',
            count: aiAnalysis.grammarIssues.length,
          },
          { id: 'cohesion', label: 'Cohesion' },
          {
            id: 'vocabulary',
            label: 'Vocab',
            count: aiAnalysis.vocabularySuggestions.length,
          },
          { id: 'toolkit', label: 'Toolkit' },
        ]
      : [{ id: 'toolkit', label: 'Academic Toolkit' }];

  return (
    <section className="space-y-6">
      {/* Studio Header & CEFR / Mode Controls */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-neutral-800">
          <div>
            <p className="text-xs text-[#1D4ED8] dark:text-sky-400 mb-1">
              IELTS & Academic Writing Studio · CEFR A1–C2
            </p>
            <h1 className="text-xl sm:text-2xl text-slate-900 dark:text-neutral-100">
              Essay & Writing Practice
            </h1>
            <p className="text-sm text-slate-600 dark:text-neutral-400 mt-1 max-w-2xl">
              Practice opinion, discussion, and argumentative essays adapted to your CEFR
              level with rubric scoring, cohesion feedback, and side-by-side sentence
              upgrades.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800">
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Submissions
              </p>
              <p className="text-sm sm:text-base text-slate-900 dark:text-neutral-100 tabular-nums mt-0.5">
                {historyStats.totalSubmissions}
              </p>
            </div>
            <div className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800">
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Words Written
              </p>
              <p className="text-sm sm:text-base text-slate-900 dark:text-neutral-100 tabular-nums mt-0.5">
                {historyStats.totalWords}
              </p>
            </div>
            <div className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800">
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Avg. Score
              </p>
              <p className="text-sm sm:text-base text-slate-900 dark:text-neutral-100 tabular-nums mt-0.5">
                {historyStats.avgTeacher !== null
                  ? `${historyStats.avgTeacher}%`
                  : historyStats.avgAi !== null
                  ? `${historyStats.avgAi}%`
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* CEFR Level + Mode + AI Prompt Generator Row */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-neutral-400 mr-1">
              CEFR Level:
            </span>
            {CEFR_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSelectedCefr(lvl);
                  setAiAnalysis(null);
                  setActiveCoachTab('toolkit');
                }}
                className={`min-h-[38px] px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                  selectedCefr === lvl
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-sky-500 dark:bg-sky-600'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900'
                }`}
              >
                {lvl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMatchCefrOnly((prev) => !prev)}
              className="min-h-[38px] sm:ml-1 px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900 cursor-pointer"
            >
              {matchCefrOnly ? `Showing ${selectedCefr} only` : 'Showing all levels'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <select
              aria-label="Essay style for new prompt"
              value={generatorStyle}
              onChange={(e) => setGeneratorStyle(e.target.value as EssayStyle)}
              className="w-full sm:w-auto min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-800 dark:text-neutral-200"
            >
              <option value="opinion">Opinion Essay</option>
              <option value="discussion">Discussion Essay</option>
              <option value="argumentative">Argumentative Essay</option>
            </select>
            <select
              aria-label="Topic for new prompt"
              value={generatorTopic}
              onChange={(e) => setGeneratorTopic(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-800 dark:text-neutral-200"
            >
              {ESSAY_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={generatingPrompt}
              onClick={() => void handleGeneratePrompt()}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {generatingPrompt
                ? 'Creating Essay Task...'
                : `New ${selectedCefr} Essay Task`}
            </button>
          </div>
        </div>

        {/* Mode Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {MODE_FILTERS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModeFilter(m.id)}
                className={`min-h-[38px] px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                  modeFilter === m.id
                    ? 'border-slate-900 dark:border-neutral-200 bg-slate-900 dark:bg-neutral-100 text-white dark:text-black'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowTaskDrawer((prev) => !prev)}
            className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Browse Tasks ({filteredMaterials.length})
            {showTaskDrawer ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Collapsible Task Selector Grid */}
        {showTaskDrawer && (
          <div className="pt-3 border-t border-slate-200 dark:border-neutral-800">
            {filteredMaterials.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-400 py-3">
                No tasks match this filter yet. Try switching off &ldquo;Showing{' '}
                {selectedCefr} only&rdquo; or generating a new {selectedCefr} essay task.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {filteredMaterials.map((mat) => {
                  const selected = activeMaterial?.id === mat.id;
                  const typeLabel = mat.essayStyle
                    ? ESSAY_STYLE_LABELS[mat.essayStyle]
                    : (mat.writingType || 'essay').replace('_', ' ');
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => {
                        handleSelectMaterial(mat);
                        setShowTaskDrawer(false);
                      }}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#1D4ED8] dark:border-sky-500 bg-[#1D4ED8]/5 dark:bg-sky-950/30'
                          : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-black hover:bg-slate-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 mb-1">
                        <span className="capitalize text-[#1D4ED8] dark:text-sky-400">
                          {typeLabel}
                          {mat.topic ? ` · ${mat.topic}` : ''}
                        </span>
                        <span className="tabular-nums">CEFR {mat.cefrLevel}</span>
                      </div>
                      <p className="text-xs text-slate-900 dark:text-neutral-100 line-clamp-1">
                        {mat.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1 line-clamp-2">
                        {mat.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-900 dark:text-red-200 flex items-center justify-between gap-4"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 dark:text-red-300 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-4">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-800 dark:text-emerald-300 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace: Left = Prompt & Composer, Right = AI Coach */}
      {activeMaterial ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Task Prompt & Writing Editor */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 space-y-5">
            <div className="border-b border-slate-200 dark:border-neutral-800 pb-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#1D4ED8] dark:text-sky-400">
                    {activeMaterial.essayStyle
                      ? ESSAY_STYLE_LABELS[activeMaterial.essayStyle]
                      : (activeMaterial.writingType || 'essay').replace('_', ' ')}
                  </span>
                  <span>·</span>
                  <span>CEFR {activeMaterial.cefrLevel}</span>
                  {activeMaterial.topic && (
                    <>
                      <span>·</span>
                      <span>{activeMaterial.topic}</span>
                    </>
                  )}
                </div>
                <span className="tabular-nums">
                  {wordTarget.min}–{wordTarget.max} words · {activeMaterial.durationMinutes}{' '}
                  min
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
                <h2 className="text-lg sm:text-xl text-slate-900 dark:text-neutral-100">
                  {activeMaterial.title}
                </h2>
                {filteredMaterials.length > 1 && (
                  <select
                    aria-label="Switch active writing prompt"
                    value={activeMaterial.id}
                    onChange={(e) => {
                      const next = filteredMaterials.find(
                        (m) => m.id === e.target.value
                      );
                      if (next) handleSelectMaterial(next);
                    }}
                    className="w-full sm:max-w-[190px] min-h-[38px] px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-700 dark:text-neutral-300"
                  >
                    {filteredMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{m.cefrLevel}] {m.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Prompt Box */}
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 space-y-3">
              <p className="text-sm text-slate-900 dark:text-neutral-100 leading-relaxed">
                {activeMaterial.writingPrompt || activeMaterial.summary}
              </p>

              {(activeMaterial.lessonBody ||
                (activeMaterial.keyExamples && activeMaterial.keyExamples.length > 0)) && (
                <div className="pt-2 border-t border-slate-200 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setShowBlueprint((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {showBlueprint
                      ? 'Hide paragraph plan & thesis starter'
                      : 'Show paragraph plan & thesis starter'}
                    {showBlueprint ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {showBlueprint && (
                    <div className="mt-2.5 space-y-2.5 text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                      {activeMaterial.lessonBody && (
                        <p className="whitespace-pre-line">{activeMaterial.lessonBody}</p>
                      )}
                      {activeMaterial.keyExamples &&
                        activeMaterial.keyExamples.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 dark:border-neutral-800">
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mb-1">
                              Model Thesis Starter (CEFR {activeMaterial.cefrLevel}):
                            </p>
                            <p className="italic text-slate-800 dark:text-neutral-200">
                              &ldquo;{activeMaterial.keyExamples[0]}&rdquo;
                            </p>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Editor Form */}
            <form onSubmit={handleSubmitToTeacher} className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400 mb-1.5">
                  <span>Essay & Writing Draft</span>
                  <span className="tabular-nums">
                    {wordCount} words · {wordStatusLabel}
                  </span>
                </div>
                <textarea
                  rows={13}
                  required
                  minLength={20}
                  maxLength={10000}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Write your essay introduction, body paragraphs, and conclusion here..."
                  className="w-full px-4 py-3 text-sm bg-white dark:bg-black text-slate-900 dark:text-neutral-100 border border-slate-300 dark:border-neutral-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] dark:focus:border-sky-500 leading-relaxed"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={checkingAi || submitting}
                  onClick={() => void handleRunAiCheck()}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs border border-[#1D4ED8] dark:border-sky-500 text-[#1D4ED8] dark:text-sky-400 bg-white dark:bg-black rounded-lg hover:bg-[#1D4ED8]/5 dark:hover:bg-sky-950/30 disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {checkingAi ? 'Evaluating Essay...' : 'AI Essay Evaluation'}
                </button>

                <button
                  type="submit"
                  disabled={submitting || checkingAi}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs bg-[#1D4ED8] dark:bg-sky-600 text-white rounded-lg hover:bg-[#1E40AF] dark:hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Submit Assignment to Teacher'}
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT: AI Writing Coach & Rubric Panel */}
          <aside className="lg:col-span-5 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <PenTool className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                <h3 className="text-sm text-slate-900 dark:text-neutral-100">
                  AI Writing & Essay Coach
                </h3>
              </div>
              {aiAnalysis ? (
                <div className="flex items-center gap-2.5 text-xs tabular-nums">
                  <span className="text-slate-600 dark:text-neutral-400">
                    Est. {aiAnalysis.estimatedCefr}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {aiAnalysis.overallScore}/100
                  </span>
                </div>
              ) : (
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  CEFR {effectiveCefr} Guide
                </span>
              )}
            </div>

            {/* Clean Underline Tab Strip */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-neutral-800 pb-2.5">
              {coachTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCoachTab(tab.id)}
                  className={`min-h-[36px] px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                    activeCoachTab === tab.id
                      ? 'bg-slate-900 dark:bg-neutral-100 text-white dark:text-black'
                      : 'text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {tab.label}
                  {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
                </button>
              ))}
            </div>

            {/* TAB 1: Rubric & Evaluation Overview */}
            {activeCoachTab === 'evaluation' && aiAnalysis && (
              <div className="space-y-4">
                <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                  {aiAnalysis.summaryFeedback}
                </p>

                {aiAnalysis.cefrAdaptationNote && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                    <span className="text-slate-500 dark:text-neutral-400 block mb-0.5">
                      CEFR {effectiveCefr} Benchmark Note
                    </span>
                    {aiAnalysis.cefrAdaptationNote}
                  </div>
                )}

                {/* 4-Criteria Score Breakdown */}
                <div className="space-y-3 pt-1">
                  {[
                    {
                      label: 'Task Achievement',
                      score: aiAnalysis.rubricScores.taskAchievement,
                    },
                    {
                      label: 'Cohesion & Coherence',
                      score: aiAnalysis.rubricScores.cohesionCoherence,
                    },
                    {
                      label: 'Academic Vocabulary',
                      score: aiAnalysis.rubricScores.vocabulary,
                    },
                    {
                      label: 'Grammar & Syntax',
                      score: aiAnalysis.rubricScores.grammarAccuracy,
                    },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-neutral-300">
                          {item.label}
                        </span>
                        <span className="tabular-nums text-slate-900 dark:text-neutral-100">
                          {item.score}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-neutral-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getScoreBarColor(
                            item.score
                          )}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {aiAnalysis.strengths.length > 0 && (
                  <div className="p-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-1.5">
                    <p className="text-xs text-emerald-900 dark:text-emerald-300">
                      Key Strengths
                    </p>
                    <ul className="text-xs text-emerald-900 dark:text-emerald-200 space-y-1 list-disc pl-4">
                      {aiAnalysis.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Side-by-Side Sentence Improvements */}
            {activeCoachTab === 'sentences' && aiAnalysis && (
              <div className="space-y-3 max-h-[440px] sm:max-h-[560px] overflow-y-auto pr-1">
                {aiAnalysis.sentenceImprovements.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-neutral-400 py-3">
                    No sentence rewrites suggested for this draft.
                  </p>
                ) : (
                  aiAnalysis.sentenceImprovements.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-black space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                        <span>Sentence {idx + 1}</span>
                        <span className="text-[#1D4ED8] dark:text-sky-400">
                          {item.focusArea}
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-md bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800">
                          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mb-1">
                            Your Original Sentence
                          </p>
                          <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                            {item.originalSentence}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-md bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50">
                          <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mb-1">
                            Improved Academic Version
                          </p>
                          <p className="text-xs text-slate-900 dark:text-neutral-100 leading-relaxed">
                            {item.improvedAcademicSentence}
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                        {item.explanation}
                      </p>
                    </div>
                  ))
                )}

                {aiAnalysis.improvedExcerpt && (
                  <div className="p-3.5 rounded-lg bg-slate-900 dark:bg-neutral-950 border border-slate-800 dark:border-neutral-800 text-slate-100 text-xs leading-relaxed">
                    <p className="text-sky-300 mb-1">Polished Academic Excerpt</p>
                    <p>{aiAnalysis.improvedExcerpt}</p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Grammar & Syntax */}
            {activeCoachTab === 'grammar' && aiAnalysis && (
              <div className="space-y-2.5 max-h-[440px] sm:max-h-[560px] overflow-y-auto pr-1">
                {aiAnalysis.grammarIssues.length === 0 ? (
                  <div className="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200">
                    No clear grammar, syntax, or punctuation errors detected in this draft.
                  </div>
                ) : (
                  aiAnalysis.grammarIssues.map((g, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                        <span className="uppercase">{g.category || 'grammar'}</span>
                      </div>
                      <p className="leading-relaxed">
                        <span className="line-through text-red-700 dark:text-red-400 mr-2">
                          {g.original}
                        </span>
                        <span className="text-emerald-800 dark:text-emerald-300">
                          → {g.correction}
                        </span>
                      </p>
                      <p className="text-slate-600 dark:text-neutral-400">{g.reason}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 4: Cohesion & Coherence */}
            {activeCoachTab === 'cohesion' && aiAnalysis && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-neutral-400">
                      Cohesion & Coherence Score
                    </span>
                    <span className="tabular-nums text-slate-900 dark:text-neutral-100">
                      {aiAnalysis.cohesionFeedback.score}/100
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-neutral-300 leading-relaxed">
                    {aiAnalysis.cohesionFeedback.summary}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 space-y-1.5">
                  <p className="text-slate-500 dark:text-neutral-400">
                    Paragraph Organization & Flow
                  </p>
                  <p className="text-slate-800 dark:text-neutral-200 leading-relaxed">
                    {aiAnalysis.cohesionFeedback.paragraphFlow}
                  </p>
                </div>

                {aiAnalysis.cohesionFeedback.suggestedTransitions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-slate-500 dark:text-neutral-400">
                      Recommended Linking Expressions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {aiAnalysis.cohesionFeedback.suggestedTransitions.map((t, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-800 dark:text-neutral-200"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: Academic Vocabulary & Collocations */}
            {activeCoachTab === 'vocabulary' && aiAnalysis && (
              <div className="space-y-4 max-h-[440px] sm:max-h-[560px] overflow-y-auto pr-1 text-xs">
                {aiAnalysis.vocabularySuggestions.length > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-slate-500 dark:text-neutral-400">
                      Academic Vocabulary & Collocation Upgrades
                    </p>
                    {aiAnalysis.vocabularySuggestions.map((v, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 space-y-1.5"
                      >
                        <p className="text-slate-900 dark:text-neutral-100">
                          Upgrade &ldquo;{v.word}&rdquo; →{' '}
                          <span className="text-[#1D4ED8] dark:text-sky-400">
                            {v.alternatives.join(', ')}
                          </span>
                        </p>
                        {v.collocations && v.collocations.length > 0 && (
                          <p className="text-slate-600 dark:text-neutral-400">
                            Collocations: {v.collocations.join(' · ')}
                          </p>
                        )}
                        {v.formalExpression && (
                          <p className="text-slate-700 dark:text-neutral-300">
                            Formal phrasing: {v.formalExpression}
                          </p>
                        )}
                        <p className="text-slate-500 dark:text-neutral-400 italic">
                          {v.example}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 dark:text-neutral-400">
                    No vocabulary replacements flagged; check the Academic Toolkit tab for
                    higher-level expressions.
                  </p>
                )}

                {aiAnalysis.formalExpressions &&
                  aiAnalysis.formalExpressions.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-neutral-800">
                      <p className="text-slate-500 dark:text-neutral-400">
                        Recommended Formal Expressions
                      </p>
                      {aiAnalysis.formalExpressions.map((fe, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 space-y-1"
                        >
                          <p className="text-slate-900 dark:text-neutral-100">
                            {fe.expression}
                          </p>
                          <p className="text-slate-600 dark:text-neutral-400">
                            {fe.usage} · Collocation: {fe.collocation}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {/* TAB 6: Pre-Task Academic Toolkit (Always Accessible) */}
            {activeCoachTab === 'toolkit' && (
              <div className="space-y-4 max-h-[440px] sm:max-h-[560px] overflow-y-auto pr-1 text-xs">
                {!aiAnalysis && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400">
                    Use these CEFR {effectiveCefr} expressions and transitions while
                    drafting, then click{' '}
                    <span className="text-slate-900 dark:text-neutral-200">
                      AI Essay Evaluation
                    </span>{' '}
                    for rubric scores and sentence rewrites.
                  </div>
                )}

                {/* Formal Expressions */}
                <div className="space-y-2">
                  <p className="text-slate-500 dark:text-neutral-400">
                    Formal Expressions ({ESSAY_STYLE_LABELS[activeEssayStyle]})
                  </p>
                  <div className="space-y-1.5">
                    {toolkit.formalExpressions.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800"
                      >
                        <p className="text-slate-900 dark:text-neutral-100">
                          {item.expression}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                          {item.purpose}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Academic Synonyms */}
                <div className="space-y-2">
                  <p className="text-slate-500 dark:text-neutral-400">
                    Academic Vocabulary Upgrades
                  </p>
                  <div className="space-y-1.5">
                    {toolkit.academicSynonyms.map((syn, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800"
                      >
                        <span className="text-slate-500 dark:text-neutral-400">
                          {syn.basic}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="text-slate-900 dark:text-neutral-100 text-right">
                          {syn.academic}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Collocations */}
                <div className="space-y-1.5">
                  <p className="text-slate-500 dark:text-neutral-400">
                    Useful Collocations
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {toolkit.collocations.map((col, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 text-slate-800 dark:text-neutral-200"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Cohesion Transitions */}
                <div className="space-y-2">
                  <p className="text-slate-500 dark:text-neutral-400">
                    Cohesion & Linking Transitions
                  </p>
                  <div className="space-y-1.5">
                    {toolkit.cohesionTransitions.map((group) => (
                      <div
                        key={group.group}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800"
                      >
                        <span className="text-[11px] text-slate-500 dark:text-neutral-400 block mb-1">
                          {group.group}
                        </span>
                        <span className="text-slate-800 dark:text-neutral-200">
                          {group.phrases.join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-10 text-center text-sm text-slate-600 dark:text-neutral-400">
          Select a writing task or generate a new IELTS essay prompt above to begin.
        </div>
      )}

      {/* Writing History & Improvement Tracking */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            <h2 className="text-base text-slate-900 dark:text-neutral-100">
              Writing History & Improvement Tracker
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
            {writingSubmissions.length} saved drafts
          </span>
        </div>

        {writingSubmissions.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-neutral-400 py-4">
            Submit your first essay, paragraph, email, or story above to track progress
            and receive teacher feedback.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-neutral-800">
            {writingSubmissions.map((sub) => (
              <article key={sub.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-400 dark:text-neutral-500" />
                    <h3 className="text-sm text-slate-900 dark:text-neutral-100">
                      {sub.materialTitle}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-neutral-400 capitalize">
                      {(sub.writingType || 'general').replace('_', ' ')} ·{' '}
                      {sub.wordCount}w
                    </span>
                    {typeof sub.aiScore === 'number' && (
                      <span className="text-[#1D4ED8] dark:text-sky-400">
                        AI {sub.aiScore}/100
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 ${
                        sub.status === 'reviewed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {sub.status === 'reviewed' && (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {sub.status === 'reviewed'
                        ? `Teacher ${sub.score}/100`
                        : 'Awaiting Teacher Review'}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed bg-slate-50 dark:bg-black border border-slate-200 dark:border-neutral-800 rounded-lg p-3 whitespace-pre-line">
                  {sub.responseText}
                </p>

                {sub.aiFeedbackSummary && (
                  <p className="text-xs text-slate-600 dark:text-neutral-400">
                    <span className="text-slate-800 dark:text-neutral-200">
                      AI Pre-Check Summary:{' '}
                    </span>
                    {sub.aiFeedbackSummary}
                  </p>
                )}

                {sub.teacherFeedback && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200">
                    <span>Teacher Corrections & Feedback: </span>
                    {sub.teacherFeedback}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

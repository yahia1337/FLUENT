import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Volume2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Sparkles,
  Layers,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { CefrLevel, UserProfile, VocabPartOfSpeech, VocabWord } from '../types';
import {
  addVocabWord,
  removeVocabWord,
  updateVocabWordMastery,
} from '../lib/fluentraService';
import { SpeechPlaybackController } from '../lib/speechTts';
import { toLocalDateKey, shiftLocalDateKey } from '../lib/dateUtils';
import { createIdempotencyKey } from '../lib/validation';

interface VocabularyBuilderProps {
  student: UserProfile;
  vocabWords: VocabWord[];
}

type VocabViewMode = 'notebook' | 'flashcards' | 'review';

const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const PARTS_OF_SPEECH: VocabPartOfSpeech[] = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'idiom',
  'phrasal_verb',
];

export const VocabularyBuilder: React.FC<VocabularyBuilderProps> = ({
  student,
  vocabWords,
}) => {
  const [viewMode, setViewMode] = useState<VocabViewMode>('notebook');
  const [searchQuery, setSearchQuery] = useState('');
  const [cefrFilter, setCefrFilter] = useState<'all' | CefrLevel>('all');
  const [posFilter, setPosFilter] = useState<'all' | VocabPartOfSpeech>('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [termDraft, setTermDraft] = useState('');
  const [posDraft, setPosDraft] = useState<VocabPartOfSpeech>('noun');
  const [defDraft, setDefDraft] = useState('');
  const [exDraft, setExDraft] = useState('');
  const [cefrDraft, setCefrDraft] = useState<CefrLevel>(student.cefrLevel);
  const [addingWord, setAddingWord] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const addingWordRef = useRef(false);
  const ratingInFlightRef = useRef(false);
  const vocabDraftKeyRef = useRef<string>(createIdempotencyKey('vocab'));

  // Flashcards / Review state
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);

  const dueForReviewWords = useMemo(() => {
    return vocabWords.filter((w) => w.nextReviewDate <= todayKey);
  }, [todayKey, vocabWords]);

  const activeStudyQueue = useMemo(() => {
    if (viewMode === 'review') return dueForReviewWords;
    return vocabWords;
  }, [dueForReviewWords, vocabWords, viewMode]);

  const filteredNotebookWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabWords.filter((w) => {
      if (cefrFilter !== 'all' && w.cefrLevel !== cefrFilter) return false;
      if (posFilter !== 'all' && w.partOfSpeech !== posFilter) return false;
      if (!q) return true;
      return (
        w.term.toLowerCase().includes(q) ||
        w.definition.toLowerCase().includes(q) ||
        w.example.toLowerCase().includes(q)
      );
    });
  }, [cefrFilter, posFilter, searchQuery, vocabWords]);

  const speechControllerRef = useRef<SpeechPlaybackController | null>(null);

  useEffect(() => {
    const controller = new SpeechPlaybackController({
      onError: (msg) => setActionError(msg),
    });
    speechControllerRef.current = controller;
    return () => {
      controller.destroy();
      speechControllerRef.current = null;
    };
  }, []);

  const handleSpeakTerm = (term: string) => {
    if (!speechControllerRef.current) return;
    setActionError(null);
    speechControllerRef.current.playText(term, {
      accent: 'en-US',
      rate: 0.9,
    });
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addingWordRef.current) return;
    const cleanTerm = termDraft.trim();
    const cleanDef = defDraft.trim();
    const cleanEx = exDraft.trim();
    if (!cleanTerm || !cleanDef) {
      setActionError('Please provide both a term and definition.');
      return;
    }
    const alreadyExists = vocabWords.some(
      (w) =>
        w.term.trim().toLowerCase() === cleanTerm.toLowerCase() &&
        w.partOfSpeech === posDraft
    );
    if (alreadyExists) {
      setActionError(
        `"${cleanTerm}" (${posDraft.replace('_', ' ')}) is already saved in your vocabulary notebook.`
      );
      return;
    }
    addingWordRef.current = true;
    setAddingWord(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await addVocabWord({
        student,
        term: cleanTerm,
        partOfSpeech: posDraft,
        definition: cleanDef,
        example: cleanEx || `Example sentence using "${cleanTerm}".`,
        cefrLevel: cefrDraft,
        idempotencyKey: vocabDraftKeyRef.current,
      });
      vocabDraftKeyRef.current = createIdempotencyKey('vocab');
      setActionNotice(`Saved "${cleanTerm}" to your personal vocabulary notebook.`);
      setTermDraft('');
      setDefDraft('');
      setExDraft('');
      setShowAddModal(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not save word right now.'
      );
    } finally {
      addingWordRef.current = false;
      setAddingWord(false);
    }
  };

  const handleRemoveWord = async (wordId: string, term: string) => {
    setDeletingId(wordId);
    setActionError(null);
    setActionNotice(null);
    try {
      await removeVocabWord(wordId);
      setActionNotice(`Removed "${term}" from your notebook.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not delete word right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleRateFlashcard = async (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (ratingInFlightRef.current || activeStudyQueue.length === 0) return;
    const currentWord = activeStudyQueue[flashcardIndex];
    if (!currentWord) return;
    ratingInFlightRef.current = true;

    let deltaDays = 1;
    let newMastery = currentWord.masteryLevel || 0;

    switch (rating) {
      case 'again':
        newMastery = 0;
        deltaDays = 1;
        break;
      case 'hard':
        newMastery = Math.max(0, newMastery);
        deltaDays = 2;
        break;
      case 'good':
        newMastery = Math.min(5, newMastery + 1);
        deltaDays = newMastery === 1 ? 3 : newMastery === 2 ? 7 : 14;
        break;
      case 'easy':
        newMastery = Math.min(5, newMastery + 2);
        deltaDays = newMastery >= 4 ? 30 : 14;
        break;
    }

    const nextReview = shiftLocalDateKey(todayKey, deltaDays);

    try {
      await updateVocabWordMastery(currentWord.id, newMastery, nextReview);
      setIsFlipped(false);
      setFlashcardIndex((prev) =>
        Math.min(prev, Math.max(0, activeStudyQueue.length - 2))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not update word review status.'
      );
    } finally {
      ratingInFlightRef.current = false;
    }
  };

  return (
    <section className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8] mb-1">
            Personal Vocabulary Notebook &amp; Spaced Repetition
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Vocabulary Builder
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Save new terms, definitions, and example sentences, practice with
            pronunciation audio, and master flashcards using spaced repetition.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full lg:w-auto shrink-0">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            {(
              [
                { id: 'notebook', label: `Notebook (${vocabWords.length})` },
                {
                  id: 'review',
                  label: `Due Today (${dueForReviewWords.length})`,
                },
                { id: 'flashcards', label: 'Flashcards' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setViewMode(mode.id);
                  setFlashcardIndex(0);
                  setIsFlipped(false);
                }}
                className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                  viewMode === mode.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add New Word
          </button>
        </div>
      </div>

      {(actionNotice || actionError) && (
        <div
          role={actionError ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            actionError
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span>{actionError || actionNotice}</span>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setActionNotice(null);
            }}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* NOTEBOOK MODE */}
      {viewMode === 'notebook' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
            <div className="relative flex-1 w-full md:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search terms, definitions, examples..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCefrFilter('all')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    cefrFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  All CEFR
                </button>
                {CEFR_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCefrFilter(lvl)}
                    className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      cefrFilter === lvl
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by part of speech"
                value={posFilter}
                onChange={(e) =>
                  setPosFilter(e.target.value as 'all' | VocabPartOfSpeech)
                }
                className="w-full sm:w-auto min-h-[38px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="all">All Parts of Speech</option>
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredNotebookWords.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="text-base font-semibold text-slate-900">
                No vocabulary words saved yet.
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Save your first term with definitions and example sentences to
                build your personal notebook and spaced repetition deck.
              </p>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Your First Word
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredNotebookWords.map((word) => (
                <article
                  key={word.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col justify-between gap-4 card-interactive"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-lg font-bold text-slate-900 break-words">
                          {word.term}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSpeakTerm(word.term)}
                          aria-label={`Listen to pronunciation of ${word.term}`}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] inline-flex items-center justify-center p-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 transition-colors shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md capitalize shrink-0">
                        {word.partOfSpeech.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <p className="text-slate-800 font-medium">
                        {word.definition}
                      </p>
                      <p className="text-slate-500 italic">
                        &ldquo;{word.example}&rdquo;
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-500">
                        CEFR {word.cefrLevel}
                      </span>
                      <span className="font-mono text-[#059669]">
                        Level {word.masteryLevel}/5
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={deletingId === word.id}
                      onClick={() => void handleRemoveWord(word.id, word.term)}
                      aria-label={`Delete ${word.term}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-red-600 rounded-md disabled:opacity-50 cursor-pointer"
                      title="Delete word"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FLASHCARDS / REVIEW MODE */}
      {(viewMode === 'flashcards' || viewMode === 'review') && (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-600">
              {viewMode === 'review' ? 'Spaced Repetition Review' : 'Flashcard Study'} · Card{' '}
              {activeStudyQueue.length > 0 ? flashcardIndex + 1 : 0} of{' '}
              {activeStudyQueue.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsFlipped(false);
                setFlashcardIndex(0);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Restart Deck
            </button>
          </div>

          {activeStudyQueue.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#059669] mx-auto" />
              <h2 className="text-base font-semibold text-slate-900">
                {viewMode === 'review'
                  ? 'All caught up on reviews for today!'
                  : 'No vocabulary words in deck yet.'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {viewMode === 'review'
                  ? 'Check back tomorrow or switch to the full Notebook flashcard mode.'
                  : 'Add words to your vocabulary notebook to start studying with flashcards.'}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('notebook')}
                className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
              >
                Go to Notebook
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Flip Card */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className={`w-full min-h-[18rem] sm:min-h-[20rem] bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-sm flex flex-col justify-between gap-4 cursor-pointer transition-transform duration-300 select-none ${
                  isFlipped ? 'ring-2 ring-[#1D4ED8]/20' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500 uppercase tracking-wider">
                    {activeStudyQueue[flashcardIndex].partOfSpeech.replace('_', ' ')} · CEFR{' '}
                    {activeStudyQueue[flashcardIndex].cefrLevel}
                  </span>
                  <button
                    type="button"
                    aria-label={`Listen to pronunciation of ${activeStudyQueue[flashcardIndex].term}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeakTerm(activeStudyQueue[flashcardIndex].term);
                    }}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center p-2 rounded-xl bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 transition-colors shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-center space-y-3 my-auto">
                  {!isFlipped ? (
                    <div>
                      <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 break-words">
                        {activeStudyQueue[flashcardIndex].term}
                      </h2>
                      <p className="text-xs text-slate-400 mt-3">
                        Click or tap card to reveal definition &amp; example
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-base sm:text-lg font-semibold text-slate-900">
                        {activeStudyQueue[flashcardIndex].definition}
                      </p>
                      <p className="text-sm text-slate-600 italic">
                        &ldquo;{activeStudyQueue[flashcardIndex].example}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100">
                  <span>Mastery Level: {activeStudyQueue[flashcardIndex].masteryLevel}/5</span>
                  <span>Flip Card ↺</span>
                </div>
              </div>

              {/* Spaced Repetition Rating Buttons */}
              {isFlipped ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard('again')}
                    className="min-h-[44px] py-3 px-3 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-xl hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    Again (1d)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard('hard')}
                    className="min-h-[44px] py-3 px-3 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    Hard (2d)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard('good')}
                    className="min-h-[44px] py-3 px-3 text-xs font-semibold bg-blue-50 text-[#1D4ED8] border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    Good (7d)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard('easy')}
                    className="min-h-[44px] py-3 px-3 text-xs font-semibold bg-emerald-50 text-[#059669] border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    Easy (30d)
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={flashcardIndex === 0}
                    onClick={() => {
                      setIsFlipped(false);
                      setFlashcardIndex((prev) => Math.max(0, prev - 1));
                    }}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <span className="text-xs text-slate-500 font-mono">
                    {flashcardIndex + 1} / {activeStudyQueue.length}
                  </span>

                  <button
                    type="button"
                    disabled={flashcardIndex >= activeStudyQueue.length - 1}
                    onClick={() => {
                      setIsFlipped(false);
                      setFlashcardIndex((prev) =>
                        Math.min(activeStudyQueue.length - 1, prev + 1)
                      );
                    }}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ADD WORD MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setShowAddModal(false)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-lg z-10 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                Add Vocabulary Word
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[38px] px-2 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleAddWord} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Term / Word
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={termDraft}
                  onChange={(e) => setTermDraft(e.target.value)}
                  placeholder="e.g. Meticulous"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Part of Speech
                  </label>
                  <select
                    value={posDraft}
                    onChange={(e) =>
                      setPosDraft(e.target.value as VocabPartOfSpeech)
                    }
                    className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {PARTS_OF_SPEECH.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CEFR Level
                  </label>
                  <select
                    value={cefrDraft}
                    onChange={(e) =>
                      setCefrDraft(e.target.value as CefrLevel)
                    }
                    className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {CEFR_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        CEFR {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Definition
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={defDraft}
                  onChange={(e) => setDefDraft(e.target.value)}
                  placeholder="Showing extreme care about details; precise."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Example Sentence
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={exDraft}
                  onChange={(e) => setExDraft(e.target.value)}
                  placeholder="The researcher was meticulous in recording every experiment detail."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingWord}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                >
                  {addingWord ? 'Saving Word...' : 'Save Word'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

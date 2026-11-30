import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  LETTER_POINTS,
  LEXICON_BANK,
  LexiconChallenge,
} from '../data/lexiconBank';
import { gameAudio } from '../lib/gameAudio';
import { recordGameSession } from '../lib/fluentraService';
import { createIdempotencyKey } from '../lib/validation';
import { UserProfile } from '../types';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';
type GameMode = 'classic' | 'timed' | 'mastery';

interface TileItem {
  id: string;
  letter: string;
  points: number;
  used: boolean;
}

interface LexiconArenaGameProps {
  student: UserProfile;
  onExit: () => void;
}

const TOTAL_ROUNDS = 5;
const WORDS_PER_ROUND = 3;
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

function buildShuffledTiles(word: string): TileItem[] {
  const letters = word.split('');
  // Add 2 plausible distractor letters for tactical challenge
  const distractors = ['E', 'R', 'S', 'T', 'N', 'L', 'A', 'I', 'O'];
  const extraCount = word.length <= 6 ? 2 : 1;
  for (let i = 0; i < extraCount; i++) {
    const pick = distractors[(word.charCodeAt(i % word.length) + i * 3) % distractors.length];
    letters.push(pick);
  }
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.map((letter, idx) => ({
    id: `tile-${idx}-${letter}-${Math.random().toString(36).slice(2, 6)}`,
    letter,
    points: LETTER_POINTS[letter] || 1,
    used: false,
  }));
}

function selectDeck(mode: GameMode): LexiconChallenge[] {
  const pool =
    mode === 'mastery'
      ? LEXICON_BANK.filter((w) => w.cefr === 'B2' || w.cefr === 'C1')
      : [...LEXICON_BANK];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const totalNeeded = TOTAL_ROUNDS * WORDS_PER_ROUND;
  const result: LexiconChallenge[] = [];
  for (let i = 0; i < totalNeeded; i++) {
    result.push(shuffled[i % shuffled.length]);
  }
  return result;
}

export const LexiconArenaGame: React.FC<LexiconArenaGameProps> = ({
  student,
  onExit,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('classic');
  const [muted, setMuted] = useState(false);

  const [deck, setDeck] = useState<LexiconChallenge[]>(() => selectDeck('classic'));
  const [wordIndex, setWordIndex] = useState(0);
  const [tiles, setTiles] = useState<TileItem[]>([]);
  const [trayIds, setTrayIds] = useState<string[]>([]);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(90);
  const [hintTier, setHintTier] = useState(0); // 0..4
  const [attempts, setAttempts] = useState(0);
  const [wordsSolved, setWordsSolved] = useState(0);

  const [shakeBoard, setShakeBoard] = useState(false);
  const [solvedFlash, setSolvedFlash] = useState(false);
  const [savedXp, setSavedXp] = useState<number | null>(null);
  const hasSavedRef = useRef(false);
  const gameRunIdRef = useRef<string>(createIdempotencyKey('run'));

  const currentChallenge = deck[wordIndex] || deck[0];
  const currentRound = Math.floor(wordIndex / WORDS_PER_ROUND) + 1;
  const wordInRound = (wordIndex % WORDS_PER_ROUND) + 1;

  const loadChallenge = useCallback((challenge: LexiconChallenge) => {
    setTiles(buildShuffledTiles(challenge.word));
    setTrayIds([]);
    setHintTier(0);
    setSolvedFlash(false);
  }, []);

  const startNewGame = useCallback(
    (selectedMode: GameMode = mode) => {
      const freshDeck = selectDeck(selectedMode);
      setDeck(freshDeck);
      setWordIndex(0);
      setScore(0);
      setStreak(0);
      setLives(3);
      setTimeLeft(selectedMode === 'timed' ? 90 : 0);
      setAttempts(0);
      setWordsSolved(0);
      setSavedXp(null);
      hasSavedRef.current = false;
      gameRunIdRef.current = createIdempotencyKey('run');
      loadChallenge(freshDeck[0]);
      setGameState('PLAYING');
      gameAudio.playHint();
    },
    [loadChallenge, mode]
  );

  // Save GameSession to Firestore when Game Over or Victory occurs
  useEffect(() => {
    if (gameState === 'GAME_OVER' && !hasSavedRef.current) {
      hasSavedRef.current = true;
      const accuracy =
        attempts > 0 ? Math.min(100, Math.round((wordsSolved / attempts) * 100)) : 0;
      void recordGameSession({
        student,
        mode,
        score,
        roundReached: Math.min(TOTAL_ROUNDS, currentRound),
        wordsSolved,
        accuracy,
        idempotencyKey: gameRunIdRef.current,
      })
        .then((xp) => setSavedXp(xp))
        .catch(() => {});
    }
  }, [attempts, currentRound, gameState, mode, score, student, wordsSolved]);

  // Timed Blitz Countdown
  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'timed') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setGameState('GAME_OVER');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gameState, mode]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    gameAudio.setMuted(next);
  };

  const handlePickTile = useCallback(
    (tileId: string) => {
      if (gameState !== 'PLAYING' || solvedFlash) return;
      if (trayIds.length >= currentChallenge.word.length) return;
      const target = tiles.find((t) => t.id === tileId && !t.used);
      if (!target) return;
      gameAudio.playTilePlace();
      setTiles((prev) =>
        prev.map((t) => (t.id === tileId ? { ...t, used: true } : t))
      );
      setTrayIds((prev) => [...prev, tileId]);
    },
    [currentChallenge.word.length, gameState, solvedFlash, tiles, trayIds.length]
  );

  const handleRemoveTrayIndex = useCallback(
    (trayIdx: number) => {
      if (gameState !== 'PLAYING' || solvedFlash) return;
      const tileId = trayIds[trayIdx];
      if (!tileId) return;
      gameAudio.playTileRemove();
      setTrayIds((prev) => prev.filter((_, i) => i !== trayIdx));
      setTiles((prev) =>
        prev.map((t) => (t.id === tileId ? { ...t, used: false } : t))
      );
    },
    [gameState, solvedFlash, trayIds]
  );

  const handleBackspace = useCallback(() => {
    if (trayIds.length === 0) return;
    handleRemoveTrayIndex(trayIds.length - 1);
  }, [handleRemoveTrayIndex, trayIds.length]);

  const handleClearTray = useCallback(() => {
    if (gameState !== 'PLAYING' || solvedFlash || trayIds.length === 0) return;
    gameAudio.playTileRemove();
    setTrayIds([]);
    setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
  }, [gameState, solvedFlash, trayIds.length]);

  const handleShuffleTiles = useCallback(() => {
    if (gameState !== 'PLAYING' || solvedFlash) return;
    gameAudio.playTilePlace();
    setTiles((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
  }, [gameState, solvedFlash]);

  const handleHint = useCallback(() => {
    if (gameState !== 'PLAYING' || solvedFlash || hintTier >= 4) return;
    const nextTier = hintTier + 1;
    setHintTier(nextTier);
    gameAudio.playHint();

    // Tier 4 auto-places the next correct missing letter
    if (nextTier === 4) {
      const nextPos = trayIds.length;
      if (nextPos < currentChallenge.word.length) {
        const neededLetter = currentChallenge.word[nextPos];
        const matchingTile = tiles.find(
          (t) => !t.used && t.letter === neededLetter
        );
        if (matchingTile) {
          setTiles((prev) =>
            prev.map((t) =>
              t.id === matchingTile.id ? { ...t, used: true } : t
            )
          );
          setTrayIds((prev) => [...prev, matchingTile.id]);
        }
      }
    }
  }, [currentChallenge.word, gameState, hintTier, solvedFlash, tiles, trayIds.length]);

  const handleSubmitWord = useCallback(() => {
    if (gameState !== 'PLAYING' || solvedFlash) return;
    if (trayIds.length !== currentChallenge.word.length) return;

    const formedWord = trayIds
      .map((id) => tiles.find((t) => t.id === id)?.letter || '')
      .join('');

    setAttempts((a) => a + 1);

    if (formedWord === currentChallenge.word) {
      const nextStreak = streak + 1;
      const basePoints = currentChallenge.word
        .split('')
        .reduce((sum, ch) => sum + (LETTER_POINTS[ch] || 1) * 15, 0);
      const hintPenalty = hintTier * 15;
      const roundBonus = currentRound * 20;
      const earned = Math.max(
        40,
        (basePoints + roundBonus - hintPenalty) * Math.min(nextStreak, 4)
      );

      setScore((s) => s + earned);
      setStreak(nextStreak);
      setWordsSolved((w) => w + 1);
      setSolvedFlash(true);
      gameAudio.playSuccess(nextStreak);

      window.setTimeout(() => {
        const nextIdx = wordIndex + 1;
        if (nextIdx >= deck.length) {
          gameAudio.playVictory();
          setGameState('GAME_OVER');
        } else if (nextIdx % WORDS_PER_ROUND === 0) {
          setWordIndex(nextIdx);
          setGameState('ROUND_SUMMARY');
        } else {
          setWordIndex(nextIdx);
          loadChallenge(deck[nextIdx]);
        }
      }, 650);
    } else {
      gameAudio.playError();
      setStreak(0);
      setShakeBoard(true);
      window.setTimeout(() => setShakeBoard(false), 280);
      if (mode !== 'timed') {
        setLives((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            setGameState('GAME_OVER');
          }
          return next;
        });
      }
    }
  }, [
    currentChallenge.word,
    currentRound,
    deck,
    gameState,
    hintTier,
    loadChallenge,
    mode,
    solvedFlash,
    streak,
    tiles,
    trayIds,
    wordIndex,
  ]);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewGame(mode);
        } else if (e.key === 'Escape') {
          onExit();
        }
        return;
      }

      if (gameState === 'PAUSED') {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState === 'ROUND_SUMMARY') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          loadChallenge(deck[wordIndex]);
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState !== 'PLAYING') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setGameState('PAUSED');
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitWord();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        handleShuffleTiles();
        return;
      }

      const upper = e.key.toUpperCase();
      if (upper === 'H' && !tiles.some((t) => !t.used && t.letter === 'H')) {
        e.preventDefault();
        handleHint();
        return;
      }
      if (/^[A-Z]$/.test(upper)) {
        const match = tiles.find((t) => !t.used && t.letter === upper);
        if (match) {
          e.preventDefault();
          handlePickTile(match.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    deck,
    gameState,
    handleBackspace,
    handleHint,
    handlePickTile,
    handleShuffleTiles,
    handleSubmitWord,
    loadChallenge,
    mode,
    onExit,
    startNewGame,
    tiles,
    wordIndex,
  ]);

  const vowelPattern = useMemo(() => {
    return currentChallenge.word
      .split('')
      .map((ch, idx) => {
        if (idx === 0 && hintTier >= 2) return ch;
        if (hintTier >= 3 && VOWELS.has(ch)) return ch;
        return '_';
      })
      .join(' ');
  }, [currentChallenge.word, hintTier]);

  return (
    <div className="fixed inset-0 z-50 bg-[#0A192F] text-slate-100 flex flex-col overflow-y-auto select-none pb-[env(safe-area-inset-bottom)]">
      {/* TITLE SCREEN */}
      {gameState === 'TITLE_MENU' && (
        <div className="relative min-h-dvh w-full flex items-center">
          <img
            src="/src/assets/images/game_lexicon_arena_1795365969813.jpg"
            alt="Lexicon Arena strategic word board"
            width={1280}
            height={714}
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A192F] via-[#0A192F]/90 to-[#0A192F]/35" />

          <div className="relative z-10 max-w-xl w-full mx-4 sm:mx-14 py-8 sm:py-12">
            {/* Bespoke SVG Title Lockup */}
            <svg
              viewBox="0 0 420 96"
              className="w-full max-w-[380px] h-auto mb-5"
              role="img"
              aria-label="Lexicon Arena"
            >
              <rect
                x="2"
                y="8"
                width="36"
                height="36"
                rx="6"
                fill="#F59E0B"
                fillOpacity="0.16"
                stroke="#F59E0B"
                strokeWidth="2"
              />
              <text
                x="20"
                y="33"
                textAnchor="middle"
                fill="#FBBF24"
                fontFamily="Arial, Helvetica, sans-serif"
                fontWeight="400"
                fontSize="22"
              >
                L
              </text>
              <text
                x="52"
                y="38"
                fill="#F8FAFC"
                fontFamily="Arial, Helvetica, sans-serif"
                fontWeight="400"
                fontSize="34"
                letterSpacing="1"
              >
                LEXICON ARENA
              </text>
              <line
                x1="52"
                y1="52"
                x2="340"
                y2="52"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <text
                x="52"
                y="74"
                fill="#CBD5E1"
                fontFamily="Arial, Helvetica, sans-serif"
                fontWeight="400"
                fontSize="14"
                letterSpacing="2"
              >
                ENGLISH WORD-STRATEGY FORGE
              </text>
            </svg>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-7 max-w-md">
              Decode academic definitions, forge target vocabulary from brass
              letter tiles across five progressive rounds, and earn XP toward
              your Fluentra profile.
            </p>

            {/* Mode Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-7 max-w-md">
              {(
                [
                  { id: 'classic', label: 'Classic', sub: '3 Lives · A2–C1' },
                  { id: 'timed', label: 'Timed Blitz', sub: '90s Clock' },
                  { id: 'mastery', label: 'Academic C1', sub: 'B2–C1 Pool' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[52px] p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-semibold">{m.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.sub}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 mb-6">
              <button
                type="button"
                onClick={() => startNewGame(mode)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Game
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full sm:w-auto min-h-[44px] px-4 py-3 text-sm font-medium text-slate-300 hover:text-white border border-slate-700 rounded-lg bg-slate-900/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>

            <p className="hidden sm:block text-xs font-mono text-slate-400">
              Enter Start · Click or Type Letters · Backspace Undo · Space Shuffle · Esc Pause
            </p>
            <p className="sm:hidden text-xs font-mono text-slate-400">
              Tap letters to forge words · Tap slots to undo
            </p>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYFIELD */}
      {gameState !== 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-3 sm:px-8 py-4 sm:py-5 justify-between">
          {/* Perimeter Unobtrusive HUD (pointer-events-none wrapper, auto on buttons) */}
          <header className="pointer-events-none flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-3.5 sm:gap-6">
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Score
                </div>
                <div className="font-mono text-lg sm:text-xl font-semibold text-amber-300 tabular-nums">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Round
                </div>
                <div className="font-mono text-lg sm:text-xl font-semibold text-white tabular-nums">
                  {currentRound}/{TOTAL_ROUNDS}{' '}
                  <span className="text-xs text-slate-400">
                    ({wordInRound}/{WORDS_PER_ROUND})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Streak
                </div>
                <div className="font-mono text-lg sm:text-xl font-semibold text-emerald-400 tabular-nums">
                  ×{Math.max(1, Math.min(streak, 4))}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">
                  {mode === 'timed' ? 'Time' : 'Lives'}
                </div>
                <div className="font-mono text-lg sm:text-xl font-semibold text-sky-300 tabular-nums">
                  {mode === 'timed' ? `${timeLeft}s` : `${lives} / 3`}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="min-w-[40px] min-h-[40px] p-2.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setGameState('PAUSED')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800/80 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={onExit}
                aria-label="Exit to dashboard"
                className="min-w-[40px] min-h-[40px] p-2.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Center Arena Board */}
          <main className="my-auto py-4 sm:py-6 flex flex-col items-center">
            {/* Clue Card */}
            <div className="w-full max-w-2xl bg-[#112240] border border-slate-700 rounded-xl p-4 sm:p-6 mb-5 sm:mb-7">
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 text-xs text-slate-400 mb-3">
                <span>
                  {currentChallenge.partOfSpeech} · CEFR {currentChallenge.cefr} ·{' '}
                  {currentChallenge.word.length} letters
                </span>
                <span className="font-mono tabular-nums">
                  Hints used: {hintTier}/4
                </span>
              </div>
              <p className="font-display text-lg sm:text-2xl text-white leading-snug mb-3">
                {currentChallenge.definition}
              </p>
              <p className="text-sm text-slate-300 leading-relaxed">
                {currentChallenge.sentence}
              </p>

              {/* Multi-tier Hint Display */}
              {hintTier > 0 && (
                <div className="mt-4 pt-3.5 border-t border-slate-700/80 space-y-1.5 text-xs text-amber-300">
                  {hintTier >= 1 && (
                    <p>
                      Tier 1 (Synonym): {currentChallenge.synonymHint}
                    </p>
                  )}
                  {hintTier >= 2 && (
                    <p className="font-mono tracking-widest">
                      Tier {hintTier >= 3 ? '3 (Vowels)' : '2 (Initial)'}:{' '}
                      {vowelPattern}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Answer Forge Tray (>= 44px height) */}
            <div
              className={`flex flex-wrap justify-center gap-1.5 sm:gap-2.5 mb-5 sm:mb-7 ${
                shakeBoard ? 'animate-shake' : ''
              }`}
            >
              {currentChallenge.word.split('').map((_, idx) => {
                const tileId = trayIds[idx];
                const tile = tiles.find((t) => t.id === tileId);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => tile && handleRemoveTrayIndex(idx)}
                    disabled={!tile}
                    className={`min-w-[40px] sm:min-w-[48px] h-12 sm:h-14 px-2 rounded-lg border-2 font-mono text-lg sm:text-xl font-bold flex items-center justify-center transition-transform duration-150 ${
                      solvedFlash
                        ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-105'
                        : tile
                        ? 'bg-amber-100 border-amber-400 text-slate-900 hover:-translate-y-0.5 cursor-pointer'
                        : 'bg-slate-900/80 border-slate-700 text-slate-600'
                    }`}
                  >
                    {tile ? tile.letter : ''}
                  </button>
                );
              })}
            </div>

            {/* Letter Tile Rack (>= 48px touch height) */}
            <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5 max-w-xl mb-5 sm:mb-7">
              {tiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used}
                  onClick={() => handlePickTile(tile.id)}
                  className={`relative min-w-[42px] sm:min-w-[50px] h-12 sm:h-14 px-2.5 sm:px-3 rounded-lg border font-mono text-base sm:text-lg font-bold transition-all duration-150 ${
                    tile.used
                      ? 'bg-slate-900/40 border-slate-800 text-slate-700 opacity-35 scale-95'
                      : 'bg-white border-slate-300 text-slate-900 hover:-translate-y-0.5 hover:bg-amber-50 active:scale-95 cursor-pointer'
                  }`}
                >
                  {tile.letter}
                  <span className="absolute bottom-1 right-1.5 text-[9px] font-normal text-slate-500 tabular-nums">
                    {tile.points}
                  </span>
                </button>
              ))}
            </div>

            {/* Action Bar */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-3 w-full max-w-xl">
              <button
                type="button"
                onClick={handleShuffleTiles}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                onClick={handleClearTray}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                disabled={hintTier >= 4}
                onClick={handleHint}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-slate-800 border border-slate-700 text-amber-300 hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Hint ({hintTier}/4)
              </button>
              <button
                type="button"
                disabled={trayIds.length !== currentChallenge.word.length}
                onClick={handleSubmitWord}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 sm:px-6 py-2.5 text-sm font-semibold rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Forge Word
              </button>
            </div>
          </main>

          <footer className="text-center text-[11px] font-mono text-slate-500 pt-2">
            <span className="hidden sm:inline">
              Type letters A–Z · Backspace Undo · Enter Submit · Esc Pause
            </span>
            <span className="sm:hidden">
              Tap letter tiles to spell · Tap forged letters to remove
            </span>
          </footer>
        </div>
      )}

      {/* PAUSE MODAL */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-sm w-full bg-[#112240] border border-slate-700 rounded-xl p-5 sm:p-7 max-h-[90dvh] overflow-y-auto text-center">
            <h2 className="font-display text-2xl font-semibold text-white mb-2">
              Game Paused
            </h2>
            <p className="text-sm text-slate-300 mb-6">
              Score: <span className="font-mono tabular-nums">{score}</span> ·
              Round {currentRound}/{TOTAL_ROUNDS}
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 cursor-pointer"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => startNewGame(mode)}
                className="w-full min-h-[44px] py-2.5 px-4 text-sm font-medium bg-slate-800 text-white border border-slate-700 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full min-h-[44px] py-2.5 px-4 text-sm font-medium text-slate-400 hover:text-white cursor-pointer"
              >
                Exit to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ROUND SUMMARY MODAL */}
      {gameState === 'ROUND_SUMMARY' && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-sm w-full bg-[#112240] border border-slate-700 rounded-xl p-5 sm:p-7 max-h-[90dvh] overflow-y-auto text-center">
            <p className="text-xs font-mono text-emerald-400 mb-1">
              ROUND {currentRound - 1} CLEARED
            </p>
            <h2 className="font-display text-2xl font-semibold text-white mb-3">
              Advancing to Round {currentRound}
            </h2>
            <p className="text-sm text-slate-300 mb-6 tabular-nums">
              Current Score: <span className="font-mono font-semibold text-amber-300">{score}</span> ·
              Words Forged: <span className="font-mono">{wordsSolved}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                loadChallenge(deck[wordIndex]);
                setGameState('PLAYING');
              }}
              className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 cursor-pointer"
            >
              Continue to Round {currentRound}
            </button>
          </div>
        </div>
      )}

      {/* VICTORY / GAME OVER MODAL */}
      {gameState === 'GAME_OVER' && (
        <div className="fixed inset-0 z-60 bg-slate-950/85 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-md w-full bg-[#112240] border border-slate-700 rounded-xl p-5 sm:p-8 max-h-[90dvh] overflow-y-auto text-center">
            <p className="text-xs font-mono text-amber-300 mb-1">
              {wordsSolved >= TOTAL_ROUNDS * WORDS_PER_ROUND
                ? 'ARENA MASTERED'
                : 'SESSION COMPLETE'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mb-5">
              {wordsSolved >= TOTAL_ROUNDS * WORDS_PER_ROUND
                ? 'Lexicon Champion'
                : 'Match Summary'}
            </h2>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-6 p-3.5 sm:p-4 rounded-lg bg-slate-900/80 border border-slate-800">
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono text-lg font-semibold text-amber-300 tabular-nums">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Words</div>
                <div className="font-mono text-lg font-semibold text-white tabular-nums">
                  {wordsSolved}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Accuracy</div>
                <div className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                  {attempts > 0
                    ? Math.min(100, Math.round((wordsSolved / attempts) * 100))
                    : 0}
                  %
                </div>
              </div>
            </div>

            <p className="text-xs text-emerald-300 mb-6">
              {savedXp !== null
                ? `Saved to your Fluentra record (+${savedXp} XP earned)`
                : 'Saving session XP to your student record...'}
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => startNewGame(mode)}
                className="flex-1 min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 whitespace-nowrap cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 min-h-[44px] py-2.5 px-4 text-sm font-medium bg-slate-800 text-white border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

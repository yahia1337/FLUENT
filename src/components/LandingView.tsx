import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Menu,
  Mic,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { FluentraLogo } from './FluentraLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SkillIconBadge, SkillKind } from './SkillVisuals';
import { ThemeSwitcher } from './ThemeSwitcher';

interface LandingViewProps {
  onOpenAuth: (mode: 'signin' | 'register') => void;
}

const CORE_SKILLS: {
  id: SkillKind;
  code: string;
  title: string;
  subtitle: string;
  desc: string;
  features: string[];
}[] = [
  {
    id: 'listening',
    code: '01',
    title: 'Listening Mastery',
    subtitle: 'Authentic Audio & Dictation',
    desc: 'Immersive American and British native audio lessons ranging from CEFR A1 daily dialogues to C2 academic lectures with real-time dictation gaps and comprehension checks.',
    features: ['Accented Audio Playback', 'Fill-in-the-Blank Dictation', 'Speed Control & Transcripts'],
  },
  {
    id: 'speaking',
    code: '02',
    title: 'Asset Live Coach',
    subtitle: 'AI Voice & Roleplay Studio',
    desc: 'Engage in 1-to-1 natural voice conversations with our advanced AI speech tutor. Practice real-life scenarios, job interviews, and receive immediate pronunciation and intonation scores.',
    features: ['1-to-1 Voice Practice', 'Job Interview Simulations', 'Pronunciation & Intonation Scoring'],
  },
  {
    id: 'reading',
    code: '03',
    title: 'Critical Reading',
    subtitle: 'Leveled Passages & Glossaries',
    desc: 'Explore thoughtfully curated literary, journalistic, and scientific passages across seven CEFR levels. Click any term for instant contextual definitions and vocabulary saving.',
    features: ['Contextual Glossary Popups', 'Comprehension & Inference MCQs', 'Passages Across 7 Topic Domains'],
  },
  {
    id: 'writing',
    code: '04',
    title: 'Writing Studio',
    subtitle: 'AI & Teacher Feedback',
    desc: 'Submit daily journal entries, professional emails, and structured essays. Receive instant AI grammar correction and expert feedback from certified human educators.',
    features: ['Instant Grammar Diagnostics', 'Human Teacher Grading', 'Revision & Redrafting History'],
  },
];

const CEFR_LEVELS = [
  { level: 'A1', name: 'Beginner', desc: 'Understand and use familiar everyday expressions and basic phrases.' },
  { level: 'A2', name: 'Elementary', desc: 'Understand sentences and frequently used expressions related to immediate areas.' },
  { level: 'B1', name: 'Intermediate', desc: 'Deal with most situations likely to arise while traveling or discussing familiar topics.' },
  { level: 'B2', name: 'Upper-Intermediate', desc: 'Interact with a degree of fluency and spontaneity with native speakers comfortably.' },
  { level: 'C1', name: 'Advanced', desc: 'Express ideas fluently and spontaneously without much obvious searching for expressions.' },
  { level: 'C2', name: 'Mastery', desc: 'Express finer shades of meaning precisely even in more complex situations.' },
];

const FAQS = [
  {
    q: 'How does Fluentra differ from standard language apps?',
    a: 'Fluentra combines structured CEFR curriculum, AI voice coaching (Asset Live Coach), a 2D gamified vocabulary builder (Lexicon Arena), and real teacher-guided assignment review in a unified professional platform with private database records.',
  },
  {
    q: 'Can teachers assign customized homework and review student progress?',
    a: 'Yes! Teachers have a dedicated control panel to create lessons, upload audio and reading materials, build multi-question quizzes, set deadlines, review writing submissions, and monitor class-wide performance analytics.',
  },
  {
    q: 'Is my student data secure and private?',
    a: 'Absolutely. Every student account is isolated using database-level security rules. Students can only access their own private progress, assignments, and test scores.',
  },
  {
    q: 'How does Asset Live Coach work?',
    a: 'Asset Live Coach uses browser speech synthesis and voice processing to conduct simulated roleplays, job interviews, and conversational drills, providing immediate constructive feedback on grammar and pronunciation.',
  },
];

const TESTIMONIALS = [
  {
    quote: 'Fluentra transformed how our institute manages student progress. The combination of structured listening exercises and the AI speaking coach is world-class.',
    name: 'Dr. Elena Vance',
    role: 'Director of Language Studies, Geneva Institute',
  },
  {
    quote: 'The clean interface and daily streak system keep me motivated every morning. I went from B1 to solid B2 confidence in just three months.',
    name: 'Marcus Chen',
    role: 'Senior Software Engineer & Fluentra Student',
  },
];

export const LandingView: React.FC<LandingViewProps> = ({ onOpenAuth }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const markBroken = (key: string) =>
    setBrokenImages((prev) => ({ ...prev, [key]: true }));

  return (
    <div id="top" className="min-h-dvh bg-[#F8FAFC] text-[#1E293B] flex flex-col font-sans overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#2563EB] focus:text-white focus:text-xs"
      >
        Skip to main content
      </a>

      {/* Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#101D35]/95 backdrop-blur-md border-b border-slate-800 text-white pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-8">
          <a href="#top" className="flex items-center gap-2 shrink-0 min-w-0">
            <FluentraLogo size="md" theme="dark" compactSubtitleOnMobile />
          </a>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-8 text-sm font-medium text-slate-300"
          >
            <a href="#overview" className="hover:text-white transition-colors whitespace-nowrap">Platform</a>
            <a href="#skills" className="hover:text-white transition-colors whitespace-nowrap">Four Skills</a>
            <a href="#coach" className="hover:text-white transition-colors whitespace-nowrap">Asset Live Coach</a>
            <a href="#cefr" className="hover:text-white transition-colors whitespace-nowrap">CEFR Levels</a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap">Pricing</a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap">FAQ</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeSwitcher compactOnMobile />
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hidden sm:inline-flex items-center px-3 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-3 sm:px-5 py-2 sm:py-2.5 min-h-[40px] text-xs sm:text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-blue-600 shadow-sm shadow-blue-900/20 transition-colors whitespace-nowrap cursor-pointer touch-manipulation"
            >
              <span className="hidden sm:inline">Get Started Free</span>
              <span className="sm:hidden">Get Started</span>
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 hover:text-white cursor-pointer touch-manipulation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-800 bg-[#0F172A] px-4 py-4 space-y-3">
            <nav aria-label="Mobile" className="grid grid-cols-2 gap-2 text-sm font-medium text-slate-200">
              {[
                { href: '#overview', label: 'Platform' },
                { href: '#skills', label: 'Four Skills' },
                { href: '#coach', label: 'Asset Live Coach' },
                { href: '#cefr', label: 'CEFR Levels' },
                { href: '#pricing', label: 'Pricing' },
                { href: '#faq', label: 'FAQ' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 min-h-[44px] flex items-center rounded-lg bg-slate-900/80 border border-slate-800 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signin');
                }}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                Sign In to Account
              </button>
              <PWAInstallButton variant="full" className="w-full justify-center" />
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#101D35] via-[#101D35] to-[#0F172A] text-white pt-14 pb-20 sm:pt-20 sm:pb-24 lg:pt-28 lg:pb-32">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#2563EB_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 relative z-10">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-[#14B8A6] text-xs font-semibold tracking-wide">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Beyond Learning. Towards Fluency.</span>
                </div>

                <h1
                  className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  Master English with intelligence, structure, and live voice AI.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl font-normal">
                  Fluentra is the professional EdTech platform uniting CEFR curriculum mastery,
                  1-to-1 AI speaking coaching, gamified vocabulary acquisition, and teacher-guided accountability in one secure workspace.
                </p>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 min-h-[44px] text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-blue-600 shadow-lg shadow-blue-900/30 transition-colors cursor-pointer"
                  >
                    Start Free Trial
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    className="px-6 sm:px-7 py-3.5 min-h-[44px] text-sm font-semibold text-white bg-white/10 border border-white/20 rounded-xl hover:bg-white/15 transition-colors cursor-pointer backdrop-blur-sm"
                  >
                    Teacher &amp; Student Portal
                  </button>
                </div>

                <div className="pt-6 grid grid-cols-3 gap-4 sm:gap-6 border-t border-slate-800 text-slate-400 text-xs">
                  <div>
                    <p className="text-white font-mono font-bold text-base sm:text-lg tabular-nums">A1–C2</p>
                    <p className="mt-0.5">Full CEFR Spectrum</p>
                  </div>
                  <div>
                    <p className="text-white font-mono font-bold text-base sm:text-lg tabular-nums">99.9%</p>
                    <p className="mt-0.5">Secure Cloud Sync</p>
                  </div>
                  <div>
                    <p className="text-white font-mono font-bold text-base sm:text-lg tabular-nums">1:1</p>
                    <p className="mt-0.5">AI Speech Coaching</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 shadow-2xl bg-slate-900">
                  {brokenImages.hero ? (
                    <div className="aspect-[4/3] w-full flex flex-col items-center justify-center bg-slate-800 text-slate-400 p-8">
                      <GraduationCap className="w-12 h-12 text-[#2563EB] mb-3" />
                      <p className="font-display font-semibold text-white">Fluentra Student Studio</p>
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/hero_fluentra_study_1795365970790.jpg"
                      alt="Fluentra immersive learning workspace"
                      width={800}
                      height={600}
                      fetchPriority="high"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => markBroken('hero')}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/30 flex items-center justify-center text-[#14B8A6] shrink-0">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white">Daily Streak Active: 14 Days</p>
                        <p className="text-[11px] text-slate-400">Vocabulary Mastered &middot; 340 XP Today</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How Fluentra Works & Overview */}
        <section id="overview" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-16 space-y-4">
            <h2 className="text-xs font-semibold tracking-wider text-[#2563EB] uppercase">
              The Fluentra Architecture
            </h2>
            <h3 className="font-display text-2xl sm:text-4xl font-bold text-[#101D35] tracking-tight">
              Designed for rapid, measurable fluency acquisition.
            </h3>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              Our pedagogical framework combines rigorous academic materials with modern AI assistance and verifiable educator oversight.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center mb-5 sm:mb-6 font-display font-bold text-lg">
                01
              </div>
              <h4 className="font-display text-xl font-semibold text-[#101D35] mb-3">Structured Lessons</h4>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Step-by-step units covering grammar rules, vocabulary glossaries, and audio dictation with instant diagnostic verification.
              </p>
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-[#14B8A6] flex items-center justify-center mb-5 sm:mb-6 font-display font-bold text-lg">
                02
              </div>
              <h4 className="font-display text-xl font-semibold text-[#101D35] mb-3">Asset Live Coach</h4>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Practice natural dialogues, job interview scenarios, and pronunciation drills with instant speech feedback and scoring.
              </p>
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-5 sm:mb-6 font-display font-bold text-lg">
                03
              </div>
              <h4 className="font-display text-xl font-semibold text-[#101D35] mb-3">Teacher Oversight</h4>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Certified instructors assign customized homework, grade essay submissions, and monitor monthly student growth metrics.
              </p>
            </div>
          </div>
        </section>

        {/* Four Skills Section */}
        <section id="skills" className="bg-slate-100/70 border-t border-b border-slate-200 py-14 sm:py-20 lg:py-24">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <span className="text-xs font-semibold tracking-wider text-[#2563EB] uppercase">
                  Comprehensive Curriculum
                </span>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#101D35] tracking-tight">
                  Master the Four Core English Skills
                </h2>
                <p className="text-sm sm:text-base text-[#64748B]">
                  Every skill is tracked continuously on your personal student dashboard with visual progress rings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-[#2563EB] hover:underline cursor-pointer self-start md:self-auto"
              >
                <span>Explore all modules</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
              {CORE_SKILLS.map((sk) => (
                <div
                  key={sk.id}
                  className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <SkillIconBadge skill={sk.id} size="md" />
                      <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
                        Module {sk.code}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-2xl font-semibold text-[#101D35]">
                        {sk.title}
                      </h3>
                      <p className="text-xs font-semibold text-[#2563EB] mt-0.5">
                        {sk.subtitle}
                      </p>
                    </div>

                    <p className="text-sm text-[#64748B] leading-relaxed">
                      {sk.desc}
                    </p>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100 grid sm:grid-cols-3 gap-3">
                    {sk.features.map((feat, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-[#1E293B]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Asset Live Coach Showcase */}
        <section id="coach" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-[#14B8A6] text-xs font-semibold">
                <Mic className="w-3.5 h-3.5" />
                <span>AI Voice Assistant</span>
              </div>

              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#101D35] tracking-tight">
                Asset Live Coach: Your 1-to-1 conversation partner.
              </h2>

              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                Build real-world speaking confidence without anxiety. Practice job interviews, customer service roleplays, or casual discussions. Receive real-time grammar corrections, pronunciation ratings, and end-of-session performance reports.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#101D35]">Real-Time Pronunciation Feedback</h4>
                    <p className="text-xs text-[#64748B]">Instant syllable stress analysis and intonation guidance.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#101D35]">Job Interview &amp; Roleplay Scenarios</h4>
                    <p className="text-xs text-[#64748B]">Professional simulations calibrated to your exact career goals.</p>
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 min-h-[44px] text-sm font-semibold bg-[#101D35] text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Try Asset Live Coach Now
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-xl bg-slate-900">
                {brokenImages.coach ? (
                  <div className="aspect-[16/10] w-full flex items-center justify-center bg-slate-800 text-slate-400">
                    <Mic className="w-12 h-12 text-[#14B8A6]" />
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/lesson_speaking_studio_1795365970347.jpg"
                    alt="Asset Live Coach studio interface"
                    width={800}
                    height={500}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => markBroken('coach')}
                    className="w-full aspect-[16/10] object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CEFR Learning Levels */}
        <section id="cefr" className="bg-[#101D35] text-white py-14 sm:py-20 lg:py-24">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="text-xs font-semibold tracking-wider text-[#14B8A6] uppercase">
                International Standard
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                CEFR Proficiency Framework
              </h2>
              <p className="text-slate-300 text-sm sm:text-base">
                Fluentra measures your growth across the six internationally recognized Common European Framework of Reference levels.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {CEFR_LEVELS.map((cefr) => (
                <div
                  key={cefr.level}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between hover:border-slate-700 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xl font-bold text-[#14B8A6]">
                        {cefr.level}
                      </span>
                      <span className="text-xs font-medium text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                        {cefr.name}
                      </span>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {cefr.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-4">
            <span className="text-xs font-semibold tracking-wider text-[#2563EB] uppercase">
              Transparent Pricing
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#101D35] tracking-tight">
              Invest in your fluency.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              Choose the right plan for independent study or institutional teacher management.
            </p>

            <div className="flex items-center justify-center gap-3 pt-4">
              <span className={`text-sm font-medium ${billingCycle === 'monthly' ? 'text-[#101D35]' : 'text-[#64748B]'}`}>
                Monthly
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={billingCycle === 'annual'}
                aria-label="Toggle annual billing discount"
                onClick={() => setBillingCycle((c) => (c === 'monthly' ? 'annual' : 'monthly'))}
                className="w-12 h-7 rounded-full bg-[#2563EB] relative p-1 transition-colors cursor-pointer touch-manipulation"
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    billingCycle === 'annual' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${billingCycle === 'annual' ? 'text-[#101D35]' : 'text-[#64748B]'}`}>
                Annual <span className="text-xs text-[#14B8A6] font-bold">(Save 20%)</span>
              </span>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-10 md:gap-8 items-stretch">
            {/* Free Plan */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-sm">
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#101D35]">Student Free Tier</h3>
                <p className="text-sm text-[#64748B]">Essential daily practice for self-paced learners.</p>
                <div className="text-3xl font-display font-bold text-[#101D35]">
                  $0 <span className="text-xs font-normal text-[#64748B]">/ forever</span>
                </div>
                <ul className="space-y-3 text-sm text-[#1E293B] pt-4 border-t border-slate-100">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Core listening &amp; reading lessons</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Vocabulary builder notebook</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Daily streak &amp; XP tracking</span>
                  </li>
                </ul>
              </div>
              <div className="pt-8">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full py-3 min-h-[44px] text-sm font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
                >
                  Get Started Free
                </button>
              </div>
            </div>

            {/* Pro Individual */}
            <div className="bg-[#101D35] text-white border-2 border-[#2563EB] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xl relative">
              <div className="absolute -top-3.5 right-6 sm:right-8 bg-[#2563EB] text-white text-[11px] font-semibold px-3 py-1 rounded-full uppercase tracking-wider">
                Most Popular
              </div>
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold text-white">Pro Individual</h3>
                <p className="text-sm text-slate-300">Complete AI voice coaching and unlimited studio access.</p>
                <div className="text-3xl font-display font-bold text-white">
                  {billingCycle === 'annual' ? '$19' : '$24'} <span className="text-xs font-normal text-slate-400">/ month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-200 pt-4 border-t border-slate-800">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Unlimited Asset Live Coach practice</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Advanced writing AI grading</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Monthly performance analytics report</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Lexicon Arena multiplayer modes</span>
                  </li>
                </ul>
              </div>
              <div className="pt-8">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-600 rounded-xl transition-colors cursor-pointer shadow-md shadow-blue-900/30"
                >
                  Start Pro Trial
                </button>
              </div>
            </div>

            {/* Institution / Teacher Plan */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-sm">
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#101D35]">Institution &amp; Teacher</h3>
                <p className="text-sm text-[#64748B]">For schools, academies, and private instructors.</p>
                <div className="text-3xl font-display font-bold text-[#101D35]">
                  $79 <span className="text-xs font-normal text-[#64748B]">/ month</span>
                </div>
                <ul className="space-y-3 text-sm text-[#1E293B] pt-4 border-t border-slate-100">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Full teacher control panel</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Unlimited student seat management</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Custom assignment authoring</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span>Priority cloud support</span>
                  </li>
                </ul>
              </div>
              <div className="pt-8">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="w-full py-3 min-h-[44px] text-sm font-semibold text-[#101D35] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Contact Sales
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="bg-slate-100/70 border-t border-b border-slate-200 py-14 sm:py-20 lg:py-24">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="text-xs font-semibold tracking-wider text-[#2563EB] uppercase">
                Verified Feedback
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] tracking-tight">
                Trusted by educators and professionals worldwide.
              </h2>
            </div>

            <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
              {TESTIMONIALS.map((t, idx) => (
                <div key={idx} className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center gap-1 text-amber-500">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm sm:text-base text-[#1E293B] italic leading-relaxed">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                  </div>
                  <div className="pt-6 mt-6 border-t border-slate-100">
                    <p className="text-sm font-semibold text-[#101D35]">{t.name}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{t.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="max-w-[900px] mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-16 space-y-3">
            <span className="text-xs font-semibold tracking-wider text-[#2563EB] uppercase">
              Got Questions?
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden transition-all shadow-sm"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-4 sm:px-6 py-4 sm:py-5 min-h-[44px] flex items-center justify-between gap-4 text-left font-display font-semibold text-base sm:text-lg text-[#101D35] hover:bg-slate-50 cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? <ChevronUp className="w-5 h-5 text-[#2563EB] shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
                  </button>
                  {isOpen && (
                    <div
                      id={`faq-panel-${idx}`}
                      className="px-4 sm:px-6 pb-5 sm:pb-6 text-sm text-[#64748B] leading-relaxed border-t border-slate-100 pt-4"
                    >
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Professional Footer */}
      <footer className="bg-[#101D35] text-white border-t border-slate-800 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 sm:gap-10 pb-10 sm:pb-12 border-b border-slate-800">
            <div className="sm:col-span-2 space-y-4">
              <FluentraLogo size="md" theme="dark" />
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                Beyond Learning. Towards Fluency. The professional EdTech platform uniting CEFR curriculum, AI voice coaching, and teacher accountability.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-white mb-3">Platform</h4>
              <ul className="space-y-1 text-sm text-slate-400">
                <li><a href="#overview" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Overview</a></li>
                <li><a href="#skills" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Four Skills</a></li>
                <li><a href="#coach" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Asset Live Coach</a></li>
                <li><a href="#cefr" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">CEFR Framework</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-white mb-3">Account</h4>
              <ul className="space-y-1 text-sm text-slate-400">
                <li><button type="button" onClick={() => onOpenAuth('signin')} className="min-h-[36px] inline-flex items-center hover:text-white transition-colors cursor-pointer">Sign In</button></li>
                <li><button type="button" onClick={() => onOpenAuth('register')} className="min-h-[36px] inline-flex items-center hover:text-white transition-colors cursor-pointer">Student Sign Up</button></li>
                <li><button type="button" onClick={() => onOpenAuth('signin')} className="min-h-[36px] inline-flex items-center hover:text-white transition-colors cursor-pointer">Teacher Dashboard</button></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-white mb-3">Legal &amp; Privacy</h4>
              <ul className="space-y-1 text-sm text-slate-400">
                <li><a href="#top" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="#top" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="#top" className="min-h-[36px] inline-flex items-center hover:text-white transition-colors">Security Rules</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 text-center sm:text-left">
            <p>&copy; {new Date().getFullYear()} Fluentra Technologies Inc. All rights reserved.</p>
            <p>Beyond Learning. Towards Fluency.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, ChevronRight, Volume2, RotateCcw } from 'lucide-react';
import { CharacterAsset } from '@/components/assets/CharacterAsset';
import { MultipleChoiceQuestion } from '@/components/practice/MultipleChoiceQuestion';
import { PracticeCountSelector, type PracticeCountValue } from '@/components/practice/PracticeCountSelector';
import { PracticeCompletionActions } from '@/components/practice/PracticeCompletionActions';
import { PracticeCompletionFeedback } from '@/components/practice/PracticeCompletionFeedback';
import { usePracticeEnterKey } from '@/components/practice/usePracticeEnterKey';
import type { NextPracticeAction } from '@/app/bundles/[id]/practice-session';
import type { RecommendedNextBundle } from '@/lib/supabase/services/bundles';
import { PracticeScorePills } from '@/components/practice/PracticeScorePills';
import { SpellingScrambleQuestion } from '@/components/practice/SpellingScrambleQuestion';
import { useSpellingScramble } from '@/components/practice/useSpellingScramble';
import { WordInfoSheet } from '@/components/words/WordInfoSheet';
import type { ReviewWordItem } from '@/lib/supabase/services/learning-review';
import type { WordUsageDetail } from '@/lib/supabase/services/word-sentence-map';
import type { ReviewControls } from '@/lib/learning/review-controls';
import { getPublicUrl } from '@/lib/utils';

interface WordsReviewClientProps {
  reviewControls?: ReviewControls;
  initialItems: ReviewWordItem[];
  wordUsageDetails: WordUsageDetail[];
  availableReviewCount: number;
  language: 'ko' | 'en';
  sessionKind?: 'review' | 'learning';
  returnTo?: string;
  nextTo?: string;
  bundleSession?: {
    bundleId: string;
    title: string;
    mode: 'word_quiz' | 'word_flashcards';
    isLoggedIn: boolean;
    bundleItemIds: Record<number, string>;
    nextAction?: NextPracticeAction | null;
    nextBundle?: RecommendedNextBundle | null;
    blogPostHref?: string | null;
  };
  optionItems?: ReviewWordItem[];
}

const copy = {
  ko: {
    title: '단어 복습 세션',
    description: '단어를 오래 기억할 수 있도록 복습해보세요.',
    learningTitle: '새 단어 학습',
    learningDescription: '아직 시작하지 않은 단어를 다양한 방식으로 익혀보세요.',
    emptyTitle: '지금은 복습할 단어가 없어요!',
    emptyDesc: '새로운 학습 번들을 공부하면 복습할 단어들이 여기에 쌓입니다.',
    learningEmptyTitle: '학습을 시작할 단어가 없어요!',
    learningEmptyDesc: '현재 시작 전 상태인 단어가 없습니다.',
    backToLearn: '학습 현황으로 돌아가기',
    backToReview: '복습 목록으로 돌아가기',
    setupTitle: '복습 설정',
    setupCount: '복습할 단어 수 선택',
    learningSetupTitle: '학습 설정',
    learningSetupCount: '학습할 단어 수 선택',
    allCount: (count: number) => `전체 ${count}`,
    setupMode: '복습 방식 선택',
    modeQuiz: 'Word Quiz',
    modeSpelling: '스펠링 완성 (조합)',
    modeFlashcard: 'Word Flashcards',
    startBtn: '시작하기',
    checkBtn: '확인',
    nextBtn: '다음 문제',
    finishBtn: '완료',
    correct: '정답입니다!',
    wrong: '다시 확인해보세요.',
    correctAnswer: '정답:',
    doneTitle: '복습을 완료했습니다!',
    learningDoneTitle: '새 단어 학습을 완료했습니다!',
    doneScore: (score: number, total: number) => `총 ${total}문제 중 ${score}문제를 맞혔습니다!`,
    retryBtn: '다시 풀기',
    wordInfo: '단어 정보',
    wordInfoShort: '정보',
    usedForm: '사용 형태',
    meaning: '뜻',
    examples: '사용된 문장',
    noExamples: '아직 연결된 문장이 없습니다.',
    close: '닫기',
    pos: '품사',
    restartBtn: '다시 복습하기',
    learningRestartBtn: '다시 학습하기',
    continueWithSentences: '문장 복습 계속',
    itemsLeft: (count: number) => `전체 복습 후보 단어: ${count}개`,
    learningItemsLeft: (count: number) => `학습을 시작할 단어: ${count}개`,
    knowBtn: '알고 있어요',
    dontKnowBtn: '아직 잘 몰라요',
    flipCardPrompt: '카드를 탭해서 뜻을 확인하세요.',
    spellingPrompt: '뜻과 품사를 보고 스펠링을 완성해 보세요:',
    spellingHint: (firstLetter: string, count: number) => `힌트: ${firstLetter} · ${count}글자`,
    posLabels: {
      noun: '명사',
      verb: '동사',
      adjective: '형용사',
      adverb: '부사',
      pronoun: '대명사',
      preposition: '전치사',
      conjunction: '접속사',
      interjection: '감탄사',
      article: '관사',
    } as Record<string, string>,
  },
  en: {
    title: 'Word Review Session',
    description: 'Practice words to help them stick.',
    learningTitle: 'Learn New Words',
    learningDescription: 'Practice words you have not started yet in a variety of ways.',
    emptyTitle: 'Nothing to review right now!',
    emptyDesc: 'Study new bundles to build your review list.',
    learningEmptyTitle: 'No new words to start!',
    learningEmptyDesc: 'There are no words in the not-started state right now.',
    backToLearn: 'Back to progress',
    backToReview: 'Back to Review',
    setupTitle: 'Review Settings',
    setupCount: 'Select word count',
    learningSetupTitle: 'Learning Settings',
    learningSetupCount: 'Select word count to learn',
    allCount: (count: number) => `All ${count}`,
    setupMode: 'Select review mode',
    modeQuiz: 'Word Quiz',
    modeSpelling: 'Spelling Scramble',
    modeFlashcard: 'Word Flashcards',
    startBtn: 'Start Review',
    checkBtn: 'Check',
    nextBtn: 'Next',
    finishBtn: 'Finish',
    correct: 'Correct!',
    wrong: 'Try again.',
    correctAnswer: 'Correct answer:',
    doneTitle: 'Review Complete!',
    learningDoneTitle: 'New Word Learning Complete!',
    doneScore: (score: number, total: number) => `You answered ${score} of ${total} correctly!`,
    retryBtn: 'Retry',
    wordInfo: 'Word info',
    wordInfoShort: 'Info',
    usedForm: 'Used form',
    meaning: 'Meaning',
    examples: 'Example sentences',
    noExamples: 'No linked sentences yet.',
    close: 'Close',
    pos: 'POS',
    restartBtn: 'Review Again',
    learningRestartBtn: 'Learn Again',
    continueWithSentences: 'Continue with sentences',
    itemsLeft: (count: number) => `${count} word review candidates`,
    learningItemsLeft: (count: number) => `${count} words ready to learn`,
    knowBtn: 'I know it',
    dontKnowBtn: "I'm not sure yet",
    flipCardPrompt: 'Tap the card to reveal the meaning.',
    spellingPrompt: 'Complete the spelling based on the meaning and POS:',
    spellingHint: (firstLetter: string, count: number) => `Hint: ${firstLetter} · ${count} letters`,
    posLabels: {
      noun: 'Noun',
      verb: 'Verb',
      adjective: 'Adjective',
      adverb: 'Adverb',
      pronoun: 'Pronoun',
      preposition: 'Preposition',
      conjunction: 'Conjunction',
      interjection: 'Interjection',
      article: 'Article',
    } as Record<string, string>,
  },
};

export default function WordPracticeClient({ initialItems, wordUsageDetails, availableReviewCount, language, sessionKind = 'review', returnTo, nextTo, bundleSession, optionItems, reviewControls }: WordsReviewClientProps) {
  const t = copy[language];
  const isLearning = sessionKind === 'learning';
  const returnHref = bundleSession ? `/bundles/${bundleSession.bundleId}/${bundleSession.mode === 'word_quiz' ? 'word-quiz' : 'word-flashcards'}` : isLearning ? '/learn/progress/words' : returnTo || '/learn/review';
  const returnLabel = bundleSession
    ? (language === 'ko' ? '문제 다시 선택' : 'Change Set')
    : returnTo?.startsWith('/bundles/')
    ? (language === 'ko' ? '번들로 돌아가기' : 'Back to bundle')
    : isLearning || returnTo === '/learn/progress/words'
    ? t.backToLearn
    : t.backToReview;
  const isEnglish = language === 'en';
  const headingClass = getReviewHeadingClass(language);

  // State
  const [step, setStep] = useState<'setup' | 'practice' | 'finished'>(bundleSession || reviewControls ? 'practice' : 'setup');
  const [selectedCount, setSelectedCount] = useState<PracticeCountValue>(() => initialItems.length >= 10 ? 10 : 'all');
  const [selectedMode, setSelectedMode] = useState<'quiz' | 'spelling' | 'flashcard'>(reviewControls ? reviewControls.mode as 'quiz' | 'spelling' | 'flashcard' : bundleSession ? (bundleSession.mode === 'word_quiz' ? 'quiz' : 'flashcard') : 'quiz');
  const [activeItems, setActiveItems] = useState<ReviewWordItem[]>(bundleSession || reviewControls ? initialItems : []);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  
  // Game Practice States
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [isRetryAttempt, setIsRetryAttempt] = useState<boolean>(false);
  const [isWordInfoOpen, setIsWordInfoOpen] = useState<boolean>(false);
  const [missedIds, setMissedIds] = useState<number[]>([]);
  const [score, setScore] = useState<number>(0);
  
  const [multipleChoiceOptions, setMultipleChoiceOptions] = useState<string[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const showAllCountOption = availableReviewCount <= initialItems.length;

  const currentItem = activeItems[currentIndex];
  const spelling = useSpellingScramble(currentItem?.word || '');
  const currentWordDetail = currentItem ? wordUsageDetails.find((detail) => detail.word_id === currentItem.id) : null;
  const progress = activeItems.length > 0 ? Math.round((currentIndex / activeItems.length) * 100) : 0;

  // Sound play helper
  const playAudio = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((err) => console.error('Audio play error:', err));
    }
  };

  const currentItemMode = selectedMode;

  // Audio source
  const audioSrc = currentItem?.audio_url ? getPublicUrl(currentItem.audio_url) : null;

  // Set up current item layout
  useEffect(() => {
    if (!currentItem) return;

    setIsCorrect(null);
    setIsAnswered(false);
    setIsRetryAttempt(false);
    setIsWordInfoOpen(false);
    setIsFlipped(false);
    setSelectedOption(null);

    if (currentItemMode === 'quiz') {
      const distractors = buildWordMeaningDistractors(currentItem, optionItems || initialItems, isEnglish);
      setMultipleChoiceOptions(distractors);
    }
  }, [currentItem, currentItemMode, initialItems, optionItems, isEnglish]);

  // Auto-play audio when question is presented in quiz or flashcard mode
  useEffect(() => {
    if (step !== 'practice' || !audioSrc) return;
    if (currentItemMode === 'quiz' || currentItemMode === 'flashcard') {
      const timer = window.setTimeout(() => {
        playAudio();
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [currentIndex, currentItemMode, step, audioSrc]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    if (!bundleSession?.isLoggedIn || !currentItem || step !== 'practice') return;
    void fetch('/api/bundle-progress', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle_id: bundleSession.bundleId,
        current_bundle_item_id: bundleSession.bundleItemIds[currentItem.id],
        current_word_id: currentItem.id,
        current_practice_mode: bundleSession.mode,
      }),
    });
  }, [bundleSession, currentItem, step]);

  const recordResult = (wordId: number, isCorrect: boolean, mode: 'quiz' | 'spelling' | 'flashcards') => {
    if (reviewControls) return reviewControls.onRecord(wordId, isCorrect);
    if (!bundleSession) return recordWordResult(wordId, isCorrect, mode);
    if (!bundleSession.isLoggedIn) return;
    void fetch('/api/bundle-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle_id: bundleSession.bundleId,
        bundle_item_id: bundleSession.bundleItemIds[wordId],
        word_id: wordId,
        practice_mode: bundleSession.mode,
        is_correct: isCorrect,
      }),
    });
  };

  // Handle start session
  const startSession = () => {
    const shuffled = shuffle(initialItems);
    const count = selectedCount === 'all' ? shuffled.length : Math.min(selectedCount, shuffled.length);
    setActiveItems(shuffled.slice(0, count));
    setMissedIds([]);
    setCurrentIndex(0);
    setScore(0);
    setIsCorrect(null);
    setIsAnswered(false);
    setIsRetryAttempt(false);
    setIsWordInfoOpen(false);
    setSelectedOption(null);
    spelling.reset();
    setStep('practice');
  };

  // Evaluate spelling scramble
  const checkSpelling = () => {
    if (isAnswered) return;
    const answerIsCorrect = spelling.checkAnswer();

    setIsCorrect(answerIsCorrect);
    setIsAnswered(true);
    if (answerIsCorrect && !isRetryAttempt) {
      setScore((s) => s + 1);
    } else if (!answerIsCorrect && !isRetryAttempt) {
      setMissedIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
    }

    if (!isRetryAttempt) {
      recordResult(currentItem.id, answerIsCorrect, 'spelling');
    }

    setTimeout(() => {
      playAudio();
    }, 200);
  };

  // Evaluate Multiple Choice
  const selectOption = (option: string) => {
    if (isAnswered) return;
    setSelectedOption(option);
    const correctTrans = (isEnglish ? currentItem.meaning_en : currentItem.meaning_ko) || currentItem.meaning_ko || '';
    const answerIsCorrect = option === correctTrans;

    setIsCorrect(answerIsCorrect);
    setIsAnswered(true);
    if (answerIsCorrect) {
      setScore((s) => s + 1);
    } else {
      setMissedIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
    }

    recordResult(currentItem.id, answerIsCorrect, 'quiz');

    setTimeout(() => {
      playAudio();
    }, 200);
  };

  // Evaluate Flashcards (I know / I don't know)
  const handleFlashcardEvaluate = (known: boolean) => {
    if (isAnswered) return;
    setIsCorrect(known);
    setIsAnswered(true);
    if (known) {
      setScore((s) => s + 1);
    } else {
      setMissedIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
    }

    recordResult(currentItem.id, known, 'flashcards');

    // Play pronunciation audio automatically on card evaluation
    setTimeout(() => {
      playAudio();
    }, 200);
  };

  // Next Question
  const goNext = () => {
    if (currentIndex + 1 >= activeItems.length) {
      if (reviewControls) { reviewControls.onFinish(); return; }
      setStep('finished');
      return;
    }
    setIsCorrect(null);
    setIsAnswered(false);
    setIsRetryAttempt(false);
    setIsWordInfoOpen(false);
    setSelectedOption(null);
    setIsFlipped(false);
    setCurrentIndex((prev) => prev + 1);
  };

  const retryMissed = () => {
    const missed = activeItems.filter((item) => missedIds.includes(item.id));
    if (missed.length === 0) return;
    setActiveItems(missed);
    setMissedIds([]);
    setIsCorrect(null);
    setIsAnswered(false);
    setIsRetryAttempt(false);
    setIsWordInfoOpen(false);
    setSelectedOption(null);
    setIsFlipped(false);
    setCurrentIndex(0);
    setScore(0);
    spelling.reset();
    setStep('practice');
  };

  const restart = () => {
    if (reviewControls) { reviewControls.onFinish(); return; }
    setMissedIds([]);
    setIsCorrect(null);
    setIsAnswered(false);
    setIsRetryAttempt(false);
    setIsWordInfoOpen(false);
    setSelectedOption(null);
    setIsFlipped(false);
    setCurrentIndex(0);
    spelling.reset();
    if (bundleSession) {
      setActiveItems(initialItems);
      setScore(0);
      setStep('practice');
    } else {
      setStep('setup');
    }
  };

  const retryCurrentSpelling = () => {
    setIsAnswered(false);
    setIsCorrect(null);
    setIsRetryAttempt(true);
    setIsWordInfoOpen(false);
    spelling.reset();
  };

  // Format Parts of Speech display
  const formatPos = (pos: string[]) => {
    if (!pos || pos.length === 0) return '';
    const labels = pos.map((p) => t.posLabels[p.toLowerCase()] || p);
    return `[${labels.join(', ')}]`;
  };

  usePracticeEnterKey({
    enabled: Boolean(step === 'practice' && currentItem && !isWordInfoOpen && (isAnswered || (currentItemMode === 'spelling' && spelling.hasSelection))),
    onEnter: () => {
      if (isAnswered) {
        goNext();
      } else if (currentItemMode === 'spelling' && spelling.hasSelection) {
        checkSpelling();
      }
    },
  });

  // Empty state
  if (initialItems.length === 0) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-6 text-center px-4">
        <CharacterAsset name="tryagainbadge" size={128} />
        <h1 className={`${headingClass} text-3xl dark:text-zinc-100`}>{bundleSession ? (language === 'ko' ? '연습할 단어가 없습니다.' : 'No words to practice.') : isLearning ? t.learningEmptyTitle : t.emptyTitle}</h1>
        <p className="text-zinc-500 dark:text-zinc-400 max-w-md leading-relaxed">{bundleSession ? bundleSession.title : isLearning ? t.learningEmptyDesc : t.emptyDesc}</p>
        <Link href={returnHref} className="inline-flex items-center gap-2 rounded-lg bg-[#57985a] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#477f4a]">
          <ArrowLeft className="h-4 w-4" />
          {returnLabel}
        </Link>
      </div>
    );
  }

  // Finished state
  if (step === 'finished') {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-6 text-center px-4">
        <h1 className={`${headingClass} text-4xl dark:text-zinc-100`}>{bundleSession ? (language === 'ko' ? '학습 완료' : 'Practice complete') : isLearning ? t.learningDoneTitle : t.doneTitle}</h1>
        <div className="my-6">
          <CharacterAsset name="completebadge" size={200} />
        </div>
        <p className="text-lg font-bold text-zinc-700 dark:text-zinc-300">{t.doneScore(score, activeItems.length)}</p>
        {bundleSession ? (
          <>
            <PracticeCompletionFeedback language={language} isLoggedIn={bundleSession.isLoggedIn} />
            <PracticeCompletionActions
              language={language}
              bundleId={bundleSession.bundleId}
              backHref={returnHref}
              nextAction={bundleSession.nextAction}
              nextBundle={bundleSession.nextBundle}
              blogPostHref={bundleSession.blogPostHref}
              missedCount={missedIds.length}
              onRetryMissed={retryMissed}
              onRetryAll={restart}
              chooseSetLabel={returnLabel}
              retryAllLabel={t.retryBtn}
            />
          </>
        ) : (
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            {nextTo && !isLearning && <Link href={nextTo} className="inline-flex items-center gap-2 rounded-lg bg-[#3f8d54] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500">{t.continueWithSentences}<ChevronRight className="h-4 w-4" /></Link>}
            <Link href={returnHref} className="rounded-lg border border-zinc-200 bg-white px-6 py-3 text-sm font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
              {returnLabel}
            </Link>
            <button onClick={restart} className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-6 py-3 text-sm font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
              <RotateCcw className="h-4 w-4" />
              {isLearning ? t.learningRestartBtn : t.restartBtn}
            </button>
          </div>
        )}
      </div>
    );
  }

  // Setup state
  if (step === 'setup') {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <header className="mb-8 flex items-center gap-4">
          <Link href={returnHref} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className={`${headingClass} text-3xl dark:text-zinc-100`}>{isLearning ? t.learningTitle : t.title}</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{isLearning ? t.learningDescription : t.description}</p>
          </div>
        </header>

        <div className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-xl font-bold dark:text-zinc-100">{isLearning ? t.learningSetupTitle : t.setupTitle}</h2>

          {/* Word count */}
          <div className="space-y-2">
            <PracticeCountSelector
              label={isLearning ? t.learningSetupCount : t.setupCount}
              totalCount={initialItems.length}
              selectedCount={selectedCount}
              onSelect={setSelectedCount}
              options={[5, 10, 20, 40]}
              showAll={showAllCountOption}
              allLabel={t.allCount}
            />
            <p className="text-xs text-zinc-400 dark:text-zinc-500">{isLearning ? t.learningItemsLeft(availableReviewCount) : t.itemsLeft(availableReviewCount)}</p>
          </div>

          {/* Mode Selection */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{t.setupMode}</label>
            <div className="grid gap-2">
              {[
                { id: 'quiz', label: t.modeQuiz },
                { id: 'spelling', label: t.modeSpelling },
                { id: 'flashcard', label: t.modeFlashcard },
              ].map((mode) => {
                const active = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setSelectedMode(mode.id as any)}
                    className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${
                      active
                        ? 'border-[#3f8d54] bg-[#f4fbf6] text-[#2f7d4a] dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={startSession}
            className="w-full rounded-xl bg-[#3f8d54] py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {t.startBtn}
          </button>
        </div>
      </div>
    );
  }

  // Active Practice state
  const correctMeaning = (isEnglish ? currentItem?.meaning_en : currentItem?.meaning_ko) || currentItem?.meaning_ko || '';
  const posLabel = formatPos(currentItem.pos);
  const meaningWithPos = `${correctMeaning} ${posLabel}`.trim();
  const wrongAnswer = currentItemMode === 'quiz' ? meaningWithPos : currentItem.word;
  const answeredCount = currentIndex + (isAnswered ? 1 : 0);
  const incorrectCount = Math.max(0, answeredCount - score);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* Audio element */}
      {audioSrc && <audio ref={audioRef} src={audioSrc} />}

      <header className="mb-6 flex items-center justify-between">
        {bundleSession ? <Link href={returnHref} aria-label={returnLabel} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ArrowLeft className="h-5 w-5" /></Link> : <button onClick={restart} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ArrowLeft className="h-5 w-5" /></button>}
        <span className="text-xs font-semibold text-zinc-400 dark:text-zinc-500">{currentIndex + 1} / {activeItems.length}</span>
        <PracticeScorePills correct={score} incorrect={incorrectCount} />
      </header>

      {bundleSession && <p className="mb-4 text-sm font-semibold">{bundleSession.title}</p>}

      {/* Progress Bar */}
      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-full bg-[#3f8d54] transition-all dark:bg-emerald-500" style={{ width: `${progress}%` }} />
      </div>

      {/* Card Section */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {currentItemMode === 'quiz' && (
          <MultipleChoiceQuestion
            eyebrow={t.modeQuiz}
            question={
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-3xl font-bold leading-relaxed dark:text-zinc-50">{currentItem.word}</h2>
                <span className="text-xs text-zinc-400 dark:text-zinc-500">{formatPos(currentItem.pos)}</span>
              </div>
            }
            options={multipleChoiceOptions}
            selectedOption={selectedOption}
            correctOption={correctMeaning}
            isAnswered={isAnswered}
            onSelect={selectOption}
            audioAction={audioSrc ? (
              <button onClick={playAudio} className="rounded-full p-2 text-zinc-600 hover:bg-[#f4fbf6] dark:text-zinc-300 dark:hover:bg-zinc-800">
                <Volume2 className="h-5 w-5" />
              </button>
            ) : null}
            variant="embedded"
          />
        )}

        {currentItemMode === 'spelling' && (
          <>
            <SpellingScrambleQuestion
              eyebrow={t.modeSpelling}
              prompt={t.spellingPrompt}
              answerPattern={currentItem.word}
              question={
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-3xl font-bold leading-relaxed dark:text-zinc-50">{correctMeaning}</h2>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500">{formatPos(currentItem.pos)}</span>
                </div>
              }
              hint={t.spellingHint(spelling.hint.firstLetter, spelling.hint.letterCount)}
              selectedChunks={spelling.selectedChunks}
              poolChunks={spelling.poolChunks}
              isAnswered={isAnswered}
              onSelectChunk={spelling.selectChunk}
              onRemoveChunk={spelling.removeChunk}
              audioAction={isAnswered && audioSrc ? (
                <button onClick={playAudio} className="rounded-full p-2 text-zinc-600 hover:bg-[#f4fbf6] dark:text-zinc-300 dark:hover:bg-zinc-800">
                  <Volume2 className="h-5 w-5" />
                </button>
              ) : null}
              variant="embedded"
            />
            {!isAnswered && (
              <div className="mt-8 flex justify-end">
                <button
                  disabled={!spelling.hasSelection}
                  onClick={checkSpelling}
                  className="rounded-xl bg-[#3f8d54] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#347946] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {t.checkBtn}
                </button>
              </div>
            )}
          </>
        )}

        {currentItemMode === 'flashcard' && (
          /* Flashcards Mode */
          <div>
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <span className="text-xs font-bold uppercase tracking-wider text-[#2f7d4a] dark:text-emerald-400">{t.modeFlashcard}</span>
              {audioSrc && (
                <button onClick={playAudio} className="rounded-full p-2 text-zinc-600 hover:bg-[#f4fbf6] dark:text-zinc-300 dark:hover:bg-zinc-800">
                  <Volume2 className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* The Flippable Card */}
            <div className="mt-6 flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={() => setIsFlipped((prev) => !prev)}
                className="w-full min-h-60 rounded-xl border border-zinc-200 bg-[#faf8f5] dark:bg-zinc-950/40 p-8 flex flex-col items-center justify-center text-center shadow-inner select-none transition hover:bg-[#f5f1ea] dark:hover:bg-zinc-950/70"
              >
                {!isFlipped ? (
                  <>
                    <h2 className="text-4xl font-bold dark:text-zinc-50">{currentItem.word}</h2>
                    <p className="mt-4 text-xs font-semibold text-[#3f8d54] dark:text-emerald-400 uppercase tracking-widest">{currentItem.lang_code}</p>
                    <p className="mt-8 text-xs text-zinc-400 dark:text-zinc-500">{t.flipCardPrompt}</p>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-bold text-zinc-400 dark:text-zinc-500 mb-2">{formatPos(currentItem.pos)}</span>
                    <h3 className="text-3xl font-bold text-[#df7c38] dark:text-orange-400">{correctMeaning}</h3>
                    <p className="mt-4 text-lg font-bold text-zinc-500 dark:text-zinc-400 italic">{currentItem.word}</p>
                  </>
                )}
              </button>
            </div>

            {/* Evaluator buttons (Shown after flipping the card) */}
            {!isAnswered && isFlipped && (
              <div className="mt-8 grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleFlashcardEvaluate(false)}
                  className="rounded-xl border border-red-200 bg-red-50 py-4 text-sm font-bold text-red-800 transition hover:bg-red-100 dark:border-red-950/30 dark:bg-red-950/20 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  {t.dontKnowBtn}
                </button>
                <button
                  onClick={() => handleFlashcardEvaluate(true)}
                  className="rounded-xl bg-[#3f8d54] py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {t.knowBtn}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Answer feedback panel */}
      {isAnswered && (
        <div className={`mt-6 flex flex-col gap-4 rounded-2xl p-5 border ${
          isCorrect
            ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-950/20 dark:text-emerald-200'
            : 'border-red-200 bg-red-50/80 text-red-800 dark:border-red-800/40 dark:bg-red-950/20 dark:text-red-200'
        }`}>
          <div className="flex items-center gap-4">
            <CharacterAsset
              name={isCorrect ? 'correctbadge' : 'tryagainbadge'}
              size={72}
            />
            <div>
              <h3 className="text-lg font-bold">{isCorrect ? t.correct : t.wrong}</h3>
              {isCorrect ? (
                <>
                  <p className="mt-1 text-base font-bold select-all">{currentItem.word}</p>
                  <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{meaningWithPos}</p>
                </>
              ) : (
                <>
                  <p className="mt-1 text-base font-bold select-all">
                    {t.correctAnswer} <span className="font-semibold">{wrongAnswer}</span>
                  </p>
                  {currentItemMode !== 'quiz' && (
                    <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{meaningWithPos}</p>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {(currentItemMode === 'spelling' || currentItemMode === 'quiz') && currentWordDetail && (
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setIsWordInfoOpen(true);
                }}
                aria-label={t.wordInfo}
                title={t.wordInfo}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 py-3 text-sm font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <BookOpen className="h-4 w-4" />
                <span className="sm:hidden">{t.wordInfoShort}</span>
                <span className="hidden sm:inline">{t.wordInfo}</span>
              </button>
            )}
            {currentItemMode === 'spelling' && isCorrect === false && (
              <button
                type="button"
                onClick={retryCurrentSpelling}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 py-3 text-sm font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-4 w-4" />
                {t.retryBtn}
              </button>
            )}
            <button
              onClick={goNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3f8d54] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {currentIndex + 1 >= activeItems.length ? t.finishBtn : t.nextBtn}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {isAnswered && (currentItemMode === 'spelling' || currentItemMode === 'quiz') && isWordInfoOpen && currentWordDetail && (
        <WordInfoSheet
          selectedWord={currentWordDetail}
          selectedMapping={null}
          language={language}
          copy={{
            words: t.wordInfo,
            sheetTitle: t.wordInfo,
            usedForm: t.usedForm,
            meaning: t.meaning,
            examples: t.examples,
            noExamples: t.noExamples,
            close: t.close,
            pos: t.pos,
          }}
          onClose={() => setIsWordInfoOpen(false)}
        />
      )}
    </div>
  );
}

// Utility Shuffling Function
function shuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getReviewHeadingClass(language: 'ko' | 'en') {
  return language === 'ko' ? 'font-sans font-bold' : 'font-serif font-semibold';
}

// Distractor Builder for word meanings
function buildWordMeaningDistractors(currentItem: ReviewWordItem, allItems: ReviewWordItem[], isEnglish: boolean): string[] {
  const getTranslation = (item: ReviewWordItem) =>
    (isEnglish ? item.meaning_en : item.meaning_ko) || item.meaning_ko || '';
  const currentTrans = getTranslation(currentItem);
  const distractorMeanings = new Set<string>();

  // 1. Gather meanings from the words_distractor table
  if (currentItem.distractors && currentItem.distractors.length > 0) {
    for (const d of currentItem.distractors) {
      if (distractorMeanings.size >= 3) break;
      const trans = (isEnglish ? d.meaning_en : d.meaning_ko) || d.meaning_ko;
      if (trans && trans.trim() && trans !== currentTrans) {
        distractorMeanings.add(trans.trim());
      }
    }
  }

  // 2. If we need more distractors, gather from other words in the pool
  if (distractorMeanings.size < 3) {
    const uniqueTranslations = allItems
      .filter((item) => item.id !== currentItem.id)
      .map(getTranslation)
      .filter(Boolean);

    for (const trans of shuffle(uniqueTranslations)) {
      if (distractorMeanings.size >= 3) break;
      if (trans !== currentTrans) {
        distractorMeanings.add(trans);
      }
    }
  }

  // 3. If still not enough, backfill with static fallbacks
  const fallbacks = isEnglish
    ? ['apple', 'book', 'good', 'beautiful', 'coffee', 'thank you']
    : ['사과', '책', '좋은', '아름다운', '커피', '감사합니다'];

  while (distractorMeanings.size < 3) {
    const fb = fallbacks[Math.floor(Math.random() * fallbacks.length)];
    if (fb !== currentTrans) {
      distractorMeanings.add(fb);
    }
  }

  return shuffle([currentTrans, ...Array.from(distractorMeanings)]);
}

// Record practice progress via client fetch to word-progress API
function recordWordResult(wordId: number, isCorrect: boolean, mode: 'quiz' | 'spelling' | 'flashcards') {
  void fetch('/api/word-progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      word_id: wordId,
      is_correct: isCorrect,
      practice_mode: mode === 'quiz' ? 'word_quiz' : mode === 'flashcards' ? 'word_flashcards' : mode,
    }),
  });
}

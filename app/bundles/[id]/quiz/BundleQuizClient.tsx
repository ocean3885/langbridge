'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, ChevronRight, Volume2, X } from 'lucide-react';
import { CharacterAsset } from '@/components/assets/CharacterAsset';
import { MultipleChoiceQuestion } from '@/components/practice/MultipleChoiceQuestion';
import { PracticeCompletionActions } from '@/components/practice/PracticeCompletionActions';
import { PracticeCompletionFeedback } from '@/components/practice/PracticeCompletionFeedback';
import { usePracticeEnterKey } from '@/components/practice/usePracticeEnterKey';
import type { NextPracticeAction } from '@/app/bundles/[id]/practice-session';
import type { RecommendedNextBundle } from '@/lib/supabase/services/bundles';
import {
  InteractiveSentenceExtras,
  InteractiveSentenceText,
  PracticeWordInfoSheet,
  useWordDetailSheet,
} from '@/components/practice/InteractiveSentenceWords';
import type { SentenceMappedWord } from '@/lib/supabase/services/word-sentence-map';

export interface QuizItem {
  id: string;
  sentence: string;
  translation: string;
  audioUrl: string | null;
  mappedWords?: SentenceMappedWord[];
  hasStar?: boolean;
}

export interface BundleQuizClientProps {
  bundleId?: string;
  title: string;
  items: QuizItem[];
  optionItems?: QuizItem[];
  language: 'ko' | 'en';
  initialItemId?: string | null;
  isLoggedIn: boolean;
  backHref?: string;
  onBack?: () => void;
  onRecordResult?: (itemId: string, isCorrect: boolean) => void;
  onRecordCurrentItem?: (itemId: string) => void;
  onFinish?: (score: number, total: number) => void;
  headerEyebrow?: string;
  nextAction?: NextPracticeAction | null;
  nextBundle?: RecommendedNextBundle | null;
  blogPostHref?: string | null;
}

const copy = {
  ko: {
    back: '상세로 돌아가기',
    mode: 'Sentence Quiz',
    prompt: '문장의 뜻을 고르세요',
    empty: '퀴즈로 학습할 문장이 없습니다.',
    correct: '정답입니다.',
    wrong: '다시 확인해보세요.',
    next: '다음 문제',
    finish: '완료',
    listen: '문장 다시 듣기',
    done: '퀴즈 완료',
    score: (score: number, total: number) => `${score} / ${total} 정답`,
    retry: '다시 풀기',
    chooseSet: '문제 다시 선택',
  },
  en: {
    back: 'Back to detail',
    mode: 'Sentence Quiz',
    prompt: 'Choose the meaning of the sentence',
    empty: 'No sentences for quiz.',
    correct: 'Correct.',
    wrong: 'Try again.',
    next: 'Next',
    finish: 'Finish',
    listen: 'Listen again',
    done: 'Quiz complete',
    score: (score: number, total: number) => `${score} / ${total} correct`,
    retry: 'Retry',
    chooseSet: 'Change Set',
  },
};

export default function BundleQuizClient({
  bundleId,
  title,
  items,
  optionItems = items,
  language,
  initialItemId = null,
  isLoggedIn,
  backHref,
  onBack,
  onRecordResult,
  onRecordCurrentItem,
  onFinish,
  headerEyebrow,
  nextAction = null,
  nextBundle = null,
  blogPostHref = null,
}: BundleQuizClientProps) {
  const t = copy[language];
  const [sessionItems, setSessionItems] = useState(items);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [newlyStarredIds, setNewlyStarredIds] = useState<string[]>([]);
  const initialIndex = initialItemId ? Math.max(0, sessionItems.findIndex((item) => item.id === initialItemId)) : 0;
  const [index, setIndex] = useState(initialIndex);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wordSheet = useWordDetailSheet();
  const current = sessionItems[index];

  const options = useMemo(() => {
    if (!current) return [];
    const distractors = shuffle(
      Array.from(
        new Set(
          optionItems
            .filter((item) => item.id !== current.id && item.translation && item.translation !== current.translation)
            .map((item) => item.translation),
        ),
      ),
    ).slice(0, 3);
    return shuffle([current.translation, ...distractors]).slice(0, 4);
  }, [current, optionItems]);

  const progress = sessionItems.length > 0 ? Math.round(((index + 1) / sessionItems.length) * 100) : 0;
  const isCorrect = selected === current?.translation;

  useEffect(() => {
    if (!isLoggedIn) return;
    if (!current) return;
    if (onRecordCurrentItem) {
      onRecordCurrentItem(current.id);
    } else if (bundleId) {
      recordCurrentQuizItem(bundleId, current.id);
    }
  }, [bundleId, current, isLoggedIn, onRecordCurrentItem]);

  useEffect(() => {
    setIsAudioPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    wordSheet.closeSheet();
  }, [index, wordSheet.closeSheet]);

  const playCurrentAudio = useCallback(() => {
    if (!current?.audioUrl) return;
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = current.audioUrl;
    audio.onended = () => setIsAudioPlaying(false);
    audio.onpause = () => setIsAudioPlaying(false);
    audio.currentTime = 0;
    setIsAudioPlaying(true);
    audio.play().catch((error) => {
      console.error('Sentence audio playback failed:', error);
      setIsAudioPlaying(false);
    });
  }, [current]);

  useEffect(() => {
    if (!current?.audioUrl) return;
    const timer = window.setTimeout(() => {
      playCurrentAudio();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [current, playCurrentAudio]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const choose = (option: string) => {
    if (selected) return;
    setSelected(option);
    const answerIsCorrect = option === current.translation;
    const newScore = answerIsCorrect ? score + 1 : score;
    if (answerIsCorrect) {
      setScore(newScore);
      if (isLoggedIn && !current.hasStar) {
        setNewlyStarredIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      }
      playCurrentAudio();
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
    }
    if (isLoggedIn) {
      if (onRecordResult) {
        onRecordResult(current.id, answerIsCorrect);
      } else if (bundleId) {
        recordPracticeResult(bundleId, current.id, 'quiz', answerIsCorrect);
      }
    }
  };

  const handleSelectWord = useCallback((mapping: SentenceMappedWord) => {
    audioRef.current?.pause();
    wordSheet.openWord(mapping);
  }, [wordSheet]);

  const goNext = () => {
    wordSheet.closeSheet();
    if (index + 1 >= sessionItems.length) {
      setFinished(true);
      if (onFinish) onFinish(score, sessionItems.length);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  const retryMissed = () => {
    const missed = sessionItems.filter((item) => missedIds.includes(item.id));
    if (missed.length === 0) return;
    wordSheet.closeSheet();
    setSessionItems(missed);
    setMissedIds([]);
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  const retry = () => {
    wordSheet.closeSheet();
    setSessionItems(items);
    setMissedIds([]);
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  const backLink = backHref || (bundleId ? `/bundles/${bundleId}/quiz` : '/bundles');

  usePracticeEnterKey({
    enabled: Boolean(current && !finished && selected && !wordSheet.selectedMapping),
    onEnter: goNext,
  });

  if (!current) {
    return <Empty bundleId={bundleId} backHref={backLink} title={title} text={t.empty} back={t.back} />;
  }

  if (finished) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-5 px-4 text-center">
        <p className="text-xs font-bold uppercase text-[#2f7d4a] dark:text-emerald-400">{headerEyebrow || t.mode}</p>
        <h1 className="text-3xl font-black text-zinc-950 dark:text-zinc-50">{t.done}</h1>
        <p className="text-lg font-black text-zinc-700 dark:text-zinc-300">{t.score(score, sessionItems.length)}</p>
        <PracticeCompletionFeedback
          language={language}
          isLoggedIn={isLoggedIn}
          earnedNewStars={newlyStarredIds.length}
        />
        <PracticeCompletionActions
          language={language}
          bundleId={bundleId}
          backHref={backLink}
          onBack={onBack}
          nextAction={nextAction}
          nextBundle={nextBundle}
          blogPostHref={blogPostHref}
          missedCount={missedIds.length}
          onRetryMissed={retryMissed}
          onRetryAll={retry}
          chooseSetLabel={t.chooseSet}
          retryAllLabel={t.retry}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-2 pb-10">
      <header className="flex items-center gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : (
          <Link
            href={backLink}
            className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase text-[#2f7d4a] dark:text-emerald-400">{headerEyebrow || t.mode}</p>
          <h1 className="truncate text-lg font-black text-zinc-950 dark:text-zinc-50">{title}</h1>
        </div>
      </header>

      <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className="h-full rounded-full bg-[#3f8d54] transition-all dark:bg-emerald-500" style={{ width: `${progress}%` }} />
      </div>

      <MultipleChoiceQuestion
        eyebrow={`${index + 1} / ${sessionItems.length}`}
        prompt={t.prompt}
        question={
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 text-2xl font-black leading-relaxed text-zinc-950 dark:text-zinc-50">
              <InteractiveSentenceText
                sentence={current.sentence}
                words={current.mappedWords}
                interactive={Boolean(selected)}
                onSelectWord={handleSelectWord}
              />
            </h2>
            {current.audioUrl && (
              <button
                type="button"
                onClick={playCurrentAudio}
                aria-label={t.listen}
                title={t.listen}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef7ec] text-[#3f8d54] shadow-sm ring-1 ring-emerald-100 transition hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-800 dark:hover:bg-emerald-900/60 ${isAudioPlaying ? 'bg-emerald-100 dark:bg-emerald-900/60' : ''}`}
              >
                <Volume2 className="h-5 w-5" />
              </button>
            )}
          </div>
        }
        questionMeta={
          <InteractiveSentenceExtras
            sentence={current.sentence}
            words={current.mappedWords}
            interactive={Boolean(selected)}
            language={language}
            onSelectWord={handleSelectWord}
          />
        }
        options={options}
        selectedOption={selected}
        correctOption={current.translation}
        isAnswered={Boolean(selected)}
        onSelect={choose}
      />

      {selected && (
        <div className={`flex flex-wrap items-center justify-center gap-4 rounded-xl px-4 py-3 text-sm font-black ${isCorrect ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200' : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200'}`}>
          <CharacterAsset name={isCorrect ? 'correctbadge' : 'tryagainbadge'} alt="" size={96} className="!h-16 !w-16 sm:!h-20 sm:!w-20" unoptimized />
          {isCorrect ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {isCorrect ? (
            <span>{t.correct}</span>
          ) : (
            <span className="flex flex-col gap-1">
              <span>{t.wrong}</span>
              <span>{current.translation}</span>
            </span>
          )}
        </div>
      )}

      <button
        onClick={goNext}
        disabled={!selected}
        className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#3f8d54] px-5 py-3 text-sm font-black text-white transition hover:bg-[#347946] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        <span>{index + 1 >= sessionItems.length ? t.finish : t.next}</span>
        {selected && <span className="hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold md:inline">Enter ↵</span>}
        <ChevronRight className="h-4 w-4" />
      </button>

      <PracticeWordInfoSheet
        detail={wordSheet.activeDetail}
        mapping={wordSheet.selectedMapping}
        language={language}
        isLoadingExamples={wordSheet.isLoadingDetail}
        onClose={wordSheet.closeSheet}
      />
    </div>
  );
}

function Empty({ bundleId, backHref, title, text, back }: { bundleId?: string; backHref?: string; title: string; text: string; back: string }) {
  const targetHref = backHref || (bundleId ? `/bundles/${bundleId}` : '/bundles');
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 text-center">
      <p className="text-xs font-bold uppercase text-[#2f7d4a] dark:text-emerald-400">Sentence Quiz</p>
      <h1 className="text-2xl font-black text-zinc-950 dark:text-zinc-50">{title}</h1>
      <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{text}</p>
      <Link href={targetHref} className="text-sm font-bold text-[#2f7d4a] dark:text-emerald-400">
        {back}
      </Link>
    </div>
  );
}

function shuffle<T>(values: T[]) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function recordPracticeResult(bundleId: string, bundleItemId: string, mode: 'quiz' | 'scramble', isCorrect: boolean) {
  void fetch('/api/bundle-progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bundle_id: bundleId,
      bundle_item_id: bundleItemId,
      practice_mode: mode,
      is_correct: isCorrect,
    }),
  });
}

function recordCurrentQuizItem(bundleId: string, bundleItemId: string) {
  void fetch('/api/bundle-progress', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bundle_id: bundleId,
      current_bundle_item_id: bundleItemId,
      current_practice_mode: 'quiz',
    }),
  });
}

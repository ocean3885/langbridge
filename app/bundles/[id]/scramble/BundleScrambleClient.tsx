'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, ChevronLeft, ExternalLink, RotateCcw, Shuffle, Trophy, Volume2, X } from 'lucide-react';
import { ScrambleRevealActions, ScrambleRevealedAnswer } from '@/components/practice/ScrambleReveal';
import { CharacterAsset } from '@/components/assets/CharacterAsset';
import { buildScrambleQuestion, getScrambleInstruction, isScrambleAnswerCorrect } from '@/lib/practice/scramble';
import { ScrambleQuestion, type ScrambleToken } from '@/components/practice/ScrambleQuestion';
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

export interface ScrambleItem {
  id: string;
  sentence: string;
  translation: string;
  audioUrl: string | null;
  proficiencyLevel?: number;
  mappedWords?: SentenceMappedWord[];
  hasStar?: boolean;
}

export interface WordToken {
  id: number;
  text: string;
}

export interface BundleScrambleClientProps {
  bundleId?: string;
  title: string;
  items: ScrambleItem[];
  language: 'ko' | 'en';
  initialItemId?: string | null;
  isLoggedIn: boolean;
  backHref?: string;
  onBack?: () => void;
  onRecordResult?: (itemId: string, isCorrect: boolean) => void;
  onRecordCurrentItem?: (itemId: string) => void;
  onFinish?: (total: number) => void;
  headerEyebrow?: string;
  nextAction?: NextPracticeAction | null;
  nextBundle?: RecommendedNextBundle | null;
  blogPostHref?: string | null;
}

const copy = {
  ko: {
    back: '상세로 돌아가기',
    mode: 'Scramble',
    empty: '스크램블로 학습할 문장이 없습니다.',
    correct: '정답입니다!',
    wrong: '오답입니다.',
    prev: '이전',
    reset: '초기화',
    check: '정답 확인',
    next: '다음 문장',
    listen: '문장 다시 듣기',
    done: '스크램블 완료',
    doneDesc: (total: number) => `${total}개 문장을 모두 마쳤습니다.`,
    retry: '다시 학습하기',
    chooseSet: '문제 다시 선택',
  },
  en: {
    back: 'Back to detail',
    mode: 'Scramble',
    empty: 'No sentences for scramble.',
    correct: 'Correct!',
    wrong: 'Not quite.',
    prev: 'Prev',
    reset: 'Reset',
    check: 'Check',
    next: 'Next',
    listen: 'Listen again',
    done: 'Scramble complete',
    doneDesc: (total: number) => `You finished ${total} sentences.`,
    retry: 'Retry',
    chooseSet: 'Change Set',
  },
};

export default function BundleScrambleClient({
  bundleId,
  title,
  items,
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
}: BundleScrambleClientProps) {
  const t = copy[language];
  const [sessionItems, setSessionItems] = useState(items);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [newlyStarredIds, setNewlyStarredIds] = useState<string[]>([]);
  const initialIndex = initialItemId ? Math.max(0, sessionItems.findIndex((item) => item.id === initialItemId)) : 0;
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [selectedWords, setSelectedWords] = useState<WordToken[]>([]);
  const [availableWords, setAvailableWords] = useState<WordToken[]>([]);
  const [hintSlots, setHintSlots] = useState<Map<number, WordToken>>(new Map());
  const [result, setResult] = useState<'correct' | 'wrong' | 'revealed' | null>(null);
  const [completedCount, setCompletedCount] = useState(initialIndex);
  const [isFinished, setIsFinished] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wordSheet = useWordDetailSheet();
  const itemsRef = useRef(sessionItems);
  itemsRef.current = sessionItems;

  const currentItem = sessionItems[currentIndex];
  const question = useMemo(() => buildScrambleQuestion(currentItem?.sentence || '', currentItem?.proficiencyLevel), [currentItem]);
  const correctWords = useMemo(() => question.tokens.map(token => token.text), [question]);
  const progressPercent = sessionItems.length > 0 ? Math.round((completedCount / sessionItems.length) * 100) : 0;

  const answerSlots = useMemo(() => {
    if (hintSlots.size === 0) return null;
    let userIndex = 0;
    return correctWords.map((_, slotIndex) => {
      if (hintSlots.has(slotIndex)) {
        return { type: 'hint' as const, word: hintSlots.get(slotIndex)!, slotIndex };
      }
      const word = userIndex < selectedWords.length ? selectedWords[userIndex] : null;
      userIndex++;
      return { type: word ? ('user' as const) : ('empty' as const), word, slotIndex };
    });
  }, [correctWords, hintSlots, selectedWords]);

  const initQuestion = useCallback((index: number) => {
    const item = itemsRef.current[index];
    if (!item) return;
    const layout = buildScrambleQuestion(item.sentence, item.proficiencyLevel);
    setHintSlots(new Map(layout.fixedTokens.map(token => [token.id, token])));
    setAvailableWords(shuffleArray(layout.selectableTokens));

    setSelectedWords([]);
    setResult(null);
  }, []);

  useEffect(() => {
    initQuestion(currentIndex);
  }, [currentIndex, initQuestion]);

  useEffect(() => {
    setIsAudioPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    wordSheet.closeSheet();
  }, [currentIndex, wordSheet.closeSheet]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (!currentItem) return;
    if (onRecordCurrentItem) {
      onRecordCurrentItem(currentItem.id);
    } else if (bundleId) {
      recordCurrentPracticeItem(bundleId, 'scramble', currentItem.id);
    }
  }, [bundleId, currentItem, isLoggedIn, onRecordCurrentItem]);

  const selectWord = (word: WordToken) => {
    if (result) return;
    setAvailableWords((prev) => prev.filter((item) => item.id !== word.id));
    setSelectedWords((prev) => (prev.some((item) => item.id === word.id) ? prev : [...prev, word]));
  };

  const deselectWord = (word: WordToken) => {
    if (result) return;
    setSelectedWords((prev) => prev.filter((item) => item.id !== word.id));
    setAvailableWords((prev) => (prev.some((item) => item.id === word.id) ? prev : [...prev, word]));
  };

  const playCurrentAudio = useCallback(() => {
    if (!currentItem?.audioUrl) return;
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = currentItem.audioUrl;
    audio.onended = () => setIsAudioPlaying(false);
    audio.onpause = () => setIsAudioPlaying(false);
    audio.currentTime = 0;
    setIsAudioPlaying(true);
    audio.play().catch((error) => {
      console.error('Sentence audio playback failed:', error);
      setIsAudioPlaying(false);
    });
  }, [currentItem]);

  const checkAnswer = () => {
    if (result || availableWords.length > 0) return;
    const isCorrect = isScrambleAnswerCorrect(question, selectedWords);
    setResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) {
      if (isLoggedIn && !currentItem.hasStar) {
        setNewlyStarredIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
      }
      playCurrentAudio();
    } else {
      setMissedIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
    }
    if (isLoggedIn) {
      if (onRecordResult) {
        onRecordResult(currentItem.id, isCorrect);
      } else if (bundleId) {
        recordPracticeResult(bundleId, currentItem.id, 'scramble', isCorrect);
      }
    }
  };

  const revealAnswer = () => {
    if (result) return;
    setResult('revealed');
    setMissedIds((prev) => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]));
    if (isLoggedIn) {
      if (onRecordResult) {
        onRecordResult(currentItem.id, false);
      } else if (bundleId) {
        recordPracticeResult(bundleId, currentItem.id, 'scramble', false);
      }
    }
  };

  const goPrev = () => {
    if (currentIndex === 0) return;
    setCurrentIndex((value) => value - 1);
    setCompletedCount((value) => Math.max(0, value - 1));
  };

  const goNext = () => {
    if (currentIndex + 1 >= sessionItems.length) {
      setCompletedCount(sessionItems.length);
      setIsFinished(true);
      if (onFinish) onFinish(sessionItems.length);
      return;
    }
    setCompletedCount((value) => Math.min(sessionItems.length, value + 1));
    setCurrentIndex((value) => value + 1);
  };

  const handleSelectWord = useCallback((mapping: SentenceMappedWord) => {
    audioRef.current?.pause();
    wordSheet.openWord(mapping);
  }, [wordSheet]);

  const retryMissed = () => {
    const missed = sessionItems.filter((item) => missedIds.includes(item.id));
    if (missed.length === 0) return;
    wordSheet.closeSheet();
    itemsRef.current = missed;
    setSessionItems(missed);
    setMissedIds([]);
    setCurrentIndex(0);
    setCompletedCount(0);
    setIsFinished(false);
    initQuestion(0);
  };

  const resetAll = () => {
    wordSheet.closeSheet();
    itemsRef.current = items;
    setSessionItems(items);
    setMissedIds([]);
    setCurrentIndex(0);
    setCompletedCount(0);
    setIsFinished(false);
    initQuestion(0);
  };

  const backLink = backHref || (bundleId ? `/bundles/${bundleId}/scramble` : '/bundles');

  usePracticeEnterKey({
    enabled: Boolean(currentItem && !isFinished && !wordSheet.selectedMapping && (result || (availableWords.length === 0 && selectedWords.length > 0))),
    onEnter: () => {
      if (result) {
        goNext();
      } else {
        checkAnswer();
      }
    },
  });

  if (!currentItem) {
    return <Empty bundleId={bundleId} backHref={backLink} title={title} text={t.empty} back={t.back} />;
  }

  if (isFinished) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-5 px-4 text-center">
        <Trophy className="h-16 w-16 text-amber-500" />
        <p className="text-xs font-bold uppercase text-[#2f7d4a] dark:text-emerald-400">{headerEyebrow || t.mode}</p>
        <h1 className="text-3xl font-black text-zinc-950 dark:text-zinc-50">{t.done}</h1>
        <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{t.doneDesc(sessionItems.length)}</p>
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
          onRetryAll={resetAll}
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
        <div className="h-full rounded-full bg-[#3f8d54] transition-all dark:bg-emerald-500" style={{ width: `${progressPercent}%` }} />
      </div>

      <ScrambleQuestion
        eyebrow={`${currentIndex + 1} / ${sessionItems.length}`}
        promptLabel={getScrambleInstruction(question.grouped, language)}
        prompt={<h2 className="text-xl font-black leading-relaxed text-zinc-950 dark:text-zinc-50">{currentItem.translation}</h2>}
        answerSlots={
          answerSlots
            ? answerSlots.map((slot) => {
                if (slot.type === 'hint') {
                  return {
                    key: `hint-${slot.slotIndex}`,
                    text: slot.word.text,
                    type: 'hint' as const,
                  };
                }
                if (slot.type === 'user' && slot.word) {
                  return {
                    key: `user-${slot.word.id}`,
                    text: slot.word.text,
                    type: 'selected' as const,
                    onRemove: () => deselectWord(slot.word!),
                  };
                }
                return {
                  key: `empty-${slot.slotIndex}`,
                  type: 'empty' as const,
                };
              })
            : selectedWords.map((word) => ({
                key: `user-${word.id}`,
                text: word.text,
                type: 'selected' as const,
                onRemove: () => deselectWord(word),
              }))
        }
        availableTokens={availableWords.map((word) => ({ id: word.id, text: word.text }))}
        onSelectToken={(token: ScrambleToken) => selectWord({ id: Number(token.id), text: token.text })}
        isAnswered={Boolean(result)}
        result={result === 'revealed' ? null : result}
        emptyAnswerText={getScrambleInstruction(question.grouped, language)}
        chooseText={language === 'ko' ? '모두 배치했어요. 정답을 확인해보세요.' : 'All pieces are placed. Check your answer.'}
      />

      {result === 'revealed' && (
        <ScrambleRevealedAnswer
          language={language}
          sentence={currentItem.sentence}
          sentenceNode={
            <InteractiveSentenceText
              sentence={currentItem.sentence}
              words={currentItem.mappedWords}
              interactive={true}
              onSelectWord={handleSelectWord}
            />
          }
          sentenceExtras={
            <InteractiveSentenceExtras
              sentence={currentItem.sentence}
              words={currentItem.mappedWords}
              interactive={true}
              language={language}
              onSelectWord={handleSelectWord}
            />
          }
          translation={currentItem.translation}
          onPlay={currentItem.audioUrl ? playCurrentAudio : undefined}
        />
      )}
      {result && result !== 'revealed' && (
        <div className={`flex flex-wrap items-center justify-center gap-4 rounded-xl px-4 py-3 text-sm font-black ${result === 'correct' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200' : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200'}`}>
          <CharacterAsset name={result === 'correct' ? 'correctbadge' : 'tryagainbadge'} alt="" size={96} className="!h-16 !w-16 sm:!h-20 sm:!w-20" unoptimized />
          {result === 'correct' ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {result === 'correct' ? (
            <span className="flex flex-col gap-1">
              <span>{t.correct}</span>
              {currentItem.mappedWords && currentItem.mappedWords.length > 0 && (
                <>
                  <span className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                    <InteractiveSentenceText
                      sentence={currentItem.sentence}
                      words={currentItem.mappedWords}
                      interactive={true}
                      onSelectWord={handleSelectWord}
                    />
                  </span>
                  <InteractiveSentenceExtras
                    sentence={currentItem.sentence}
                    words={currentItem.mappedWords}
                    interactive={true}
                    language={language}
                    onSelectWord={handleSelectWord}
                    className="mt-0.5"
                  />
                </>
              )}
            </span>
          ) : (
            <span className="flex flex-col gap-1">
              <span>{t.wrong}</span>
              <span className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                <InteractiveSentenceText
                  sentence={currentItem.sentence}
                  words={currentItem.mappedWords}
                  interactive={true}
                  onSelectWord={handleSelectWord}
                />
              </span>
              <InteractiveSentenceExtras
                sentence={currentItem.sentence}
                words={currentItem.mappedWords}
                interactive={true}
                language={language}
                onSelectWord={handleSelectWord}
                className="mt-0.5"
              />
              {blogPostHref && (
                <Link
                  href={blogPostHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex w-fit items-center gap-1 text-xs font-bold text-[#2f7d4a] hover:underline dark:text-emerald-400"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{language === 'ko' ? '문법 해설 보기' : 'Grammar guide'}</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </span>
          )}
          {currentItem.audioUrl && (
            <button
              type="button"
              onClick={playCurrentAudio}
              aria-label={t.listen}
              title={t.listen}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition ${result === 'correct' ? 'text-emerald-700 ring-1 ring-emerald-100 hover:bg-emerald-100 dark:bg-zinc-900 dark:text-emerald-200 dark:ring-emerald-800 dark:hover:bg-emerald-900/50' : 'text-red-700 ring-1 ring-red-100 hover:bg-red-100 dark:bg-zinc-900 dark:text-red-200 dark:ring-red-800 dark:hover:bg-red-900/50'} ${isAudioPlaying ? result === 'correct' ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-red-100 dark:bg-red-900/50' : ''}`}
            >
              <Volume2 className="h-5 w-5" />
            </button>
          )}
        </div>
      )}

      {!result && <ScrambleRevealActions language={language} onReveal={revealAnswer} onSkip={goNext} />}

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex justify-start gap-1">
          <button
            onClick={goPrev}
            disabled={currentIndex === 0}
            aria-label={t.prev}
            title={t.prev}
            className="rounded-lg px-3 py-2 text-sm font-bold text-zinc-500 transition hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="inline h-4 w-4" /> <span className="hidden sm:inline">{t.prev}</span>
          </button>
          <button
            onClick={() => initQuestion(currentIndex)}
            aria-label={t.reset}
            title={t.reset}
            className="rounded-lg px-3 py-2 text-sm font-bold text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="inline h-4 w-4" /> <span className="hidden sm:inline">{t.reset}</span>
          </button>
        </div>

        {result ? (
          <button onClick={goNext} className="rounded-lg bg-[#3f8d54] px-4 py-3 text-sm font-black text-white transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500">
            {t.next}
          </button>
        ) : (
          <button onClick={checkAnswer} disabled={availableWords.length > 0 || selectedWords.length === 0} className="rounded-lg bg-[#3f8d54] px-4 py-3 text-sm font-black text-white transition hover:bg-[#347946] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500">
            {t.check}
          </button>
        )}

        {(result || (availableWords.length === 0 && selectedWords.length > 0)) && (
          <div className="hidden justify-end md:flex">
            <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-semibold text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-500">
              Enter ↵
            </span>
          </div>
        )}


      </div>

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
      <Shuffle className="h-12 w-12 text-[#3f8d54] dark:text-emerald-400" />
      <h1 className="text-2xl font-black text-zinc-950 dark:text-zinc-50">{title}</h1>
      <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{text}</p>
      <Link href={targetHref} className="text-sm font-bold text-[#2f7d4a] dark:text-emerald-400">
        {back}
      </Link>
    </div>
  );
}

function shuffleArray<T>(values: T[]) {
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

function recordCurrentPracticeItem(bundleId: string, practiceMode: string, bundleItemId: string) {
  void fetch('/api/bundle-progress', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bundle_id: bundleId,
      current_bundle_item_id: bundleItemId,
      current_practice_mode: practiceMode,
    }),
  });
}

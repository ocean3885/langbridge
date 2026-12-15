'use client';

import { practiceModeColors } from '@/components/practice/practice-mode-colors';
import { PracticeModeIcon } from '@/components/practice/PracticeModeIcon';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gauge,
  Headphones,
  Languages,
  LetterText,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { getPublicUrl } from '@/lib/utils';
import { PRACTICE_MODES, PRACTICE_REGISTRY, isBundlePracticeMode } from '@/lib/practice/registry';
import { formatWordMeaning } from '@/lib/word-meaning';
import { WordUsageBadges } from '@/components/words/WordUsageBadges';
import type { WordUsageDetail } from '@/lib/supabase/services/word-sentence-map';
import type { LinkedBlogPostSummary } from '@/lib/supabase/services/blog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import { estimateBundleMinutes } from '../bundle-utils';
import BundleAchievementSummary from './_components/BundleAchievementSummary';
import type { BundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import type { NextPracticeAction } from './practice-session';

interface BundlePlayerClientProps {
  bundle: any;
  items: any[];
  wordUsageDetails?: WordUsageDetail[];
  language?: 'ko' | 'en';
  user?: any;
  initialItemId?: string | null;
  itemInteractions?: any[];
  progress: BundleProgressSummary;
  linkedBlogPost?: LinkedBlogPostSummary | null;
  nextPracticeAction?: NextPracticeAction | null;
}

type Keyword = {
  word: string;
  meaning: string;
};

const REPEAT_OPTIONS = [1, 2, 3, 5, Infinity];

const modeLabels: Record<'ko' | 'en', Record<string, string>> = {
  ko: {
    quiz: '문장 퀴즈',
    scramble: '단어 배열',
    wordfill: '빈칸 채우기',
    flashcards: '문장 플래시카드',
    spelling: '스펠링 연습',
    word_quiz: '단어 퀴즈',
    word_flashcards: '단어 플래시카드',
  },
  en: {
    quiz: 'Sentence Quiz',
    scramble: 'Sentence Scramble',
    wordfill: 'Word Fill',
    flashcards: 'Sentence Flashcards',
    spelling: 'Spelling',
    word_quiz: 'Word Quiz',
    word_flashcards: 'Word Flashcards',
  },
};

const translations = {
  ko: {
    backToBundle: '뒤로',
    noItems: '등록된 학습 항목이 없습니다.',
    noImage: '이미지가 없습니다',
    practice: '연습 모드',
    practiceInfo: '문장 퀴즈를 맞히면 마스터리 스타가 채워져요. 스타를 모두 모아 100% 마스터에 도전해보세요!',
    viewItems: '전체 문장 목록 보기',
    sentencePractice: '문장 연습',
    wordPractice: '단어 연습',
    keyWords: '핵심 단어',
    noKeywords: '연결된 핵심 단어가 없습니다.',
    sheetTitle: '단어 정보',
    usedForm: '사용 형태',
    meaning: '뜻',
    examples: '사용된 문장',
    close: '닫기',
    pos: '품사',
    previous: '이전',
    next: '다음',
    first: '첫 문장',
    last: '마지막 문장',
    listen: '듣기',
    pause: '일시정지',
    slow: '느리게',
    repeat: '반복',
    auto: '자동',
    infiniteRepeat: '무한 반복',
    repeatTimes: (n: number) => `${n}번 반복`,
    playCount: (n: number) => `${n}회 청취`,
    grammarGuideTitle: '문장·문법 상세 해설',
    grammarGuideSub: '이 번들의 문장 구조와 표현 뉘앙스를 블로그 해설로 자세히 살펴보세요.',
    grammarGuideOpen: '해설 보기',
    listeningDoneTitle: '모든 문장을 들었어요!',
    listeningDoneDesc: '이제 퀴즈로 방금 들은 표현을 얼마나 기억하는지 바로 확인해보세요.',
    listenFromStart: '처음부터 다시 듣기',
    dismiss: '닫기',
  },
  en: {
    backToBundle: 'Back',
    noItems: 'No learning items registered.',
    noImage: 'No image available',
    practice: 'Practice',
    practiceInfo: 'Pass quizzes to earn Mastery Stars. Collect all stars to complete 100% bundle mastery!',
    viewItems: 'View All Items',
    sentencePractice: 'Sentence practice',
    wordPractice: 'Word practice',
    keyWords: 'Key Words',
    noKeywords: 'No related key words.',
    sheetTitle: 'Word info',
    usedForm: 'Used form',
    meaning: 'Meaning',
    examples: 'Example sentences',
    close: 'Close',
    pos: 'POS',
    previous: 'Previous',
    next: 'Next',
    first: 'First sentence',
    last: 'Last sentence',
    listen: 'Listen',
    pause: 'Pause',
    slow: 'Slow',
    repeat: 'Repeat',
    auto: 'Auto',
    infiniteRepeat: 'Infinite repeat',
    repeatTimes: (n: number) => `Repeat ${n} times`,
    playCount: (n: number) => `${n} plays`,
    grammarGuideTitle: 'Grammar & Sentence Guide',
    grammarGuideSub: 'Read detailed grammar notes and expression nuances for this bundle.',
    grammarGuideOpen: 'Read Guide',
    listeningDoneTitle: 'You listened to all sentences!',
    listeningDoneDesc: 'Check how well you remember them with a quick practice session.',
    listenFromStart: 'Listen from start',
    dismiss: 'Dismiss',
  },
};

export default function BundlePlayerClient({
  bundle,
  items,
  wordUsageDetails = [],
  language = 'ko',
  user,
  initialItemId = null,
  itemInteractions = [],
  progress,
  linkedBlogPost = null,
  nextPracticeAction = null,
}: BundlePlayerClientProps) {
  const initialIndex = initialItemId ? Math.max(0, items.findIndex((item) => item.id === initialItemId)) : 0;
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [repeatCount, setRepeatCount] = useState(3);
  const [currentRepeat, setCurrentRepeat] = useState(0);
  const [showSource, setShowSource] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [screenFeedback, setScreenFeedback] = useState<'play' | 'pause' | null>(null);
  const [hasFinishedListening, setHasFinishedListening] = useState(false);
  const feedbackTimeoutRef = useRef<number | null>(null);
  const [playCounts, setPlayCounts] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const item of itemInteractions || []) {
      if (item.bundle_item_id) {
        map[item.bundle_item_id] = Number(item.play_count) || 0;
      }
    }
    return map;
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  const t = translations[language] || translations.ko;
  const currentItem = items[currentIndex];
  const title = getBundleTitle(bundle, language);
  const categoryName = getCategoryName(bundle, language);
  const level = getBundleLevelDisplay(bundle.level, language).label;
  const audioSrc = getPublicUrl(currentItem?.audio_url || currentItem?.sentences?.audio_url || currentItem?.words?.audio_url);
  const imageSrc = currentItem?.image_url || bundle.image_url || bundle.thumbnail_url || '/images/bundle-fallback.webp';
  const keywords = useMemo(() => getKeywords(currentItem, language), [currentItem, language]);
  const mappedWords = Array.isArray(currentItem?.mapped_words) ? currentItem.mapped_words : [];
  const isConversationBundle = bundle.bundle_type?.code === 'conversation';
  const hasSpeakerInfo = isConversationBundle && Boolean(
    currentItem?.speaker_name || currentItem?.speaker_role || currentItem?.speaker_key
  );

  const updateIsPlaying = (playing: boolean) => {
    setIsPlaying(playing);
    isPlayingRef.current = playing;
  };

  useEffect(() => {
    setCurrentRepeat(0);
    if (isPlayingRef.current && currentItem) {
      window.setTimeout(() => playAudio(), 450);
    }
  }, [currentIndex]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioSrc]);

  const playAudio = () => {
    if (!audioRef.current || !audioSrc) {
      updateIsPlaying(false);
      return;
    }
    setHasFinishedListening(false);
    audioRef.current.playbackRate = playbackRate;
    updateIsPlaying(true);
    audioRef.current.play().catch((err) => {
      console.error('Audio play error:', err);
      updateIsPlaying(false);
    });
  };

  const pauseAudio = () => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    updateIsPlaying(false);
  };

  const togglePlay = () => {
    if (isPlaying) {
      pauseAudio();
      return;
    }
    playAudio();
  };

  const handleScreenClick = () => {
    if (!audioSrc) return;
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    const nextState = isPlaying ? 'pause' : 'play';
    togglePlay();
    setScreenFeedback(nextState);
    if (feedbackTimeoutRef.current) {
      window.clearTimeout(feedbackTimeoutRef.current);
    }
    feedbackTimeoutRef.current = window.setTimeout(() => {
      setScreenFeedback(null);
    }, 550);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        window.clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  const recordPlayCount = (bundleItemId: string | undefined) => {
    if (!user || !bundleItemId) return;

    setPlayCounts((prev) => ({
      ...prev,
      [bundleItemId]: (prev[bundleItemId] || 0) + 1,
    }));

    void fetch('/api/bundle-progress', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle_id: bundle.id,
        played_bundle_item_id: bundleItemId,
      }),
      keepalive: true,
    }).catch((error) => console.error('Failed to record played bundle item:', error));
  };

  const saveCurrentItem = (bundleItemId: string | undefined) => {
    if (!user || !bundleItemId) return;

    void fetch('/api/bundle-progress', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle_id: bundle.id,
        current_bundle_item_id: bundleItemId,
      }),
      keepalive: true,
    }).catch((error) => console.error('Failed to save current bundle item:', error));
  };

  const goToItem = (index: number, autoplay = true) => {
    const nextIndex = Math.max(0, Math.min(items.length - 1, index));
    setHasFinishedListening(false);

    if (nextIndex === currentIndex) {
      if (autoplay) playAudio();
      return;
    }

    setCurrentIndex(nextIndex);
    saveCurrentItem(items[nextIndex]?.id);
    if (autoplay) updateIsPlaying(true);
  };

  const handlePrev = () => {
    if (currentIndex > 0) goToItem(currentIndex - 1, false);
  };

  const handleAudioEnded = () => {
    if (currentItem?.id) {
      recordPlayCount(currentItem.id);
    }

    if (currentRepeat + 1 < repeatCount) {
      setCurrentRepeat((prev) => prev + 1);
      window.setTimeout(() => {
        if (isPlayingRef.current) playAudio();
      }, 700);
      return;
    }

    if (currentIndex < items.length - 1) {
      goToItem(currentIndex + 1);
      return;
    }

    updateIsPlaying(false);
    setHasFinishedListening(true);
  };

  if (!items || items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center rounded-[28px] bg-white p-10 text-center shadow-sm dark:bg-zinc-900 dark:shadow-black/20">
        <BookOpen className="mb-4 h-12 w-12 text-zinc-300 dark:text-zinc-600" />
        <p className="font-bold text-zinc-500 dark:text-zinc-400">{t.noItems}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[1320px] gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
      <audio
        ref={audioRef}
        src={audioSrc || ''}
        onEnded={handleAudioEnded}
      />

      <main className="overflow-hidden border-y border-zinc-100 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20 sm:rounded-[22px] sm:border">
        <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-4 md:px-7">
          <Link href={`/bundles/${bundle.id}`} className="inline-flex items-center gap-2 text-sm font-bold text-zinc-700 transition hover:text-[#2f7d4a] dark:text-zinc-300 dark:hover:text-emerald-400">
            <ArrowLeft className="h-4 w-4" />
            {t.backToBundle}
          </Link>
        </div>

        <section className="px-4 pb-4 sm:px-5 sm:pb-5 md:px-7">
          <span className="inline-flex rounded-full bg-[#dff1e5] px-3 py-1 text-xs font-bold text-[#2f7d4a] dark:bg-emerald-950/80 dark:text-emerald-300">{categoryName}</span>
          <h1 className="mt-3 text-2xl font-bold leading-tight tracking-normal text-zinc-950 dark:text-zinc-50 md:text-3xl">{title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-500 dark:text-zinc-400">
            <span>{currentIndex + 1} / {items.length} items</span>
            <span>·</span>
            <span>{level}</span>
            <span>·</span>
            <span>Est. {estimateBundleMinutes(items.length)} min</span>
            {currentItem && (playCounts[currentItem.id] || 0) > 0 && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#2f7d4a] dark:text-emerald-400">
                  <Headphones className="h-3.5 w-3.5" />
                  {t.playCount(playCounts[currentItem.id])}
                </span>
              </>
            )}
          </div>
        </section>

        <section className="px-0 md:px-7">
          <div
            role={audioSrc ? 'button' : undefined}
            tabIndex={audioSrc ? 0 : -1}
            aria-label={audioSrc ? (isPlaying ? t.pause : t.listen) : undefined}
            onClick={handleScreenClick}
            onKeyDown={(event) => {
              if (!audioSrc) return;
              if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                handleScreenClick();
              }
            }}
            className={`group relative aspect-video overflow-hidden bg-zinc-950 md:rounded-t-[10px] ${
              audioSrc ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2f8f53]' : ''
            }`}
          >
            {imageSrc ? (
              <Image src={imageSrc} alt={getItemSource(currentItem) || title} fill priority className="object-cover" sizes="(max-width: 1280px) 100vw, 1020px" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-zinc-500 dark:text-zinc-400">
                <BookOpen className="mb-3 h-12 w-12 opacity-50" />
                <span className="text-sm font-bold">{t.noImage}</span>
              </div>
            )}
            {audioSrc && screenFeedback && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 animate-ping items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm [animation-duration:550ms] [animation-iteration-count:1]">
                  {screenFeedback === 'play' ? (
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  ) : (
                    <Pause className="h-7 w-7 fill-current" />
                  )}
                </span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/80 via-black/45 to-transparent px-8 py-6 text-center md:block">
              {hasSpeakerInfo && (
                <div className="mb-2">
                  <SpeakerLabel item={currentItem} variant="overlay" />
                </div>
              )}
              {showSource && (
                <p className="text-2xl font-black leading-snug text-white drop-shadow md:text-3xl">
                  {getItemSource(currentItem)}
                </p>
              )}
              {showTranslation && (
                <p className="mt-2 text-base font-bold leading-relaxed text-white/95 md:text-lg">
                  {getTranslation(currentItem, language)}
                </p>
              )}
            </div>
          </div>

          <div className="border-b border-zinc-100 bg-white px-4 py-5 text-center dark:border-zinc-800 dark:bg-zinc-950 md:hidden">
            {hasSpeakerInfo && (
              <div className="mb-2">
                <SpeakerLabel item={currentItem} variant="inline" />
              </div>
            )}
            {showSource && (
              <p className="text-xl font-extrabold leading-snug text-zinc-950 dark:text-zinc-50">
                {getItemSource(currentItem)}
              </p>
            )}
            {showTranslation && (
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-600 dark:text-zinc-300">
                {getTranslation(currentItem, language)}
              </p>
            )}
          </div>

          <div className="border-b border-zinc-100 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-950 sm:px-5 md:px-0">
            <div className="space-y-4">
              <div className="grid grid-cols-4 items-center text-xs font-bold text-zinc-700 dark:text-zinc-300 sm:text-sm">
                <button
                  onClick={() => setPlaybackRate((rate) => (rate === 1 ? 0.78 : 1))}
                  disabled={!audioSrc}
                  aria-pressed={playbackRate < 1}
                  className={`inline-flex min-w-0 items-center justify-center gap-1.5 px-1 py-2 transition hover:text-[#2f7d4a] disabled:cursor-not-allowed disabled:opacity-40 dark:hover:text-emerald-400 sm:gap-2 ${playbackRate < 1 ? 'text-[#2f7d4a] dark:text-emerald-400' : ''}`}
                >
                  <Gauge className="h-4 w-4" />
                  {t.slow}
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="inline-flex min-w-0 items-center justify-center gap-1 px-1 py-2 transition hover:text-[#2f7d4a] dark:hover:text-emerald-400 sm:gap-2">
                      <Repeat className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">{t.repeat}</span>
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#e8f3eb] px-1 py-0.5 text-[10px] font-black tabular-nums text-[#2f7d4a] dark:bg-emerald-950/80 dark:text-emerald-300 sm:min-w-6 sm:px-1.5 sm:text-xs">
                        {repeatCount === Infinity ? '∞' : repeatCount}
                      </span>
                      <ChevronDown className="hidden h-3 w-3 sm:block" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {REPEAT_OPTIONS.map((count) => (
                      <DropdownMenuItem key={String(count)} onClick={() => { setRepeatCount(count); setCurrentRepeat(0); }} className="flex justify-between gap-4">
                        <span>{count === Infinity ? t.infiniteRepeat : t.repeatTimes(count)}</span>
                        {repeatCount === count && <Check className="h-4 w-4 text-[#2f7d4a] dark:text-emerald-400" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button onClick={() => setShowSource((value) => !value)} aria-pressed={showSource} className={`inline-flex min-w-0 items-center justify-center gap-1.5 px-1 py-2 transition hover:text-[#2f7d4a] dark:hover:text-emerald-400 sm:gap-2 ${showSource ? '' : 'text-zinc-400 dark:text-zinc-500'}`}>
                  <LetterText className="h-4 w-4" />
                  ES
                </button>
                <button onClick={() => setShowTranslation((value) => !value)} aria-pressed={showTranslation} className={`inline-flex min-w-0 items-center justify-center gap-1.5 px-1 py-2 transition hover:text-[#2f7d4a] dark:hover:text-emerald-400 sm:gap-2 ${showTranslation ? '' : 'text-zinc-400 dark:text-zinc-500'}`}>
                  <Languages className="h-4 w-4" />
                  {language === 'ko' ? 'KO' : 'EN'}
                </button>
              </div>

              <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div className="mx-auto grid w-full max-w-[300px] grid-cols-5 items-center">
                  <button
                    onClick={() => goToItem(0, false)}
                    disabled={currentIndex === 0}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    aria-label={t.first}
                    title={t.first}
                  >
                    <ChevronsLeft className="h-5 w-5" />
                  </button>
                  <button onClick={handlePrev} disabled={currentIndex === 0} className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800" aria-label={t.previous}>
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button onClick={togglePlay} disabled={!audioSrc} className="flex h-12 w-12 items-center justify-center justify-self-center rounded-full bg-[#2f8f53] text-white shadow-sm transition hover:bg-[#287b48] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500" aria-label={isPlaying ? 'Pause' : t.listen}>
                    {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
                  </button>
                  <button
                    onClick={() => goToItem(currentIndex + 1, false)}
                    disabled={currentIndex === items.length - 1}
                    className="flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    aria-label={t.next}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => goToItem(items.length - 1, false)}
                    disabled={currentIndex === items.length - 1}
                    className="flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    aria-label={t.last}
                    title={t.last}
                  >
                    <ChevronsRight className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-5 p-4 sm:p-5 md:p-7">
          {hasFinishedListening && nextPracticeAction && (
            <div
              role="status"
              className="relative rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#eef8f0] to-white p-4 shadow-sm dark:border-emerald-900/70 dark:from-emerald-950/50 dark:to-zinc-900 sm:p-5"
            >
              <button
                type="button"
                onClick={() => setHasFinishedListening(false)}
                aria-label={t.dismiss}
                title={t.dismiss}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-emerald-100/70 hover:text-zinc-700 dark:hover:bg-emerald-900/40 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="pr-8 text-base font-black text-zinc-950 dark:text-zinc-50 sm:text-lg">
                {t.listeningDoneTitle}
              </p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                {t.listeningDoneDesc}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Link
                  href={nextPracticeAction.href}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f8f53] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#287b48] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <span>{nextPracticeAction.label}</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => goToItem(0, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.listenFromStart}</span>
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:shadow-black/20">
            <div className="flex w-full items-center px-4 py-4">
              <span className="inline-flex items-center gap-3 text-base font-bold text-zinc-950 dark:text-zinc-50">
                <BookOpen className="h-5 w-5 text-[#2f8f53] dark:text-emerald-400" />
                {t.keyWords}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-zinc-100 px-4 pb-4 pt-3 dark:border-zinc-800">
              {mappedWords.length > 0 ? (
                <WordUsageBadges
                  words={mappedWords}
                  details={wordUsageDetails}
                  language={language}
                  className="w-full"
                  copy={{
                    words: t.keyWords,
                    sheetTitle: t.sheetTitle,
                    usedForm: t.usedForm,
                    meaning: t.meaning,
                    examples: t.examples,
                    noExamples: t.noKeywords,
                    close: t.close,
                    pos: t.pos,
                  }}
                />
              ) : keywords.length > 0 ? (
                keywords.map((keyword) => (
                  <span key={`${keyword.word}-${keyword.meaning}`} className="inline-flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                    {keyword.word}
                    {keyword.meaning && <span className="font-medium text-zinc-500 dark:text-zinc-400">{keyword.meaning}</span>}
                  </span>
                ))
              ) : (
                <span className="text-sm font-medium text-zinc-400 dark:text-zinc-500">{t.noKeywords}</span>
              )}
            </div>
          </div>

          {linkedBlogPost && (
            <Link
              href={`/blog/${linkedBlogPost.slug}?bundleId=${bundle.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-4 rounded-xl border border-emerald-200/80 bg-[#f4faf5] p-4 shadow-sm transition hover:border-emerald-300 hover:bg-[#ebf6ee] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/50"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#dff1e5] text-[#2f8f53] dark:bg-emerald-900/60 dark:text-emerald-300">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2f8f53] dark:text-emerald-300">
                    {t.grammarGuideTitle}
                  </span>
                  <p className="mt-0.5 truncate text-sm font-bold text-zinc-950 group-hover:text-[#2f8f53] dark:text-zinc-50 dark:group-hover:text-emerald-300 sm:text-base">
                    {linkedBlogPost.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {linkedBlogPost.description || t.grammarGuideSub}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2f8f53] px-3 py-2 text-xs font-bold text-white shadow-sm transition group-hover:bg-[#287b48] dark:bg-emerald-600 dark:group-hover:bg-emerald-500">
                <span>{t.grammarGuideOpen}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </Link>
          )}
        </section>
      </main>

      <aside className="min-w-0 space-y-4 px-3 pb-4 sm:px-0 sm:pb-0">
        <BundleAchievementSummary bundleId={bundle.id} items={items} progress={progress} language={language} isLoggedIn={Boolean(user)} />
        <section className="rounded-[18px] border border-zinc-100 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50 sm:text-lg">{t.practice}</h2>
          </div>
          <div className="mt-3 flex gap-2 rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-3 text-sm font-medium leading-6 text-zinc-700 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-zinc-300">
            <Star className="mt-1 h-4 w-4 shrink-0 fill-current text-amber-500 dark:text-amber-300" />
            <p>{t.practiceInfo}</p>
          </div>
          {(['sentence', 'word'] as const).map(target => (
            <div key={target} className="mt-4 sm:mt-5">
              <h3 className="mb-2 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {target === 'sentence' ? t.sentencePractice : t.wordPractice}
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-1 lg:gap-3">
                {PRACTICE_MODES.filter(mode => isBundlePracticeMode(mode) && PRACTICE_REGISTRY[mode].target === target).map(mode => {
                  const definition = PRACTICE_REGISTRY[mode];
                  const modeLabel = language === 'ko' ? (modeLabels.ko[mode] || definition.label) : definition.label;
                  return <PracticeLink key={mode} href={`/bundles/${bundle.id}/${definition.path}`} icon={<PracticeModeIcon mode={mode} className="h-5 w-5 sm:h-6 sm:w-6" />} label={modeLabel} tone={practiceModeColors[mode]} />;
                })}
              </div>
            </div>
          ))}
          <Link
            href={`/bundles/${bundle.id}/items`}
            className="mt-4 flex h-11 w-full items-center justify-center rounded-lg border border-zinc-200 bg-white text-sm font-bold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-700"
          >
            {t.viewItems}
          </Link>
        </section>
      </aside>
    </div>
  );
}

function SpeakerLabel({ item, variant }: { item: any; variant: 'overlay' | 'inline' }) {
  const name = item.speaker_name || item.speaker_key;
  const role = item.speaker_role;
  const isOverlay = variant === 'overlay';

  return (
    <div
      className={`inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
        isOverlay
          ? 'bg-white/90 text-zinc-900 shadow-sm backdrop-blur dark:bg-zinc-900/90 dark:text-zinc-100 dark:shadow-black/30'
          : 'bg-[#f2eee5] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
      }`}
    >
      {name && <span className="truncate">{name}</span>}
      {role && (
        <span className="text-zinc-500 dark:text-zinc-400">
          {name && '· '}
          {role}
        </span>
      )}
    </div>
  );
}

function PracticeLink({
  href,
  icon,
  label,
  tone,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  tone: string;
}) {

  return (
    <Link href={href} className="flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-xl border border-zinc-100 bg-white px-2 text-center transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:hover:shadow-black/20 sm:min-h-[132px] sm:gap-3 lg:min-h-[88px] lg:flex-row lg:justify-start lg:px-4 lg:text-left">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full sm:h-14 sm:w-14 lg:h-12 lg:w-12 ${tone}`}>{icon}</span>
      <span className="text-xs font-bold leading-tight text-zinc-800 dark:text-zinc-100 sm:text-sm">{label}</span>
    </Link>
  );
}

function getBundleTitle(bundle: any, language: 'ko' | 'en') {
  return (language === 'en' ? bundle.title_en : bundle.title) || bundle.title || bundle.title_en || 'Untitled Bundle';
}

function getCategoryName(bundle: any, language: 'ko' | 'en') {
  return (
    (language === 'en' ? bundle.bundle_category?.name_en : bundle.bundle_category?.name) ||
    bundle.bundle_category?.name ||
    bundle.bundle_category?.name_en ||
    'Scenario Talk'
  );
}

function getTranslation(item: any, language: 'ko' | 'en') {
  return (
    (language === 'en' ? item?.sentences?.translation_en : item?.sentences?.translation) ||
    item?.sentences?.translation ||
    item?.sentences?.translation_en ||
    formatWordMeaning(language === 'en' ? item?.words?.meaning_en : item?.words?.meaning_ko) ||
    formatWordMeaning(item?.words?.meaning_ko) ||
    formatWordMeaning(item?.words?.meaning_en) ||
    ''
  );
}

function getKeywords(item: any, language: 'ko' | 'en'): Keyword[] {
  const metadataKeywords = Array.isArray(item?.metadata?.keywords) ? item.metadata.keywords : [];
  const fromMetadata = metadataKeywords
    .map((keyword: any) => ({
      word: String(keyword.word || keyword.term || '').trim(),
      meaning: formatWordMeaning((language === 'en' ? keyword.meaning_en : keyword.meaning_ko) || keyword.meaning) || '',
    }))
    .filter((keyword: Keyword) => keyword.word);

  const mappedWords = Array.isArray(item?.mapped_words) ? item.mapped_words : [];
  const fromMappings = mappedWords.map((word: any) => ({
      word: word.used_as || word.word,
      meaning:
        (language === 'en' ? word.meaning_en : word.meaning_ko) ||
        word.meaning_ko ||
        word.meaning_en ||
        '',
    }));

  const word = item?.words;
  const directWord = word?.word
    ? [{
        word: word.word,
        meaning: formatWordMeaning(
          (language === 'en' ? word.meaning_en : word.meaning_ko) ||
          word.meaning ||
          word.meaning_ko ||
          word.meaning_en,
        ) || '',
      }]
    : [];

  return Array.from(
    new Map(
      [...fromMetadata, ...fromMappings, ...directWord].map((keyword) => [
        `${keyword.word}-${keyword.meaning}`,
        keyword,
      ]),
    ).values(),
  ).slice(0, 8);
}

function getItemSource(item: any) {
  return item?.sentences?.sentence || item?.words?.word || '';
}

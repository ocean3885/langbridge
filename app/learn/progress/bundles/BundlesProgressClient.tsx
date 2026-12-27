'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleGauge,
  Clock3,
  FolderOpen,
  Headphones,
  Home,
  Layers3,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import ProgressMobileMenu from '../ProgressMobileMenu';
import ProgressSidebar from '../ProgressSidebar';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import { compareBundleProgress, type BundleSortKey } from '@/lib/bundle-progress-sort';
import type { UserBundleRecord, UserBundlesSummary } from '@/lib/supabase/services/user-bundles';

type Language = 'ko' | 'en';
type StatusFilter = 'all' | 'in-progress' | 'sentence-completed' | 'word-completed' | 'completed' | 'saved' | 'pinned';
type SortKey = BundleSortKey;
const PAGE_SIZE = 12;

const copy = {
  ko: {
    learnHome: 'Learn 홈',
    title: '학습 번들',
    description: '학습중이거나 완료한 번들의 진행 상황을 한눈에 확인하세요.',
    explore: '새 번들 찾기',
    total: '내 번들',
    active: '학습중',
    completed: '전체 완료',
    average: '스타 달성률',
    averageShort: '스타 대상 번들 평균',
    averageHelp: '번들별 스타 달성률의 평균입니다. 스타 대상이 없는 번들은 제외합니다.',
    continue: '이어서 학습',
    start: '학습 시작',
    detailBtn: '상세',
    details: '번들 상세 보기',
    myBundles: '내 번들 목록',
    results: (n: number) => `${n}개 번들`,
    search: '번들 제목이나 설명 검색',
    status: '상태',
    category: '카테고리',
    level: '난이도',
    sort: '정렬',
    all: '전체',
    statusAll: '상태: 전체',
    categoryAll: '카테고리: 전체',
    levelAll: '난이도: 전체',
    pinned: '저장한 번들',
    saved: '시작 전',
    inProgress: '학습중',
    sentenceCompleted: '문장 완료',
    wordCompleted: '단어 완료',
    completedStatus: '전체 완료',
    recent: '최근 학습순',
    oldest: '오래된 학습순',
    highProgress: '달성률 높은 순',
    lowProgress: '달성률 낮은 순',
    completedItems: (done: number, total: number) => `${done} / ${total} 완료`,
    lastStudied: '마지막 학습',
    never: '아직 없음',
    accuracy: '정답률',
    noAttempts: '기록 없음',
    correctIncorrect: (c: number, i: number) => `정답 ${c} · 오답 ${i}`,
    practiceModes: '연습 모드',
    basicLearning: '기본 학습',
    flashcards: '문장 플래시카드',
    quiz: '문장 퀴즈',
    scramble: '스크램블',
    wordfill: '단어 채우기',
    wordQuiz: '단어 퀴즈',
    wordFlashcards: '단어 플래시카드',
    spelling: '스펠링',
    close: '닫기',
    emptyTitle: '조건에 맞는 번들이 없습니다.',
    emptyBody: '검색어나 필터를 바꾸어 확인해보세요.',
    emptyAllTitle: '아직 내 번들이 없습니다.',
    emptyAllBody: '관심 있는 번들을 저장하거나 첫 학습을 시작해보세요.',
    previous: '이전',
    next: '다음',
    resetFilters: '필터 초기화',
    stars: (earned: number, max: number) => `문장 스타 ${earned}/${max}`,
    plays: (n: number) => `청취 ${n}회`,
    wordsLearned: (learned: number, total: number) => `단어 ${learned}/${total}`,
    sentenceCount: (n: number) => `문장 ${n}개`,
    wordCount: (n: number) => `단어 ${n}개`,
    completedBadge: '전체 완료',
    starsLabel: '마스터리 스타',
    totalPlaysLabel: '누적 청취',
    wordsLabel: '단어 학습',
    knownWords: (n: number) => `이전에 다른 번들에서 학습한 단어 ${n}개 포함`,
  },
  en: {
    learnHome: 'Learn Home',
    title: 'Bundles',
    description: 'Track bundles you are learning or have completed at a glance.',
    explore: 'Explore bundles',
    total: 'My bundles',
    active: 'In progress',
    completed: 'Fully completed',
    average: 'Star achievement',
    averageShort: 'Avg. across star targets',
    averageHelp: 'Average star achievement across bundles with star targets.',
    continue: 'Continue',
    start: 'Start',
    detailBtn: 'Details',
    details: 'Open bundle page',
    myBundles: 'My bundle list',
    results: (n: number) => `${n} bundles`,
    search: 'Search bundle titles or descriptions',
    status: 'Status',
    category: 'Category',
    level: 'Level',
    sort: 'Sort',
    all: 'All',
    statusAll: 'Status: All',
    categoryAll: 'Category: All',
    levelAll: 'Level: All',
    pinned: 'Saved bundles',
    saved: 'Not started',
    inProgress: 'In progress',
    sentenceCompleted: 'Sentences complete',
    wordCompleted: 'Words complete',
    completedStatus: 'Fully completed',
    recent: 'Recently studied',
    oldest: 'Oldest studied',
    highProgress: 'Highest achievement',
    lowProgress: 'Lowest achievement',
    completedItems: (done: number, total: number) => `${done} / ${total} complete`,
    lastStudied: 'Last studied',
    never: 'Not yet',
    accuracy: 'Accuracy',
    noAttempts: 'No attempts',
    correctIncorrect: (c: number, i: number) => `${c} correct · ${i} incorrect`,
    practiceModes: 'Practice modes',
    basicLearning: 'Basic learning',
    flashcards: 'Sentence flashcards',
    quiz: 'Sentence Quiz',
    scramble: 'Scramble',
    wordfill: 'Word Fill',
    wordQuiz: 'Word Quiz',
    wordFlashcards: 'Word flashcards',
    spelling: 'Spelling',
    close: 'Close',
    emptyTitle: 'No bundles match these filters.',
    emptyBody: 'Try another search or filter.',
    emptyAllTitle: 'No bundles here yet.',
    emptyAllBody: 'Save a bundle or begin your first lesson.',
    previous: 'Previous',
    next: 'Next',
    resetFilters: 'Reset filters',
    stars: (earned: number, max: number) => `Sentence stars ${earned}/${max}`,
    plays: (n: number) => `${n} plays`,
    wordsLearned: (learned: number, total: number) => `Words ${learned}/${total}`,
    sentenceCount: (n: number) => `${n} sentences`,
    wordCount: (n: number) => `${n} words`,
    completedBadge: 'Fully completed',
    starsLabel: 'Mastery Stars',
    totalPlaysLabel: 'Total Plays',
    wordsLabel: 'Word Progress',
    knownWords: (n: number) => `Includes ${n} words previously studied elsewhere`,
  },
};

export default function BundlesProgressClient({
  initialData,
  language,
}: {
  initialData: { bundles: UserBundleRecord[]; summary: UserBundlesSummary };
  language: Language;
}) {
  const t = copy[language];
  const bundles = initialData.bundles;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('all');
  const [sort, setSort] = useState<SortKey>('recent');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? bundles.find((bundle) => bundle.bundleId === selectedId) || null : null;

  const categories = useMemo(
    () =>
      Array.from(
        new Map(
          bundles
            .filter((item) => item.categoryId)
            .map((item) => [item.categoryId!, categoryLabel(item, language)]),
        ).entries(),
      ).sort((a, b) => a[1].localeCompare(b[1])),
    [bundles, language],
  );
  const levels = useMemo(
    () =>
      Array.from(
        new Set(bundles.map((item) => item.level).filter((value): value is number => value !== null)),
      ).sort((a, b) => a - b),
    [bundles],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return bundles
      .filter(
        (bundle) =>
          !normalized ||
          [bundle.title, bundle.titleEn, bundle.description, bundle.descriptionEn].some((value) =>
            value?.toLocaleLowerCase().includes(normalized),
          ),
      )
      .filter((bundle) => matchesBundleStatus(bundle, status))
      .filter((bundle) => category === 'all' || bundle.categoryId === category)
      .filter((bundle) => level === 'all' || bundle.level === Number(level))
      .sort((a, b) => compareBundleProgress(a, b, sort));
  }, [bundles, query, status, category, level, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasActiveFilters =
    Boolean(query.trim()) || status !== 'all' || category !== 'all' || level !== 'all' || sort !== 'recent';

  function applyFilter(callback: () => void) {
    callback();
    setPage(1);
  }

  function resetFilters() {
    setQuery('');
    setStatus('all');
    setCategory('all');
    setLevel('all');
    setSort('recent');
    setPage(1);
  }

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const pages = new Set<number>([1, totalPages, safePage]);
    if (safePage > 1) pages.add(safePage - 1);
    if (safePage < totalPages) pages.add(safePage + 1);
    return Array.from(pages).sort((a, b) => a - b);
  }, [safePage, totalPages]);

  return (
    <main className="mx-auto max-w-7xl px-0 pb-10 text-[#171717] dark:text-zinc-100 lg:px-2">
      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 overflow-x-clip rounded-none border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:grid-cols-[238px_minmax(0,1fr)] lg:rounded-xl lg:border">
        <ProgressSidebar language={language} activeIndex={3} />
        <ProgressMobileMenu language={language} activeIndex={3} />

        <section className="min-w-0 px-4 py-7 pb-24 sm:px-8 lg:px-10 lg:pb-10">
          {/* Unified Header */}
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <Link
                href="/learn"
                className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 transition hover:text-[#2f7f45] dark:text-zinc-400 dark:hover:text-emerald-300"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                {t.learnHome}
              </Link>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
              <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{t.description}</p>
            </div>
            <Link
              href="/bundles"
              className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-[#3f9657] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2f7d4a]"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              {t.explore}
            </Link>
          </header>

          {/* Compact Interactive KPI Summary Cards */}
          <section className="mt-6 grid grid-cols-2 gap-3 lg:mt-8 xl:grid-cols-4">
            <SummaryItem
              icon={Layers3}
              label={t.total}
              value={initialData.summary.total}
              tone="green"
              active={status === 'all'}
              onClick={() => applyFilter(() => setStatus('all'))}
            />
            <SummaryItem
              icon={Clock3}
              label={t.active}
              value={initialData.summary.active}
              tone="coral"
              active={status === 'in-progress'}
              onClick={() =>
                applyFilter(() => setStatus((prev) => (prev === 'in-progress' ? 'all' : 'in-progress')))
              }
            />
            <SummaryItem
              icon={CheckCircle2}
              label={t.completed}
              value={initialData.summary.completed}
              tone="blue"
              active={status === 'completed'}
              onClick={() =>
                applyFilter(() => setStatus((prev) => (prev === 'completed' ? 'all' : 'completed')))
              }
            />
            <SummaryItem
              icon={CircleGauge}
              label={t.average}
              helper={t.averageShort}
              description={t.averageHelp}
              value={`${initialData.summary.averageStarAchievement}%`}
              tone="amber"
            />
          </section>

          {/* Bundle List & Explicit Filters */}
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">{t.myBundles}</h2>
                <span className="text-sm font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
                  {t.results(filtered.length)}
                </span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t.resetFilters}
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2.5 xl:flex-row xl:items-center">
              <label className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  value={query}
                  onChange={(event) => applyFilter(() => setQuery(event.target.value))}
                  placeholder={t.search}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/15 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:flex xl:shrink-0">
                <div className="xl:w-36">
                  <Select
                    value={status}
                    onChange={(value) => applyFilter(() => setStatus(value as StatusFilter))}
                    label={t.status}
                    options={statusOptions(t, initialData.summary.pinned > 0)}
                  />
                </div>
                <div className="xl:w-40">
                  <Select
                    value={category}
                    onChange={(value) => applyFilter(() => setCategory(value))}
                    label={t.category}
                    options={[
                      { value: 'all', label: t.categoryAll },
                      ...categories.map(([value, label]) => ({ value, label })),
                    ]}
                  />
                </div>
                <div className="xl:w-32">
                  <Select
                    value={level}
                    onChange={(value) => applyFilter(() => setLevel(value))}
                    label={t.level}
                    options={[
                      { value: 'all', label: t.levelAll },
                      ...levels.map((value) => ({
                        value: String(value),
                        label: getBundleLevelDisplay(value, language).shortLabel,
                      })),
                    ]}
                  />
                </div>
                <div className="xl:w-36">
                  <Select
                    icon={ArrowUpDown}
                    value={sort}
                    onChange={(value) => applyFilter(() => setSort(value as SortKey))}
                    label={t.sort}
                    options={[
                      { value: 'recent', label: t.recent },
                      { value: 'oldest', label: t.oldest },
                      { value: 'achievement-desc', label: t.highProgress },
                      { value: 'achievement-asc', label: t.lowProgress },
                    ]}
                  />
                </div>
              </div>
            </div>

            {visible.length ? (
              <div className="mt-5 flex flex-col gap-3">
                {visible.map((bundle) => (
                  <BundleRow
                    key={bundle.bundleId}
                    bundle={bundle}
                    language={language}
                    t={t}
                    onOpen={() => setSelectedId(bundle.bundleId)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState hasAny={bundles.length > 0} t={t} onReset={resetFilters} />
            )}

            {totalPages > 1 && (
              <nav className="mt-7 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
                <PageButton
                  label={t.previous}
                  disabled={safePage === 1}
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </PageButton>

                {pageNumbers.map((pageNum, index) => {
                  const prevPage = pageNumbers[index - 1];
                  const showEllipsis = prevPage !== undefined && pageNum - prevPage > 1;
                  const isCurrent = pageNum === safePage;
                  return (
                    <span key={pageNum} className="inline-flex items-center gap-1.5">
                      {showEllipsis && <span className="px-1 text-xs font-bold text-zinc-400">…</span>}
                      <button
                        type="button"
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={() => setPage(pageNum)}
                        className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm font-bold tabular-nums transition ${
                          isCurrent
                            ? 'border-[#3f9657] bg-[#eef8ef] text-[#2f7f45] dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {pageNum}
                      </button>
                    </span>
                  );
                })}

                <PageButton
                  label={t.next}
                  disabled={safePage === totalPages}
                  onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </PageButton>
              </nav>
            )}
          </section>
        </section>
      </div>

      {selected && <BundleSheet bundle={selected} language={language} t={t} onClose={() => setSelectedId(null)} />}
    </main>
  );
}

function BundleRow({
  bundle,
  language,
  t,
  onOpen,
}: {
  bundle: UserBundleRecord;
  language: Language;
  t: typeof copy.ko;
  onOpen: () => void;
}) {
  const title = bundleTitle(bundle, language);
  const isCompleted = bundle.isCompleted;
  const hasStarted = bundle.isStarted || bundle.progressPercent > 0 || bundle.totalPlays > 0;
  const level = getBundleLevelDisplay(bundle.level, language);
  const starPercent = bundle.maxStars > 0 ? Math.min(100, Math.round((bundle.earnedStars / bundle.maxStars) * 100)) : 0;

  return (
    <article className="group flex flex-col justify-between gap-3.5 rounded-2xl border border-zinc-200 bg-white p-3.5 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
      {/* Left Thumbnail + Center Content */}
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center sm:gap-4">
        <button
          type="button"
          onClick={onOpen}
          aria-label={title}
          className="relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-100 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9657] dark:bg-zinc-800 sm:w-36"
        >
          <Image
            src={bundle.thumbnailUrl || '/images/bundle-fallback.webp'}
            alt={title}
            fill
            className="object-cover transition duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 96px, 144px"
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* Category, Level, Completion */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
            <span className="font-semibold text-zinc-500 dark:text-zinc-400">
              {categoryLabel(bundle, language)}
            </span>
            <span className="rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" title={level.label}>
              {level.shortLabel}
            </span>
            {!isCompleted && (bundle.sentenceCompleted || bundle.wordCompleted) && (
              <span className="font-bold text-[#2f7f45] dark:text-emerald-300">
                {bundle.sentenceCompleted ? t.sentenceCompleted : t.wordCompleted}
              </span>
            )}
            {isCompleted && (
              <span className="font-bold text-[#2f7f45] dark:text-emerald-300">
                {t.completedBadge} ✓
              </span>
            )}
          </div>

          {/* Title */}
          <button
            type="button"
            onClick={onOpen}
            className="block w-full text-left focus:outline-none focus-visible:underline"
          >
            <h3 className="truncate text-sm font-bold text-zinc-900 transition group-hover:text-[#2f7f45] dark:text-zinc-100 dark:group-hover:text-emerald-300 sm:text-base">
              {title}
            </h3>
          </button>

          {/* Clean Icon-based Stats Row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1 tabular-nums text-amber-700 dark:text-amber-300" title={t.stars(bundle.earnedStars, bundle.maxStars)}>
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
              {bundle.earnedStars}/{bundle.maxStars}
            </span>
            <span
              className={`inline-flex items-center gap-1 tabular-nums ${
                bundle.totalPlays > 0 ? 'text-[#2f7f45] dark:text-emerald-300' : 'text-zinc-400 dark:text-zinc-500'
              }`}
              title={t.plays(bundle.totalPlays)}
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              {t.plays(bundle.totalPlays)}
            </span>
            {bundle.studyWordsCount > 0 && (
              <span
                className="inline-flex items-center gap-1 tabular-nums text-blue-700 dark:text-blue-300"
                title={t.wordsLearned(bundle.learnedWordsCount, bundle.studyWordsCount)}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {bundle.learnedWordsCount}/{bundle.studyWordsCount}
              </span>
            )}
          </div>

          {/* Star Progress Bar */}
          {bundle.maxStars > 0 && (
            <div className="mt-0.5 flex max-w-xs items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-[#3f9657] transition-all"
                  style={{ width: `${starPercent}%` }}
                />
              </div>
              <span className="w-8 text-right text-[11px] font-bold tabular-nums text-zinc-500 dark:text-zinc-400">
                {starPercent}%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Last Studied + Calm Action Pair */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800 sm:flex-col sm:items-end sm:justify-center sm:self-stretch sm:border-t-0 sm:pl-2 sm:pt-0">
        <div className="flex items-center gap-1 text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
          <Clock3 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{formatDate(bundle.lastStudiedAt, language, t.never)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            <span>{t.detailBtn}</span>
          </button>
          <Link
            href={learnHref(bundle)}
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cde5d1] bg-[#f3fbf4] px-3 py-1.5 text-xs font-bold text-[#2f7f45] transition hover:border-[#9ccfac] hover:bg-[#e7f6ea] dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>{hasStarted ? t.continue : t.start}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

function BundleSheet({
  bundle,
  language,
  t,
  onClose,
}: {
  bundle: UserBundleRecord;
  language: Language;
  t: typeof copy.ko;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const attempts = bundle.correctCount + bundle.incorrectCount;
  const accuracy = attempts ? Math.round((bundle.correctCount / attempts) * 100) : null;
  const modes = [
    { key: 'learn', label: t.basicLearning, href: learnHref(bundle) },
    { key: 'flashcards', label: t.flashcards, href: `/bundles/${bundle.bundleId}/flashcards` },
    { key: 'quiz', label: t.quiz, href: `/bundles/${bundle.bundleId}/quiz` },
    { key: 'scramble', label: t.scramble, href: `/bundles/${bundle.bundleId}/scramble` },
    { key: 'wordfill', label: t.wordfill, href: `/bundles/${bundle.bundleId}/wordfill` },
    { key: 'word-quiz', label: t.wordQuiz, href: `/bundles/${bundle.bundleId}/word-quiz` },
    { key: 'word-flashcards', label: t.wordFlashcards, href: `/bundles/${bundle.bundleId}/word-flashcards` },
    { key: 'spelling', label: t.spelling, href: `/bundles/${bundle.bundleId}/spelling` },
  ];

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <button
        type="button"
        onClick={onClose}
        aria-label={t.close}
        className="absolute inset-0 h-full w-full bg-black/40 backdrop-blur-[2px]"
      />
      <aside className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-zinc-950 md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-full md:max-h-none md:w-[440px] md:rounded-none md:border-l md:border-zinc-200 md:dark:border-zinc-800">
        <div className="relative aspect-[16/8] w-full">
          <Image
            src={bundle.thumbnailUrl || '/images/bundle-fallback.webp'}
            alt={bundleTitle(bundle, language)}
            fill
            className="object-cover"
            sizes="440px"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow-sm transition hover:bg-white dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {categoryLabel(bundle, language)}
            </span>
            <span className="rounded bg-amber-50 px-2 py-0.5 font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {getBundleLevelDisplay(bundle.level, language).shortLabel}
            </span>
            {!bundle.isCompleted && (bundle.sentenceCompleted || bundle.wordCompleted) && (
              <span className="font-bold text-[#2f7f45] dark:text-emerald-300">
                {bundle.sentenceCompleted ? t.sentenceCompleted : t.wordCompleted}
              </span>
            )}
            {bundle.isCompleted && (
              <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#2f7f45] dark:bg-emerald-950/50 dark:text-emerald-300">
                {t.completedBadge} ✓
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">{bundleTitle(bundle, language)}</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {bundleDescription(bundle, language)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 tabular-nums text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
              {t.stars(bundle.earnedStars, bundle.maxStars)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 tabular-nums text-[#2f7f45] dark:bg-emerald-950/40 dark:text-emerald-300">
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              {t.plays(bundle.totalPlays)}
            </span>
            {bundle.studyWordsCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 tabular-nums text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {t.wordsLearned(bundle.learnedWordsCount, bundle.studyWordsCount)}
              </span>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-zinc-200 py-5 dark:border-zinc-800">
            <Detail label={t.level} value={getBundleLevelDisplay(bundle.level, language).label} />
            <Detail label={t.starsLabel} value={`${bundle.earnedStars} / ${bundle.maxStars}`} />
            <Detail label={t.totalPlaysLabel} value={bundle.totalPlays > 0 ? t.plays(bundle.totalPlays) : t.never} />
            <Detail
              label={t.wordsLabel}
              value={
                bundle.studyWordsCount > 0
                  ? t.completedItems(bundle.learnedWordsCount, bundle.studyWordsCount)
                  : '-'
              }
            />
            <Detail label={t.accuracy} value={accuracy === null ? t.noAttempts : `${accuracy}%`} />
            <Detail label={t.lastStudied} value={formatDate(bundle.lastStudiedAt, language, t.never)} />
          </dl>

          {bundle.knownWordsCount > 0 && (
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{t.knownWords(bundle.knownWordsCount)}</p>
          )}
          <p className="mt-1.5 text-xs tabular-nums text-zinc-400">
            {t.sentenceCount(bundle.totalItems)}
            {bundle.studyWordsCount > 0 ? ` · ${t.wordCount(bundle.studyWordsCount)}` : ''}
            {` · ${t.correctIncorrect(bundle.correctCount, bundle.incorrectCount)}`}
          </p>

          <h3 className="mt-6 text-sm font-bold">{t.practiceModes}</h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {modes.map((mode) => (
              <Link
                key={mode.key}
                href={mode.href}
                className="inline-flex min-h-10 items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 transition hover:border-[#9ccfac] hover:bg-[#f5fbf4] hover:text-[#2f7f45] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-700 sm:text-sm"
              >
                <span className="truncate">{mode.label}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>

          <Link
            href={`/bundles/${bundle.bundleId}`}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#3f9657] text-sm font-bold text-white transition hover:bg-[#2f7d4a]"
          >
            {t.details}
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-zinc-400">{label}</dt>
      <dd className="mt-1 text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  value,
  tone,
  helper,
  description,
  active,
  onClick,
}: {
  description?: string;
  helper?: string;
  icon: React.ElementType;
  label: string;
  value: number | string;
  tone: 'green' | 'coral' | 'blue' | 'amber';
  active?: boolean;
  onClick?: () => void;
}) {
  const colors = {
    green: 'text-[#3f9657] bg-[#e7f4e8] dark:bg-emerald-950/60 dark:text-emerald-300',
    coral: 'text-[#e95c3e] bg-[#fff0ec] dark:bg-orange-950/50 dark:text-orange-300',
    blue: 'text-[#4676cc] bg-[#edf3ff] dark:bg-blue-950/50 dark:text-blue-300',
    amber: 'text-[#a66d13] bg-[#fff5d9] dark:bg-amber-950/50 dark:text-amber-300',
  };

  const baseClass = `rounded-2xl border p-4 text-left transition ${
    active
      ? 'border-[#3f9657] bg-[#f6fcf7] dark:border-emerald-600 dark:bg-emerald-950/30'
      : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60'
  }`;

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 sm:text-sm">{label}</span>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${colors[tone]}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-2.5 text-2xl font-black tabular-nums text-zinc-950 dark:text-white">{value}</p>
      {helper && <p className="mt-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">{helper}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={description}
        className={`${baseClass} hover:border-[#9ccfac] dark:hover:border-emerald-700`}
      >
        {content}
      </button>
    );
  }

  return (
    <div title={description} className={baseClass}>
      {content}
    </div>
  );
}

function Select({
  value,
  onChange,
  label,
  options,
  icon: Icon = SlidersHorizontal,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  options: Array<{ value: string; label: string }>;
  icon?: React.ElementType;
}) {
  return (
    <label className="relative">
      <Icon
        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full appearance-none rounded-xl border border-zinc-200 bg-white pl-8 pr-7 text-xs font-semibold text-zinc-700 outline-none transition focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 sm:text-[13px]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronRight
        className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rotate-90 text-zinc-400"
        aria-hidden="true"
      />
    </label>
  );
}

function EmptyState({
  hasAny,
  t,
  onReset,
}: {
  hasAny: boolean;
  t: typeof copy.ko;
  onReset?: () => void;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-5 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
      <BookOpen className="mx-auto h-7 w-7 text-zinc-400" />
      <h3 className="mt-3 font-bold">{hasAny ? t.emptyTitle : t.emptyAllTitle}</h3>
      <p className="mt-2 text-sm text-zinc-500">{hasAny ? t.emptyBody : t.emptyAllBody}</p>
      {hasAny && onReset ? (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="h-4 w-4" />
          {t.resetFilters}
        </button>
      ) : !hasAny ? (
        <Link
          href="/bundles"
          className="mt-5 inline-flex rounded-full bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2f7d4a]"
        >
          {t.explore}
        </Link>
      ) : null}
    </div>
  );
}

function PageButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
    >
      {children}
    </button>
  );
}

function bundleTitle(bundle: UserBundleRecord, language: Language) {
  return (language === 'en' ? bundle.titleEn : bundle.title) || bundle.title || bundle.titleEn || 'Untitled Bundle';
}

function bundleDescription(bundle: UserBundleRecord, language: Language) {
  return (language === 'en' ? bundle.descriptionEn : bundle.description) || bundle.description || bundle.descriptionEn || '';
}

function categoryLabel(bundle: UserBundleRecord, language: Language) {
  return (language === 'en' ? bundle.categoryNameEn : bundle.categoryName) || bundle.categoryName || bundle.categoryNameEn || 'General';
}

function learnHref(bundle: UserBundleRecord) {
  return bundle.currentBundleItemId
    ? `/bundles/${bundle.bundleId}/learn?item=${bundle.currentBundleItemId}`
    : `/bundles/${bundle.bundleId}/learn`;
}

function formatDate(value: string | null, language: Language, fallback: string) {
  if (!value) return fallback;
  return new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

function statusOptions(t: typeof copy.ko, includePinned: boolean) {
  const options = [
    { value: 'all', label: t.statusAll },
    { value: 'in-progress', label: t.inProgress },
    { value: 'sentence-completed', label: t.sentenceCompleted },
    { value: 'word-completed', label: t.wordCompleted },
    { value: 'completed', label: t.completedStatus },
    { value: 'saved', label: t.saved },
  ];
  if (includePinned) {
    options.push({ value: 'pinned', label: t.pinned });
  }
  return options;
}

function matchesBundleStatus(bundle: UserBundleRecord, status: StatusFilter) {
  if (status === 'all') return true;
  if (status === 'pinned') return bundle.isPinned;
  if (status === 'sentence-completed') return bundle.sentenceCompleted;
  if (status === 'word-completed') return bundle.wordCompleted;
  if (status === 'in-progress') return bundle.isStarted && !bundle.isCompleted;
  return bundle.status === status;
}

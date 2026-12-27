'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Home,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Target,
  Volume2,
} from 'lucide-react';
import ProgressMobileMenu from '../ProgressMobileMenu';
import ProgressSidebar from '../ProgressSidebar';
import { WordInfoSheet } from '@/components/words/WordInfoSheet';
import type { WordUsageDetail } from '@/lib/supabase/services/word-sentence-map';
import type { UserWordRecord, UserWordsSummary, UserWordStatus } from '@/lib/supabase/services/user-words';
import { getPublicUrl } from '@/lib/utils';

type Language = 'ko' | 'en';
type StatusFilter = 'all' | 'due' | UserWordStatus | 'pinned' | 'memo' | `level-${number}`;
type SortKey = 'priority' | 'recent' | 'mistakes' | 'alphabetical';

const PAGE_SIZE = 20;

const LEVEL_BAR_COLORS = [
  'bg-zinc-300 dark:bg-zinc-600',
  'bg-amber-400 dark:bg-amber-500',
  'bg-lime-500 dark:bg-lime-500',
  'bg-emerald-400 dark:bg-emerald-500',
  'bg-sky-500 dark:bg-sky-400',
  'bg-[#3f9657] dark:bg-emerald-400',
];

const LEVEL_DOT_COLORS = [
  'bg-zinc-400',
  'bg-amber-400',
  'bg-lime-500',
  'bg-emerald-400',
  'bg-sky-500',
  'bg-[#3f9657]',
];

const copy = {
  ko: {
    learnHome: 'Learn 홈',
    title: '학습 단어',
    description: '학습한 단어의 숙련도와 복습 상태를 확인하세요.',
    startReview: '복습하기',
    total: '학습한 단어',
    due: '복습 필요',
    mastered: '마스터한 단어',
    accuracy: '전체 정확도',
    noAttempts: '기록 없음',
    distribution: '숙련도 분포',
    allWords: '내 단어',
    result: (n: number) => `${n}개 단어`,
    search: '단어나 뜻 검색',
    status: '상태',
    pos: '품사',
    sort: '정렬',
    statusAll: '상태: 전체',
    posAll: '품사: 전체',
    pinned: '핀한 단어',
    hasMemo: '메모 있음',
    priority: '복습 우선',
    recent: '최근 학습',
    mistakes: '오답 많은 순',
    alphabetical: '가나다순',
    word: '단어',
    proficiency: '숙련도',
    score: '정답률',
    review: '복습 상태',
    lastStudy: '마지막 학습',
    colAudio: '듣기',
    now: '지금 복습',
    upcoming: '예정',
    complete: '마스터',
    notScheduled: '일정 없음',
    never: '아직 없음',
    details: '단어 상세',
    usedForm: '사용 형태',
    meaning: '뜻',
    examples: '사용된 문장',
    noExamples: '아직 연결된 문장이 없습니다.',
    close: '닫기',
    posLabel: '품사',
    editMemo: '메모',
    memoPlaceholder: '이 단어에 대한 학습 메모를 남겨보세요.',
    save: '저장',
    saving: '저장 중',
    saved: '저장됨',
    saveFailed: '저장하지 못했습니다.',
    emptyTitle: '조건에 맞는 단어가 없습니다.',
    emptyBody: '검색어나 필터를 바꾸어 확인해보세요.',
    emptyAllTitle: '아직 학습한 단어가 없습니다.',
    emptyAllBody: '단어 중심 학습이나 복습을 시작하면 여기에 기록됩니다.',
    browse: '학습 번들 보기',
    resetFilters: '필터 초기화',
    previous: '이전',
    next: '다음',
    listen: '단어 듣기',
    level: '레벨',
    attempts: (c: number, i: number) => `정답 ${c} · 오답 ${i}`,
    levels: ['시작 전', '학습중', '익숙해지는 중', '익숙함', '숙련', '마스터'],
  },
  en: {
    learnHome: 'Learn Home',
    title: 'Words',
    description: 'See the proficiency and review status of the words you have studied.',
    startReview: 'Review now',
    total: 'Learned words',
    due: 'Review due',
    mastered: 'Mastered',
    accuracy: 'Overall accuracy',
    noAttempts: 'No attempts',
    distribution: 'Proficiency distribution',
    allWords: 'My words',
    result: (n: number) => `${n} words`,
    search: 'Search words or meanings',
    status: 'Status',
    pos: 'Part of speech',
    sort: 'Sort',
    statusAll: 'Status: All',
    posAll: 'POS: All',
    pinned: 'Pinned',
    hasMemo: 'Has memo',
    priority: 'Review priority',
    recent: 'Recently studied',
    mistakes: 'Most mistakes',
    alphabetical: 'Alphabetical',
    word: 'Word',
    proficiency: 'Proficiency',
    score: 'Accuracy',
    review: 'Review status',
    lastStudy: 'Last studied',
    colAudio: 'Audio',
    now: 'Review now',
    upcoming: 'Upcoming',
    complete: 'Mastered',
    notScheduled: 'Not scheduled',
    never: 'Not yet',
    details: 'Word details',
    usedForm: 'Used form',
    meaning: 'Meaning',
    examples: 'Example sentences',
    noExamples: 'No linked sentences yet.',
    close: 'Close',
    posLabel: 'POS',
    editMemo: 'Memo',
    memoPlaceholder: 'Add a learning note for this word.',
    save: 'Save',
    saving: 'Saving',
    saved: 'Saved',
    saveFailed: 'Could not save.',
    emptyTitle: 'No words match these filters.',
    emptyBody: 'Try another search or filter.',
    emptyAllTitle: 'No learned words yet.',
    emptyAllBody: 'Words will appear here after word-focused practice or review.',
    browse: 'Browse bundles',
    resetFilters: 'Reset filters',
    previous: 'Previous',
    next: 'Next',
    listen: 'Listen to word',
    level: 'Level',
    attempts: (c: number, i: number) => `${c} correct · ${i} incorrect`,
    levels: ['Not started', 'Learning', 'Getting familiar', 'Familiar', 'Advanced', 'Mastered'],
  },
};

export default function WordsProgressClient({
  initialData,
  usageDetails,
  language,
}: {
  initialData: { words: UserWordRecord[]; summary: UserWordsSummary };
  usageDetails: WordUsageDetail[];
  language: Language;
}) {
  const t = copy[language];
  const [words, setWords] = useState(initialData.words);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [pos, setPos] = useState('all');
  const [sort, setSort] = useState<SortKey>('priority');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [memoDraft, setMemoDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [playingId, setPlayingId] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const detailById = useMemo(() => new Map(usageDetails.map((item) => [item.word_id, item])), [usageDetails]);
  const selectedWord = selectedId ? words.find((word) => word.wordId === selectedId) || null : null;
  const selectedDetail = selectedId ? detailById.get(selectedId) || null : null;
  const posOptions = useMemo(() => Array.from(new Set(words.flatMap((word) => word.pos))).sort(), [words]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const playWordAudio = (word: UserWordRecord) => {
    const publicUrl = getPublicUrl(word.audioUrl);
    if (!publicUrl) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (playingId === word.wordId) {
      setPlayingId(null);
      return;
    }

    const audio = new Audio(publicUrl);
    audioRef.current = audio;
    setPlayingId(word.wordId);
    audio.onended = () => {
      if (audioRef.current === audio) setPlayingId(null);
    };
    audio.onerror = () => {
      if (audioRef.current === audio) setPlayingId(null);
    };
    audio.play().catch((error) => {
      console.error(error);
      if (audioRef.current === audio) setPlayingId(null);
    });
  };

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return words
      .filter(
        (word) =>
          !normalized ||
          [word.word, word.meaningKo, word.meaningEn].some((value) =>
            value?.toLocaleLowerCase().includes(normalized),
          ),
      )
      .filter((word) => pos === 'all' || word.pos.includes(pos))
      .filter((word) => matchesStatus(word, status))
      .sort((a, b) => compareWords(a, b, sort));
  }, [words, query, pos, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasActiveFilters = Boolean(query.trim()) || status !== 'all' || pos !== 'all' || sort !== 'priority';
  const distributionTotal = initialData.summary.levels.reduce((sum, count) => sum + count, 0);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const pages = new Set<number>([1, totalPages, safePage]);
    if (safePage > 1) pages.add(safePage - 1);
    if (safePage < totalPages) pages.add(safePage + 1);
    return Array.from(pages).sort((a, b) => a - b);
  }, [safePage, totalPages]);

  function updateFilter(callback: () => void) {
    callback();
    setPage(1);
  }

  function resetFilters() {
    setQuery('');
    setStatus('all');
    setPos('all');
    setSort('priority');
    setPage(1);
  }

  function openWord(word: UserWordRecord) {
    setSelectedId(word.wordId);
    setMemoDraft(word.memo || '');
    setSaveState('idle');
  }

  async function updateWord(wordId: number, update: { is_pinned?: boolean; memo?: string | null }) {
    const response = await fetch('/api/user-word-interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word_id: wordId, ...update }),
    });
    if (!response.ok) throw new Error('Update failed');
    setWords((current) =>
      current.map((word) =>
        word.wordId === wordId
          ? {
              ...word,
              isPinned: update.is_pinned ?? word.isPinned,
              memo: update.memo !== undefined ? update.memo : word.memo,
            }
          : word,
      ),
    );
  }

  async function togglePin(word: UserWordRecord) {
    const next = !word.isPinned;
    setWords((current) =>
      current.map((item) => (item.wordId === word.wordId ? { ...item, isPinned: next } : item)),
    );
    try {
      await updateWord(word.wordId, { is_pinned: next });
    } catch {
      setWords((current) =>
        current.map((item) => (item.wordId === word.wordId ? { ...item, isPinned: !next } : item)),
      );
    }
  }

  async function saveMemo() {
    if (!selectedWord) return;
    setSaveState('saving');
    try {
      await updateWord(selectedWord.wordId, { memo: memoDraft.trim() || null });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-0 pb-10 text-[#171717] dark:text-zinc-100 lg:px-2">
      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 overflow-x-clip rounded-none border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:grid-cols-[238px_minmax(0,1fr)] lg:rounded-xl lg:border">
        <ProgressSidebar language={language} activeIndex={1} />
        <ProgressMobileMenu language={language} activeIndex={1} />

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
              href="/learn/review/words?returnTo=/learn/progress/words"
              aria-disabled={initialData.summary.due === 0}
              className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
                initialData.summary.due > 0
                  ? 'bg-[#3f9657] hover:bg-[#2f7d4a]'
                  : 'pointer-events-none bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t.startReview}
              {initialData.summary.due > 0 && ` (${initialData.summary.due})`}
            </Link>
          </header>

          {/* Compact Interactive KPI Summary Cards */}
          <section className="mt-6 grid grid-cols-2 gap-3 lg:mt-8 xl:grid-cols-4">
            <SummaryItem
              icon={BookOpen}
              label={t.total}
              value={initialData.summary.total}
              tone="green"
              active={status === 'all'}
              onClick={() => updateFilter(() => setStatus('all'))}
            />
            <SummaryItem
              icon={Clock3}
              label={t.due}
              value={initialData.summary.due}
              tone="coral"
              active={status === 'due'}
              onClick={() => updateFilter(() => setStatus((prev) => (prev === 'due' ? 'all' : 'due')))}
            />
            <SummaryItem
              icon={CheckCircle2}
              label={t.mastered}
              value={initialData.summary.mastered}
              tone="blue"
              active={status === 'mastered'}
              onClick={() => updateFilter(() => setStatus((prev) => (prev === 'mastered' ? 'all' : 'mastered')))}
            />
            <SummaryItem
              icon={Target}
              label={t.accuracy}
              helper={t.attempts(initialData.summary.correct, initialData.summary.incorrect)}
              value={initialData.summary.accuracy === null ? t.noAttempts : `${initialData.summary.accuracy}%`}
              tone="amber"
            />
          </section>

          {/* Proficiency Distribution Card */}
          <section className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/40 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{t.distribution}</h2>
              <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                {t.attempts(initialData.summary.correct, initialData.summary.incorrect)}
              </span>
            </div>

            {distributionTotal > 0 && (
              <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800" aria-hidden="true">
                {initialData.summary.levels.map((count, level) =>
                  count > 0 ? (
                    <div
                      key={level}
                      className={`h-full transition-all ${LEVEL_BAR_COLORS[level]}`}
                      style={{ width: `${(count / distributionTotal) * 100}%` }}
                      title={`${t.level} ${level} (${t.levels[level]}): ${count}`}
                    />
                  ) : null,
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {initialData.summary.levels.map((count, level) => {
                const levelStatus = statusForLevel(level);
                const active = status === levelStatus;
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateFilter(() => setStatus((prev) => (prev === levelStatus ? 'all' : levelStatus)))
                    }
                    className={`min-w-0 rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#3f9657] bg-[#eef8ef] dark:border-emerald-600 dark:bg-emerald-950/40'
                        : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${LEVEL_DOT_COLORS[level]}`} aria-hidden="true" />
                      <span className="text-lg font-black tabular-nums leading-none text-zinc-900 dark:text-white">
                        {count}
                      </span>
                    </div>
                    <span
                      className={`mt-1.5 block truncate text-[11px] font-semibold ${
                        active ? 'text-[#2f7f45] dark:text-emerald-300' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {`Lv.${level} · ${t.levels[level]}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* List & Filters */}
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">{t.allWords}</h2>
                <span className="text-sm font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
                  {t.result(filtered.length)}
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

            <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center">
              <label className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  value={query}
                  onChange={(event) => updateFilter(() => setQuery(event.target.value))}
                  placeholder={t.search}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/15 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:shrink-0">
                <div className="lg:w-44">
                  <Select
                    value={selectValueForStatus(status)}
                    onChange={(value) => updateFilter(() => setStatus(value as StatusFilter))}
                    label={t.status}
                    options={statusOptions(t)}
                  />
                </div>
                <div className="lg:w-36">
                  <Select
                    value={pos}
                    onChange={(value) => updateFilter(() => setPos(value))}
                    label={t.pos}
                    options={[
                      { value: 'all', label: t.posAll },
                      ...posOptions.map((value) => ({ value, label: value })),
                    ]}
                  />
                </div>
                <div className="lg:w-36">
                  <Select
                    icon={ArrowUpDown}
                    value={sort}
                    onChange={(value) => updateFilter(() => setSort(value as SortKey))}
                    label={t.sort}
                    options={[
                      { value: 'priority', label: t.priority },
                      { value: 'recent', label: t.recent },
                      { value: 'mistakes', label: t.mistakes },
                      { value: 'alphabetical', label: t.alphabetical },
                    ]}
                  />
                </div>
              </div>
            </div>

            {visible.length > 0 ? (
              <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="hidden items-center gap-3 border-b border-zinc-200 bg-zinc-50/80 px-4 py-2.5 text-[11px] font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 lg:flex">
                  <span className="w-9 shrink-0" />
                  <span className="min-w-0 flex-1">{t.word}</span>
                  <span className="w-32 shrink-0">{t.proficiency}</span>
                  <span className="w-16 shrink-0 text-right">{t.score}</span>
                  <span className="w-28 shrink-0">{t.review}</span>
                  <span className="w-20 shrink-0">{t.lastStudy}</span>
                  <span className="w-9 shrink-0 text-center">{t.colAudio}</span>
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visible.map((word) => (
                    <WordRow
                      key={word.wordId}
                      word={word}
                      language={language}
                      t={t}
                      isPlaying={playingId === word.wordId}
                      onPlayAudio={() => playWordAudio(word)}
                      onOpen={() => openWord(word)}
                      onTogglePin={() => togglePin(word)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState hasAny={words.length > 0} t={t} onReset={resetFilters} />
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

      {selectedWord && selectedDetail && (
        <>
          <WordInfoSheet
            selectedWord={selectedDetail}
            selectedMapping={null}
            language={language}
            copy={{
              words: t.allWords,
              sheetTitle: t.details,
              usedForm: t.usedForm,
              meaning: t.meaning,
              examples: t.examples,
              noExamples: t.noExamples,
              close: t.close,
              pos: t.posLabel,
            }}
            onClose={() => setSelectedId(null)}
          />
          <div className="fixed bottom-0 right-0 z-[61] w-full border-t border-zinc-200 bg-white px-5 py-4 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 md:w-[420px]">
            <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400">{t.editMemo}</label>
            <div className="mt-2 flex gap-2">
              <input
                value={memoDraft}
                maxLength={1000}
                onChange={(event) => {
                  setMemoDraft(event.target.value);
                  setSaveState('idle');
                }}
                placeholder={t.memoPlaceholder}
                className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/15 dark:border-zinc-700 dark:bg-zinc-900"
              />
              <button
                type="button"
                disabled={saveState === 'saving'}
                onClick={saveMemo}
                className="h-10 rounded-xl bg-[#3f9657] px-4 text-sm font-bold text-white transition hover:bg-[#2f7d4a] disabled:opacity-60"
              >
                {saveState === 'saving' ? t.saving : t.save}
              </button>
            </div>
            {saveState === 'saved' && <p className="mt-1.5 text-xs font-semibold text-[#2f7d4a] dark:text-emerald-400">{t.saved}</p>}
            {saveState === 'error' && <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">{t.saveFailed}</p>}
          </div>
        </>
      )}
    </main>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  value,
  tone,
  helper,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  tone: 'green' | 'coral' | 'blue' | 'amber';
  helper?: string;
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
      {helper && <p className="mt-1 text-[11px] font-medium tabular-nums text-zinc-400 dark:text-zinc-500">{helper}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`${baseClass} hover:border-[#9ccfac] dark:hover:border-emerald-700`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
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

function WordRow({
  word,
  language,
  t,
  isPlaying,
  onPlayAudio,
  onOpen,
  onTogglePin,
}: {
  word: UserWordRecord;
  language: Language;
  t: typeof copy.ko;
  isPlaying: boolean;
  onPlayAudio: () => void;
  onOpen: () => void;
  onTogglePin: () => void;
}) {
  const attempts = word.correctCount + word.incorrectCount;
  const accuracy = attempts ? Math.round((word.correctCount / attempts) * 100) : null;
  const meaning = (language === 'en' ? word.meaningEn : word.meaningKo) || word.meaningKo || word.meaningEn;

  return (
    <div className="px-3 py-3.5 transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 sm:px-4 lg:flex lg:items-center lg:gap-3">
      <div className="flex items-start gap-3 lg:min-w-0 lg:flex-1 lg:items-center">
        <button
          type="button"
          onClick={onTogglePin}
          aria-label={t.pinned}
          title={t.pinned}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
            word.isPinned ? 'text-[#2f7d4a] dark:text-emerald-400' : 'text-zinc-300 hover:text-zinc-500 dark:text-zinc-700'
          }`}
        >
          <Bookmark className={`h-4 w-4 ${word.isPinned ? 'fill-current' : ''}`} />
        </button>

        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left focus:outline-none">
          <span className="block truncate font-bold text-zinc-900 dark:text-zinc-100">{word.word}</span>
          <span className="mt-0.5 block truncate text-sm text-zinc-500 dark:text-zinc-400">
            {meaning || '—'}
            {word.pos.length ? ` · ${word.pos.join(', ')}` : ''}
          </span>
          {word.memo && (
            <span className="mt-1 block truncate text-xs font-semibold text-[#2f7f45] dark:text-emerald-300">
              {word.memo}
            </span>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 lg:hidden">
            <LevelBadge level={word.proficiencyLevel} label={t.levels[word.proficiencyLevel]} />
            <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
              {accuracy === null ? '—' : `${accuracy}%`} · {reviewLabel(word, language, t)}
            </span>
          </div>
        </button>

        <AudioButton
          disabled={!getPublicUrl(word.audioUrl)}
          isPlaying={isPlaying}
          onClick={onPlayAudio}
          label={t.listen}
          className="shrink-0 lg:hidden"
        />
      </div>

      <div className="hidden w-32 shrink-0 lg:block">
        <LevelBadge level={word.proficiencyLevel} label={t.levels[word.proficiencyLevel]} />
      </div>

      <span className="hidden w-16 shrink-0 text-right text-sm font-bold tabular-nums text-zinc-700 dark:text-zinc-200 lg:block">
        {accuracy === null ? '—' : `${accuracy}%`}
      </span>
      <span
        className={`hidden w-28 shrink-0 text-sm lg:block ${
          word.isReviewDue
            ? 'font-bold text-[#d9573b] dark:text-orange-300'
            : 'font-medium text-zinc-500 dark:text-zinc-400'
        }`}
      >
        {reviewLabel(word, language, t)}
      </span>
      <span className="hidden w-20 shrink-0 text-xs tabular-nums text-zinc-500 dark:text-zinc-400 lg:block">
        {formatDate(word.lastReviewedAt, language, t.never)}
      </span>
      <AudioButton
        disabled={!getPublicUrl(word.audioUrl)}
        isPlaying={isPlaying}
        onClick={onPlayAudio}
        label={t.listen}
        className="hidden w-9 shrink-0 lg:flex"
      />
    </div>
  );
}

function AudioButton({
  disabled,
  isPlaying,
  onClick,
  label,
  className,
}: {
  disabled: boolean;
  isPlaying: boolean;
  onClick: () => void;
  label: string;
  className: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-pressed={isPlaying}
      title={label}
      className={`${className} h-9 w-9 items-center justify-center rounded-lg transition disabled:opacity-25 ${
        isPlaying
          ? 'bg-[#eef8ef] text-[#2f7f45] dark:bg-emerald-950/60 dark:text-emerald-300'
          : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
      }`}
    >
      <Volume2 className="h-4 w-4" />
    </button>
  );
}

function LevelBadge({ level, label }: { level: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
      <span className={`h-1.5 w-1.5 rounded-full ${LEVEL_DOT_COLORS[level] ?? 'bg-zinc-400'}`} aria-hidden="true" />
      <span className="tabular-nums">{`Lv.${level}`}</span>
      <span className="hidden text-zinc-500 dark:text-zinc-400 xl:inline">{label}</span>
    </span>
  );
}

function EmptyState({
  hasAny,
  t,
  onReset,
}: {
  hasAny: boolean;
  t: typeof copy.ko;
  onReset: () => void;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-5 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
      <BookOpen className="mx-auto h-7 w-7 text-zinc-400" />
      <h3 className="mt-3 font-bold">{hasAny ? t.emptyTitle : t.emptyAllTitle}</h3>
      <p className="mt-2 text-sm text-zinc-500">{hasAny ? t.emptyBody : t.emptyAllBody}</p>
      {hasAny ? (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="h-4 w-4" />
          {t.resetFilters}
        </button>
      ) : (
        <Link
          href="/bundles"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2f7d4a]"
        >
          {t.browse}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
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
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
    >
      {children}
    </button>
  );
}

function matchesStatus(word: UserWordRecord, status: StatusFilter) {
  if (status === 'all') return true;
  if (status === 'due') return word.isReviewDue;
  if (status === 'pinned') return word.isPinned;
  if (status === 'memo') return Boolean(word.memo);
  if (status.startsWith('level-')) return word.proficiencyLevel === Number(status.slice(6));
  return getStatus(word.proficiencyLevel) === status;
}

function selectValueForStatus(status: StatusFilter) {
  if (status === 'learning') return 'level-1';
  if (status === 'almost-mastered') return 'level-4';
  if (status === 'mastered') return 'level-5';
  return status;
}

function getStatus(level: number): UserWordStatus {
  if (level <= 0) return 'unstarted';
  if (level === 1) return 'learning';
  if (level <= 3) return 'familiar';
  if (level === 4) return 'almost-mastered';
  return 'mastered';
}

function statusForLevel(level: number): StatusFilter {
  return `level-${level}`;
}

function compareWords(a: UserWordRecord, b: UserWordRecord, sort: SortKey) {
  if (sort === 'alphabetical') return a.word.localeCompare(b.word);
  if (sort === 'mistakes') return b.incorrectCount - a.incorrectCount || a.proficiencyLevel - b.proficiencyLevel;
  if (sort === 'recent') return dateValue(b.lastReviewedAt) - dateValue(a.lastReviewedAt);
  return (
    Number(b.isReviewDue) - Number(a.isReviewDue) ||
    a.proficiencyLevel - b.proficiencyLevel ||
    b.incorrectCount - a.incorrectCount ||
    dateValue(a.lastReviewedAt) - dateValue(b.lastReviewedAt)
  );
}

function dateValue(value: string | null) {
  return value ? new Date(value).getTime() || 0 : 0;
}

function reviewLabel(word: UserWordRecord, language: Language, t: typeof copy.ko) {
  if (word.proficiencyLevel === 5) return t.complete;
  if (word.proficiencyLevel === 0) return t.notScheduled;
  if (word.isReviewDue) return t.now;
  return word.nextReviewAt ? `${t.upcoming} · ${formatDate(word.nextReviewAt, language, '')}` : t.notScheduled;
}

function formatDate(value: string | null, language: Language, fallback: string) {
  if (!value) return fallback;
  return new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

function statusOptions(t: typeof copy.ko) {
  return [
    { value: 'all', label: t.statusAll },
    { value: 'due', label: t.due },
    { value: 'level-0', label: `Lv.0 · ${t.levels[0]}` },
    { value: 'level-1', label: `Lv.1 · ${t.levels[1]}` },
    { value: 'level-2', label: `Lv.2 · ${t.levels[2]}` },
    { value: 'level-3', label: `Lv.3 · ${t.levels[3]}` },
    { value: 'level-4', label: `Lv.4 · ${t.levels[4]}` },
    { value: 'level-5', label: `Lv.5 · ${t.levels[5]}` },
    { value: 'pinned', label: t.pinned },
    { value: 'memo', label: t.hasMemo },
  ];
}

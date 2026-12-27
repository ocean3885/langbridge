'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Home,
  MessageSquareText,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import ProgressMobileMenu from '../ProgressMobileMenu';
import ProgressSidebar from '../ProgressSidebar';
import type { UserSentenceRecord, UserSentencesSummary } from '@/lib/supabase/services/user-sentences';
import { getPublicUrl } from '@/lib/utils';

type Language = 'ko' | 'en';
type StatusFilter = 'all' | 'due' | 'pinned' | 'memo' | 'learning' | 'familiar' | 'almost-mastered' | 'mastered' | `level-${number}`;
type SortKey = 'priority' | 'recent' | 'mistakes' | 'alphabetical';
const PAGE_SIZE = 15;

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
    title: '학습 문장',
    description: '학습한 문장의 숙련도와 복습 상태를 확인하세요.',
    startReview: '복습하기',
    total: '학습한 문장',
    due: '복습 필요',
    mastered: '마스터한 문장',
    accuracy: '전체 정확도',
    noAttempts: '기록 없음',
    distribution: '숙련도 분포',
    attempts: (c: number, i: number) => `정답 ${c} · 오답 ${i}`,
    level: '레벨',
    levels: ['시작 전', '학습중', '익숙해지는 중', '익숙함', '숙련', '마스터'],
    mySentences: '내 문장',
    results: (n: number) => `${n}개 문장`,
    search: '문장이나 번역 검색',
    status: '상태',
    sort: '정렬',
    statusAll: '상태: 전체',
    pinned: '핀한 문장',
    hasMemo: '메모 있음',
    priority: '복습 우선',
    recent: '최근 학습',
    mistakes: '오답 많은 순',
    alphabetical: '문장순',
    colSentence: '문장',
    colReview: '복습 상태',
    colAccuracy: '정답률',
    colAudio: '듣기',
    now: '지금 복습',
    upcoming: '예정',
    complete: '마스터',
    notScheduled: '일정 없음',
    never: '아직 없음',
    listen: '문장 듣기',
    details: '문장 상세',
    proficiency: '숙련도',
    correct: '정답',
    incorrect: '오답',
    streak: '연속 정답',
    lastStudy: '마지막 학습',
    nextReview: '다음 복습',
    bundles: '연결된 번들',
    keyWords: '핵심 단어',
    noBundles: '연결된 번들이 없습니다.',
    noWords: '연결된 단어가 없습니다.',
    memo: '학습 메모',
    memoPlaceholder: '이 문장에 대한 학습 메모를 남겨보세요.',
    save: '저장',
    saving: '저장 중',
    saved: '저장됨',
    saveFailed: '저장하지 못했습니다.',
    close: '닫기',
    emptyTitle: '조건에 맞는 문장이 없습니다.',
    emptyBody: '검색어나 필터를 바꾸어 확인해보세요.',
    emptyAllTitle: '아직 학습한 문장이 없습니다.',
    emptyAllBody: '문장 학습이나 문제풀이를 시작하면 여기에 기록됩니다.',
    browse: '학습 번들 보기',
    resetFilters: '필터 초기화',
    previous: '이전',
    next: '다음',
  },
  en: {
    learnHome: 'Learn Home',
    title: 'Sentences',
    description: 'See the proficiency and review status of the sentences you have studied.',
    startReview: 'Review now',
    total: 'Learned sentences',
    due: 'Review due',
    mastered: 'Mastered',
    accuracy: 'Overall accuracy',
    noAttempts: 'No attempts',
    distribution: 'Proficiency distribution',
    attempts: (c: number, i: number) => `${c} correct · ${i} incorrect`,
    level: 'Level',
    levels: ['Not started', 'Learning', 'Getting familiar', 'Familiar', 'Advanced', 'Mastered'],
    mySentences: 'My sentences',
    results: (n: number) => `${n} sentences`,
    search: 'Search sentences or translations',
    status: 'Status',
    sort: 'Sort',
    statusAll: 'Status: All',
    pinned: 'Pinned',
    hasMemo: 'Has memo',
    priority: 'Review priority',
    recent: 'Recently studied',
    mistakes: 'Most mistakes',
    alphabetical: 'Sentence order',
    colSentence: 'Sentence',
    colReview: 'Review',
    colAccuracy: 'Accuracy',
    colAudio: 'Audio',
    now: 'Review now',
    upcoming: 'Upcoming',
    complete: 'Mastered',
    notScheduled: 'Not scheduled',
    never: 'Not yet',
    listen: 'Listen to sentence',
    details: 'Sentence details',
    proficiency: 'Proficiency',
    correct: 'Correct',
    incorrect: 'Incorrect',
    streak: 'Correct streak',
    lastStudy: 'Last studied',
    nextReview: 'Next review',
    bundles: 'Linked bundles',
    keyWords: 'Key words',
    noBundles: 'No linked bundles.',
    noWords: 'No linked words.',
    memo: 'Learning memo',
    memoPlaceholder: 'Add a learning note for this sentence.',
    save: 'Save',
    saving: 'Saving',
    saved: 'Saved',
    saveFailed: 'Could not save.',
    close: 'Close',
    emptyTitle: 'No sentences match these filters.',
    emptyBody: 'Try another search or filter.',
    emptyAllTitle: 'No learned sentences yet.',
    emptyAllBody: 'Sentences will appear here after study or practice.',
    browse: 'Browse bundles',
    resetFilters: 'Reset filters',
    previous: 'Previous',
    next: 'Next',
  },
};

export default function SentencesProgressClient({
  initialData,
  language,
}: {
  initialData: { sentences: UserSentenceRecord[]; summary: UserSentencesSummary };
  language: Language;
}) {
  const t = copy[language];
  const [sentences, setSentences] = useState(initialData.sentences);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('priority');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [memoDraft, setMemoDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [playingId, setPlayingId] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selected = selectedId ? sentences.find((item) => item.sentenceId === selectedId) || null : null;

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const playSentenceAudio = (item: UserSentenceRecord) => {
    const publicUrl = getPublicUrl(item.audioUrl);
    if (!publicUrl) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (playingId === item.sentenceId) {
      setPlayingId(null);
      return;
    }

    const audio = new Audio(publicUrl);
    audioRef.current = audio;
    setPlayingId(item.sentenceId);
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
    return sentences
      .filter(
        (item) =>
          !normalized ||
          [item.sentence, item.translation, item.translationEn].some((value) =>
            value?.toLocaleLowerCase().includes(normalized),
          ),
      )
      .filter((item) => matchesStatus(item, status))
      .sort((a, b) => compareSentences(a, b, sort));
  }, [sentences, query, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasActiveFilters = Boolean(query.trim()) || status !== 'all' || sort !== 'priority';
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

  function applyFilter(callback: () => void) {
    callback();
    setPage(1);
  }

  function resetFilters() {
    setQuery('');
    setStatus('all');
    setSort('priority');
    setPage(1);
  }

  function openSentence(item: UserSentenceRecord) {
    setSelectedId(item.sentenceId);
    setMemoDraft(item.memo || '');
    setSaveState('idle');
  }

  async function updateSentence(sentenceId: number, update: { is_pinned?: boolean; memo?: string | null }) {
    const response = await fetch('/api/user-interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sentence_id: sentenceId, ...update }),
    });
    if (!response.ok) throw new Error('Update failed');
    setSentences((current) =>
      current.map((item) =>
        item.sentenceId === sentenceId
          ? {
              ...item,
              isPinned: update.is_pinned ?? item.isPinned,
              memo: update.memo !== undefined ? update.memo : item.memo,
            }
          : item,
      ),
    );
  }

  async function togglePin(item: UserSentenceRecord) {
    const next = !item.isPinned;
    setSentences((current) =>
      current.map((row) => (row.sentenceId === item.sentenceId ? { ...row, isPinned: next } : row)),
    );
    try {
      await updateSentence(item.sentenceId, { is_pinned: next });
    } catch {
      setSentences((current) =>
        current.map((row) => (row.sentenceId === item.sentenceId ? { ...row, isPinned: !next } : row)),
      );
    }
  }

  async function saveMemo() {
    if (!selected) return;
    setSaveState('saving');
    try {
      await updateSentence(selected.sentenceId, { memo: memoDraft.trim() || null });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-0 pb-10 text-[#171717] dark:text-zinc-100 lg:px-2">
      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 overflow-x-clip rounded-none border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:grid-cols-[238px_minmax(0,1fr)] lg:rounded-xl lg:border">
        <ProgressSidebar language={language} activeIndex={2} />
        <ProgressMobileMenu language={language} activeIndex={2} />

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
              href="/learn/review/sentences?returnTo=/learn/progress/sentences"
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
              icon={MessageSquareText}
              label={t.total}
              value={initialData.summary.total}
              tone="green"
              active={status === 'all'}
              onClick={() => applyFilter(() => setStatus('all'))}
            />
            <SummaryItem
              icon={Clock3}
              label={t.due}
              value={initialData.summary.due}
              tone="coral"
              active={status === 'due'}
              onClick={() => applyFilter(() => setStatus((prev) => (prev === 'due' ? 'all' : 'due')))}
            />
            <SummaryItem
              icon={CheckCircle2}
              label={t.mastered}
              value={initialData.summary.mastered}
              tone="blue"
              active={status === 'mastered'}
              onClick={() => applyFilter(() => setStatus((prev) => (prev === 'mastered' ? 'all' : 'mastered')))}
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
                const levelStatus = `level-${level}` as StatusFilter;
                const active = status === levelStatus;
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      applyFilter(() => setStatus((prev) => (prev === levelStatus ? 'all' : levelStatus)))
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
                <h2 className="text-xl font-bold tracking-tight">{t.mySentences}</h2>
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

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1fr)_180px_160px]">
              <label className="relative sm:col-span-2 lg:col-auto">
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
              <Select
                value={selectValueForStatus(status)}
                onChange={(value) => applyFilter(() => setStatus(value as StatusFilter))}
                label={t.status}
                options={statusOptions(t)}
              />
              <Select
                icon={ArrowUpDown}
                value={sort}
                onChange={(value) => applyFilter(() => setSort(value as SortKey))}
                label={t.sort}
                options={[
                  { value: 'priority', label: t.priority },
                  { value: 'recent', label: t.recent },
                  { value: 'mistakes', label: t.mistakes },
                  { value: 'alphabetical', label: t.alphabetical },
                ]}
              />
            </div>

            {visible.length ? (
              <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="hidden grid-cols-[40px_minmax(0,1fr)_130px_84px_40px] items-center gap-3 border-b border-zinc-200 bg-zinc-50/80 px-4 py-2.5 text-[11px] font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 lg:grid">
                  <span />
                  <span>{t.colSentence}</span>
                  <span>{t.colReview}</span>
                  <span className="text-right">{t.colAccuracy}</span>
                  <span className="text-center">{t.colAudio}</span>
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visible.map((item) => (
                    <SentenceRow
                      key={item.sentenceId}
                      item={item}
                      language={language}
                      t={t}
                      isPlaying={playingId === item.sentenceId}
                      onPlayAudio={() => playSentenceAudio(item)}
                      onOpen={() => openSentence(item)}
                      onTogglePin={() => togglePin(item)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState hasAny={sentences.length > 0} t={t} onReset={resetFilters} />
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

      {selected && (
        <SentenceSheet
          item={selected}
          language={language}
          t={t}
          isPlaying={playingId === selected.sentenceId}
          onPlayAudio={() => playSentenceAudio(selected)}
          memoDraft={memoDraft}
          setMemoDraft={(value) => {
            setMemoDraft(value);
            setSaveState('idle');
          }}
          saveState={saveState}
          onSave={saveMemo}
          onClose={() => setSelectedId(null)}
        />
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

function SentenceRow({
  item,
  language,
  t,
  isPlaying,
  onPlayAudio,
  onOpen,
  onTogglePin,
}: {
  item: UserSentenceRecord;
  language: Language;
  t: typeof copy.ko;
  isPlaying: boolean;
  onPlayAudio: () => void;
  onOpen: () => void;
  onTogglePin: () => void;
}) {
  const translation = (language === 'en' ? item.translationEn : item.translation) || item.translation || item.translationEn || '—';
  const attempts = item.correctCount + item.incorrectCount;
  const accuracy = attempts ? Math.round((item.correctCount / attempts) * 100) : null;
  const bundle = item.bundleTitles[0];

  return (
    <article className="grid grid-cols-[36px_minmax(0,1fr)_36px] gap-3 px-3 py-4 transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 sm:px-4 lg:grid-cols-[40px_minmax(0,1fr)_130px_84px_40px] lg:items-center">
      <button
        type="button"
        onClick={onTogglePin}
        aria-label={t.pinned}
        title={t.pinned}
        className={`flex h-9 w-9 items-center justify-center rounded-lg transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
          item.isPinned ? 'text-[#2f7d4a] dark:text-emerald-400' : 'text-zinc-300 hover:text-zinc-500 dark:text-zinc-700'
        }`}
      >
        <Bookmark className={`h-4 w-4 ${item.isPinned ? 'fill-current' : ''}`} />
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 text-left focus:outline-none">
        <span className="block text-[15px] font-bold leading-6 text-zinc-900 dark:text-zinc-100 sm:text-base">
          {item.sentence}
        </span>
        <span className="mt-1 block text-sm leading-5 text-zinc-500 dark:text-zinc-400">{translation}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <span className={`h-1.5 w-1.5 rounded-full ${LEVEL_DOT_COLORS[item.proficiencyLevel] ?? 'bg-zinc-400'}`} aria-hidden="true" />
            {`Lv.${item.proficiencyLevel} · ${t.levels[item.proficiencyLevel]}`}
          </span>
          {bundle && (
            <span className="font-medium text-zinc-500 dark:text-zinc-400">
              {language === 'en' ? bundle.titleEn || bundle.title : bundle.title}
            </span>
          )}
          {item.memo && <span className="max-w-xs truncate font-semibold text-[#2f7f45] dark:text-emerald-300">{item.memo}</span>}
        </span>
      </button>

      <AudioButton
        disabled={!getPublicUrl(item.audioUrl)}
        isPlaying={isPlaying}
        onClick={onPlayAudio}
        label={t.listen}
        className="lg:hidden"
      />

      <div className="col-start-2 flex items-center gap-3 text-xs lg:col-auto lg:block lg:text-sm">
        <span
          className={
            item.isReviewDue
              ? 'font-bold text-[#d9573b] dark:text-orange-300'
              : 'font-medium text-zinc-500 dark:text-zinc-400'
          }
        >
          {reviewLabel(item, language, t)}
        </span>
        <span className="font-semibold tabular-nums text-zinc-600 dark:text-zinc-300 lg:hidden">
          {accuracy === null ? '—' : `${accuracy}%`}
        </span>
      </div>

      <span className="hidden text-right text-sm font-bold tabular-nums text-zinc-700 dark:text-zinc-200 lg:block">
        {accuracy === null ? '—' : `${accuracy}%`}
      </span>

      <AudioButton
        disabled={!getPublicUrl(item.audioUrl)}
        isPlaying={isPlaying}
        onClick={onPlayAudio}
        label={t.listen}
        className="hidden lg:flex"
      />
    </article>
  );
}

function SentenceSheet({
  item,
  language,
  t,
  isPlaying,
  onPlayAudio,
  memoDraft,
  setMemoDraft,
  saveState,
  onSave,
  onClose,
}: {
  item: UserSentenceRecord;
  language: Language;
  t: typeof copy.ko;
  isPlaying: boolean;
  onPlayAudio: () => void;
  memoDraft: string;
  setMemoDraft: (value: string) => void;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onSave: () => void;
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

  const translation = (language === 'en' ? item.translationEn : item.translation) || item.translation || item.translationEn;
  const hasAudio = Boolean(getPublicUrl(item.audioUrl));

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <button
        type="button"
        onClick={onClose}
        aria-label={t.close}
        className="absolute inset-0 h-full w-full bg-black/40 backdrop-blur-[2px]"
      />
      <aside className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-full md:max-h-none md:w-[460px] md:rounded-none md:border-y-0 md:border-r-0">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-200 px-5 py-5 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold text-[#2f7d4a] dark:text-emerald-400">{t.details}</p>
              {hasAudio && (
                <button
                  type="button"
                  onClick={onPlayAudio}
                  aria-label={t.listen}
                  title={t.listen}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                    isPlaying
                      ? 'bg-[#3f9657] text-white'
                      : 'bg-[#eef8ef] text-[#2f7f45] hover:bg-[#dff1e5] dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                  {t.listen}
                </button>
              )}
            </div>
            <h2 className="mt-2 text-xl font-bold leading-8 text-zinc-950 dark:text-white">{item.sentence}</h2>
            {translation && <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">{translation}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-2 gap-x-5 gap-y-4 border-b border-zinc-200 pb-5 text-sm dark:border-zinc-800">
            <Detail label={t.proficiency} value={`${t.level} ${item.proficiencyLevel} · ${t.levels[item.proficiencyLevel]}`} />
            <Detail label={t.lastStudy} value={formatDate(item.lastReviewedAt, language, t.never)} />
            <Detail label={t.correct} value={String(item.correctCount)} />
            <Detail label={t.incorrect} value={String(item.incorrectCount)} />
            <Detail label={t.streak} value={String(item.streakCount)} />
            <Detail
              label={t.nextReview}
              value={item.nextReviewAt ? formatDate(item.nextReviewAt, language, t.notScheduled) : t.notScheduled}
            />
          </div>

          <DetailSection title={t.bundles}>
            {item.bundleTitles.length ? (
              <div className="flex flex-wrap gap-2">
                {item.bundleTitles.map((bundle) => (
                  <Link
                    key={bundle.id}
                    href={`/bundles/${bundle.id}`}
                    className="rounded-xl bg-zinc-100 px-3 py-2 text-sm font-semibold transition hover:bg-[#eef8ef] hover:text-[#2f7f45] dark:bg-zinc-800 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                  >
                    {language === 'en' ? bundle.titleEn || bundle.title : bundle.title}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">{t.noBundles}</p>
            )}
          </DetailSection>

          <DetailSection title={t.keyWords}>
            {item.words.length ? (
              <div className="flex flex-wrap gap-2">
                {item.words.map((word) => (
                  <span
                    key={word.id}
                    className="rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"
                  >
                    {word.usedAs || word.word}
                    <span className="ml-1 text-zinc-400">
                      · {(language === 'en' ? word.meaningEn : word.meaningKo) || word.meaningKo || word.meaningEn}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">{t.noWords}</p>
            )}
          </DetailSection>
        </div>

        <div className="shrink-0 border-t border-zinc-200 bg-white px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950">
          <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400">{t.memo}</label>
          <div className="mt-2 flex gap-2">
            <input
              value={memoDraft}
              maxLength={1000}
              onChange={(event) => setMemoDraft(event.target.value)}
              placeholder={t.memoPlaceholder}
              className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/15 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="button"
              onClick={onSave}
              disabled={saveState === 'saving'}
              className="h-10 rounded-xl bg-[#3f9657] px-4 text-sm font-bold text-white transition hover:bg-[#2f7d4a] disabled:opacity-60"
            >
              {saveState === 'saving' ? t.saving : t.save}
            </button>
          </div>
          {saveState === 'saved' && <p className="mt-1.5 text-xs font-semibold text-[#2f7d4a] dark:text-emerald-400">{t.saved}</p>}
          {saveState === 'error' && <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">{t.saveFailed}</p>}
        </div>
      </aside>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-zinc-400">{label}</dt>
      <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="mb-3 text-sm font-bold">{title}</h3>
      {children}
    </section>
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
      <MessageSquareText className="mx-auto h-7 w-7 text-zinc-400" />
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
          className="mt-5 inline-flex rounded-full bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2f7d4a]"
        >
          {t.browse}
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
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
    >
      {children}
    </button>
  );
}

function matchesStatus(item: UserSentenceRecord, status: StatusFilter) {
  if (status === 'all') return true;
  if (status === 'due') return item.isReviewDue;
  if (status === 'pinned') return item.isPinned;
  if (status === 'memo') return Boolean(item.memo);
  if (status.startsWith('level-')) return item.proficiencyLevel === Number(status.slice(6));
  if (status === 'learning') return item.proficiencyLevel === 1;
  if (status === 'familiar') return item.proficiencyLevel >= 2 && item.proficiencyLevel <= 3;
  if (status === 'almost-mastered') return item.proficiencyLevel === 4;
  return item.proficiencyLevel === 5;
}

function selectValueForStatus(status: StatusFilter) {
  if (status === 'learning') return 'level-1';
  if (status === 'almost-mastered') return 'level-4';
  if (status === 'mastered') return 'level-5';
  return status;
}

function compareSentences(a: UserSentenceRecord, b: UserSentenceRecord, sort: SortKey) {
  if (sort === 'alphabetical') return a.sentence.localeCompare(b.sentence);
  if (sort === 'mistakes') return b.incorrectCount - a.incorrectCount || a.proficiencyLevel - b.proficiencyLevel;
  if (sort === 'recent') return dateValue(b.lastReviewedAt) - dateValue(a.lastReviewedAt);
  return (
    Number(b.isReviewDue) - Number(a.isReviewDue) ||
    a.proficiencyLevel - b.proficiencyLevel ||
    b.incorrectCount - a.incorrectCount ||
    dateValue(a.lastReviewedAt) - dateValue(b.lastReviewedAt)
  );
}

function reviewLabel(item: UserSentenceRecord, language: Language, t: typeof copy.ko) {
  if (item.proficiencyLevel === 5) return t.complete;
  if (!item.proficiencyLevel) return t.notScheduled;
  if (item.isReviewDue) return t.now;
  return item.nextReviewAt ? `${t.upcoming} · ${formatDate(item.nextReviewAt, language, '')}` : t.notScheduled;
}

function dateValue(value: string | null) {
  return value ? new Date(value).getTime() || 0 : 0;
}

function formatDate(value: string | null, language: Language, fallback: string) {
  if (!value) return fallback;
  return new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en-US', {
    year: 'numeric',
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

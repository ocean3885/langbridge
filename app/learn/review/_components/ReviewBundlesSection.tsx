'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  MessagesSquare,
  Sparkles,
} from 'lucide-react';
import type { ReviewDueBundle } from '@/lib/supabase/services/learning-review';

type BundleFilter = 'all' | 'incorrect' | 'sentences' | 'words';

interface ReviewBundlesSectionProps {
  bundles: ReviewDueBundle[];
  language: 'ko' | 'en';
}

const INITIAL_VISIBLE_COUNT = 4;

export default function ReviewBundlesSection({ bundles, language }: ReviewBundlesSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<BundleFilter>('all');
  const ko = language === 'ko';

  const filterCounts = useMemo(() => {
    const counts = {
      all: bundles.length,
      incorrect: 0,
      sentences: 0,
      words: 0,
    };
    for (const bundle of bundles) {
      if (bundle.hasIncorrect) counts.incorrect += 1;
      if (bundle.availableSentences > 0) counts.sentences += 1;
      if (bundle.availableWords > 0) counts.words += 1;
    }
    return counts;
  }, [bundles]);

  const filterTabs: Array<{ id: BundleFilter; label: string; count: number }> = [
    { id: 'all' as const, label: ko ? '전체' : 'All', count: filterCounts.all },
    { id: 'incorrect' as const, label: ko ? '오답 포함' : 'Missed', count: filterCounts.incorrect },
    { id: 'sentences' as const, label: ko ? '문장' : 'Sentences', count: filterCounts.sentences },
    { id: 'words' as const, label: ko ? '단어' : 'Words', count: filterCounts.words },
  ].filter((tab) => tab.id === 'all' || tab.count > 0);

  const filteredBundles = useMemo(() => {
    if (filter === 'incorrect') return bundles.filter((b) => b.hasIncorrect);
    if (filter === 'sentences') return bundles.filter((b) => b.availableSentences > 0);
    if (filter === 'words') return bundles.filter((b) => b.availableWords > 0);
    return bundles;
  }, [bundles, filter]);

  if (!bundles || bundles.length === 0) return null;

  const topUrgentId = bundles[0]?.id;
  const visibleBundles = expanded ? filteredBundles : filteredBundles.slice(0, INITIAL_VISIBLE_COUNT);
  const hasMore = filteredBundles.length > INITIAL_VISIBLE_COUNT;
  const remainingCount = filteredBundles.length - INITIAL_VISIBLE_COUNT;

  const handleFilterChange = (nextFilter: BundleFilter) => {
    setFilter(nextFilter);
    setExpanded(false);
  };

  return (
    <section className="mt-10 border-t border-zinc-200 pt-8 dark:border-zinc-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {ko ? '번들별 복습' : 'Bundle Review'}
            </h2>
            <span className="text-sm font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
              {bundles.length}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400 sm:text-sm">
            {ko
              ? '학습한 번들별로 복습할 수 있어요. 번들 외 개별 학습 단어는 위 단어 복습에 포함됩니다.'
              : 'Review items grouped by bundle. Standalone words are included in Word review above.'}
          </p>
        </div>

        {bundles.length > 1 && filterTabs.length > 1 && (
          <div
            role="tablist"
            aria-label={ko ? '번들 복습 필터' : 'Bundle review filters'}
            className="flex shrink-0 flex-wrap items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800"
          >
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterChange(tab.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-white text-[#2f7f45] shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-[#3f9657] dark:text-emerald-200' : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {visibleBundles.map((bundle) => {
          const isTopUrgent = bundle.id === topUrgentId;
          const title = (ko ? bundle.title : bundle.title_en) || bundle.title;
          const categoryName = (ko ? bundle.category_name : bundle.category_name_en) || bundle.category_name;
          const actions = [
            {
              type: 'sentences',
              count: bundle.availableSentences,
              Icon: MessagesSquare,
              label: ko ? '문장 복습' : 'Sentences',
            },
            {
              type: 'words',
              count: bundle.availableWords,
              Icon: BookOpen,
              label: ko ? '단어 복습' : 'Words',
            },
          ].filter((action) => action.count > 0);

          return (
            <article
              key={bundle.id}
              className={`group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border transition-colors ${
                isTopUrgent
                  ? 'border-[#cde5d1] bg-[#f6fcf7] dark:border-emerald-800/80 dark:bg-emerald-950/20'
                  : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
              }`}
            >
              <div className="p-3.5 pb-2.5">
                <Link
                  href={`/bundles/${bundle.id}`}
                  className="flex items-start gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#3f9657] focus-visible:ring-offset-2"
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
                    <Image
                      src={bundle.thumbnail_url || '/images/bundle-fallback.webp'}
                      alt=""
                      fill
                      sizes="48px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">
                        {categoryName || (ko ? '일반' : 'General')}
                      </span>
                      {isTopUrgent && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#2f7f45] dark:text-emerald-300">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          {ko ? '먼저 복습' : 'Start here'}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 line-clamp-1 break-words text-sm font-bold leading-snug text-zinc-900 transition-colors hover:text-[#2f7f45] dark:text-zinc-100 dark:hover:text-emerald-300 sm:text-[15px]">
                      {title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold">
                      {bundle.availableSentences > 0 && (
                        <span className="tabular-nums text-[#2f7f45] dark:text-emerald-300">
                          {ko ? `문장 ${bundle.availableSentences}개` : `${bundle.availableSentences} sent.`}
                        </span>
                      )}
                      {bundle.availableSentences > 0 && bundle.availableWords > 0 && (
                        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                      )}
                      {bundle.availableWords > 0 && (
                        <span className="tabular-nums text-blue-700 dark:text-blue-300">
                          {ko ? `단어 ${bundle.availableWords}개` : `${bundle.availableWords} words`}
                        </span>
                      )}
                      {bundle.hasIncorrect && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300">
                            <AlertCircle className="h-3 w-3" aria-hidden="true" />
                            {ko ? '오답 포함' : 'Missed'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </Link>
              </div>

              <div className="mx-3.5 flex flex-wrap items-center gap-2 border-t border-zinc-100 py-2.5 dark:border-zinc-800">
                {actions.map(({ type, Icon, label }) => (
                  <Link
                    key={type}
                    prefetch={false}
                    href={`/learn/review/${type}?bundleId=${bundle.id}&returnTo=/learn/review`}
                    className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#3f9657] focus-visible:ring-offset-2 sm:text-[13px] ${
                      isTopUrgent
                        ? 'border-[#b9dec0] bg-[#eaf7ec] text-[#266c3a] hover:bg-[#ddf1e0] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-900/60'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-[#9ccfac] hover:bg-[#f5fbf4] hover:text-[#2f7f45] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                    {actions.length === 1 && <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />}
                  </Link>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-bold text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4" />
                {ko ? '번들 목록 접기' : 'Collapse bundles'}
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                {ko ? `나머지 ${remainingCount}개 번들 더보기` : `Show ${remainingCount} more bundles`}
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}

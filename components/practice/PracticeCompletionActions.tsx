'use client';

import Link from 'next/link';
import { BookOpen, ChevronRight, ExternalLink, RotateCcw, Sparkles } from 'lucide-react';
import type { NextPracticeAction } from '@/app/bundles/[id]/practice-session';
import type { RecommendedNextBundle } from '@/lib/supabase/services/bundles';
import { getBundleLevelDisplay } from '@/lib/bundle-level';

interface PracticeCompletionActionsProps {
  language: 'ko' | 'en';
  bundleId?: string;
  backHref?: string;
  onBack?: () => void;
  nextAction?: NextPracticeAction | null;
  nextBundle?: RecommendedNextBundle | null;
  blogPostHref?: string | null;
  missedCount?: number;
  onRetryMissed?: () => void;
  onRetryAll: () => void;
  chooseSetLabel?: string;
  retryAllLabel?: string;
}

export function PracticeCompletionActions({
  language,
  bundleId,
  backHref,
  onBack,
  nextAction,
  nextBundle = null,
  blogPostHref = null,
  missedCount = 0,
  onRetryMissed,
  onRetryAll,
  chooseSetLabel,
  retryAllLabel,
}: PracticeCompletionActionsProps) {
  const ko = language === 'ko';
  const resolvedChooseSet = chooseSetLabel || (ko ? '문제 다시 선택' : 'Change Set');
  const resolvedRetryAll = retryAllLabel || (ko ? '다시 풀기' : 'Retry');
  const hasMissed = missedCount > 0 && Boolean(onRetryMissed);
  const bundleDetailHref = bundleId ? `/bundles/${bundleId}` : null;
  const showNextBundleCard = !nextAction && Boolean(nextBundle);
  const bundleDetailUsedAsPrimary = !hasMissed && !nextAction && !showNextBundleCard && Boolean(bundleDetailHref);
  const nextBundleTitle = nextBundle
    ? (ko ? nextBundle.title || nextBundle.title_en : nextBundle.title_en || nextBundle.title) || nextBundle.title
    : '';
  const nextBundleCategory = nextBundle
    ? (ko ? nextBundle.categoryName || nextBundle.categoryNameEn : nextBundle.categoryNameEn || nextBundle.categoryName)
    : '';
  const nextBundleLevel = nextBundle?.level != null ? getBundleLevelDisplay(nextBundle.level, language).shortLabel : null;

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3">
      {(hasMissed || nextAction || bundleDetailUsedAsPrimary) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {hasMissed && onRetryMissed && (
            <button
              type="button"
              onClick={onRetryMissed}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3f8d54] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <RotateCcw className="h-4 w-4" />
              {ko ? `틀린 ${missedCount}문제 다시 풀기` : `Retry ${missedCount} missed`}
            </button>
          )}

          {nextAction && (
            <Link
              href={nextAction.href}
              className={
                hasMissed
                  ? 'inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-3 text-sm font-black text-[#2f7d4a] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                  : 'inline-flex items-center gap-1.5 rounded-xl bg-[#3f8d54] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500'
              }
            >
              <span>{hasMissed ? (ko ? `다음: ${nextAction.label}` : `Next: ${nextAction.label}`) : (ko ? `다음 단계: ${nextAction.label}` : `Next: ${nextAction.label}`)}</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}

          {bundleDetailUsedAsPrimary && bundleDetailHref && (
            <Link
              href={bundleDetailHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3f8d54] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#347946] dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {ko ? '번들 상세로 돌아가기' : 'Back to bundle'}
            </Link>
          )}
        </div>
      )}

      {showNextBundleCard && nextBundle && (
        <Link
          href={`/bundles/${nextBundle.id}`}
          className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-[#f4faf5] p-3.5 text-left transition hover:border-emerald-300 hover:bg-[#ebf6ee] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/50"
        >
          <div className="flex min-w-0 items-center gap-3">
            {nextBundle.thumbnail_url ? (
              <img
                src={nextBundle.thumbnail_url}
                alt={nextBundleTitle}
                className="h-12 w-12 shrink-0 rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800"
              />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#dff1e5] text-[#2f7d4a] dark:bg-emerald-900/60 dark:text-emerald-300">
                <Sparkles className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#2f7d4a] dark:text-emerald-300">
                  {ko ? '다음 추천 번들' : 'Next Recommended Bundle'}
                </span>
                {nextBundleLevel && (
                  <span className="rounded bg-amber-100/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {nextBundleLevel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-sm font-bold text-zinc-900 group-hover:text-[#2f7d4a] dark:text-zinc-100 dark:group-hover:text-emerald-300">
                {nextBundleTitle}
              </p>
              {nextBundleCategory && (
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{nextBundleCategory}</p>
              )}
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#2f7d4a] transition-transform group-hover:translate-x-0.5 dark:text-emerald-300" />
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetryAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="h-4 w-4" />
          {resolvedRetryAll}
        </button>

        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {resolvedChooseSet}
          </button>
        ) : backHref ? (
          <Link
            href={backHref}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {resolvedChooseSet}
          </Link>
        ) : null}

        {bundleDetailHref && !bundleDetailUsedAsPrimary && (
          <Link
            href={bundleDetailHref}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {ko ? '번들 상세로' : 'Bundle detail'}
          </Link>
        )}
      </div>

      {blogPostHref && (
        <Link
          href={blogPostHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2f7d4a] hover:underline dark:text-emerald-400"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>{ko ? '이 번들 문장·문법 해설 보기' : 'Read bundle grammar guide'}</span>
          <ExternalLink className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

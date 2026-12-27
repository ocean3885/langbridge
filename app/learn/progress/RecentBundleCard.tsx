import Image from 'next/image';
import Link from 'next/link';
import type { RecentLearningActivity } from '@/lib/supabase/services/bundle-progress';
import { getBundleTitle, getCategoryName } from '../../bundles/bundle-utils';
import { BundleLearningMetrics, getHomeLearningActionLabel } from '../_components/BundleLearningMetrics';

type DisplayLanguage = 'ko' | 'en';

export function RecentBundleCard({ item, language }: { item: RecentLearningActivity; language: DisplayLanguage }) {
  const title = getBundleTitle(item.bundle, language);
  const category = getCategoryName(item.bundle, language);
  const { learning } = item;
  const lastStudied = item.interaction.last_studied_at;
  const date = lastStudied ? new Date(lastStudied) : null;
  const dateLabel =
    date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en', {
          timeZone: 'Asia/Seoul',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(date)
      : null;

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
      <div className="flex items-start gap-3.5">
        <div className="relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-xl bg-[#f3ede3] dark:bg-zinc-800">
          <Image
            src={item.bundle.thumbnail_url || '/images/bundle-fallback.webp'}
            alt={title}
            fill
            className="object-cover"
            sizes="96px"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 break-keep text-base font-bold leading-6 text-zinc-900 dark:text-zinc-100">
            <Link href={`/bundles/${item.bundle.id}`} className="hover:text-[#2f7f45] dark:hover:text-emerald-300">
              {title}
            </Link>
          </h3>
          <p className="mt-1 truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">{category}</p>
        </div>
      </div>
      {dateLabel && (
        <p className="mt-3 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
          {language === 'ko' ? '최근 학습' : 'Last studied'} · <time dateTime={lastStudied!}>{dateLabel}</time>
        </p>
      )}
      <div className="mb-5">
        <BundleLearningMetrics learning={learning} language={language} />
      </div>
      <Link
        href={learning.href}
        className="mt-auto inline-flex w-full justify-center rounded-xl border border-[#cde5d1] bg-[#f3fbf4] px-4 py-2.5 text-sm font-bold text-[#2f7f45] transition hover:border-[#9ccfac] hover:bg-[#e7f6ea] dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
      >
        {getHomeLearningActionLabel(learning.action, language)}
      </Link>
    </article>
  );
}

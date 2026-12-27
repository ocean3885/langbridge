'use client';

import Link from 'next/link';
import { AlertCircle, Home, RotateCcw } from 'lucide-react';

export default function ReviewError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <section
        role="alert"
        className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center shadow-sm dark:border-amber-900/70 dark:bg-amber-950/30 sm:p-8"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-sm ring-1 ring-amber-200 dark:bg-zinc-900 dark:text-amber-400 dark:ring-amber-800">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-zinc-950 dark:text-white">
          복습 목록을 불러오지 못했습니다
        </h1>
        <p className="mt-1 text-sm font-medium text-zinc-600 dark:text-zinc-300">
          잠시 후 다시 시도해주세요.
        </p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Unable to load reviews. Please try again.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#2f7d4a]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            다시 시도
          </button>
          <Link
            href="/learn"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Learn 홈
          </Link>
        </div>
      </section>
    </main>
  );
}

import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Home,
  MessagesSquare,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { redirect } from 'next/navigation';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getReviewBundlesSummary, getReviewNeededSummary, getReviewSentences } from '@/lib/supabase/services/learning-review';
import { getReviewPlan } from '@/lib/learning/review-recommendation';
import { defaultSentenceReviewMode, REVIEW_MAX_COUNT } from '@/lib/learning/review-session';
import ProgressMobileMenu from '../progress/ProgressMobileMenu';
import ProgressSidebar from '../progress/ProgressSidebar';
import { NextReviewTime } from './_components/NextReviewTime';
import ReviewBundlesSection from './_components/ReviewBundlesSection';

export const dynamic = 'force-dynamic';

export default async function ReviewPage() {
  const [user, language] = await Promise.all([getAppUserFromServer(), getDisplayLanguage()]);
  if (!user) redirect('/auth/login?redirectTo=/learn/review');

  const [summary, reviewBundles] = await Promise.all([
    getReviewNeededSummary(user.id),
    getReviewBundlesSummary(user.id),
  ]);
  const plan = getReviewPlan(summary);
  const ko = language === 'ko';
  const mode =
    plan?.type === 'sentences'
      ? defaultSentenceReviewMode(await getReviewSentences(user.id, REVIEW_MAX_COUNT, 'review', true), language)
      : 'quiz';

  const reason =
    plan?.reason === 'first'
      ? ko
        ? '학습한 항목의 첫 복습을 가볍게 시작해보세요.'
        : 'Start the first review of items you have studied.'
      : plan?.reason === 'incorrect'
        ? ko
          ? '복습 시점이 된 항목 중 최근 틀린 항목부터 먼저 확인해요.'
          : 'Revisit recently missed items that are due for review.'
        : ko
          ? '복습 예정 시각이 먼저 지난 항목부터 차례대로 확인해요.'
          : 'Start with the items that have waited longest for review.';

  const noun = plan?.type === 'words' ? (ko ? '단어' : 'words') : ko ? '문장' : 'sentences';
  const modes = {
    quiz: ko ? '퀴즈' : 'Quiz',
    scramble: ko ? '스크램블' : 'Scramble',
    wordfill: ko ? '단어 채우기' : 'Word Fill',
    flashcards: ko ? '다시 보기' : 'Read again',
  };

  const estimatedMinutes = plan ? Math.max(1, Math.ceil(plan.count / 5)) : 0;
  const wordShare =
    summary.availableTotal > 0 ? Math.round((summary.availableWords / summary.availableTotal) * 100) : 0;
  const sentenceShare = summary.availableTotal > 0 ? 100 - wordShare : 0;

  const reviewCards = [
    {
      type: 'words' as const,
      title: ko ? '단어 복습' : 'Word review',
      subtitle: ko ? '퀴즈 · 스펠링 · 플래시카드' : 'Quiz · Spelling · Flashcards',
      count: summary.availableWords,
      hasIncorrect: Boolean(summary.hasIncorrectWords ?? summary.firstWord?.incorrect),
      isRecommended: plan?.type === 'words',
      Icon: BookOpen,
      iconWrapClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300',
    },
    {
      type: 'sentences' as const,
      title: ko ? '문장 복습' : 'Sentence review',
      subtitle: ko ? '퀴즈 · 스크램블 · 단어 채우기' : 'Quiz · Scramble · Word Fill',
      count: summary.availableSentences,
      hasIncorrect: Boolean(summary.hasIncorrectSentences ?? summary.firstSentence?.incorrect),
      isRecommended: plan?.type === 'sentences',
      Icon: MessagesSquare,
      iconWrapClass: 'bg-emerald-50 text-[#2f7f45] dark:bg-emerald-950/60 dark:text-emerald-300',
    },
  ];

  const scheduleChips = ko
    ? [
        { label: '오답', interval: '1일', highlight: true },
        { label: 'Lv.1', interval: '1일', highlight: false },
        { label: 'Lv.2', interval: '7일', highlight: false },
        { label: 'Lv.3', interval: '15일', highlight: false },
        { label: 'Lv.4', interval: '30일', highlight: false },
        { label: 'Lv.5', interval: '마스터', highlight: false },
      ]
    : [
        { label: 'Missed', interval: '1d', highlight: true },
        { label: 'Lv.1', interval: '1d', highlight: false },
        { label: 'Lv.2', interval: '7d', highlight: false },
        { label: 'Lv.3', interval: '15d', highlight: false },
        { label: 'Lv.4', interval: '30d', highlight: false },
        { label: 'Lv.5', interval: 'Mastered', highlight: false },
      ];

  return (
    <main className="mx-auto max-w-7xl px-0 pb-10 text-[#171717] dark:text-zinc-100 lg:px-2">
      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 overflow-x-clip rounded-none border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:grid-cols-[238px_minmax(0,1fr)] lg:rounded-xl lg:border">
        <ProgressSidebar language={language} activeIndex={4} />
        <ProgressMobileMenu language={language} activeIndex={4} />

        <section className="min-w-0 px-4 py-7 pb-24 sm:px-8 lg:px-10 lg:pb-10">
          {/* Unified Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <Link
                href="/learn"
                className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 transition hover:text-[#2f7f45] dark:text-zinc-400 dark:hover:text-emerald-300"
              >
                <Home className="h-4 w-4" />
                {ko ? 'Learn 홈' : 'Learn Home'}
              </Link>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{ko ? '복습' : 'Review'}</h1>
              <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                {ko
                  ? '짧게 복습하고, 배운 표현을 오래 기억하세요.'
                  : 'A short review helps you remember what you have learned.'}
              </p>
            </div>
            <Link
              href="/learn/progress"
              className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-[#8bbf87] hover:bg-[#f5fbf4] hover:text-[#2f7f45] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40"
            >
              <BarChart3 className="h-4 w-4" />
              {ko ? '학습 현황' : 'Overview'}
            </Link>
          </div>

          {/* Recommended Review Hero / Empty State */}
          {plan ? (
            <section className="mt-6 rounded-2xl border border-[#cde5d1] bg-gradient-to-br from-[#f3fbf4] via-white to-white p-5 shadow-sm dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-zinc-900 dark:to-zinc-900 sm:mt-8 sm:p-7">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#3f9657]/15 px-3 py-1 text-xs font-bold text-[#2f7f45] dark:bg-emerald-500/20 dark:text-emerald-200">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {ko ? '추천 복습' : 'Recommended review'} · {modes[mode]}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {ko ? `약 ${estimatedMinutes}분` : `~${estimatedMinutes} min`}
                    </span>
                    {plan.reason === 'incorrect' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-200">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {ko ? '최근 오답 우선' : 'Missed items first'}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                    {ko ? `${noun} ${plan.count}개부터 시작하세요` : `Start with ${plan.count} ${noun}`}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{reason}</p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      prefetch={false}
                      href={`/learn/review/${plan.type}?start=1&count=${plan.count}&mode=${mode}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#3f9657] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#2f7d4a]"
                    >
                      {ko ? `${plan.count}개 복습 시작` : `Review ${plan.count} items`}
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                    <Link
                      prefetch={false}
                      href={`/learn/review/${plan.type}?mode=${mode}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#cde5d1] bg-white px-5 py-3 text-sm font-semibold text-[#2f7f45] transition hover:bg-[#eef8ef] dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                    >
                      <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {ko ? '설정 변경' : 'Change settings'}
                    </Link>
                  </div>
                </div>

                {/* Compact Due Overview Box */}
                <div className="w-full shrink-0 rounded-2xl border border-[#cde5d1]/80 bg-white/90 p-4 dark:border-emerald-900/60 dark:bg-zinc-900/80 lg:w-64">
                  <p className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    {ko ? '오늘 복습 대기' : 'Due right now'}
                  </p>
                  <p className="mt-1 text-3xl font-black tabular-nums text-zinc-950 dark:text-white">
                    {summary.availableTotal.toLocaleString()}
                    {ko && <span className="ml-1 text-base font-bold text-zinc-500 dark:text-zinc-400">개</span>}
                  </p>

                  <div
                    className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                    aria-hidden="true"
                  >
                    {summary.availableWords > 0 && (
                      <div className="bg-blue-500 transition-all" style={{ width: `${wordShare}%` }} />
                    )}
                    {summary.availableSentences > 0 && (
                      <div className="bg-[#3f9657] transition-all" style={{ width: `${sentenceShare}%` }} />
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                      <span className="h-2 w-2 rounded-full bg-blue-500" aria-hidden="true" />
                      {ko ? `단어 ${summary.availableWords}` : `Words ${summary.availableWords}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                      <span className="h-2 w-2 rounded-full bg-[#3f9657]" aria-hidden="true" />
                      {ko ? `문장 ${summary.availableSentences}` : `Sent. ${summary.availableSentences}`}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="mt-6 rounded-2xl border border-[#cde5d1] bg-gradient-to-br from-[#f3fbf4] to-white p-6 shadow-sm dark:border-emerald-900/60 dark:from-emerald-950/30 dark:to-zinc-900 sm:mt-8 sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#3f9657] shadow-sm ring-1 ring-[#cde5d1] dark:bg-zinc-900 dark:ring-emerald-900">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-zinc-950 dark:text-white">
                {ko ? '지금 예정된 복습은 없습니다' : 'No reviews are due right now'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                {summary.nextReviewAt
                  ? ko
                    ? '다음 복습 시점에 다시 확인해주세요.'
                    : 'Come back at your next scheduled review.'
                  : ko
                    ? '학습한 항목의 복습 시점이 되면 이곳에 표시됩니다.'
                    : 'Items appear here when they are ready for review.'}
              </p>
              <NextReviewTime value={summary.nextReviewAt} language={language} />
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/bundles"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#2f7d4a]"
                >
                  {ko ? '학습 번들 보기' : 'Explore bundles'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/learn/progress"
                  className="inline-flex min-h-11 items-center rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {ko ? '학습 현황 보기' : 'View progress'}
                </Link>
              </div>
            </section>
          )}

          {/* Direct Type Selection: 2-Column Calm Secondary Cards */}
          <section className="mt-9">
            <div>
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                {ko ? '유형별 복습' : 'Review by type'}
              </h2>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {ko
                  ? '단어와 문장 중 원하는 유형을 골라 바로 복습할 수 있어요.'
                  : 'Pick words or sentences to start a focused review right away.'}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {reviewCards.map((card) => {
                const { Icon, type, count } = card;
                const quickCount = Math.min(10, count);
                return (
                  <article
                    key={type}
                    className={`flex min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-sm transition-colors hover:border-zinc-300 dark:bg-zinc-900 dark:hover:border-zinc-700 sm:p-5 ${
                      count > 0 && card.isRecommended
                        ? 'border-[#cde5d1] dark:border-emerald-900/70'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconWrapClass}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="text-base font-bold text-zinc-950 dark:text-white">{card.title}</h3>
                          {count > 0 && card.isRecommended && (
                            <span className="text-[11px] font-bold text-[#2f7f45] dark:text-emerald-300">
                              {ko ? '추천' : 'Suggested'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">{card.subtitle}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
                          <span
                            className={`tabular-nums ${
                              count > 0
                                ? type === 'words'
                                  ? 'text-blue-700 dark:text-blue-300'
                                  : 'text-[#2f7f45] dark:text-emerald-300'
                                : 'text-zinc-400 dark:text-zinc-500'
                            }`}
                          >
                            {count > 0 ? (ko ? `${count.toLocaleString()}개 대기` : `${count.toLocaleString()} due`) : ko ? '대기 없음' : 'None due'}
                          </span>
                          {count > 0 && card.hasIncorrect && (
                            <>
                              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                {ko ? '오답 포함' : 'Has missed'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
                      {count > 0 ? (
                        <>
                          <Link
                            prefetch={false}
                            href={`/learn/review/${type}?start=1&count=${quickCount}&returnTo=/learn/review`}
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#cde5d1] bg-[#f3fbf4] px-3.5 py-2 text-sm font-bold text-[#2f7f45] transition hover:border-[#9ccfac] hover:bg-[#e7f6ea] dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
                          >
                            {ko ? `바로 시작 (${quickCount}개)` : `Quick start (${quickCount})`}
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </Link>
                          <Link
                            prefetch={false}
                            href={`/learn/review/${type}?returnTo=/learn/review`}
                            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {ko ? '설정' : 'Options'}
                          </Link>
                        </>
                      ) : (
                        <p className="py-1 text-xs font-medium text-zinc-400 dark:text-zinc-500">
                          {ko ? '현재 복습 시점이 된 항목이 없습니다.' : 'No items are due in this category right now.'}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Bundle Review Section (Stage 2) */}
          <ReviewBundlesSection bundles={reviewBundles} language={language} />

          {/* SRS Review Schedule Info Card */}
          <section className="mt-10 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#2f7f45] shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-emerald-300 dark:ring-zinc-800">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {ko ? '복습 주기 안내' : 'How review scheduling works'}
                </h3>
                <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                  {ko
                    ? '완료한 번들의 항목도 오래 기억할 수 있도록 숙련도 간격에 맞춰 다시 나타납니다.'
                    : 'Items from completed bundles return on a spaced schedule so they stay fresh.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {scheduleChips.map((chip) => (
                    <span
                      key={chip.label}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        chip.highlight
                          ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-800/70'
                          : 'bg-white text-zinc-700 ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span className="text-zinc-400 dark:text-zinc-500">·</span>
                      <span className="tabular-nums">{chip.interval}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}

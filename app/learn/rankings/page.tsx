import Link from 'next/link';
import { ArrowRight, Home } from 'lucide-react';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getLeaderboard } from '@/lib/supabase/services/leaderboard';
import ProgressMobileMenu from '../progress/ProgressMobileMenu';
import ProgressSidebar from '../progress/ProgressSidebar';
import RankingsClient from './RankingsClient';

type DisplayLanguage = 'ko' | 'en';

export const dynamic = 'force-dynamic';

const copy = {
  ko: {
    loginRequired: '로그인이 필요합니다.',
    goToLogin: '로그인 페이지로 이동',
    learnHome: 'Learn 홈',
    title: '학습 랭킹',
    subtitle: '꾸준히 쌓은 학습 기록을 다른 학습자들과 함께 확인해보세요.',
    startLearning: '학습하러 가기',
  },
  en: {
    loginRequired: 'Login is required.',
    goToLogin: 'Go to Login Page',
    learnHome: 'Learn Home',
    title: 'Rankings',
    subtitle: 'Track your steady progress alongside other learners.',
    startLearning: 'Start learning',
  },
};

export default async function LearnRankingsPage() {
  const [user, language] = await Promise.all([
    getAppUserFromServer(),
    getDisplayLanguage(),
  ]);
  const lang = (language as DisplayLanguage) || 'ko';
  const t = copy[lang];

  if (!user) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <h1 className="text-3xl font-bold">{t.loginRequired}</h1>
        <Link
          href="/auth/login?redirectTo=/learn/rankings"
          className="mt-5 inline-flex rounded-lg bg-[#3f9657] px-5 py-3 text-sm font-bold text-white shadow hover:bg-[#2f7d4a]"
        >
          {t.goToLogin}
        </Link>
      </main>
    );
  }

  const initialLeaderboard = await getLeaderboard({
    period: 'weekly',
    metric: 'stars',
    currentUserId: user.id,
    limit: 50,
  });

  return (
    <main className="mx-auto max-w-7xl px-0 pb-10 text-[#171717] dark:text-zinc-100 lg:px-2">
      <div className="grid min-h-[calc(100vh-140px)] gap-0 overflow-x-clip rounded-none border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:grid-cols-[238px_1fr] lg:rounded-xl lg:border">
        <ProgressSidebar language={lang} activeIndex={5} />
        <ProgressMobileMenu language={lang} activeIndex={5} />

        <section className="min-w-0 px-4 py-7 pb-24 sm:px-8 lg:px-10 lg:pb-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Link
                href="/learn"
                className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 transition hover:text-[#2f7f45] dark:text-zinc-400 dark:hover:text-emerald-300"
              >
                <Home className="h-4 w-4" />
                {t.learnHome}
              </Link>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
              <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                {t.subtitle}
              </p>
            </div>
            <Link
              href="/learn"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[#3f9657] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2f7d4a]"
            >
              {t.startLearning}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 lg:mt-8">
            <RankingsClient language={lang} initialData={initialLeaderboard} />
          </div>
        </section>
      </div>
    </main>
  );
}

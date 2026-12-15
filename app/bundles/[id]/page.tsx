import { getBundle, getBundleStudyWordIds, getNextRecommendedBundle, listBundleItems } from '@/lib/supabase/services/bundles';
import { getBundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import { listUserWordInteractions } from '@/lib/supabase/services/user-interactions';
import { getBundleReviewSummary } from '@/lib/supabase/services/learning-review';
import { getLinkedBlogPostSummary } from '@/lib/supabase/services/blog';
import { getPracticeWordTargets } from '@/lib/practice/registry';
import { calculateBundleWordProgress } from '@/lib/practice/progress';
import Link from 'next/link';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getBundleAccess } from '@/lib/bundle-access';
import { notFound } from 'next/navigation';
import BundleDetailHubClient from './BundleDetailHubClient';

interface BundleDetailsPageProps {
  searchParams: Promise<{ from?: string | string[] }>;
  params: Promise<{
    id: string;
  }>;
}

const translations = {
  ko: {
    bundleNotFound: '번들을 찾을 수 없습니다.',
    backToList: '목록으로 돌아가기',
    general: '일반',
    noDescription: '이 번들에 대한 설명이 없습니다.',
    totalItems: (count: number) => `총 ${count}개의 항목`,
  },
  en: {
    bundleNotFound: 'Bundle not found.',
    backToList: 'Back to List',
    general: 'General',
    noDescription: 'No description provided for this bundle.',
    totalItems: (count: number) => `Total ${count} items`,
  }
};

export default async function BundleDetailsPage({ params, searchParams }: BundleDetailsPageProps) {
  const { id } = await params;
  const { from } = await searchParams;
  const [bundle, items, user, lang, studyWordIds] = await Promise.all([
    getBundle(id),
    listBundleItems(id),
    getAppUserFromServer(),
    getDisplayLanguage(),
    getBundleStudyWordIds(id),
  ]);
  const t = translations[lang];

  if (!bundle) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t.bundleNotFound}</h1>
        <Link href="/bundles" className="text-blue-600 hover:underline mt-4 inline-block">
          {t.backToList}
        </Link>
      </div>
    );
  }

  const access = await getBundleAccess(bundle, user);
  if (access.reason === 'unpublished') notFound();

  const wordTargets = getPracticeWordTargets(items, 'spelling', lang, studyWordIds);
  const wordIds = wordTargets.map((target) => target.word.id);

  const [progress, userWordInteractions, reviewSummary, linkedBlogPost] = await Promise.all([
    getBundleProgressSummary(user?.id, bundle.id, items.length),
    user && wordIds.length > 0 ? listUserWordInteractions(user.id, wordIds) : Promise.resolve([]),
    user ? getBundleReviewSummary(user.id, bundle.id) : Promise.resolve({ availableSentences: 0, availableWords: 0, availableTotal: 0, nextReviewAt: null }),
    getLinkedBlogPostSummary(bundle.blog_post_slug),
  ]);

  const wordProgress = progress.completion?.wordProgress || calculateBundleWordProgress(wordTargets, userWordInteractions);
  const nextRecommendedBundle = progress.completion?.isCompleted
    ? await getNextRecommendedBundle(bundle, user?.id)
    : null;

  return (
    <BundleDetailHubClient
      bundle={bundle}
      items={items}
      language={lang}
      fromLearn={from === 'learn'}
      progress={progress}
      isLoggedIn={Boolean(user)}
      access={access}
      wordProgress={wordProgress}
      reviewSummary={reviewSummary}
      linkedBlogPost={linkedBlogPost}
      nextRecommendedBundle={nextRecommendedBundle}
    />
  );
}

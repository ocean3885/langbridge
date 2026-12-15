import { getEligiblePracticeItems, getPracticeSentenceTranslation } from '@/lib/practice/registry';
import { extractSentenceMappedWords } from '@/lib/practice/interactive-sentence';
import { notFound, redirect } from 'next/navigation';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getBundleAccess } from '@/lib/bundle-access';
import { getBundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import { getBundle, listBundleItems } from '@/lib/supabase/services/bundles';
import { getPublicUrl } from '@/lib/utils';
import { getBundleTitle } from '../../bundle-utils';
import PracticeSessionSelector from '../_components/PracticeSessionSelector';
import { filterPracticeItems, getPracticeModeStarProgress, getPracticeSessionCounts, isPracticeSessionMode } from '../practice-session';
import BundleQuizClient from './BundleQuizClient';

interface BundleQuizPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; count?: string }>;
}

export default async function BundleQuizPage({ params, searchParams }: BundleQuizPageProps) {
  const { id } = await params;
  const { mode, count } = await searchParams;
  const [bundle, items, language, user] = await Promise.all([
    getBundle(id),
    listBundleItems(id),
    getDisplayLanguage(),
    getAppUserFromServer(),
  ]);

  if (!bundle) notFound();

  const access = await getBundleAccess(bundle, user);
  if (!access.canView) {
    if (access.reason === 'unpublished') notFound();
    const redirectTo = `/bundles/${bundle.id}/quiz`;
    redirect(access.reason === 'login_required' ? `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}` : `/pricing?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  const quizItems = getEligiblePracticeItems(items, 'quiz', language)
    .map((item) => ({
      id: item.id,
      sentence: item.sentences.sentence,
      translation: getPracticeSentenceTranslation(item, language),
      audioUrl: getPublicUrl(item.audio_url || item.sentences.audio_url),
      mappedWords: extractSentenceMappedWords(Number(item.sentence_id || item.sentences.id), item.sentences.word_sentence_map),
    }))
    .filter((item) => item.translation);

  const progress = await getBundleProgressSummary(user?.id, bundle.id, items.length);
  const title = getBundleTitle(bundle, language);
  const effectiveMode = !user && !mode ? 'all' : mode;

  if (!isPracticeSessionMode(effectiveMode)) {
    return (
      <PracticeSessionSelector
        bundleId={bundle.id}
        title={title}
        modeName="Sentence Quiz"
        basePath={`/bundles/${bundle.id}/quiz`}
        language={language}
        counts={getPracticeSessionCounts(quizItems, progress.itemInteractions, 'quiz', progress.currentPracticeItemIds.quiz)}
        starProgress={getPracticeModeStarProgress(quizItems, progress.itemInteractions, 'quiz')}
      />
    );
  }

  const filteredItems = filterPracticeItems(quizItems, progress.itemInteractions, effectiveMode, 'quiz');
  const sessionItems = limitPracticeItems(filteredItems, count);
  const initialItemId =
    effectiveMode === 'resume' && progress.currentPracticeItemIds.quiz && sessionItems.some((item) => item.id === progress.currentPracticeItemIds.quiz)
      ? progress.currentPracticeItemIds.quiz
      : null;

  return (
    <BundleQuizClient
      bundleId={bundle.id}
      title={title}
      items={sessionItems}
      optionItems={quizItems}
      language={language}
      initialItemId={initialItemId}
      isLoggedIn={Boolean(user)}
    />
  );
}

function limitPracticeItems<T>(items: T[], count?: string) {
  const parsedCount = count ? Number.parseInt(count, 10) : NaN;
  return Number.isFinite(parsedCount) && parsedCount > 0 ? items.slice(0, parsedCount) : items;
}

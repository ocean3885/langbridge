import { getEligiblePracticeItems, getPracticeSentenceTranslation } from '@/lib/practice/registry';
import { extractSentenceMappedWords } from '@/lib/practice/interactive-sentence';
import { notFound, redirect } from 'next/navigation';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getBundleAccess } from '@/lib/bundle-access';
import { getBundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import { getBundle, listBundleItems } from '@/lib/supabase/services/bundles';
import { listUserSentenceInteractions } from '@/lib/supabase/services/user-interactions';
import { getPublicUrl } from '@/lib/utils';
import { getBundleTitle } from '../../bundle-utils';
import PracticeSessionSelector from '../_components/PracticeSessionSelector';
import { filterPracticeItems, getPracticeModeStarProgress, getPracticeSessionCounts, isPracticeSessionMode } from '../practice-session';
import BundleScrambleClient from './BundleScrambleClient';

interface BundleScramblePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; count?: string }>;
}

export default async function BundleScramblePage({ params, searchParams }: BundleScramblePageProps) {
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
    const redirectTo = `/bundles/${bundle.id}/scramble`;
    redirect(access.reason === 'login_required' ? `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}` : `/pricing?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  const scrambleItems = getEligiblePracticeItems(items, 'scramble', language)
    .map((item) => ({
      id: item.id,
      sentenceId: Number(item.sentence_id || item.sentences.id),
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
        modeName="Scramble"
        basePath={`/bundles/${bundle.id}/scramble`}
        language={language}
        counts={getPracticeSessionCounts(scrambleItems, progress.itemInteractions, 'scramble', progress.currentPracticeItemIds.scramble)}
        starProgress={getPracticeModeStarProgress(scrambleItems, progress.itemInteractions, 'scramble')}
      />
    );
  }

  const filteredItems = filterPracticeItems(scrambleItems, progress.itemInteractions, effectiveMode, 'scramble');
  const sessionItems = limitPracticeItems(filteredItems, count);
  const levels = new Map<number, number>();
  if (user) {
    const sentenceIds = [...new Set(sessionItems.map(item => item.sentenceId))];
    for (let start = 0; start < sentenceIds.length; start += 100) {
      const rows = await listUserSentenceInteractions(user.id, sentenceIds.slice(start, start + 100));
      for (const row of rows) levels.set(Number(row.sentence_id), row.proficiency_level);
    }
  }
  const initialItemId =
    effectiveMode === 'resume' && progress.currentPracticeItemIds.scramble && sessionItems.some((item) => item.id === progress.currentPracticeItemIds.scramble)
      ? progress.currentPracticeItemIds.scramble
      : null;

  return (
    <BundleScrambleClient
      bundleId={bundle.id}
      title={title}
      items={sessionItems.map(item => ({ ...item, proficiencyLevel: levels.get(item.sentenceId) || 0 }))}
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

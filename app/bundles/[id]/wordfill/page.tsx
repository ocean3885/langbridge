import { getEligiblePracticeItems, getWordFillMapCandidates, type PracticeBundleItem } from '@/lib/practice/registry';
import { selectWordFillMap } from '@/lib/practice/wordfill-target';
import { extractSentenceMappedWords } from '@/lib/practice/interactive-sentence';
import { notFound, redirect } from 'next/navigation';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getBundleAccess } from '@/lib/bundle-access';
import { getBundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import { getBundle, getNextRecommendedBundle, listBundleItemsWithDistractors } from '@/lib/supabase/services/bundles';
import { getLinkedBlogPostSummary } from '@/lib/supabase/services/blog';
import { hasEarnedPracticeStar } from '@/lib/practice/progress';
import { listWordUsageDetails } from '@/lib/supabase/services/word-sentence-map';
import { listUserWordInteractions } from '@/lib/supabase/services/user-interactions';
import { getBundleTitle } from '../../bundle-utils';
import { formatWordMeaning } from '@/lib/word-meaning';
import PracticeSessionSelector from '../_components/PracticeSessionSelector';
import { filterPracticeItems, getNextBundlePracticeAction, getPracticeModeStarProgress, getPracticeSessionCounts, isPracticeSessionMode } from '../practice-session';
import BundleWordFillClient from './BundleWordFillClient';

interface BundleWordFillPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; count?: string }>;
}

export default async function BundleWordFillPage({ params, searchParams }: BundleWordFillPageProps) {
  const { id } = await params;
  const { mode, count } = await searchParams;
  const [bundle, items, language, user] = await Promise.all([
    getBundle(id),
    listBundleItemsWithDistractors(id),
    getDisplayLanguage(),
    getAppUserFromServer(),
  ]);

  if (!bundle) notFound();

  const access = await getBundleAccess(bundle, user);
  if (!access.canView) {
    if (access.reason === 'unpublished') notFound();
    const redirectTo = `/bundles/${bundle.id}/wordfill`;
    redirect(access.reason === 'login_required' ? `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}` : `/pricing?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  const eligibleItems = getEligiblePracticeItems(items as unknown as PracticeBundleItem[], 'wordfill', language);
  const candidateWordIds = [
    ...new Set(
      eligibleItems.flatMap((item: any) =>
        getWordFillMapCandidates(item.sentences.sentence, item.sentences.word_sentence_map || [])
          .map((map: any) => Number(map.word_id ?? map.words?.id ?? 0))
          .filter((wordId: number) => Number.isFinite(wordId) && wordId > 0)
      )
    ),
  ];

  const [progress, wordInteractions] = await Promise.all([
    getBundleProgressSummary(user?.id, bundle.id, items.length),
    user && candidateWordIds.length > 0 ? listUserWordInteractions(user.id, candidateWordIds) : Promise.resolve([]),
  ]);
  const proficiencyByWordId = new Map(wordInteractions.map((row) => [Number(row.word_id), row]));

  // 문장별로 word_sentence_map을 통해 연결된 단어 중 숙련도가 낮은 단어를 우선 선택
  const wordFillItems = eligibleItems
    .map((item: any) => {
      const sentence = item.sentences;
      const maps = sentence.word_sentence_map || [];
      const map = selectWordFillMap(getWordFillMapCandidates(sentence.sentence, maps), proficiencyByWordId);
      const targetWord = map.words.word;
      const targetMeaning = formatWordMeaning(language === 'en' ? map.words.meaning_en : map.words.meaning_ko) || '';
      const usedAs = map.used_as || targetWord;
      const wordId = map.words.id;

      // 오답 목록 추출
      const distractors = (map.words.words_distractor || [])
        .map((d: any) => ({
          word: d.distractor,
          meaning: (language === 'en' ? d.meaning_en : d.meaning_ko) || d.meaning_ko || '',
        }))
        .filter((d: any) => {
          const distractor = normalizeOptionWord(d.word);
          return distractor && distractor !== normalizeOptionWord(targetWord) && distractor !== normalizeOptionWord(usedAs);
        });

      return {
        id: item.id,
        sentence: sentence.sentence,
        translation: (language === 'en' ? sentence.translation_en : sentence.translation) || sentence.translation || '',
        audioUrl: item.audio_url || sentence.audio_url || null,
        targetWord,
        targetMeaning,
        usedAs,
        wordId,
        distractors,
        mappedWords: extractSentenceMappedWords(Number(item.sentence_id || sentence.id), maps),
      };
    });

  const title = getBundleTitle(bundle, language);
  const effectiveMode = !user && !mode ? 'all' : mode;

  if (!isPracticeSessionMode(effectiveMode)) {
    return (
      <PracticeSessionSelector
        bundleId={bundle.id}
        title={title}
        modeName="Word Fill"
        basePath={`/bundles/${bundle.id}/wordfill`}
        language={language}
        counts={getPracticeSessionCounts(wordFillItems, progress.itemInteractions, 'wordfill', progress.currentPracticeItemIds.wordfill)}
        starProgress={getPracticeModeStarProgress(wordFillItems, progress.itemInteractions, 'wordfill')}
      />
    );
  }

  const filteredItems = filterPracticeItems(wordFillItems, progress.itemInteractions, effectiveMode, 'wordfill');
  if (effectiveMode === 'incomplete' && filteredItems.length === 0 && wordFillItems.length > 0) {
    return (
      <PracticeSessionSelector
        bundleId={bundle.id}
        title={title}
        modeName="Word Fill"
        basePath={`/bundles/${bundle.id}/wordfill`}
        language={language}
        counts={getPracticeSessionCounts(wordFillItems, progress.itemInteractions, 'wordfill', progress.currentPracticeItemIds.wordfill)}
        starProgress={getPracticeModeStarProgress(wordFillItems, progress.itemInteractions, 'wordfill')}
      />
    );
  }
  const sessionItems = limitPracticeItems(filteredItems, count);
  const interactionById = new Map(progress.itemInteractions.map((row) => [row.bundle_item_id, row]));
  const sessionItemsWithStars = sessionItems.map((item) => ({
    ...item,
    hasStar: hasEarnedPracticeStar(interactionById.get(item.id)?.metadata, 'wordfill'),
  }));
  const initialItemId =
    effectiveMode === 'resume' &&
    progress.currentPracticeItemIds.wordfill &&
    sessionItems.some((item) => item.id === progress.currentPracticeItemIds.wordfill)
      ? progress.currentPracticeItemIds.wordfill
      : null;
  const nextAction = getNextBundlePracticeAction({
    bundleId: bundle.id,
    currentMode: 'wordfill',
    items: items as unknown as PracticeBundleItem[],
    interactions: progress.itemInteractions,
    language,
    completion: progress.completion,
    directStart: true,
    isLoggedIn: Boolean(user),
  });
  const [wordUsageDetails, linkedBlogPost, nextBundle] = await Promise.all([
    listWordUsageDetails(sessionItems.map((item) => item.wordId)),
    bundle.blog_post_slug ? getLinkedBlogPostSummary(bundle.blog_post_slug) : Promise.resolve(null),
    !nextAction ? getNextRecommendedBundle(bundle, user?.id) : Promise.resolve(null),
  ]);

  return (
    <BundleWordFillClient
      bundleId={bundle.id}
      title={title}
      items={sessionItemsWithStars}
      optionItems={wordFillItems}
      wordUsageDetails={wordUsageDetails}
      language={language}
      initialItemId={initialItemId}
      isLoggedIn={Boolean(user)}
      nextAction={nextAction}
      nextBundle={nextBundle}
      blogPostHref={linkedBlogPost ? `/blog/${linkedBlogPost.slug}?bundleId=${bundle.id}` : null}
    />
  );
}

function limitPracticeItems<T>(items: T[], count?: string) {
  const parsedCount = count ? Number.parseInt(count, 10) : NaN;
  return Number.isFinite(parsedCount) && parsedCount > 0 ? items.slice(0, parsedCount) : items;
}

function normalizeOptionWord(value: string) {
  return value.toLowerCase().trim();
}

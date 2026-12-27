'use server';

import { PRACTICE_REGISTRY, isBundlePracticeMode, isScoredPracticeMode, type PracticeMode, type PracticeDefinition, type PracticeBundleItem, getPracticeWordTargets } from '@/lib/practice/registry';
import { calculateSentenceStars, hasEarnedPracticeStar } from '@/lib/practice/progress';

import { getHomeBundleLearning, type HomeBundleLearning } from '@/lib/practice/bundle-home';
import type { PracticeLanguage } from '@/lib/practice/registry';
import { recordCompletedBundleWord } from './bundle-word-progress';
import { loadBundleCompletion } from './bundle-completion';
import type { BundleCompletion } from '@/lib/practice/bundle-completion';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  recordLearningDailyActivity,
  type LearningActivityType,
  type RecordLearningDailyActivityInput,
} from '@/lib/supabase/services/learning-daily-activity';
import {
  getReviewNeededSummary as getReviewNeededSummaryFromReviewService,
  getReviewSentences as getReviewSentencesFromReviewService,
  getReviewWords as getReviewWordsFromReviewService,
  type ReviewNeededSummary as LearningReviewNeededSummary,
  type ReviewSentenceItem as LearningReviewSentenceItem,
  type ReviewWordItem as LearningReviewWordItem,
} from './learning-review';

export interface UserBundleInteraction {
  id: string;
  user_id: string;
  bundle_id: string;
  is_pinned: boolean;
  is_started: boolean;
  is_completed: boolean;
  progress_ratio: number;
  current_bundle_item_id: string | null;
  current_practice_item_ids: Record<string, string> | null;
  started_at: string | null;
  completed_at: string | null;
  last_studied_at: string | null;
  memo: string | null;
  metadata: Record<string, unknown> | null;
  earned_stars?: number;
  max_stars?: number;
  created_at: string;
  updated_at: string;
}

export interface UserBundleItemInteraction {
  id: string;
  user_id: string;
  bundle_id: string;
  bundle_item_id: string;
  is_completed: boolean;
  play_count: number;
  repeat_count: number;
  correct_count: number;
  incorrect_count: number;
  last_played_at: string | null;
  last_practiced_at: string | null;
  completed_at: string | null;
  memo: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface BundleProgressSummary {
  completion?: BundleCompletion;
  bundleInteraction: UserBundleInteraction | null;
  itemInteractions: UserBundleItemInteraction[];
  totalItems: number;
  completedItems: number;
  progressRatio: number;
  progressPercent: number;
  currentBundleItemId: string | null;
  currentPracticeItemIds: Record<string, string>;
}

export type BundlePracticeMode = PracticeMode;

export interface RecentStudiedBundle {
  learning: HomeBundleLearning;
  interaction: UserBundleInteraction;
  bundle: {
    id: string;
    title: string;
    title_en: string | null;
    description: string | null;
    description_en: string | null;
    level: number | null;
    thumbnail_url: string | null;
    bundle_category?: {
      id: string;
      name: string | null;
      name_en: string | null;
    } | null;
    bundle_type?: {
      id: string;
      name: string | null;
      code: string | null;
    } | null;
  };
  currentItem: {
    id: string;
    order_index: number | null;
    sentence?: {
      sentence: string | null;
      translation: string | null;
      translation_en: string | null;
    } | null;
  } | null;
  totalItems: number;
  completedItems: number;
  progressPercent: number;
}

export interface RecentLearningActivity {
  learning: HomeBundleLearning;
  interaction: UserBundleInteraction;
  bundle: {
    id: string;
    title: string;
    title_en: string | null;
    level?: number | null;
    thumbnail_url: string | null;
    bundle_category?: {
      id: string;
      name: string | null;
      name_en: string | null;
    } | null;
    bundle_type?: {
      id: string;
      name: string | null;
      code: string | null;
    } | null;
  };
  totalItems: number;
  completedItems: number;
  progressPercent: number;
}

export interface ActiveLearningBundle extends RecentLearningActivity {
  currentBundleItemId: string | null;
}

export interface LearningProgressSummary {
  completedSentences: number;
  earnedStars: number;
  practicedWords: number;
  wordsInMemory: number;
  totalCorrectCount: number;
  totalIncorrectCount: number;
  practiceAccuracyPercent: number;
  completedBundles: number;
  activeBundles: number;
}

export interface LearningProficiencyDistribution {
  total: number;
  learning: number;
  familiar: number;
  almostMastered: number;
  mastered: number;
}

export interface LearningProficiencySummary {
  sentences: LearningProficiencyDistribution;
  words: LearningProficiencyDistribution;
}

export type ReviewNeededSummary = LearningReviewNeededSummary;

export type ReviewSentenceItem = LearningReviewSentenceItem;

export type ReviewWordItem = LearningReviewWordItem;

interface LearningStatsValues {
  completed_sentences: number;
  earned_stars: number;
  practiced_words: number;
  total_correct_count: number;
  total_incorrect_count: number;
}

interface LearningStatsDelta {
  completedSentences: number;
  earnedStars: number;
  practicedWords: number;
  totalCorrect: number;
  totalIncorrect: number;
}

export async function getReviewNeededSummary(userId: string): Promise<ReviewNeededSummary> {
  return getReviewNeededSummaryFromReviewService(userId);
}

export async function getReviewSentences(userId: string, limit: number = 20): Promise<ReviewSentenceItem[]> {
  return getReviewSentencesFromReviewService(userId, limit);
}

export async function getReviewWords(userId: string, limit: number = 20): Promise<ReviewWordItem[]> {
  return getReviewWordsFromReviewService(userId, limit);
}

export async function getLearningProgressSummary(userId: string): Promise<LearningProgressSummary> {
  const supabase = createAdminClient();
  
  const [bundleCounts, { count: wordsInMemory, error: wordsInMemoryError }] = await Promise.all([
    getLearningProgressBundleCounts(supabase, userId),
    supabase
      .from('user_word_interactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('proficiency_level', 2),
  ]);

  if (wordsInMemoryError) {
    console.error('Error counting words in memory:', wordsInMemoryError);
  }

  const { data: stats, error: statsError } = await supabase
    .from('user_learning_stats')
    .select('completed_sentences, earned_stars, practiced_words, total_correct_count, total_incorrect_count')
    .eq('user_id', userId)
    .maybeSingle();

  let summary: LearningProgressSummary;

  if (statsError || !stats) {
    try {
      const seededStats = !stats ? await seedLearningStatsFromInteractions(supabase, userId) : null;
      summary = toLearningProgressSummary(seededStats || await calculateLearningStatsFromInteractions(supabase, userId), bundleCounts);
    } catch {
      summary = toLearningProgressSummary(await calculateLearningStatsFromInteractions(supabase, userId), bundleCounts);
    }
  } else {
    summary = toLearningProgressSummary(stats as LearningStatsValues, bundleCounts);
  }

  return {
    ...summary,
    wordsInMemory: wordsInMemory || 0,
  };
}

export async function getLearningProficiencySummary(userId: string): Promise<LearningProficiencySummary> {
  const supabase = createAdminClient();
  const [sentenceLevels, wordLevels] = await Promise.all([
    fetchProficiencyLevels(supabase, 'user_sentence_interactions', userId),
    fetchProficiencyLevels(supabase, 'user_word_interactions', userId),
  ]);

  return {
    sentences: summarizeProficiencyLevels(sentenceLevels),
    words: summarizeProficiencyLevels(wordLevels),
  };
}

async function fetchProficiencyLevels(
  supabase: ReturnType<typeof createAdminClient>,
  table: 'user_sentence_interactions' | 'user_word_interactions',
  userId: string,
) {
  const pageSize = 1000;
  const levels: number[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select('proficiency_level, correct_count, incorrect_count, last_reviewed_at, metadata')
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error(`Error fetching ${table} proficiency levels:`, error);
      return levels;
    }

    const rows = data || [];
    for (const row of rows) {
      const level = Number(row.proficiency_level || 0);
      const hasActivity =
        level > 0 ||
        Number(row.correct_count || 0) > 0 ||
        Number(row.incorrect_count || 0) > 0 ||
        Boolean(row.last_reviewed_at) ||
        (row.metadata &&
          typeof row.metadata === 'object' &&
          (row.metadata as Record<string, unknown>).last_practice_is_correct === false);
      if (hasActivity) {
        levels.push(level);
      }
    }
    if (rows.length < pageSize) return levels;
  }
}

function summarizeProficiencyLevels(levels: number[]): LearningProficiencyDistribution {
  const distribution = {
    total: levels.length,
    learning: 0,
    familiar: 0,
    almostMastered: 0,
    mastered: 0,
  };

  for (const level of levels) {
    if (level <= 1) distribution.learning += 1;
    else if (level <= 3) distribution.familiar += 1;
    else if (level === 4) distribution.almostMastered += 1;
    else if (level >= 5) distribution.mastered += 1;
  }

  return distribution;
}

async function calculateLearningProgressSummaryFromInteractions(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
  bundleCounts: Pick<LearningProgressSummary, 'completedBundles' | 'activeBundles'>,
): Promise<LearningProgressSummary> {
  return toLearningProgressSummary(await calculateLearningStatsFromInteractions(supabase, userId), bundleCounts);
}

async function calculateLearningStatsFromInteractions(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<LearningStatsValues> {
  const [
    { data: itemInteractions, error: itemInteractionsError },
    { data: wordInteractions, error: practicedWordsError },
  ] = await Promise.all([
    supabase
      .from('user_bundle_item_interactions')
      .select('is_completed, correct_count, incorrect_count, metadata')
      .eq('user_id', userId),
    supabase
      .from('user_word_interactions')
      .select('metadata, last_reviewed_at')
      .eq('user_id', userId)
      .not('last_reviewed_at', 'is', null),
  ]);

  if (itemInteractionsError) {
    console.error('Error fetching learning progress item interactions:', itemInteractionsError);
    return {
      completed_sentences: 0,
      earned_stars: 0,
      practiced_words: 0,
      total_correct_count: 0,
      total_incorrect_count: 0,
    };
  }

  if (practicedWordsError) {
    console.error('Error counting practiced words:', practicedWordsError);
  }

  const rows = (itemInteractions || []) as Array<{
    is_completed: boolean | null;
    correct_count: number | null;
    incorrect_count: number | null;
    metadata: Record<string, unknown> | null;
  }>;
  const completedSentences = rows.filter((row) => row.is_completed).length;
  const wordCorrect = (wordInteractions || []).reduce((sum, row) => sum + Number(row.metadata?.standalone_correct_count || 0), 0);
  const wordIncorrect = (wordInteractions || []).reduce((sum, row) => sum + Number(row.metadata?.standalone_incorrect_count || 0), 0);
  const totalCorrect = wordCorrect + rows.reduce((total, row) => total + Number(row.correct_count || 0), 0);
  const totalIncorrect = wordIncorrect + rows.reduce((total, row) => total + Number(row.incorrect_count || 0), 0);
  const earnedStars = rows.reduce((total, row) => total + calculateSentenceStars(row.metadata), 0);

  return {
    completed_sentences: completedSentences,
    earned_stars: earnedStars,
    practiced_words: (wordInteractions || []).length,
    total_correct_count: totalCorrect,
    total_incorrect_count: totalIncorrect,
  };
}

async function seedLearningStatsFromInteractions(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<LearningStatsValues> {
  const calculatedStats = await calculateLearningStatsFromInteractions(supabase, userId);
  const { error: insertError } = await supabase
    .from('user_learning_stats')
    .insert({
      user_id: userId,
      ...calculatedStats,
      metadata: {
        seeded_from_interactions_at: new Date().toISOString(),
      },
    });

  if (insertError && insertError.code !== '23505') {
    console.error('Error seeding learning stats:', insertError);
    throw insertError;
  }

  if (insertError?.code === '23505') {
    const { data: existingStats, error: existingError } = await supabase
      .from('user_learning_stats')
      .select('completed_sentences, earned_stars, practiced_words, total_correct_count, total_incorrect_count')
      .eq('user_id', userId)
      .maybeSingle();

    if (existingError) {
      console.error('Error fetching concurrently seeded learning stats:', existingError);
      return calculatedStats;
    }

    if (existingStats) return existingStats as LearningStatsValues;
  }

  return calculatedStats;
}

async function ensureLearningStatsBaseline(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
) {
  const { data: existingStats, error: existingError } = await supabase
    .from('user_learning_stats')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (existingError) {
    console.error('Error checking learning stats baseline:', existingError);
    return false;
  }

  if (existingStats) return true;

  try {
    await seedLearningStatsFromInteractions(supabase, userId);
    return true;
  } catch {
    return false;
  }
}

async function safeIncrementLearningStats(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
  delta: LearningStatsDelta,
) {
  if (!hasLearningStatsDelta(delta)) return;

  try {
    const { error } = await supabase.rpc('increment_user_learning_stats', {
      p_user_id: userId,
      p_completed_sentences_delta: delta.completedSentences,
      p_earned_stars_delta: delta.earnedStars,
      p_practiced_words_delta: delta.practicedWords,
      p_total_correct_delta: delta.totalCorrect,
      p_total_incorrect_delta: delta.totalIncorrect,
    });

    if (error) {
      console.error('Error incrementing learning stats:', error);
    }
  } catch (error) {
    console.error('Error incrementing learning stats:', error);
  }
}

function hasLearningStatsDelta(delta: LearningStatsDelta) {
  return (
    delta.completedSentences > 0 ||
    delta.earnedStars > 0 ||
    delta.practicedWords > 0 ||
    delta.totalCorrect > 0 ||
    delta.totalIncorrect > 0
  );
}

async function getLearningProgressBundleCounts(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<Pick<LearningProgressSummary, 'completedBundles' | 'activeBundles'>> {
  const { data, error } = await supabase.from('user_bundle_interactions').select('bundle_id, is_started').eq('user_id', userId);
  if (error) throw error;
  const states = await loadBundleCompletion(userId, (data || []).map(row => String(row.bundle_id)));
  return {
    completedBundles: (data || []).filter(row => states.get(String(row.bundle_id))?.isCompleted).length,
    activeBundles: (data || []).filter(row => (row.is_started || Number(states.get(String(row.bundle_id))?.progressRatio) > 0) && !states.get(String(row.bundle_id))?.isCompleted).length,
  };
}

function toLearningProgressSummary(
  stats: LearningStatsValues,
  bundleCounts: Pick<LearningProgressSummary, 'completedBundles' | 'activeBundles'>,
): LearningProgressSummary {
  const totalAttempts = stats.total_correct_count + stats.total_incorrect_count;

  return {
    completedSentences: stats.completed_sentences,
    earnedStars: stats.earned_stars,
    practicedWords: stats.practiced_words,
    wordsInMemory: 0,
    totalCorrectCount: stats.total_correct_count,
    totalIncorrectCount: stats.total_incorrect_count,
    practiceAccuracyPercent: totalAttempts > 0 ? Math.round((stats.total_correct_count / totalAttempts) * 100) : 0,
    completedBundles: bundleCounts.completedBundles,
    activeBundles: bundleCounts.activeBundles,
  };
}

export async function getRecentStudiedBundle(userId: string, language: PracticeLanguage = 'ko'): Promise<RecentStudiedBundle | null> {
  const supabase = createAdminClient();

  const { data: interactions, error: interactionError } = await supabase
    .from('user_bundle_interactions')
    .select('*')
    .eq('user_id', userId)
    .not('last_studied_at', 'is', null)
    .order('last_studied_at', { ascending: false })
    .limit(12);

  if (interactionError) {
    console.error('Error fetching recent bundle interaction:', interactionError);
    return null;
  }

  const bundleInteractions = (interactions || []) as UserBundleInteraction[];

  if (bundleInteractions.length === 0) {
    return null;
  }

  const completionById = await loadBundleCompletion(userId, bundleInteractions.map(row => row.bundle_id), language);
  for (const interaction of bundleInteractions) {
    if (!interaction.bundle_id || completionById.get(interaction.bundle_id)?.isCompleted) {
      continue;
    }

    const [
      { data: bundle, error: bundleError },
      { data: currentItem, error: currentItemError },
      { count: totalItems, error: totalError },
      { count: completedItems, error: completedError },
    ] = await Promise.all([
      supabase
        .from('bundle')
        .select(`
          id,
          title,
          title_en,
          description,
          description_en,
          level,
          thumbnail_url,
          bundle_category(id, name, name_en),
          bundle_type(id, name, code)
        `)
        .eq('id', interaction.bundle_id)
        .maybeSingle(),
      interaction.current_bundle_item_id
        ? supabase
            .from('bundle_items')
            .select('id, order_index, sentences(sentence, translation, translation_en)')
            .eq('id', interaction.current_bundle_item_id)
            .eq('bundle_id', interaction.bundle_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from('bundle_items')
        .select('id', { count: 'exact', head: true })
        .not('sentence_id', 'is', null)
        .eq('bundle_id', interaction.bundle_id),
      supabase
        .from('user_bundle_item_interactions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('bundle_id', interaction.bundle_id)
        .eq('is_completed', true),
    ]);

    if (bundleError) {
      console.error('Error fetching recent bundle:', bundleError);
      continue;
    }

    if (!bundle) {
      continue;
    }

    if (currentItemError) {
      console.error('Error fetching current bundle item:', currentItemError);
    }

    if (totalError) {
      console.error('Error counting recent bundle items:', totalError);
    }

    if (completedError) {
      console.error('Error counting completed recent bundle items:', completedError);
    }

    const total = totalItems || 0;
    const completed = completedItems || 0;
    const progressRatio = completionById.get(interaction.bundle_id)?.progressRatio || 0;
    const progressPercent = Math.round(progressRatio * 100);

    if (completionById.get(interaction.bundle_id)?.isCompleted) {
      continue;
    }

    const normalizedBundle = {
      ...bundle,
      bundle_category: normalizeSingleRelation(bundle.bundle_category),
      bundle_type: normalizeSingleRelation(bundle.bundle_type),
    } as unknown as RecentStudiedBundle['bundle'];

    return {
      learning: getHomeBundleLearning(interaction.bundle_id, completionById.get(interaction.bundle_id)!, interaction.current_bundle_item_id, language),
      interaction: { ...interaction, is_completed: false, progress_ratio: progressRatio },
      bundle: normalizedBundle,
      currentItem: currentItem
        ? {
            id: currentItem.id,
            order_index: currentItem.order_index,
            sentence: normalizeSingleRelation(currentItem.sentences),
          }
        : null,
      totalItems: total,
      completedItems: completed,
      progressPercent,
    };
  }

  return null;
}

export async function getRecentLearningActivities(
  userId: string,
  options: { excludeBundleId?: string | null; limit?: number; language?: PracticeLanguage } = {},
): Promise<RecentLearningActivity[]> {
  const supabase = createAdminClient();
  const limit = Math.max(1, Math.min(options.limit || 4, 12));
  const interactionLimit = Math.min(limit * 3, 24);

  let query = supabase
    .from('user_bundle_interactions')
    .select('*')
    .eq('user_id', userId)
    .not('last_studied_at', 'is', null)
    .order('last_studied_at', { ascending: false })
    .limit(interactionLimit);

  if (options.excludeBundleId) {
    query = query.neq('bundle_id', options.excludeBundleId);
  }

  const { data: interactions, error: interactionError } = await query;

  if (interactionError) {
    console.error('Error fetching recent learning activities:', interactionError);
    return [];
  }

  const bundleInteractions = (interactions || []) as UserBundleInteraction[];
  const bundleIds = bundleInteractions.map((interaction) => interaction.bundle_id).filter(Boolean);

  if (bundleIds.length === 0) {
    return [];
  }

  const completionById = await loadBundleCompletion(userId, bundleIds, options.language);
  const [
    { data: bundles, error: bundleError },
    { data: itemRows, error: itemError },
    { data: completedRows, error: completedError },
  ] = await Promise.all([
    supabase
      .from('bundle')
      .select(`
        id,
        title,
        title_en,
        thumbnail_url,
        bundle_category(id, name, name_en),
        bundle_type(id, name, code)
      `)
      .in('id', bundleIds)
      .eq('is_published', true),
    supabase
      .from('bundle_items')
      .select('bundle_id')
      .not('sentence_id', 'is', null)
      .in('bundle_id', bundleIds),
    supabase
      .from('user_bundle_item_interactions')
      .select('bundle_id')
      .eq('user_id', userId)
      .eq('is_completed', true)
      .in('bundle_id', bundleIds),
  ]);

  if (bundleError) {
    console.error('Error fetching recent learning activity bundles:', bundleError);
    return [];
  }

  if (itemError) {
    console.error('Error counting recent learning activity items:', itemError);
  }

  if (completedError) {
    console.error('Error counting completed recent learning activity items:', completedError);
  }

  const bundleById = new Map(
    (bundles || []).map((bundle) => [
      String(bundle.id),
      {
        ...bundle,
        bundle_category: normalizeSingleRelation(bundle.bundle_category),
        bundle_type: normalizeSingleRelation(bundle.bundle_type),
      } as unknown as RecentLearningActivity['bundle'],
    ]),
  );
  const totalByBundleId = countRowsByBundleId(itemRows || []);
  const completedByBundleId = countRowsByBundleId(completedRows || []);

  return bundleInteractions.flatMap((interaction) => {
    const bundle = bundleById.get(interaction.bundle_id);
    if (!bundle) return [];

    const totalItems = totalByBundleId.get(interaction.bundle_id) || 0;
    const completedItems = completedByBundleId.get(interaction.bundle_id) || 0;
    const completion = completionById.get(interaction.bundle_id)!;
    const progressRatio = completion.progressRatio;

    return [{
      learning: getHomeBundleLearning(interaction.bundle_id, completion, interaction.current_bundle_item_id, options.language),
      interaction: { ...interaction, is_completed: completion.isCompleted, progress_ratio: progressRatio },
      bundle,
      totalItems,
      completedItems,
      progressPercent: Math.round(progressRatio * 100),
    }];
  }).slice(0, limit);
}

export async function getActiveLearningBundles(userId: string, limit = 20, language: PracticeLanguage = 'ko'): Promise<ActiveLearningBundle[]> {
  const supabase = createAdminClient();

  const { data: interactions, error: interactionError } = await supabase
    .from('user_bundle_interactions')
    .select('*')
    .eq('user_id', userId)
    .order('last_studied_at', { ascending: false, nullsFirst: false });

  if (interactionError) {
    console.error('Error fetching active learning bundles:', interactionError);
    return [];
  }

  const bundleInteractions = (interactions || []) as UserBundleInteraction[];
  const bundleIds = bundleInteractions.map((interaction) => interaction.bundle_id).filter(Boolean);

  if (bundleIds.length === 0) {
    return [];
  }

  const completionById = await loadBundleCompletion(userId, bundleIds, language);

  const [
    { data: bundles, error: bundleError },
    { data: itemRows, error: itemError },
    { data: completedRows, error: completedError },
  ] = await Promise.all([
    supabase
      .from('bundle')
      .select(`
        id,
        title,
        title_en,
        level,
        thumbnail_url,
        bundle_category(id, name, name_en),
        bundle_type(id, name, code)
      `)
      .in('id', bundleIds)
      .eq('is_published', true),
    supabase
      .from('bundle_items')
      .select('bundle_id')
      .not('sentence_id', 'is', null)
      .in('bundle_id', bundleIds),
    supabase
      .from('user_bundle_item_interactions')
      .select('bundle_id')
      .eq('user_id', userId)
      .eq('is_completed', true)
      .in('bundle_id', bundleIds),
  ]);

  if (bundleError) {
    console.error('Error fetching active learning bundle details:', bundleError);
    return [];
  }

  if (itemError) {
    console.error('Error counting active learning bundle items:', itemError);
  }

  if (completedError) {
    console.error('Error counting completed active learning bundle items:', completedError);
  }

  const bundleById = new Map(
    (bundles || []).map((bundle) => [
      String(bundle.id),
      {
        ...bundle,
        bundle_category: normalizeSingleRelation(bundle.bundle_category),
        bundle_type: normalizeSingleRelation(bundle.bundle_type),
      } as unknown as RecentLearningActivity['bundle'],
    ]),
  );
  const totalByBundleId = countRowsByBundleId(itemRows || []);
  const completedByBundleId = countRowsByBundleId(completedRows || []);

  return bundleInteractions.flatMap((interaction) => {
    const bundle = bundleById.get(interaction.bundle_id);
    const completion = completionById.get(interaction.bundle_id)!;
    if (!bundle || completion.isCompleted || (!interaction.is_started && completion.progressRatio === 0)) return [];

    const totalItems = totalByBundleId.get(interaction.bundle_id) || 0;
    const completedItems = completedByBundleId.get(interaction.bundle_id) || 0;
    const progressRatio = completionById.get(interaction.bundle_id)?.progressRatio || 0;

    return [{
      learning: getHomeBundleLearning(interaction.bundle_id, completion, interaction.current_bundle_item_id, language),
      interaction: { ...interaction, is_completed: completion.isCompleted, progress_ratio: progressRatio },
      bundle,
      totalItems,
      completedItems,
      progressPercent: Math.round(progressRatio * 100),
      currentBundleItemId: interaction.current_bundle_item_id || null,
    }];
  }).slice(0, limit);
}

export async function getBundleProgressSummary(
  userId: string | null | undefined,
  bundleId: string,
  totalItems: number,
): Promise<BundleProgressSummary> {
  const { count: sentenceCount, error: sentenceCountError } = await createAdminClient()
    .from('bundle_items').select('id', { count: 'exact', head: true })
    .eq('bundle_id', bundleId).not('sentence_id', 'is', null);
  if (sentenceCountError) throw sentenceCountError;
  totalItems = sentenceCount || 0;
  if (!userId) {
    return createEmptyBundleProgress(totalItems);
  }

  const supabase = createAdminClient();
  const [{ data: bundleInteraction, error: bundleError }, states] = await Promise.all([
    supabase.from('user_bundle_interactions').select('*').eq('user_id', userId).eq('bundle_id', bundleId).maybeSingle(),
    loadBundleCompletion(userId, [bundleId]),
  ]);
  if (bundleError) throw bundleError;
  const { items: _items, interactions: rows, ...completion } = states.get(bundleId)!;
  const interactions = rows as UserBundleItemInteraction[];
  const completedItems = interactions.filter(item => item.is_completed).length;
  const progressRatio = completion.progressRatio;

  return {
    completion,
    bundleInteraction: bundleInteraction ? { ...bundleInteraction, is_completed: completion.isCompleted, progress_ratio: progressRatio, completed_at: completion.isCompleted ? bundleInteraction.completed_at : null } as UserBundleInteraction : null,
    itemInteractions: interactions,
    totalItems,
    completedItems,
    progressRatio,
    progressPercent: Math.round(progressRatio * 100),
    currentBundleItemId: bundleInteraction?.current_bundle_item_id || null,
    currentPracticeItemIds: normalizePracticeItemIds(bundleInteraction?.current_practice_item_ids),
  };
}

export async function listUserBundleInteractionsForBundles(
  userId: string | null | undefined,
  bundleIds: string[],
): Promise<UserBundleInteraction[]> {
  if (!userId || bundleIds.length === 0) {
    return [];
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('user_bundle_interactions')
    .select('*')
    .eq('user_id', userId)
    .in('bundle_id', bundleIds);

  if (error || !data || data.length === 0) {
    if (error) {
      console.error('Error fetching user bundle interactions for bundles:', error);
    }
    return [];
  }

  const states = await loadBundleCompletion(userId, bundleIds);
  return data.map(row => {
    const state = states.get(String(row.bundle_id))!;
    return { ...row, is_completed: state.isCompleted, progress_ratio: state.progressRatio, completed_at: state.isCompleted ? row.completed_at : null,
      earned_stars: state.stars.earned, max_stars: state.stars.max } as UserBundleInteraction;
  });
}

// Persist snapshots for existing user bundles. Reads still derive state so legacy rows
// and content changes cannot override current completion.
async function syncBundleCompletion(userId: string, bundleIds: string[]) {
  const supabase = createAdminClient();
  let query = supabase.from('user_bundle_interactions').select('*').eq('user_id', userId);
  if (bundleIds) query = query.in('bundle_id', bundleIds);
  const { data, error } = await query;
  if (error) throw error;
  const states = await loadBundleCompletion(userId, (data || []).map(row => String(row.bundle_id)));
  for (const row of data || []) {
    const state = states.get(String(row.bundle_id))!;
    if (row.is_completed === state.isCompleted && Number(row.progress_ratio) === state.progressRatio && (state.isCompleted ? Boolean(row.completed_at) : !row.completed_at)) continue;
    const { error: saveError } = await supabase.from('user_bundle_interactions').upsert({
      user_id: userId, bundle_id: row.bundle_id,
      is_completed: state.isCompleted, progress_ratio: state.progressRatio,
      completed_at: state.isCompleted ? row.completed_at || new Date().toISOString() : null,
    }, { onConflict: 'user_id,bundle_id' });
    if (saveError) throw saveError;
  }
}

export async function recordBundleStudyAccess(
  userId: string,
  bundleId: string,
  currentBundleItemId: string | null,
) {
  const supabase = createAdminClient();
  const now = new Date().toISOString();

  if (currentBundleItemId) {
    const { data: bundleItem, error: bundleItemError } = await supabase
      .from('bundle_items')
      .select('id')
      .eq('id', currentBundleItemId)
      .eq('bundle_id', bundleId)
      .maybeSingle();

    if (bundleItemError || !bundleItem) {
      throw new Error('Bundle item does not belong to the requested bundle.');
    }
  }

  const { data: existingInteraction, error: existingError } = await supabase
    .from('user_bundle_interactions')
    .select('started_at')
    .eq('user_id', userId)
    .eq('bundle_id', bundleId)
    .maybeSingle();

  if (existingError) {
    console.error('Error fetching user bundle interaction:', existingError);
    throw existingError;
  }

  const { error } = await supabase
    .from('user_bundle_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        is_started: true,
        current_bundle_item_id: currentBundleItemId,
        started_at: existingInteraction?.started_at || now,
        last_studied_at: now,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_id',
      },
    );

  if (error) {
    console.error('Error recording bundle study access:', error);
    throw error;
  }
}

export async function recordBundleItemPlay(
  userId: string,
  bundleId: string,
  bundleItemId: string,
) {
  const supabase = createAdminClient();
  const now = new Date().toISOString();

  const { data: bundleItem, error: bundleItemError } = await supabase
    .from('bundle_items')
    .select('id')
    .eq('id', bundleItemId)
    .eq('bundle_id', bundleId)
    .maybeSingle();

  if (bundleItemError || !bundleItem) {
    throw new Error('Bundle item does not belong to the requested bundle.');
  }

  const { data: existingItem, error: existingItemError } = await supabase
    .from('user_bundle_item_interactions')
    .select('play_count, metadata')
    .eq('user_id', userId)
    .eq('bundle_item_id', bundleItemId)
    .maybeSingle();

  if (existingItemError) {
    console.error('Error fetching bundle item interaction for play:', existingItemError);
  }

  const nextPlayCount = (Number(existingItem?.play_count) || 0) + 1;

  const { error: upsertError } = await supabase
    .from('user_bundle_item_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        bundle_item_id: bundleItemId,
        play_count: nextPlayCount,
        last_played_at: now,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_item_id',
      },
    );

  if (upsertError) {
    console.error('Error recording item play count:', upsertError);
    throw upsertError;
  }

  const { data: existingBundleInteraction } = await supabase
    .from('user_bundle_interactions')
    .select('started_at')
    .eq('user_id', userId)
    .eq('bundle_id', bundleId)
    .maybeSingle();

  await supabase
    .from('user_bundle_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        is_started: true,
        current_bundle_item_id: bundleItemId,
        started_at: existingBundleInteraction?.started_at || now,
        last_studied_at: now,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_id',
      },
    );

  await safeRecordLearningDailyActivity({
    userId,
    activityType: 'bundle_study_access',
    bundleId,
    bundleItemId,
  });

  return { play_count: nextPlayCount, last_played_at: now };
}

export async function updateBundlePinnedState(
  userId: string,
  bundleId: string,
  isPinned: boolean,
) {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('user_bundle_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        is_pinned: isPinned,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,bundle_id',
      },
    )
    .select()
    .single();

  if (error) {
    console.error('Error updating bundle pinned state:', error);
    throw error;
  }

  return data as UserBundleInteraction;
}

async function getPracticeBundleItem(bundleId: string, bundleItemId: string) {
  const { data, error } = await createAdminClient()
    .from('bundle_items')
    .select('*, words(*), sentences(*, word_sentence_map(used_as, words(*)))')
    .eq('bundle_id', bundleId)
    .eq('id', bundleItemId)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as (PracticeBundleItem & { sentence_id: number | null }) | null;
}

async function validatePracticeTarget(bundleId: string, mode: PracticeMode, bundleItemId: string, wordId?: number | null) {
  const definition: PracticeDefinition = PRACTICE_REGISTRY[mode];
  const item = await getPracticeBundleItem(bundleId, bundleItemId);
  if (!item || (!definition.isEligible(item, 'ko') && !definition.isEligible(item, 'en'))) {
    throw new Error('This item is not available for the requested practice.');
  }
  if (definition.target === 'word' || definition.updatesRelatedWord) {
    if (!Number.isSafeInteger(wordId) || Number(wordId) <= 0) throw new Error('A valid word is required.');
    const linked = definition.target === 'word'
      ? getPracticeWordTargets([item], mode, 'ko').some(target => Number(target.word.id) === wordId)
      : definition.getWords?.(item).some(word => Number(word.id) === wordId);
    if (!linked) throw new Error('Word does not belong to the requested bundle item.');
  }
  return item;
}

export async function recordBundlePracticeAccess(
  userId: string,
  bundleId: string,
  practiceMode: BundlePracticeMode,
  currentBundleItemId: string,
  currentWordId?: number | null,
) {
  if (!isBundlePracticeMode(practiceMode)) throw new Error('Unknown practice mode.');
  const definition = PRACTICE_REGISTRY[practiceMode];
  // Access for sentence activities does not select an answer word yet.
  if (definition.target === 'word') {
    await validatePracticeTarget(bundleId, practiceMode, currentBundleItemId, currentWordId);
  } else {
    const item = await getPracticeBundleItem(bundleId, currentBundleItemId);
    if (!item) throw new Error('Bundle item does not belong to the requested bundle.');
  }
  const supabase = createAdminClient();
  const now = new Date().toISOString();
  const { data: existingInteraction, error: existingError } = await supabase
    .from('user_bundle_interactions')
    .select('started_at, current_practice_item_ids')
    .eq('user_id', userId)
    .eq('bundle_id', bundleId)
    .maybeSingle();

  if (existingError) {
    console.error('Error fetching user bundle interaction:', existingError);
    throw existingError;
  }

  const currentPracticeItemIds = {
    ...normalizePracticeItemIds(existingInteraction?.current_practice_item_ids),
    [practiceMode]: definition.target === 'word' ? String(currentWordId) : currentBundleItemId,
  };

  const { error } = await supabase
    .from('user_bundle_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        is_started: true,
        current_practice_item_ids: currentPracticeItemIds,
        started_at: existingInteraction?.started_at || now,
        last_studied_at: now,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_id',
      },
    );

  if (error) {
    console.error('Error recording bundle practice access:', error);
    throw error;
  }

}

export async function recordBundleItemPractice(
  userId: string,
  bundleId: string,
  bundleItemId: string,
  mode: PracticeMode,
  isCorrect: boolean,
  wordId?: number | null,
) {
  if (!isBundlePracticeMode(mode) || !isScoredPracticeMode(mode)) throw new Error('This mode does not accept correctness results.');
  const definition = PRACTICE_REGISTRY[mode];
  const bundleItem = await validatePracticeTarget(bundleId, mode, bundleItemId, wordId);
  if (definition.target === 'word') {
    await recordWordReviewResult(userId, wordId!, isCorrect, mode);
    await recordBundlePracticeAccess(userId, bundleId, mode, bundleItemId, wordId);
    if (isCorrect) await recordCompletedBundleWord(userId, bundleId, wordId!);
    await syncBundleCompletion(userId, [bundleId]);
    return getBundleProgressSummary(userId, bundleId, 0);
  }
  const supabase = createAdminClient();
  const now = new Date().toISOString();
  const { data: existingItemInteraction, error: existingItemError } = await supabase
    .from('user_bundle_item_interactions')
    .select('*')
    .eq('user_id', userId)
    .eq('bundle_item_id', bundleItemId)
    .maybeSingle();

  if (existingItemError) {
    console.error('Error fetching bundle item interaction:', existingItemError);
    throw existingItemError;
  }

  const wasCompleted = Boolean(existingItemInteraction?.is_completed);
  const isCompleted = wasCompleted || isCorrect;
  const existingMetadata = existingItemInteraction?.metadata || {};
  const statsBaselineReady = await ensureLearningStatsBaseline(supabase, userId);
  const statsDelta: LearningStatsDelta = {
    completedSentences: !wasCompleted && isCorrect ? 1 : 0,
    earnedStars: isCorrect && !hasEarnedPracticeStar(existingMetadata, mode) ? definition.stars : 0,
    practicedWords: 0,
    totalCorrect: isCorrect ? 1 : 0,
    totalIncorrect: isCorrect ? 0 : 1,
  };
  const metadata = {
    ...existingMetadata,
    last_practice_mode: mode,
    last_practice_is_correct: isCorrect,
    practice_modes: updatePracticeModeMetadata(existingMetadata.practice_modes, mode, isCorrect, now),
  };

  const { error: itemError } = await supabase
    .from('user_bundle_item_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        bundle_item_id: bundleItemId,
        is_completed: isCompleted,
        correct_count: Number(existingItemInteraction?.correct_count || 0) + (isCorrect ? 1 : 0),
        incorrect_count: Number(existingItemInteraction?.incorrect_count || 0) + (isCorrect ? 0 : 1),
        last_practiced_at: now,
        completed_at: isCompleted ? existingItemInteraction?.completed_at || now : null,
        metadata,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_item_id',
      },
    );

  if (itemError) {
    console.error('Error marking bundle item completed:', itemError);
    throw itemError;
  }

  if (statsBaselineReady) {
    await safeIncrementLearningStats(supabase, userId, statsDelta);
  }

  let masteredSentencesDelta = 0;
  // user_sentence_interactions 테이블 업데이트 추가 (문장 학습 숙련도/스트릭 반영)
  if (bundleItem.sentence_id) {
    const { data: existingSentenceInteraction, error: sentenceFetchError } = await supabase
      .from('user_sentence_interactions')
      .select('*')
      .eq('user_id', userId)
      .eq('sentence_id', bundleItem.sentence_id)
      .maybeSingle();

    if (sentenceFetchError) {
      console.error('Error fetching sentence interaction:', sentenceFetchError);
    } else {
      const currentLevel = Number(existingSentenceInteraction?.proficiency_level || 0);
      const newStreakCount = isCorrect ? Number(existingSentenceInteraction?.streak_count || 0) + 1 : 0;
      
      let calculatedLevel = 0;
      if (newStreakCount >= 15) calculatedLevel = 5;
      else if (newStreakCount >= 10) calculatedLevel = 4;
      else if (newStreakCount >= 6) calculatedLevel = 3;
      else if (newStreakCount >= 3) calculatedLevel = 2;
      else if (newStreakCount >= 1) calculatedLevel = 1;

      const newProficiencyLevel = isCorrect 
        ? Math.max(currentLevel, calculatedLevel)
        : currentLevel > 0 ? Math.max(1, currentLevel - 1) : 0;

      if (currentLevel < 5 && newProficiencyLevel >= 5) {
        masteredSentencesDelta = 1;
      }

      const existingSentenceMetadata = existingSentenceInteraction?.metadata || {};
      const sentenceMetadata = {
        ...existingSentenceMetadata,
        last_practice_mode: mode,
        last_practice_is_correct: isCorrect,
        practice_modes: updatePracticeModeMetadata(
          (existingSentenceMetadata as any).practice_modes,
          mode,
          isCorrect,
          now
        ),
      };

      const { error: sentenceUpsertError } = await supabase
        .from('user_sentence_interactions')
        .upsert(
          {
            user_id: userId,
            sentence_id: bundleItem.sentence_id,
            correct_count: Number(existingSentenceInteraction?.correct_count || 0) + (isCorrect ? 1 : 0),
            incorrect_count: Number(existingSentenceInteraction?.incorrect_count || 0) + (isCorrect ? 0 : 1),
            streak_count: newStreakCount,
            proficiency_level: newProficiencyLevel,
            last_reviewed_at: now,
            metadata: sentenceMetadata,
            updated_at: now,
          },
          {
            onConflict: 'user_id,sentence_id',
          }
        );

      if (sentenceUpsertError) {
        console.error('Error upserting user sentence interaction:', sentenceUpsertError);
      }
    }
  }

  if (definition.updatesRelatedWord && wordId) {
    await recordWordReviewResult(userId, wordId, isCorrect, mode, { countAttempt: false, recordActivity: false });
    if (isCorrect) {
      await recordBundlePracticeAccess(userId, bundleId, mode, bundleItemId);
      await recordCompletedBundleWord(userId, bundleId, wordId);
    }
  }

  const completion = (await loadBundleCompletion(userId, [bundleId])).get(bundleId)!;
  const { data: existingBundleInteraction, error: existingError } = await supabase
    .from('user_bundle_interactions').select('*').eq('user_id', userId).eq('bundle_id', bundleId).maybeSingle();
  if (existingError) throw existingError;
  const total = completion.items.filter(item => item.sentence_id != null).length;
  const progressRatio = completion.progressRatio;
  const isBundleCompleted = completion.isCompleted;
  const currentPracticeItemIds = {
    ...normalizePracticeItemIds(existingBundleInteraction?.current_practice_item_ids),
    [mode]: bundleItemId,
  };

  const { error: bundleError } = await supabase
    .from('user_bundle_interactions')
    .upsert(
      {
        user_id: userId,
        bundle_id: bundleId,
        is_started: true,
        is_completed: isBundleCompleted,
        progress_ratio: progressRatio,
        current_practice_item_ids: currentPracticeItemIds,
        started_at: existingBundleInteraction?.started_at || now,
        completed_at: isBundleCompleted ? existingBundleInteraction?.completed_at || now : null,
        last_studied_at: now,
        updated_at: now,
      },
      {
        onConflict: 'user_id,bundle_id',
      },
    );

  if (bundleError) {
    console.error('Error updating bundle progress:', bundleError);
    throw bundleError;
  }

  await safeRecordLearningDailyActivity({
    userId,
    activityType: 'practice_result',
    bundleId,
    bundleItemId,
    practiceMode: mode,
    isCorrect,
    earnedStarsDelta: statsDelta.earnedStars,
    completedSentencesDelta: statsDelta.completedSentences,
    masteredSentencesDelta,
    totalCorrectDelta: statsDelta.totalCorrect,
    totalIncorrectDelta: statsDelta.totalIncorrect,
  });

  return getBundleProgressSummary(userId, bundleId, total);
}

function createEmptyBundleProgress(totalItems: number): BundleProgressSummary {
  return {
    bundleInteraction: null,
    itemInteractions: [],
    totalItems,
    completedItems: 0,
    progressRatio: 0,
    progressPercent: 0,
    currentBundleItemId: null,
    currentPracticeItemIds: {},
  };
}

function normalizePracticeItemIds(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

async function safeRecordLearningDailyActivity(input: RecordLearningDailyActivityInput) {
  try {
    await recordLearningDailyActivity(input);
  } catch (error) {
    console.error('Error recording daily learning activity:', error);
  }
}

function normalizeSingleRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) {
    return value[0] || null;
  }

  return value || null;
}

function countRowsByBundleId(rows: Array<{ bundle_id?: string | null }>) {
  return rows.reduce<Map<string, number>>((counts, row) => {
    if (!row.bundle_id) return counts;
    counts.set(row.bundle_id, (counts.get(row.bundle_id) || 0) + 1);
    return counts;
  }, new Map());
}

function updatePracticeModeMetadata(
  value: unknown,
  mode: PracticeMode,
  isCorrect: boolean,
  practicedAt: string,
) {
  const practiceModes = normalizePracticeModes(value);
  const currentMode = practiceModes[mode];

  return {
    ...practiceModes,
    [mode]: {
      correct_count: Number(currentMode?.correct_count || 0) + (isCorrect ? 1 : 0),
      incorrect_count: Number(currentMode?.incorrect_count || 0) + (isCorrect ? 0 : 1),
      last_is_correct: isCorrect,
      last_practiced_at: practicedAt,
      first_correct_at: isCorrect ? currentMode?.first_correct_at || practicedAt : currentMode?.first_correct_at || null,
      last_correct_at: isCorrect ? practicedAt : currentMode?.last_correct_at || null,
    },
  };
}

function normalizePracticeModes(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter((entry): entry is [string, Record<string, unknown>] => {
        const [, modeMetadata] = entry;
        return Boolean(modeMetadata) && typeof modeMetadata === 'object' && !Array.isArray(modeMetadata);
      }),
  );
}

export async function recordWordReviewResult(
  userId: string,
  wordId: number,
  isCorrect: boolean,
  mode: PracticeMode,
  options: { countAttempt?: boolean; recordActivity?: boolean } = {},
) {
  const supabase = createAdminClient();
  const now = new Date().toISOString();
  const statsBaselineReady = await ensureLearningStatsBaseline(supabase, userId);

  const { data: existingWordInteraction, error: wordFetchError } = await supabase
    .from('user_word_interactions')
    .select('*')
    .eq('user_id', userId)
    .eq('word_id', wordId)
    .maybeSingle();

  if (wordFetchError) {
    console.error('Error fetching word interaction for review:', wordFetchError);
    throw wordFetchError;
  }

  const currentLevel = Number(existingWordInteraction?.proficiency_level || 0);
  const newStreakCount = isCorrect ? Number(existingWordInteraction?.streak_count || 0) + 1 : 0;

  let calculatedLevel = 0;
  if (newStreakCount >= 15) calculatedLevel = 5;
  else if (newStreakCount >= 10) calculatedLevel = 4;
  else if (newStreakCount >= 6) calculatedLevel = 3;
  else if (newStreakCount >= 3) calculatedLevel = 2;
  else if (newStreakCount >= 1) calculatedLevel = 1;

  const newProficiencyLevel = isCorrect
    ? Math.max(currentLevel, calculatedLevel)
    : currentLevel > 0 ? Math.max(1, currentLevel - 1) : 0;

  const masteredWordsDelta = (currentLevel < 5 && newProficiencyLevel >= 5) ? 1 : 0;

  const existingWordMetadata = existingWordInteraction?.metadata || {};
  const wordMetadata = {
    ...existingWordMetadata,
    // Secondary word effects (e.g. Word Fill) must not count the answer twice.
    standalone_correct_count: Number(existingWordMetadata.standalone_correct_count || 0) + (options.countAttempt !== false && isCorrect ? 1 : 0),
    standalone_incorrect_count: Number(existingWordMetadata.standalone_incorrect_count || 0) + (options.countAttempt !== false && !isCorrect ? 1 : 0),
    last_practice_mode: mode,
    last_practice_is_correct: isCorrect,
    practice_modes: updatePracticeModeMetadata(
      (existingWordMetadata as any).practice_modes,
      mode,
      isCorrect,
      now
    ),
  };

  const { error: wordUpsertError } = await supabase
    .from('user_word_interactions')
    .upsert(
      {
        user_id: userId,
        word_id: wordId,
        correct_count: Number(existingWordInteraction?.correct_count || 0) + (isCorrect ? 1 : 0),
        incorrect_count: Number(existingWordInteraction?.incorrect_count || 0) + (isCorrect ? 0 : 1),
        streak_count: newStreakCount,
        proficiency_level: newProficiencyLevel,
        last_reviewed_at: now,
        metadata: wordMetadata,
        updated_at: now,
      },
      {
        onConflict: 'user_id,word_id',
      }
    );

  if (wordUpsertError) {
    console.error('Error upserting word interaction in review:', wordUpsertError);
    throw wordUpsertError;
  }


  // Also record to user_learning_daily_activity to count streaks and daily goals
  const isFirstEver = !existingWordInteraction?.last_reviewed_at;
  const isFirstToday = isFirstEver || existingWordInteraction.last_reviewed_at.slice(0, 10) !== now.slice(0, 10);

  const statsDelta = {
    completedSentences: 0,
    earnedStars: 0,
    practicedWords: isFirstEver ? 1 : 0,
    totalCorrect: options.countAttempt !== false && isCorrect ? 1 : 0,
    totalIncorrect: options.countAttempt !== false && !isCorrect ? 1 : 0,
  };

  if (statsBaselineReady) await safeIncrementLearningStats(supabase, userId, statsDelta);

  try {
    if (options.recordActivity !== false) await recordLearningDailyActivity({
      userId,
      activityType: 'practice_result',
      practiceMode: mode,
      isCorrect: isCorrect,
      practicedWordsDelta: isFirstToday ? 1 : 0,
      masteredWordsDelta,
      totalCorrectDelta: statsDelta.totalCorrect,
      totalIncorrectDelta: statsDelta.totalIncorrect,
    });
  } catch (error) {
    console.error('Error recording daily learning activity for word:', error);
  }

  return { success: true };
}

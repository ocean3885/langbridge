import { formatWordMeaning } from '@/lib/word-meaning';
import { getReviewDueAt, getReviewIntervalDays, type ReviewDueInteraction } from './review-schedule';
import { nextReviewProficiency } from './review-result';
import { getWordFillMapCandidates, type PracticeLanguage } from '@/lib/practice/registry';
import { isScrambleEligibleSentence } from '@/lib/practice/scramble';
import type { ReviewSentenceItem } from '@/lib/supabase/services/learning-review';

export const REVIEW_DEFAULT_COUNT = 10;
export const REVIEW_MAX_COUNT = 40;
export const REVIEW_COUNTS = [5, 10, 20];
export type SentenceReviewMode = 'quiz' | 'scramble' | 'wordfill' | 'flashcards';
export type ReviewPriority = { dueAt: string | null; incorrect: boolean; level: number };

export function reviewPriority(row: ReviewDueInteraction): ReviewPriority {
  return { dueAt: row.last_reviewed_at ? getReviewDueAt(row)?.toISOString() || null : null,
    incorrect: row.metadata?.last_practice_is_correct === false, level: Number(row.proficiency_level || 0) };
}

// Scheduled items are served oldest first. First reviews are a distinct group,
// never interpreted as decades overdue because they have no previous date.
export function compareReviewPriority(a: ReviewPriority, b: ReviewPriority) {
  return Number(!a.dueAt) - Number(!b.dueAt)
    || (a.dueAt || '').localeCompare(b.dueAt || '')
    || Number(b.incorrect) - Number(a.incorrect) || a.level - b.level;
}

export function selectReviewItems<T>(items: T[], count: number | 'all', random = Math.random): T[] {
  const selected = items.slice(0, count === 'all' ? REVIEW_MAX_COUNT : Math.min(REVIEW_MAX_COUNT, Math.max(0, count)));
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }
  return selected;
}

export function reviewWordFillMaps(item: ReviewSentenceItem) {
  const maps = (item.word_maps || []).map(map => {
    const word = Array.isArray(map.words) ? map.words[0] || null : map.words;
    return { ...map, words: word ? { ...word, words_distractor: word.words_distractor?.map(d => ({
      distractor: d.distractor, meaning_ko: formatWordMeaning(d.meaning_ko) || '', meaning_en: formatWordMeaning(d.meaning_en) || '',
    })) } : null };
  });
  return getWordFillMapCandidates(item.sentence, maps).filter(map => Number.isSafeInteger(map.word_id) && map.word_id > 0);
}

export function sentenceReviewItems(items: ReviewSentenceItem[], mode: SentenceReviewMode, language: PracticeLanguage, optionPool?: ReviewSentenceItem[]) {
  if (mode === 'wordfill') return items.filter(item => reviewWordFillMaps(item).length > 0);
  if (mode === 'scramble') return items.filter(item => isScrambleEligibleSentence(item.sentence));
  if (mode === 'quiz') {
    const pool = optionPool && optionPool.length > 0 ? optionPool : items;
    const translation = (item: ReviewSentenceItem) => (language === 'en' ? item.translation_en : item.translation) || item.translation;
    return items.filter(item => pool.some(other => other.id !== item.id && translation(other) !== translation(item)));
  }
  return items;
}

export function defaultSentenceReviewMode(items: ReviewSentenceItem[], language: PracticeLanguage, optionPool?: ReviewSentenceItem[]): SentenceReviewMode {
  if (sentenceReviewItems(items, 'quiz', language, optionPool).length === items.length && items.length > 0) return 'quiz';
  if (sentenceReviewItems(items, 'scramble', language, optionPool).length > 0) return 'scramble';
  if (sentenceReviewItems(items, 'wordfill', language, optionPool).length > 0) return 'wordfill';
  return 'flashcards';
}

export function parseReviewSettings(params: { mode?: string; count?: string; start?: string }, type: 'words' | 'sentences') {
  const modes = type === 'words' ? ['quiz', 'spelling', 'flashcard'] : ['quiz', 'scramble', 'wordfill', 'flashcards'];
  return { mode: modes.includes(params.mode || '') ? params.mode! : 'quiz',
    count: Number.isInteger(Number(params.count)) && Number(params.count) >= 1 && Number(params.count) <= REVIEW_MAX_COUNT ? Number(params.count) : REVIEW_DEFAULT_COUNT,
    autoStart: params.start === '1' };
}

export function buildSentenceReviewSession(items: ReviewSentenceItem[], language: PracticeLanguage, optionPool?: ReviewSentenceItem[]) {
  const modes: SentenceReviewMode[] = ['quiz', 'scramble', 'wordfill', 'flashcards'];
  const counts = {} as Record<SentenceReviewMode, number>;
  const selected = new Set<number>();
  for (const mode of modes) {
    const eligible = sentenceReviewItems(items, mode, language, optionPool);
    counts[mode] = eligible.length;
    eligible.slice(0, REVIEW_MAX_COUNT).forEach(item => selected.add(item.id));
  }
  return { items: items.filter(item => selected.has(item.id)), counts };
}

export interface ReviewSessionOutcomeSummary {
  leveledUp: number;
  maintained: number;
  needsReviewTomorrow: number;
  longestNextIntervalDays: number;
}

export function summarizeReviewSessionOutcomes(
  items: Array<{
    id: number;
    proficiency_level?: number | null;
    streak_count?: number | null;
    correct_count?: number | null;
    incorrect_count?: number | null;
    metadata?: unknown;
  }>,
  attempts: Array<{ targetId: string; mode: string; correct: boolean }>,
  nowIso = new Date().toISOString(),
): ReviewSessionOutcomeSummary {
  const byId = new Map(items.map((item) => [String(item.id), item]));
  let leveledUp = 0;
  let maintained = 0;
  let needsReviewTomorrow = 0;
  let longestNextIntervalDays = 0;

  for (const attempt of attempts) {
    const before = byId.get(attempt.targetId);
    const prevLevel = Number(before?.proficiency_level || 0);
    const next = nextReviewProficiency(before, attempt.mode, attempt.correct, nowIso);

    if (attempt.correct) {
      if (next.proficiency_level > prevLevel) {
        leveledUp++;
      } else {
        maintained++;
      }
    } else {
      needsReviewTomorrow++;
    }

    const nextInterval = getReviewIntervalDays({
      proficiency_level: next.proficiency_level,
      last_reviewed_at: next.last_reviewed_at,
      metadata: next.metadata,
    });
    if (Number.isFinite(nextInterval) && nextInterval > longestNextIntervalDays) {
      longestNextIntervalDays = nextInterval;
    }
  }

  return {
    leveledUp,
    maintained,
    needsReviewTomorrow,
    longestNextIntervalDays,
  };
}

export function getReviewCountOptions(maxCount: number): number[] {
  const safeMax = Math.max(0, Math.floor(maxCount));
  if (safeMax === 0) return [];
  return [...new Set([Math.min(5, safeMax), 10, 20, safeMax])]
    .filter((option) => option > 0 && option <= safeMax)
    .sort((a, b) => a - b);
}

export function resolveReviewCountSelection(params: {
  preferred: number | 'all';
  eligibleCount: number;
  modeTotalCount: number;
}): number | 'all' {
  const maxCount = Math.min(REVIEW_MAX_COUNT, Math.max(0, Math.floor(params.eligibleCount)));
  if (maxCount <= 0) return 0;

  const showAll = params.modeTotalCount <= maxCount;
  const visibleOptions = getReviewCountOptions(maxCount).filter((option) =>
    showAll ? option < maxCount : option <= maxCount,
  );

  const preferred = params.preferred;
  if (preferred === 'all') {
    return showAll ? 'all' : maxCount;
  }

  if (visibleOptions.includes(preferred)) {
    return preferred;
  }

  if (showAll && preferred >= maxCount) {
    return 'all';
  }

  const largestFitting = [...visibleOptions].reverse().find((option) => option <= preferred);
  if (largestFitting !== undefined) {
    return largestFitting;
  }

  return showAll ? 'all' : (visibleOptions[0] ?? maxCount);
}

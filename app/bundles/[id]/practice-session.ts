export type PracticeSessionMode = 'resume' | 'all' | 'incorrect' | 'correct' | 'incomplete';
export { type PracticeMode } from '@/lib/practice/registry';
import { PRACTICE_REGISTRY, getPracticeWordTargets, type PracticeBundleItem, type PracticeLanguage, type PracticeMode } from '@/lib/practice/registry';
import { getBundleStarProgress, getPracticeStatus, hasEarnedPracticeStar, getPracticeInteractionId, type PracticeInteraction } from '@/lib/practice/progress';
import { buildDirectPracticeHref } from '@/lib/practice/direct-href';

export interface NextPracticeAction {
  mode: PracticeMode;
  href: string;
  label: string;
}

type SessionInteraction = PracticeInteraction & { bundle_item_id?: string; word_id?: number };
export const practiceSessionModes: PracticeSessionMode[] = ['resume', 'all', 'incorrect', 'correct', 'incomplete'];

export function isPracticeSessionMode(value: unknown): value is PracticeSessionMode {
  return typeof value === 'string' && practiceSessionModes.includes(value as PracticeSessionMode);
}

export interface PracticeItem {
  id: string;
  progressId?: string;
}

export function filterPracticeItems<T extends PracticeItem>(
  items: T[],
  interactions: SessionInteraction[],
  mode: PracticeSessionMode,
  practiceMode: PracticeMode,
  completedWordIds?: readonly number[],
) {
  const interactionByItemId = new Map(interactions.map((interaction) => [getPracticeInteractionId(interaction, practiceMode), interaction]));

  if (mode === 'incorrect') {
    return items.filter((item) => {
      const interaction = interactionByItemId.get(getPracticeItemProgressId(item));
      return getPracticeStatus(interaction, practiceMode) === 'incorrect';
    });
  }

  if (mode === 'correct') {
    return items.filter((item) => {
      const interaction = interactionByItemId.get(getPracticeItemProgressId(item));
      return getPracticeStatus(interaction, practiceMode) === 'correct';
    });
  }

  if (mode === 'incomplete' && completedWordIds !== undefined && PRACTICE_REGISTRY[practiceMode].target === 'word') {
    const completed = new Set(completedWordIds.map(String));
    return items.filter(item => !completed.has(getPracticeItemProgressId(item)));
  }

  if (mode === 'incomplete') {
    return items.filter((item) => {
      const interaction = interactionByItemId.get(getPracticeItemProgressId(item));
      return getPracticeStatus(interaction, practiceMode) === 'incomplete';
    });
  }

  return items;
}

export function getPracticeSessionCounts<T extends PracticeItem>(
  items: T[],
  interactions: SessionInteraction[],
  practiceMode: PracticeMode,
  currentPracticeItemId?: string | null,
  completedWordIds?: readonly number[],
) {
  const canResume = Boolean(currentPracticeItemId && items.some((item) => getPracticeItemProgressId(item) === currentPracticeItemId));

  return {
    resume: canResume ? items.length : 0,
    all: items.length,
    incorrect: filterPracticeItems(items, interactions, 'incorrect', practiceMode).length,
    correct: filterPracticeItems(items, interactions, 'correct', practiceMode).length,
    incomplete: filterPracticeItems(items, interactions, 'incomplete', practiceMode, completedWordIds).length,
  } satisfies Record<PracticeSessionMode, number>;
}

export function getPracticeModeStarProgress<T extends PracticeItem>(
  items: T[],
  interactions: SessionInteraction[],
  practiceMode: PracticeMode,
) {
  const interactionByItemId = new Map(interactions.map((interaction) => [getPracticeInteractionId(interaction, practiceMode), interaction]));
  const starsPerItem = PRACTICE_REGISTRY[practiceMode].stars;
  const earnedItems = items.filter((item) => {
    const interaction = interactionByItemId.get(getPracticeItemProgressId(item));
    return hasEarnedPracticeStar(interaction?.metadata, practiceMode);
  }).length;

  return {
    earned: earnedItems * starsPerItem,
    max: items.length * starsPerItem,
  };
}

function getPracticeItemProgressId(item: PracticeItem) {
  return item.progressId || item.id;
}

export function getNextIncompletePracticeMode(
  modes: { mode: PracticeMode; earned: number; max: number }[],
): PracticeMode {
  return modes.find((mode) => mode.max > 0 && mode.earned < mode.max)?.mode || 'quiz';
}

const NEXT_MODE_PRIORITY: Record<PracticeMode, PracticeMode[]> = {
  quiz: ['scramble', 'wordfill', 'word_quiz', 'spelling'],
  scramble: ['wordfill', 'quiz', 'word_quiz', 'spelling'],
  wordfill: ['quiz', 'scramble', 'word_quiz', 'spelling'],
  word_quiz: ['spelling', 'quiz', 'scramble', 'wordfill'],
  word_flashcards: ['word_quiz', 'spelling', 'quiz', 'scramble', 'wordfill'],
  spelling: ['quiz', 'scramble', 'wordfill', 'word_quiz'],
  flashcards: ['quiz', 'scramble', 'wordfill', 'word_quiz', 'spelling'],
};

const PRACTICE_MODE_LABELS: Record<PracticeLanguage, Record<PracticeMode, string>> = {
  ko: {
    quiz: '문장 퀴즈',
    scramble: '단어 배열',
    wordfill: '빈칸 채우기',
    flashcards: '문장 플래시카드',
    spelling: '스펠링 연습',
    word_quiz: '단어 퀴즈',
    word_flashcards: '단어 플래시카드',
  },
  en: {
    quiz: 'Sentence Quiz',
    scramble: 'Word Scramble',
    wordfill: 'Word Fill',
    flashcards: 'Sentence Flashcards',
    spelling: 'Spelling',
    word_quiz: 'Word Quiz',
    word_flashcards: 'Word Flashcards',
  },
};

export function getNextBundlePracticeAction({
  bundleId,
  currentMode,
  items,
  interactions,
  language,
  completion,
  directStart = false,
  isLoggedIn = true,
}: {
  bundleId: string;
  currentMode: PracticeMode;
  items: PracticeBundleItem[];
  interactions: SessionInteraction[];
  language: PracticeLanguage;
  completion?: {
    stars?: { modes: { mode: PracticeMode; earned: number; max: number }[] };
    wordProgress?: { total: number; completed: number };
    wordCompleted?: boolean;
  } | null;
  directStart?: boolean;
  isLoggedIn?: boolean;
}): NextPracticeAction | null {
  const starModes = completion?.stars?.modes ?? getBundleStarProgress(items, interactions as (PracticeInteraction & { bundle_item_id: string })[], language).modes;
  const wordTotal = completion?.wordProgress
    ? completion.wordProgress.total
    : getPracticeWordTargets(items, 'spelling', language).length;
  const wordCompletedCount = completion?.wordProgress?.completed ?? 0;
  const hasWords = wordTotal > 0;
  const wordCompleted = Boolean(completion?.wordCompleted);

  const candidates = NEXT_MODE_PRIORITY[currentMode] || [];
  for (const candidate of candidates) {
    const definition = PRACTICE_REGISTRY[candidate];
    if (definition.target === 'sentence') {
      const stat = starModes.find((m) => m.mode === candidate);
      if (stat && stat.max > 0 && stat.earned < stat.max) {
        const remainingCount = Math.max(0, stat.max - stat.earned);
        return {
          mode: candidate,
          href: directStart
            ? buildDirectPracticeHref(bundleId, candidate, { remainingCount, totalCount: stat.max, isLoggedIn })
            : `/bundles/${bundleId}/${definition.path}`,
          label: PRACTICE_MODE_LABELS[language][candidate] || definition.label,
        };
      }
    } else if (hasWords && !wordCompleted) {
      const remainingCount = Math.max(0, wordTotal - wordCompletedCount);
      return {
        mode: candidate,
        href: directStart
          ? buildDirectPracticeHref(bundleId, candidate, { remainingCount, totalCount: wordTotal, isLoggedIn })
          : `/bundles/${bundleId}/${definition.path}`,
        label: PRACTICE_MODE_LABELS[language][candidate] || definition.label,
      };
    }
  }

  return null;
}

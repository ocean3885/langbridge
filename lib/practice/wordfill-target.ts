export interface WordFillWordProficiency {
  proficiency_level: number;
  incorrect_count?: number;
  streak_count?: number;
  correct_count?: number;
}

export interface WordFillCandidateLike {
  word_id?: number | null;
  words?: { id?: number | null } | null;
  word_proficiency?: WordFillWordProficiency | null;
}

const DEFAULT_PROFICIENCY = {
  proficiency_level: 0,
  incorrect_count: 0,
  streak_count: 0,
  correct_count: 0,
};

function normalizeProficiency(stats?: WordFillWordProficiency | null) {
  return {
    proficiency_level: Number(stats?.proficiency_level ?? DEFAULT_PROFICIENCY.proficiency_level),
    incorrect_count: Number(stats?.incorrect_count ?? DEFAULT_PROFICIENCY.incorrect_count),
    streak_count: Number(stats?.streak_count ?? DEFAULT_PROFICIENCY.streak_count),
    correct_count: Number(stats?.correct_count ?? DEFAULT_PROFICIENCY.correct_count),
  };
}

function compareProficiencyPriority(
  a: ReturnType<typeof normalizeProficiency>,
  b: ReturnType<typeof normalizeProficiency>
) {
  if (a.proficiency_level !== b.proficiency_level) {
    return a.proficiency_level - b.proficiency_level;
  }
  if (a.incorrect_count !== b.incorrect_count) {
    return b.incorrect_count - a.incorrect_count;
  }
  if (a.streak_count !== b.streak_count) {
    return a.streak_count - b.streak_count;
  }
  return a.correct_count - b.correct_count;
}

/**
 * Selects which word-sentence mapping to hide in Word Fill, prioritizing
 * lower-proficiency words (and previously missed words) before random tie-breaking.
 */
export function selectWordFillMap<T extends WordFillCandidateLike>(
  candidates: T[],
  proficiencyByWordId?: ReadonlyMap<number, WordFillWordProficiency>,
  random: () => number = Math.random
): T {
  if (candidates.length === 0) {
    throw new Error('Word Fill requires at least one eligible word candidate.');
  }
  if (candidates.length === 1) {
    return candidates[0];
  }

  let bestPriority: ReturnType<typeof normalizeProficiency> | null = null;
  let bestTier: T[] = [];

  for (const candidate of candidates) {
    const wordId = Number(candidate.word_id ?? candidate.words?.id ?? 0);
    const rawProficiency =
      candidate.word_proficiency ?? (wordId > 0 ? proficiencyByWordId?.get(wordId) : undefined);
    const priority = normalizeProficiency(rawProficiency);

    if (!bestPriority) {
      bestPriority = priority;
      bestTier = [candidate];
      continue;
    }

    const cmp = compareProficiencyPriority(priority, bestPriority);
    if (cmp < 0) {
      bestPriority = priority;
      bestTier = [candidate];
    } else if (cmp === 0) {
      bestTier.push(candidate);
    }
  }

  const index = Math.min(bestTier.length - 1, Math.max(0, Math.floor(random() * bestTier.length)));
  return bestTier[index];
}
